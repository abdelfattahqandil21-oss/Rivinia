import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DOCUMENT,
  TemplateRef,
  computed,
  contentChildren,
  inject,
  input,
  output,
} from '@angular/core';
import { RiviniaThemeController, isThemeMode, type ThemeMode } from '@rivinia/theme/headless';
import { RiviniaThemeIconTemplateDirective } from './theme-icon-template.directive';

export interface ThemeToggleLabels {
  readonly group: string;
  readonly light: string;
  readonly dark: string;
  readonly system: string;
  readonly switchTo: string;
}
@Component({
  selector: 'rv-theme-toggle',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './theme-toggle.component.html',
  styleUrl: './theme-toggle.component.css',
  host: {
    '[attr.data-rv-shape]': 'shape()',
    '[attr.data-rv-size]': 'size()',
    '[attr.data-rv-variant]': 'variant()',
  },
})
export class RiviniaThemeToggleComponent {
  private readonly document = inject(DOCUMENT);
  private readonly injected = inject(RiviniaThemeController, { optional: true });
  readonly managed = input(true);
  readonly controller = input<RiviniaThemeController | null>(null);
  readonly current = input<ThemeMode>('light');
  readonly modes = input<readonly ThemeMode[]>(['light', 'dark', 'system']);
  readonly labels = input<ThemeToggleLabels>({
    group: 'Appearance',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
    switchTo: 'Switch to',
  });
  readonly presentation = input<'single' | 'segmented'>('segmented');
  readonly variant = input<'solid' | 'outline'>('outline');
  readonly shape = input<'rounded' | 'square' | 'pill' | null>(null);
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly disabled = input(false);
  readonly modeChange = output<ThemeMode>();
  private readonly icons = contentChildren(RiviniaThemeIconTemplateDirective);
  private readonly manager = computed(() =>
    this.managed() ? (this.controller() ?? this.injected) : null,
  );
  protected readonly isDisabled = computed(
    () => this.disabled() || (this.managed() && this.manager() === null),
  );
  protected readonly selected = computed(() => this.manager()?.mode() ?? this.current());
  protected readonly available = computed(() => [...new Set(this.modes().filter(isThemeMode))]);
  protected readonly next = computed(() => {
    const modes = this.available();
    return modes.length > 1
      ? modes[(modes.indexOf(this.selected()) + 1) % modes.length]
      : undefined;
  });
  protected readonly tabStop = computed(() =>
    this.available().includes(this.selected()) ? this.selected() : this.available()[0],
  );
  protected iconFor(mode: ThemeMode): TemplateRef<unknown> | undefined {
    return this.icons().find((icon) => icon.mode() === mode)?.template;
  }
  protected choose(mode: ThemeMode): void {
    if (this.isDisabled() || !this.available().includes(mode) || mode === this.selected()) return;
    const manager = this.manager();
    if (manager && !manager.setMode(mode)) return;
    this.modeChange.emit(mode);
  }
  protected handleKeys(event: KeyboardEvent): void {
    if (this.isDisabled() || event.defaultPrevented) return;
    const target = event.currentTarget;
    const view = this.document.defaultView;
    if (!view || !(target instanceof view.HTMLButtonElement)) return;

    const group = target.parentElement;
    if (!group) return;
    const buttons = [
      ...group.querySelectorAll<HTMLButtonElement>('button[data-rv-mode]:not(:disabled)'),
    ];
    const index = buttons.findIndex((button) => button === target);
    if (index < 0) return;
    const rtl = group.ownerDocument.defaultView?.getComputedStyle(group).direction === 'rtl';
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = index + (rtl ? -1 : 1);
        break;
      case 'ArrowLeft':
        next = index + (rtl ? 1 : -1);
        break;
      case 'ArrowDown':
        next = index + 1;
        break;
      case 'ArrowUp':
        next = index - 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = buttons.length - 1;
        break;
      default:
        return;
    }
    const button = buttons[(next + buttons.length) % buttons.length];
    const mode = button?.dataset['rvMode'];
    if (button && isThemeMode(mode)) {
      event.preventDefault();
      this.choose(mode);
      button.focus();
    }
  }
}
