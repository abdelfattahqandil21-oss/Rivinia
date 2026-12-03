import { ChangeDetectionStrategy, Component, computed, forwardRef, input } from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import { dateAllowed, timeAllowed, resolveWallTime } from '@rivinia/datepicker';
import type {
  CivilDate,
  CivilTime,
  CivilDateTime,
  DateConstraints,
  TimeConstraints,
  Disambiguation,
} from '@rivinia/datepicker';
import { CalendarPanelComponent } from '@rivinia/datepicker/calendar';
import type { CommitMode } from '@rivinia/datepicker/primitives';
import { CivilPicker, PickerShellComponent } from '@rivinia/datepicker/primitives';
import { TimePanelComponent } from '@rivinia/datepicker/time';
import type { HourCycle, TimePresentation } from '@rivinia/datepicker/time';
@Component({
  selector: 'rv-datetimepicker',
  imports: [PickerShellComponent, CalendarPanelComponent, TimePanelComponent],
  templateUrl: './datetimepicker.component.html',
  styleUrl: './datetimepicker.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RiviniaDateTimePickerComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => RiviniaDateTimePickerComponent),
      multi: true,
    },
  ],
})
export class RiviniaDateTimePickerComponent<V = string> extends CivilPicker<CivilDateTime, V> {
  readonly dateConstraints = input<DateConstraints>({});
  readonly timeConstraints = input<TimeConstraints>({});
  readonly firstDayOfWeek = input<number | null>(null);
  readonly showSeconds = input(false);
  readonly hourCycle = input<HourCycle>('24');
  override readonly commitMode = input<CommitMode>('apply');
  readonly loopWheel = input(true);
  readonly presentation = input<TimePresentation>('wheel');
  readonly layout = input<'side-by-side' | 'stacked'>('side-by-side');
  readonly validateZone = input(false);
  readonly disambiguation = input<Disambiguation>('reject');
  readonly panelValue = computed(
    () => this.current() ?? { date: this.today().date, time: { hour: 0, minute: 0, second: 0 } },
  );

  kind(): 'datetime' {
    return 'datetime';
  }
  override displayPattern(): string {
    return (
      this.format() ||
      `yyyy-MM-dd ${this.hourCycle() === '12' ? 'hh' : 'HH'}:mm${this.showSeconds() ? ':ss' : ''}${this.hourCycle() === '12' ? ' a' : ''}`
    );
  }
  allowed(v: CivilDateTime): boolean {
    if (
      !dateAllowed(v.date, this.dateConstraints()) ||
      !timeAllowed(v.time, this.timeConstraints())
    )
      return false;
    if (this.validateZone()) {
      try {
        resolveWallTime(v, this.timeZone(), this.disambiguation());
      } catch {
        return false;
      }
    }
    return true;
  }
  chooseDate(date: CivilDate): void {
    this.pick({ ...this.panelValue(), date }, false);
    if (this.commitMode() === 'immediate' && this.allowed(this.panelValue()))
      this.pick(this.panelValue());
  }
  chooseTime(time: CivilTime): void {
    this.pick({ ...this.panelValue(), time }, false);
    if (this.commitMode() === 'immediate' && this.allowed(this.panelValue()))
      this.pick(this.panelValue());
  }
}
