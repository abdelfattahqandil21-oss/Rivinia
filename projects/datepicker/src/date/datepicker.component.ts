import { ChangeDetectionStrategy, Component, forwardRef } from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import { DateControl, CalendarPanelComponent } from '@rivinia/datepicker/calendar';
import { PickerShellComponent } from '@rivinia/datepicker/primitives';
@Component({
  selector: 'rv-datepicker',
  imports: [PickerShellComponent, CalendarPanelComponent],
  templateUrl: './datepicker.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RiviniaDatepickerComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => RiviniaDatepickerComponent),
      multi: true,
    },
  ],
})
export class RiviniaDatepickerComponent<V = string> extends DateControl<V> {}
