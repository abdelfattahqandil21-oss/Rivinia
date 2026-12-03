import { Component, computed, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';
import {
  RiviniaDatepickerComponent,
  RiviniaTimepickerComponent,
  RiviniaDateTimePickerComponent,
  RiviniaDateRangePickerComponent,
  RiviniaCalendarComponent,
} from '@rivinia/datepicker/ui';
import type { PickerValidationIssue } from '@rivinia/datepicker/primitives';
import { instantAdapter, wallTime } from '@rivinia/datepicker';
import type { CivilDate, DateRange } from '@rivinia/datepicker';
import { RiviniaModalComponent } from '@rivinia/modal/ui';
@Component({
  selector: 'datepicker-consumer',
  imports: [
    JsonPipe,
    FormsModule,
    ReactiveFormsModule,
    FormField,
    RiviniaDatepickerComponent,
    RiviniaTimepickerComponent,
    RiviniaDateTimePickerComponent,
    RiviniaDateRangePickerComponent,
    RiviniaCalendarComponent,
    RiviniaModalComponent,
  ],
  templateUrl: './consumer.html',
  styleUrl: './consumer.css',
})
export class DatepickerConsumer {
  readonly booking = signal(false);
  readonly earliest = signal('10:20:00');
  readonly bookingValidation = (value: string): PickerValidationIssue | null =>
    this.booking() && value < this.earliest()
      ? { code: 'past-time', message: 'Choose a later departure' }
      : null;
  readonly fixed = Date.UTC(2026, 11, 3, 12);
  readonly date = signal<string | null>('2026-12-03');
  readonly custom = signal<string | null>('20261203');
  readonly month = signal<string | null>('2026-12');
  readonly year = signal<string | null>('2026');
  readonly time = signal<string | null>('10:15:00');
  readonly datetime = signal<string | null>('2026-12-03T10:15:00');
  readonly range = signal<DateRange<string> | null>({ start: '2026-12-01', end: '2026-12-03' });
  readonly calendar = signal<string | null>('2026-12-03');
  readonly zoned = signal<number | null>(this.fixed);
  readonly zoneAdapter = instantAdapter('Africa/Cairo');
  readonly reactive = new FormControl<string | null>('2026-12-03');
  templateValue: string | null = '2026-12-03';
  readonly state = signal<{ date: string | null }>({ date: '2026-12-03' });
  readonly signalForm = form(this.state);
  readonly modal = signal(false);
  readonly modalDate = signal<string | null>(null);
  readonly rtl = signal(false);
  readonly digits = signal('latn');
  readonly disabled = signal(false);
  readonly dark = signal(false);
  readonly cleared = signal(0);
  readonly presentation = signal<'wheel' | 'numeric' | 'grid'>('wheel');
  readonly preventPast = signal(false);
  readonly constraints = computed(() => ({
    min: this.preventPast()
      ? wallTime('Africa/Cairo', this.fixed).date
      : { year: 2026, month: 1, day: 1 },
    max: { year: 2027, month: 12, day: 31 },
    disabled: (d: CivilDate) => d.day === 13,
  }));
  readonly presets = [
    {
      label: 'First week',
      value: { start: { year: 2026, month: 12, day: 1 }, end: { year: 2026, month: 12, day: 7 } },
    },
  ];
}
