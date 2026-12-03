import { ChangeDetectionStrategy, Component, forwardRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import { CalendarPanelComponent } from './calendar-panel.component';
import { DateControl } from './date-control';
@Component({
  selector: 'rv-calendar',
  imports: [CalendarPanelComponent, NgTemplateOutlet],
  templateUrl: './calendar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RiviniaCalendarComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => RiviniaCalendarComponent),
      multi: true,
    },
  ],
})
export class RiviniaCalendarComponent<V = string> extends DateControl<V> {
  selectInline(date: import('@rivinia/datepicker').CivilDate): void {
    if (!this.opened()) this.begin();
    this.chooseDate(date);
    this.markTouched();
  }
}
