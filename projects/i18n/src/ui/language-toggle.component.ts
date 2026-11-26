import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ChangeDetectionStrategy,
  DestroyRef,
  TemplateRef,
  computed,
  contentChild,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type {
  LanguageLike,
  LanguageTriggerContext,
  RiviniaLanguageManager,
} from './language-control.types';
import { RiviniaLanguageTriggerDirective } from './language-trigger.directive';
import { resolveLanguageDisplayName, resolveToggleTarget } from './language-view';

@Component({
  selector: 'rv-language-toggle',
  standalone: true,
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './language-toggle.component.html',
  styleUrl: './language-toggle.component.css',
  host: {
    '[attr.data-rv-busy]': 'target() && isBusy() ? "" : null',
    '[attr.data-rv-disabled]': 'target() && disabled() ? "" : null',
    '[attr.data-rv-languages]': 'target() ? (languageCount() === 2 ? "2" : "many") : null',
  },
})
export class RiviniaLanguageToggleComponent<L extends string = string> {
  readonly manager = input<RiviniaLanguageManager<L>>();
  readonly languages = input<readonly LanguageLike<L>[]>([]);
  readonly current = input<NoInfer<L>>();
  readonly busy = input(false);
  readonly disabled = input(false);
  readonly label = input<string>();
  readonly icon = input<TemplateRef<unknown> | null>(null);
  readonly languageChange = output<L>();

  protected readonly trigger = contentChild(RiviniaLanguageTriggerDirective);
  private readonly sourceLanguages = computed(
    () => this.manager()?.languages() ?? this.languages(),
  );
  private readonly currentId = computed(() => this.manager()?.currentLanguage() ?? this.current());
  private readonly pending = signal(false);
  private destroyed = false;

  private isDestroyed(): boolean {
    return this.destroyed;
  }
  protected readonly languageCount = computed(() => this.sourceLanguages().length);
  protected readonly target = computed(() =>
    resolveToggleTarget(this.sourceLanguages(), this.currentId()),
  );
  protected readonly isBusy = computed(
    () => this.pending() || (this.manager()?.isLoading() ?? this.busy()),
  );
  protected readonly blocked = computed(
    () => this.disabled() || this.isBusy() || this.languageCount() !== 2,
  );
  protected readonly name = computed(() => {
    const target = this.target();
    return target === undefined ? '' : resolveLanguageDisplayName(target);
  });
  protected readonly accessibleName = computed(() => {
    const label = this.label()?.trim();
    return label ? `${this.name()}, ${label}` : this.name();
  });
  protected readonly context = computed<LanguageTriggerContext | undefined>(() => {
    const target = this.target();
    return target === undefined ? undefined : { $implicit: target, busy: this.isBusy() };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
    });
  }

  protected async activate(id: L): Promise<void> {
    if (this.destroyed || this.blocked() || this.target()?.id !== id) return;
    const manager = this.manager();
    if (manager === undefined) {
      this.languageChange.emit(id);
      return;
    }
    this.pending.set(true);
    try {
      const result = await manager.switchLanguage(id, { strategy: 'preload-first' });
      if (
        !this.isDestroyed() &&
        this.manager() === manager &&
        result.status === 'switched' &&
        result.active === id &&
        manager.currentLanguage() === id
      ) {
        this.languageChange.emit(id);
      }
    } catch {
      // A custom manager may reject; never report an unconfirmed change.
    } finally {
      if (!this.isDestroyed()) this.pending.set(false);
    }
  }
}
