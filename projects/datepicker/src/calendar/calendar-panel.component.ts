import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { TemplateRef } from '@angular/core';
import {
  addDays,
  addMonths,
  buildMonth,
  compareDate,
  dateAllowed,
  dateEpoch,
  dateKey,
  dayLabel,
  daysInMonth,
  localeNumber,
  monthLabel,
  weekStart,
  weekdayLabels,
} from '@rivinia/datepicker';
import type { CalendarCell, CivilDate, DateConstraints, Granularity } from '@rivinia/datepicker';
import { pickerLabels } from '@rivinia/datepicker/primitives';
import type { PickerLabels } from '@rivinia/datepicker/primitives';
export interface DayTemplateContext {
  readonly $implicit: CalendarCell;
  readonly selected: boolean;
  readonly inRange: boolean;
}
@Component({
  selector: 'rv-calendar-panel',
  imports: [NgTemplateOutlet],
  templateUrl: './calendar-panel.component.html',
  styleUrl: './calendar-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarPanelComponent {
  readonly value = input<CivilDate | null>(null);
  readonly today = input.required<CivilDate>();
  readonly locale = input('en-US');
  readonly numberingSystem = input('latn');
  readonly direction = input<'ltr' | 'rtl'>('ltr');
  readonly firstDayOfWeek = input<number | null>(null);
  readonly constraints = input<DateConstraints>({});
  readonly selectionMode = input<Granularity>('day');
  readonly showOutsideDays = input(true);
  readonly fixedWeeks = input(true);
  readonly showToday = input(true);
  readonly disabled = input(false);
  readonly labels = input<Partial<PickerLabels>>({});
  readonly dayTemplate = input<TemplateRef<DayTemplateContext> | null>(null);
  readonly rangeStart = input<CivilDate | null>(null);
  readonly rangeEnd = input<CivilDate | null>(null);
  readonly rangePreview = input(false);
  readonly monthOffset = input(0);
  readonly anchor = input<CivilDate | null>(null);
  readonly selection = output<CivilDate>();
  readonly monthChange = output<CivilDate>();
  readonly hovered = output<CivilDate | null>();
  readonly preview = input<CivilDate | null>(null);
  readonly view = signal<Granularity>('day');
  readonly cursor = signal<CivilDate>({ year: 2000, month: 1, day: 1 });
  readonly focused = signal<CivilDate | null>(null);
  readonly words = computed(() => pickerLabels(this.locale(), this.labels()));
  readonly first = computed(() => this.firstDayOfWeek() ?? weekStart(this.locale()));
  readonly weekdays = computed(() => weekdayLabels(this.locale(), this.first()));
  readonly cells = computed(() =>
    buildMonth(
      this.cursor().year,
      this.cursor().month,
      this.first(),
      this.constraints(),
      this.fixedWeeks(),
    ),
  );
  readonly months = Array.from({ length: 12 }, (_, i) => i + 1);
  readonly years = computed(() => {
    const first = Math.floor((this.cursor().year - 1) / 12) * 12 + 1;
    return Array.from({ length: 12 }, (_, i) => first + i).filter((y) => y <= 9999);
  });
  readonly heading = computed(() =>
    monthLabel(this.cursor(), this.locale(), this.numberingSystem()),
  );
  readonly yearHeading = computed(() =>
    this.view() === 'year'
      ? `${this.number(this.years()[0] ?? 1)} – ${this.number(this.years().at(-1) ?? 9999)}`
      : this.number(this.cursor().year),
  );
  private readonly grid = viewChild<ElementRef<HTMLElement>>('grid');
  private readonly injector = inject(Injector);
  constructor() {
    effect(() => {
      const a = this.anchor() ?? this.value() ?? this.today();
      const offset = this.monthOffset();
      untracked(() => {
        try {
          this.cursor.set(addMonths({ ...a, day: 1 }, offset));
        } catch {
          this.cursor.set({ ...a, day: 1 });
        }
        this.focused.set(a);
      });
    });
    effect(() => {
      this.selectionMode();
      untracked(() => {
        this.view.set(this.selectionMode());
      });
    });
  }
  number(n: number): string {
    return localeNumber(n, this.locale(), this.numberingSystem());
  }
  monthName(m: number): string {
    return monthLabel(
      { year: this.cursor().year, month: m, day: 1 },
      this.locale(),
      this.numberingSystem(),
    );
  }
  name(d: CivilDate): string {
    return dayLabel(d, this.locale(), this.numberingSystem());
  }
  selected(d: CivilDate): boolean {
    const v = this.value();
    const a = this.rangeStart();
    const b = this.rangeEnd();
    return [v, a, b].some((x) => x !== null && compareDate(x, d) === 0);
  }
  inRange(d: CivilDate): boolean {
    const a = this.rangeStart();
    const b = this.rangeEnd() ?? (this.rangePreview() ? this.preview() : null);
    if (!a || !b) return false;
    return compareDate(d, a) * compareDate(d, b) <= 0;
  }
  isToday(d: CivilDate): boolean {
    return compareDate(d, this.today()) === 0;
  }
  canMonth(m: number): boolean {
    const c = this.constraints();
    const a = { year: this.cursor().year, month: m, day: 1 },
      b = { ...a, day: daysInMonth(a.year, m) };
    return (!c.min || compareDate(b, c.min) >= 0) && (!c.max || compareDate(a, c.max) <= 0);
  }
  canYear(y: number): boolean {
    const c = this.constraints();
    return (!c.min || y >= c.min.year) && (!c.max || y <= c.max.year);
  }
  shift(delta: number): void {
    try {
      const months =
        this.view() === 'year' ? delta * 144 : this.view() === 'month' ? delta * 12 : delta;
      const next = addMonths(this.cursor(), months);
      this.cursor.set(next);
      this.monthChange.emit(next);
    } catch {
      /* Gregorian boundary. */
    }
  }
  chooseMonth(m: number): void {
    if (this.disabled() || !this.canMonth(m)) return;
    const next = { year: this.cursor().year, month: m, day: 1 };
    this.cursor.set(next);
    if (this.selectionMode() === 'month') this.selection.emit(next);
    else this.view.set('day');
  }
  chooseYear(y: number): void {
    if (this.disabled() || !this.canYear(y)) return;
    const next = { year: y, month: this.cursor().month, day: 1 };
    this.cursor.set(next);
    if (this.selectionMode() === 'year') this.selection.emit({ year: y, month: 1, day: 1 });
    else this.view.set('month');
  }
  choose(d: CivilDate): void {
    if (this.disabled() || !dateAllowed(d, this.constraints())) return;
    this.focused.set(d);
    this.selection.emit(d);
  }
  selectToday(): void {
    const t = this.today();
    this.cursor.set({ ...t, day: 1 });
    if (this.selectionMode() === 'year') this.chooseYear(t.year);
    else if (this.selectionMode() === 'month') this.chooseMonth(t.month);
    else this.choose(t);
  }
  readonly focusKey = computed(() => {
    const f = this.focused();
    if (
      f &&
      this.cells().some(
        (c) => c.key === dateKey(f) && !c.disabled && (!c.outside || this.showOutsideDays()),
      )
    )
      return dateKey(f);
    return this.cells().find((c) => !c.outside && !c.disabled)?.key ?? null;
  });
  tabIndex(d: CivilDate): number {
    return this.focusKey() === dateKey(d) ? 0 : -1;
  }
  key(event: KeyboardEvent, d: CivilDate): void {
    if (this.disabled()) return;
    let next: CivilDate;
    try {
      switch (event.key) {
        case 'ArrowRight':
          next = addDays(d, this.direction() === 'rtl' ? -1 : 1);
          break;
        case 'ArrowLeft':
          next = addDays(d, this.direction() === 'rtl' ? 1 : -1);
          break;
        case 'ArrowDown':
          next = addDays(d, 7);
          break;
        case 'ArrowUp':
          next = addDays(d, -7);
          break;
        case 'PageUp':
          next = addMonths(d, event.shiftKey ? -12 : -1);
          break;
        case 'PageDown':
          next = addMonths(d, event.shiftKey ? 12 : 1);
          break;
        case 'Home':
          next = addDays(d, -((new Date(dateEpoch(d)).getUTCDay() - this.first() + 7) % 7));
          break;
        case 'End':
          next = addDays(d, 6 - ((new Date(dateEpoch(d)).getUTCDay() - this.first() + 7) % 7));
          break;
        default:
          return;
      }
      event.preventDefault();
      if (!dateAllowed(next, this.constraints())) return;
      this.focused.set(next);
      if (next.month !== this.cursor().month || next.year !== this.cursor().year) {
        this.cursor.set({ ...next, day: 1 });
        this.monthChange.emit(this.cursor());
      }
      afterNextRender(
        () =>
          this.grid()
            ?.nativeElement.querySelector<HTMLElement>(`[data-date="${dateKey(next)}"]`)
            ?.focus(),
        { injector: this.injector },
      );
    } catch {
      /* Boundary navigation is a no-op. */
    }
  }
}
