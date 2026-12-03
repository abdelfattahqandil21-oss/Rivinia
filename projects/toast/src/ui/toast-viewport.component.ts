import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { connectToastModalRouting } from './modal-toast-routing';
import { raiseManualPopover } from '@rivinia/core';
import { resolveToastText, RiviniaToast } from '@rivinia/toast';
import type {
  ToastAppearance,
  ToastLayout,
  ToastManager,
  ToastPosition,
  ToastSnapshot,
} from '@rivinia/toast';

/** Optional UI-only slots. No Angular templates enter the headless manager. */
export interface ToastTemplates {
  readonly content?: TemplateRef<ToastTemplateContext>;
  readonly icon?: TemplateRef<{ $implicit: ToastSnapshot }>;
  readonly action?: TemplateRef<ToastTemplateContext>;
  readonly close?: TemplateRef<ToastTemplateContext>;
  readonly card?: TemplateRef<ToastTemplateContext>;
}
export interface ToastTemplateContext {
  readonly $implicit: ToastSnapshot;
  readonly dismiss: () => void;
  readonly runAction: () => void;
}

// Browser-only ownership guard. Weak keys do not retain destroyed manager instances.
const viewportOwners = new WeakMap<ToastManager, HTMLElement>();
interface Announcement {
  readonly sequence: number;
  readonly text: string;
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
  /** Legacy shortcut for soft appearance; explicit appearance takes precedence. */
  readonly richColors = input(false);
  readonly appearance = input<ToastAppearance | null>(null);
  /** List is the default. Stack supports mouse, keyboard and touch expansion. */
  readonly layout = input<ToastLayout>('list');
  readonly expandLabel = input('Show all notifications');
  readonly collapseLabel = input('Collapse notifications');
  protected readonly expanded = signal(false);
  /** Newest or oldest item nearest the anchored block edge. Does not change FIFO queue order. */
  readonly order = input<'newest-first' | 'oldest-first'>('newest-first');
  /** Expand on mouse hover; explicit keyboard and touch toggle always remains available. */
  readonly expandOnHover = input(true);
  readonly swipeDismiss = input(true);
  /** Customize the body without replacing icon, close, actions or progress. */
  readonly contentTemplate = input<TemplateRef<ToastTemplateContext> | null>(null);
  readonly actionTemplate = input<TemplateRef<ToastTemplateContext> | null>(null);
  readonly closeTemplate = input<TemplateRef<ToastTemplateContext> | null>(null);
  /** Resolve per-notification slots by identity or data. Return undefined to inherit viewport defaults. */
  readonly templatesFor = input<((item: ToastSnapshot) => ToastTemplates | undefined) | null>(null);
  private readonly hovered = signal(false);
  private readonly focusInside = signal(false);
  private readonly suppressHover = signal(false);
  protected readonly isExpanded = computed(
    () =>
      this.expanded() ||
      this.focusInside() ||
      (this.expandOnHover() && this.hovered() && !this.suppressHover()),
  );
  protected readonly collapsed = computed(
    () => this.layout() === 'stack' && !this.isExpanded() && this.manager().active().length > 1,
  );
  protected readonly ranked = computed(() => {
    const items = [...this.manager().active()];
    if (this.order() === 'newest-first') items.reverse();
    const ranked = items.map((item, rank) => ({ item, rank }));
    return this.position().startsWith('top') ? ranked : ranked.reverse();
  });
  protected readonly depth = computed(() =>
    Math.min(2, Math.max(0, this.manager().active().length - 1)),
  );
  private gesture: { id: number; pointer: number; x: number; y: number } | undefined;
  protected readonly defaultAppearance = computed(
    () => this.appearance() ?? (this.richColors() ? 'soft' : 'default'),
  );
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly document = inject(DOCUMENT);
  protected readonly text = resolveToastText;
  protected readonly polite = signal<readonly Announcement[]>([]);
  protected readonly urgent = signal<readonly Announcement[]>([]);

