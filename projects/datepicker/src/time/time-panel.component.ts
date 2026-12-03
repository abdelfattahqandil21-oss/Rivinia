import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  viewChildren,
} from '@angular/core';
import { localeNumber, stepValues } from '@rivinia/datepicker';
import type { CivilTime, TimeConstraints } from '@rivinia/datepicker';
import { pickerLabels } from '@rivinia/datepicker/primitives';
import type { PickerLabels } from '@rivinia/datepicker/primitives';
export type TimePresentation = 'wheel' | 'numeric' | 'grid';
export type HourCycle = '12' | '24';
type Unit = 'hour' | 'minute' | 'second' | 'period';
interface Column {
  readonly key: Unit;
  readonly label: string;
  readonly values: readonly number[];
  readonly selected: number;
}
@Component({
  selector: 'rv-time-panel',
  templateUrl: './time-panel.component.html',
  styleUrl: './time-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimePanelComponent {
  readonly value = input.required<CivilTime>();
  readonly locale = input('en-US');
  readonly numberingSystem = input('latn');
  readonly direction = input<'ltr' | 'rtl'>('ltr');
  readonly constraints = input<TimeConstraints>({});
  readonly hourCycle = input<HourCycle>('24');
  readonly showSeconds = input(false);
  readonly presentation = input<TimePresentation>('wheel');
  readonly labels = input<Partial<PickerLabels>>({});
  readonly disabled = input(false);
  readonly active = input(true);
  readonly loop = input(true);
  readonly selection = output<CivilTime>();
  readonly words = computed(() => pickerLabels(this.locale(), this.labels()));
  readonly columns = computed<readonly Column[]>(() => {
    const time = this.value(),
      c = this.constraints(),
      h12 = this.hourCycle() === '12',
      period = Math.floor(time.hour / 12);
    return [
      {
        key: 'hour',
        label: this.words().hour,
        values: stepValues(23, c.hourStep ?? 1).filter(
          (h) => !h12 || Math.floor(h / 12) === period,
        ),
        selected: time.hour,
      },
      {
        key: 'minute',
        label: this.words().minute,
        values: stepValues(59, c.minuteStep ?? 1),
        selected: time.minute,
      },
      ...(this.showSeconds()
        ? [
            {
              key: 'second' as const,
              label: this.words().second,
              values: stepValues(59, c.secondStep ?? 1),
              selected: time.second,
            },
          ]
        : []),
      ...(h12
        ? [{ key: 'period' as const, label: this.words().period, values: [0, 1], selected: period }]
        : []),
    ];
  });
  readonly wheelRows = computed(() =>
    this.columns().map((c) => ({
      key: c.key,
      rows:
        this.presentation() === 'wheel' && this.loop() && c.key !== 'period' && c.values.length > 2
          ? [...c.values, ...c.values, ...c.values].map((n, i) => ({
              n,
              canonical: i >= c.values.length && i < c.values.length * 2,
              key: i,
            }))
          : c.values.map((n, i) => ({ n, canonical: true, key: i })),
    })),
  );
  rows(c: Column): readonly { n: number; canonical: boolean; key: number }[] {
    return this.wheelRows().find((row) => row.key === c.key)?.rows ?? [];
  }
  cyclic(c: Column): boolean {
    return (
      this.presentation() === 'wheel' && this.loop() && c.key !== 'period' && c.values.length > 2
    );
  }
  private readonly wheels = viewChildren<ElementRef<HTMLElement>>('wheel');
  private readonly timers = new Map<Unit, ReturnType<typeof setTimeout>>();
  private readonly suppress = new Map<Unit, number>();
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const timer of this.timers.values()) clearTimeout(timer);
      this.timers.clear();
      this.suppress.clear();
    });
    afterRenderEffect((onCleanup) => {
      const columns = this.columns(),
        wheels = this.wheels();
      if (!this.active() || this.presentation() !== 'wheel') {
        for (const timer of this.timers.values()) clearTimeout(timer);
        this.timers.clear();
        this.suppress.clear();
        return;
      }
      const view = wheels[0]?.nativeElement.ownerDocument.defaultView;
      if (!view) return;
      const frame = view.requestAnimationFrame(() => {
        for (const ref of wheels) {
          const el = ref.nativeElement;
          const c = columns.find((x) => x.key === el.dataset['unit']);
          if (!c || !el.clientHeight || this.timers.has(c.key)) continue;
          const selected = el.querySelector<HTMLElement>('[data-unit-value][aria-pressed="true"]');
          if (!selected) continue;
          const top = selected.offsetTop - (el.clientHeight - selected.offsetHeight) / 2;
          if (Math.abs(el.scrollTop - top) > 1) {
            this.suppress.set(c.key, top);
            el.scrollTop = top;
          }
        }
      });
      onCleanup(() => {
        view.cancelAnimationFrame(frame);
      });
    });
  }
  text(c: Column, n: number): string {
    if (c.key === 'period') {
      const hour = n * 12;
      return (
        new Intl.DateTimeFormat(this.locale(), { timeZone: 'UTC', hour: 'numeric', hour12: true })
          .formatToParts(Date.UTC(2024, 0, 1, hour))
          .find((p) => p.type === 'dayPeriod')?.value ?? (n === 0 ? 'AM' : 'PM')
      );
    }
    const v = c.key === 'hour' && this.hourCycle() === '12' ? n % 12 || 12 : n;
    return localeNumber(v, this.locale(), this.numberingSystem()).padStart(
      2,
      localeNumber(0, this.locale(), this.numberingSystem()),
    );
  }
  choose(c: Column, n: number): void {
    if (this.disabled() || !c.values.includes(n)) return;
    const timer = this.timers.get(c.key);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(c.key);
    }
    if (n === c.selected) return;
    const time = this.value();
    if (c.key === 'period') {
      const hour = (time.hour % 12) + n * 12;
      const possible = stepValues(23, this.constraints().hourStep ?? 1).filter(
        (h) => Math.floor(h / 12) === n,
      );
      const selected = possible.reduce<number | null>(
        (best, h) => (best === null || Math.abs(h - hour) < Math.abs(best - hour) ? h : best),
        null,
      );
      if (selected !== null) this.selection.emit({ ...time, hour: selected });
    } else this.selection.emit({ ...time, [c.key]: n });
  }
  change(c: Column, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) this.choose(c, Number(target.value));
  }
  key(c: Column, event: KeyboardEvent): void {
    const i = c.values.indexOf(c.selected);
    const index =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? i + 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? i - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? c.values.length - 1
              : null;
    if (index === null) return;
    event.preventDefault();
    const at =
      this.cyclic(c) && event.key !== 'Home' && event.key !== 'End'
        ? (index + c.values.length) % c.values.length
        : Math.max(0, Math.min(c.values.length - 1, index));
    const value = c.values[at];
    if (value !== undefined) {
      this.choose(c, value);
      const el = event.currentTarget;
      if (el instanceof HTMLElement) {
        const next = el.parentElement?.querySelector<HTMLElement>(
          `[data-unit-value="${String(value)}"]`,
        );
        next?.focus({ preventScroll: true });
      }
    }
  }
  scroll(c: Column, event: Event): void {
    const el = event.currentTarget;
    if (!(el instanceof HTMLElement) || this.disabled() || !this.active()) return;
    const suppress = this.suppress.get(c.key);
    if (suppress !== undefined) {
      this.suppress.delete(c.key);
      if (Math.abs(el.scrollTop - suppress) < 2) return;
    }
    const previous = this.timers.get(c.key);
    if (previous !== undefined) clearTimeout(previous);
    const timer = setTimeout(() => {
      this.timers.delete(c.key);
      if (!el.isConnected || !this.active() || this.disabled()) return;
      const center = el.scrollTop + el.clientHeight / 2;
      let nearest: HTMLElement | undefined;
      let distance = Infinity;
      for (const button of el.querySelectorAll<HTMLElement>('button[data-wheel-value]')) {
        const d = Math.abs(button.offsetTop + button.offsetHeight / 2 - center);
        if (d < distance) {
          distance = d;
          nearest = button;
        }
      }
      const current = this.columns().find((column) => column.key === c.key);
      if (nearest && current) {
        const n = Number(nearest.dataset['wheelValue']);
        if (n === current.selected && this.cyclic(current)) {
          const canonical = el.querySelector<HTMLElement>(`[data-unit-value="${String(n)}"]`);
          if (canonical) {
            const top = canonical.offsetTop - (el.clientHeight - canonical.offsetHeight) / 2;
            if (Math.abs(el.scrollTop - top) > 1) {
              this.suppress.set(c.key, top);
              el.scrollTop = top;
            }
          }
        } else this.choose(current, n);
      }
    }, 120);
    this.timers.set(c.key, timer);
  }
}
