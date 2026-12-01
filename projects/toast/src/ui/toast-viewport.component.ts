import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { raiseManualPopover } from '@rivinia/core';
import { resolveToastText, RiviniaToast } from '@rivinia/toast';
import type { ToastManager, ToastPosition, ToastSnapshot } from '@rivinia/toast';

export interface ToastTemplateContext {
  readonly $implicit: ToastSnapshot;
  readonly dismiss: () => void;
  readonly runAction: () => void;
}

@Component({
  selector: 'rv-toast-viewport',
  imports: [NgTemplateOutlet],
  templateUrl: './toast-viewport.component.html',
  styleUrl: './toast-viewport.component.css',
})
export class RiviniaToastViewportComponent {
  readonly manager = input<ToastManager>(inject(RiviniaToast));
  readonly position = input<ToastPosition>('bottom-end');
  readonly regionLabel = input('Notifications');
  readonly dismissLabel = input('Dismiss notification');
  readonly actionErrorLabel = input('Action failed. Try again.');
  readonly template = input<TemplateRef<ToastTemplateContext> | null>(null);
  readonly iconTemplate = input<TemplateRef<{ $implicit: ToastSnapshot }> | null>(null);
  readonly richColors = input(false);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly document = inject(DOCUMENT);
  protected readonly text = resolveToastText;
  protected readonly polite = signal('');
  protected readonly urgent = signal('');

  constructor() {
    // Keep live regions mounted before any notifications appear. Timer changes do not announce again.
    let announced = new Map<number, string>();
    let previousOwner: ToastManager | undefined;
    effect(() => {
      const owner = this.manager();
      if (previousOwner !== owner) announced = new Map();
      previousOwner = owner;
      const next = new Map<number, string>();
      const polite: string[] = [];
      const urgent: string[] = [];
      for (const item of owner.active()) {
        const message = [
          item.title === null ? '' : resolveToastText(item.title),
          resolveToastText(item.message),
          item.actionFailed ? this.actionErrorLabel() : '',
        ]
          .filter(Boolean)
          .join('. ');
        const signature = `${item.kind}:${message}`;
        next.set(item.id, signature);
        if (announced.get(item.id) !== signature)
          (item.kind === 'error' ? urgent : polite).push(message);
      }
      announced = next;
      if (polite.length) this.polite.set(polite.join('\n'));
      if (urgent.length) this.urgent.set(urgent.join('\n'));
      if (!owner.active().some((item) => item.kind !== 'error')) this.polite.set('');
      if (!owner.active().some((item) => item.kind === 'error')) this.urgent.set('');
    });
    // Re-raise only when the visible identity sequence changes or a dialog opens.
    let previous: readonly number[] = [];
    let opened = false;
    let panel: HTMLElement | undefined;
    const raise = () => {
      if (!panel?.isConnected || !previous.length || typeof panel.showPopover !== 'function')
        return;
      raiseManualPopover(panel);
      opened = true;
    };
    afterRenderEffect(() => {
      panel = this.panel().nativeElement;
      const ids = this.manager()
        .active()
        .map((item) => item.id);
      if (ids.length === 0) {
        if (opened && panel.matches(':popover-open')) panel.hidePopover();
        opened = false;
      } else if (
        !opened ||
        ids.some((id, index) => previous[index] !== id) ||
        previous.length !== ids.length
      ) {
        previous = ids;
        // Do not hide/re-show a popover containing focused controls; this would blur them.
        if (!panel.contains(this.document.activeElement)) raise();
      }
      previous = ids;
    });
    afterRenderEffect((onCleanup) => {
      const owner = this.manager();
      const onToggle = (event: Event) => {
        const target = event.target;
        if (
          target instanceof HTMLDialogElement &&
          target.open &&
          !panel?.contains(this.document.activeElement)
        )
          raise();
      };
      this.document.addEventListener('toggle', onToggle, true);
      onCleanup(() => {
        this.document.removeEventListener('toggle', onToggle, true);
        for (const item of owner.active()) {
          owner.resume(item.id, 'hover');
          owner.resume(item.id, 'focus');
        }
      });
    });
    inject(DestroyRef).onDestroy(() => {
      if (panel?.matches(':popover-open')) panel.hidePopover();
    });
  }
  protected leaveFocus(id: number, event: FocusEvent): void {
    const host = event.currentTarget;
    const next = event.relatedTarget;
    if (host instanceof HTMLElement && next instanceof Node && host.contains(next)) return;
    this.manager().resume(id, 'focus');
  }
  protected context(item: ToastSnapshot): ToastTemplateContext {
    const owner = this.manager();
    return {
      $implicit: item,
      dismiss: () => {
        owner.dismiss(item.id);
      },
      runAction: () => {
        owner.runAction(item.id);
      },
    };
  }
}
