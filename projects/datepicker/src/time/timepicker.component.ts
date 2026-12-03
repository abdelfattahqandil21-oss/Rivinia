import { ChangeDetectionStrategy, Component, computed, forwardRef, input } from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import { timeAllowed } from '@rivinia/datepicker';
import type { CivilTime, TimeConstraints } from '@rivinia/datepicker';
import type { CommitMode } from '@rivinia/datepicker/primitives';
import { CivilPicker, PickerShellComponent } from '@rivinia/datepicker/primitives';
import { TimePanelComponent } from './time-panel.component';
import type { HourCycle, TimePresentation } from './time-panel.component';
@Component({
  selector: 'rv-timepicker',
  imports: [PickerShellComponent, TimePanelComponent],
  templateUrl: './timepicker.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RiviniaTimepickerComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => RiviniaTimepickerComponent),
      multi: true,
    },
  ],
})
export class RiviniaTimepickerComponent<V = string> extends CivilPicker<CivilTime, V> {
  override readonly commitMode = input<CommitMode>('apply');
  readonly loopWheel = input(true);
  readonly presentation = input<TimePresentation>('wheel');
  readonly hourCycle = input<HourCycle>('24');
  readonly showSeconds = input(false);
  readonly constraints = input<TimeConstraints>({});
  readonly panelTime = computed(() => this.current() ?? { hour: 0, minute: 0, second: 0 });

  kind(): 'time' {
    return 'time';
  }
  override displayPattern(): string {
    return (
      this.format() ||
      (this.hourCycle() === '12'
        ? this.showSeconds()
          ? 'hh:mm:ss a'
          : 'hh:mm a'
        : this.showSeconds()
          ? 'HH:mm:ss'
          : 'HH:mm')
    );
  }
  allowed(t: CivilTime): boolean {
    return timeAllowed(t, this.constraints());
  }
  chooseTime(t: CivilTime): void {
    this.pick(t, false);
    if (this.commitMode() === 'immediate' && this.allowed(t)) this.pick(t, true);
  }
}
