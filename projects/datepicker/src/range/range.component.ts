import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import {
  formatCivil,
  parseCivil,
  rangeAllowed,
  rangeDays,
  selectRangeEndpoint,
} from '@rivinia/datepicker';
import type { CivilDate, DateConstraints, DateRange } from '@rivinia/datepicker';
import { CalendarPanelComponent } from '@rivinia/datepicker/calendar';
import type { CommitMode } from '@rivinia/datepicker/primitives';
import { PickerBase, PickerShellComponent } from '@rivinia/datepicker/primitives';
export interface RangePreset {
  readonly label: string;
  readonly value: DateRange<CivilDate>;
}
@Component({
  selector: 'rv-date-range-picker',
  imports: [PickerShellComponent, CalendarPanelComponent],
  templateUrl: './range.component.html',
  styleUrl: './range.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RiviniaDateRangePickerComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => RiviniaDateRangePickerComponent),
      multi: true,
    },
  ],
})
export class RiviniaDateRangePickerComponent<V = DateRange<string>> extends PickerBase<
  DateRange<CivilDate>,
  V
> {
  override readonly commitMode = input<CommitMode>('apply');
  readonly constraints = input<DateConstraints>({});
  readonly minSpan = input(1);
  readonly maxSpan = input(3660);
  readonly allowOpenEnded = input(false);
  readonly allowDisabledInside = input(false);
  readonly calendars = input<1 | 2>(1);
  readonly presets = input<readonly RangePreset[]>([]);
  readonly firstDayOfWeek = input<number | null>(null);
  readonly rangePreview = input(true);
  readonly hover = signal<CivilDate | null>(null);
  readonly anchor = signal<CivilDate | null>(null);
  readonly currentRange = computed(() => this.current() ?? { start: null, end: null });
  readonly days = computed(() => {
    const { start, end } = this.currentRange();
    return start && end ? rangeDays(start, end) : null;
  });

  override begin(): void {
    super.begin();
    this.anchor.set(this.committedCivil()?.start ?? this.today().date);
    this.hover.set(null);
  }
  displayPattern(): string {
    return this.format() || 'yyyy-MM-dd';
  }
  protected parseText(text: string): DateRange<CivilDate> | null {
    const parts = text.split(' – ');
    if (parts.length !== 2) return null;
    const pattern = this.inputFormat() || this.format() || 'yyyy-MM-dd';
    const a = parts[0]?.trim() ?? '',
      b = parts[1]?.trim() ?? '';
    const start = a ? parseCivil('date', a, pattern) : null,
      end = b ? parseCivil('date', b, pattern) : null;
    if ((a && !start) || (b && !end)) return null;
    return { start, end };
  }
  protected formatText(v: DateRange<CivilDate>): string {
    const f = (d: CivilDate | null) =>
      d ? formatCivil('date', d, this.format() || 'yyyy-MM-dd') : '';
    return `${f(v.start)} – ${f(v.end)}`;
  }
  protected decodeDefault(value: V): DateRange<CivilDate> | null {
    if (typeof value !== 'object' || value === null || !('start' in value) || !('end' in value))
      return null;
    const { start, end } = value;
    const pattern = this.valueFormat() || 'yyyy-MM-dd';
    if ((start !== null && typeof start !== 'string') || (end !== null && typeof end !== 'string'))
      return null;
    const a = typeof start === 'string' ? parseCivil('date', start, pattern) : null,
      b = typeof end === 'string' ? parseCivil('date', end, pattern) : null;
    if ((start !== null && !a) || (end !== null && !b)) return null;
    return { start: a, end: b };
  }
  protected encodeDefault(v: DateRange<CivilDate>): V {
    const f = (d: CivilDate | null) =>
      d ? formatCivil('date', d, this.valueFormat() || 'yyyy-MM-dd') : null;
    return { start: f(v.start), end: f(v.end) } as V;
  }
  allowed(v: DateRange<CivilDate>): boolean {
    return rangeAllowed(
      v,
      this.constraints(),
      this.minSpan(),
      this.maxSpan(),
      this.allowOpenEnded(),
      this.allowDisabledInside(),
    );
  }
  chooseDate(date: CivilDate): void {
    const next = selectRangeEndpoint(this.currentRange(), date);
    this.pick(next, next.end !== null);
  }
  choosePreset(p: RangePreset): void {
    this.pick(p.value);
  }
}