  constructor() {
    const viewportHost = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const routingLife = inject(DestroyRef);
    // Browser-only after hydration; the existing Angular view and manager stay owned
    // by their declaration context, including custom templates and promise tickets.
    afterNextRender(() => {
      const route = connectToastModalRouting(viewportHost, this.panel().nativeElement, () => {
        const owner = this.manager();
        const items = owner.active();
        for (const item of items) {
          owner.resume(item.id, 'hover');
          owner.resume(item.id, 'focus');
        }
        return items.length > 0;
      });
      routingLife.onDestroy(() => {
        route.dispose();
      });
    });
    // Keep live regions mounted before any notifications appear. Timer changes do not announce again.
    let sequence = 0;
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
        const signature = `${item.kind}:${String(item.announcementVersion ?? 0)}:${message}`;
        next.set(item.id, signature);
        if (announced.get(item.id) !== signature)
          (item.kind === 'error' ? urgent : polite).push(message);
      }
      announced = next;
      if (polite.length) this.polite.set([{ sequence: ++sequence, text: polite.join('\n') }]);
      if (urgent.length) this.urgent.set([{ sequence: ++sequence, text: urgent.join('\n') }]);
      if (!owner.active().some((item) => item.kind !== 'error')) this.polite.set([]);
      if (!owner.active().some((item) => item.kind === 'error')) this.urgent.set([]);
    });
    // Re-raise only when the visible identity sequence changes or a dialog opens.
    let previous: readonly number[] = [];
    let opened = false;
    let returnFocus: WeakRef<HTMLElement> | undefined;
    let focusedControl: HTMLElement | undefined;
    let previousOwnerPanel: ToastManager | undefined;
    let panel: HTMLElement | undefined;
    // FLIP on layout slots, never on the animated card or timer. Read natural rectangles
    // after cancelling only our own previous animations; store numbers, not retired DOM.
    let rectangles = new Map<string, DOMRect>();
    const motions = new Map<string, Animation>();
    const stopMotions = () => {
      for (const motion of motions.values()) motion.cancel();
      motions.clear();
    };
    const closeWhenEmpty = () => {
      if (!panel || panel.querySelector('.rv-toast') || this.manager().active().length) return;
      if (panel.matches(':popover-open')) panel.hidePopover();
      opened = false;
    };
    const raise = () => {
      if (!panel?.isConnected || !previous.length || typeof panel.showPopover !== 'function')
        return;
      raiseManualPopover(panel);
      opened = true;
    };
    afterRenderEffect(() => {
      panel = this.panel().nativeElement;
      const owner = this.manager();
      if (previousOwnerPanel !== owner) {
        previous = [];
        focusedControl = undefined;
        previousOwnerPanel = owner;
      }
      const ids = owner.active().map((item) => item.id);
      const focusedCard = focusedControl?.closest<HTMLElement>('[data-toast-id]');
      const retired =
        focusedCard !== undefined &&
        focusedCard !== null &&
        !ids.some((id) => String(id) === focusedCard.dataset['toastId']);
      if (focusedControl && (retired || !focusedControl.isConnected)) {
        const current = this.document.activeElement;
        if (current === focusedControl || current === this.document.body || current === null) {
          const target = returnFocus?.deref();
          if (target?.isConnected) target.focus({ preventScroll: true });
        }
        focusedControl = undefined;
      }
      for (const card of panel.querySelectorAll<HTMLElement>('.rv-toast[data-toast-id]')) {
        if (!ids.some((id) => String(id) === card.dataset['toastId'])) card.inert = true;
      }
      if (ids.length === 0) {
        this.expanded.set(false);
        this.hovered.set(false);
        this.focusInside.set(false);
        this.suppressHover.set(false);
        closeWhenEmpty();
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
    let frame: number | undefined;
    const syncMotion = () => {
      const element = panel;
      const window = this.document.defaultView;
      if (!element || !window) return;
      const style = window.getComputedStyle(element);
      const enabled =
        style.getPropertyValue('--rv-toast-motion-enabled').trim() === '1' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const deck = element.querySelector<HTMLElement>('.toast-deck');
      if (!deck) return;
      const deckRect = deck.getBoundingClientRect();
      const leaving = deck.querySelector('.rv-toast-leave') !== null;
      const slots = Array.from(
        deck.querySelectorAll<HTMLElement>('.toast-slot[data-slot-id]:not(.rv-toast-leave)'),
      ).filter((slot) => !slot.hidden);
      const next = new Map<string, DOMRect>();
      const rawDuration = style.getPropertyValue('--rv-toast-restack-duration').trim();
      const parsed = Number.parseFloat(rawDuration);
      const duration = Number.isFinite(parsed)
        ? Math.max(0, rawDuration.endsWith('ms') ? parsed : parsed * 1000)
        : 220;
      for (const slot of slots) {
        const id = slot.dataset['slotId'];
        if (id === undefined) continue;
        // Slot offsets ignore its own animation transform; deck is the offset parent.
        const rect = new DOMRect(
          deckRect.x + slot.offsetLeft,
          deckRect.y + slot.offsetTop,
          slot.offsetWidth,
          slot.offsetHeight,
        );
        const old = rectangles.get(id);
        next.set(id, rect);
        const running = motions.get(id);
        if (!enabled || leaving) {
          running?.cancel();
          motions.delete(id);
          continue;
        }
        if (!old || !rect.width || !rect.height) continue;
        const dx = old.x - rect.x;
        const dy = old.y - rect.y;
        if (Math.abs(dx) + Math.abs(dy) < 1) continue;
        const visual = slot.getBoundingClientRect();
        running?.cancel();
        const x = dx + visual.x - rect.x;
        const y = dy + visual.y - rect.y;
        const motion = slot.animate(
          [{ transform: `translate(${String(x)}px, ${String(y)}px)` }, { transform: 'none' }],
          { duration, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
        );
        motions.set(id, motion);
      }
      for (const [id, motion] of motions) {
        if (!next.has(id) || motion.playState === 'finished') {
          motion.cancel();
          motions.delete(id);
        }
      }
      rectangles = next;
    };
    const scheduleMotion = () => {
      const window = this.document.defaultView;
      if (!window || frame !== undefined) return;
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        syncMotion();
      });
    };
    afterRenderEffect(() => {
      this.ranked();
      this.collapsed();
      syncMotion();
    });
    afterRenderEffect((onCleanup) => {
      const owner = this.manager();
      const element = this.panel().nativeElement;
      const existing = viewportOwners.get(owner);
      if (existing && existing !== element)
        throw new Error('Only one Toast viewport may present a manager.');
      viewportOwners.set(owner, element);
      const observer = new MutationObserver(() => {
        closeWhenEmpty();
        scheduleMotion();
      });
      const resize = new ResizeObserver(scheduleMotion);
      const deck = element.querySelector('.toast-deck');
      if (deck) resize.observe(deck);
      observer.observe(element, { childList: true, subtree: true });
      const onFocus = (event: FocusEvent) => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        if (element.contains(target)) {
          focusedControl = target;
          if (event.relatedTarget instanceof HTMLElement && !element.contains(event.relatedTarget))
            returnFocus = new WeakRef(event.relatedTarget);
        } else if (target !== this.document.body) {
          focusedControl = undefined;
          returnFocus = new WeakRef(target);
        }
      };
      this.document.addEventListener('focusin', onFocus);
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
        observer.disconnect();
        resize.disconnect();
        if (frame !== undefined) this.document.defaultView?.cancelAnimationFrame(frame);
        frame = undefined;
        stopMotions();
        rectangles.clear();
        viewportOwners.delete(owner);
        this.document.removeEventListener('focusin', onFocus);
        this.document.removeEventListener('toggle', onToggle, true);
        for (const item of owner.active()) {
          owner.resume(item.id, 'hover');
          owner.resume(item.id, 'focus');
        }
      });
    });
    inject(DestroyRef).onDestroy(() => {
      stopMotions();
      rectangles.clear();
      if (panel?.matches(':popover-open')) panel.hidePopover();
    });
  }
  protected enterFocus(id: number): void {
    if (this.layout() === 'stack') this.focusInside.set(true);
    this.manager().pause(id, 'focus');
  }
  protected leaveFocus(id: number, event: FocusEvent): void {
    const host = event.currentTarget;
    const next = event.relatedTarget;
    if (host instanceof HTMLElement && next instanceof Node && host.contains(next)) return;
    this.manager().resume(id, 'focus');
  }
  protected deckEnter(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.hovered.set(true);
  }
  protected deckLeave(): void {
    this.hovered.set(false);
    this.suppressHover.set(false);
  }
  protected deckFocusOut(event: FocusEvent): void {
    const host = event.currentTarget;
    if (
      host instanceof HTMLElement &&
      event.relatedTarget instanceof Node &&
      host.contains(event.relatedTarget)
    )
      return;
    this.focusInside.set(false);
  }
  protected toggleStack(): void {
    const next = !this.isExpanded();
    this.expanded.set(next);
    this.suppressHover.set(!next && this.hovered());
  }
  protected beginSwipe(item: ToastSnapshot, event: PointerEvent): void {
    this.gesture = undefined;
    if (!this.swipeDismiss() || event.pointerType !== 'touch' || !event.isPrimary) return;
    if (
      event.target instanceof Element &&
      event.target.closest('button, a, input, select, textarea, [contenteditable], [role="button"]')
    )
      return;
    this.gesture = { id: item.id, pointer: event.pointerId, x: event.clientX, y: event.clientY };
  }
  protected endSwipe(item: ToastSnapshot, event: PointerEvent): void {
    const start = this.gesture;
    this.gesture = undefined;
    if (!start || start.id !== item.id || start.pointer !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const direction = this.document.defaultView?.getComputedStyle(
      this.panel().nativeElement,
    ).direction;
    const position = this.position();
    const towardRight =
      (position.endsWith('end') && direction !== 'rtl') ||
      (position.endsWith('start') && direction === 'rtl');
    if (position.endsWith('center') || (towardRight ? dx > 0 : dx < 0))
      this.manager().dismiss(item.id);
  }
  protected cancelSwipe(): void {
    this.gesture = undefined;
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
