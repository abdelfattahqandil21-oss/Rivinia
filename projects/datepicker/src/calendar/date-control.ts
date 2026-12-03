import { Directive, computed, input } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import type {
  CivilDate,
  CivilMonth,
  CivilYear,
  DateConstraints,
  Granularity,
  ValueKind,
} from '@rivinia/datepicker';
import { compareDate, dateAllowed, daysInMonth } from '@rivinia/datepicker';
import { CivilPicker } from '@rivinia/datepicker/primitives';
import type { DayTemplateContext } from './calendar-panel.component';
export type DateSelection = CivilDate | CivilMonth | CivilYear;
@Directive()
export abstract class DateControl<V = string> extends CivilPicker<DateSelection, V> {
  readonly selectionMode = input<Granularity>('day');
  readonly constraints = input<DateConstraints>({});
  readonly firstDayOfWeek = input<number | null>(null);
  readonly showOutsideDays = input(true);
  readonly fixedWeeks = input(true);
  readonly showToday = input(true);
  readonly dayTemplate = input<TemplateRef<DayTemplateContext> | null>(null);
  readonly calendarValue = computed(() => {
    const d = this.current();
    return d
      ? {
          year: d.year,
          month: 'month' in d && typeof d.month === 'number' ? d.month : 1,
          day: 'day' in d && typeof d.day === 'number' ? d.day : 1,
        }
      : null;
  });
  kind(): ValueKind {
    const mode = this.selectionMode();
    return mode === 'day' ? 'date' : mode;
  }
  allowed(d: DateSelection): boolean {
    if (this.selectionMode() === 'day')
      return (
        'day' in d &&
        'month' in d &&
        typeof d.day === 'number' &&
        typeof d.month === 'number' &&
        dateAllowed({ year: d.year, month: d.month, day: d.day }, this.constraints())
      );
    const first = {
      year: d.year,
      month: 'month' in d && typeof d.month === 'number' ? d.month : 1,
      day: 1,
    };
    const last =
      this.selectionMode() === 'year'
        ? { year: d.year, month: 12, day: 31 }
        : { ...first, day: daysInMonth(first.year, first.month) };
    const c = this.constraints();
    return (!c.min || compareDate(last, c.min) >= 0) && (!c.max || compareDate(first, c.max) <= 0);
  }
  chooseDate(date: CivilDate): void {
    const mode = this.selectionMode();
    this.pick(
      mode === 'year'
        ? { year: date.year }
        : mode === 'month'
          ? { year: date.year, month: date.month }
          : date,
    );
  }
}
