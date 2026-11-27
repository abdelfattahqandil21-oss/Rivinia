import { Component, signal } from '@angular/core';
import { FormBuilder, FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';
import { RiviniaListboxComponent } from '@rivinia/select/list';
import type { RiviniaSelectOption } from '@rivinia/select';
import type { SelectValue } from '@rivinia/select/headless';

@Component({
  selector: 'e2e-forms-fixture',
  standalone: true,
  imports: [RiviniaListboxComponent, ReactiveFormsModule, FormsModule, FormField],
  template: `
    <div class="fixture" data-testid="forms-fixture">
      <h2>Angular Forms · consumer fixture</h2>
      <p>
        Same public Listbox entry point connected to Reactive, FormBuilder, ngModel and Signal
        Forms.
      </p>
      <div class="fixture-grid">
        <section class="fixture-section">
          <h3>Reactive FormControl</h3>
          <rv-listbox
            controlId="e2e-reactive"
            label="Reactive city"
            [options]="options"
            [keyOf]="keyOf"
            [formControl]="reactive"
          />
          <output class="debug" data-testid="reactive-value">{{ reactive.value }}</output>
        </section>

        <section class="fixture-section">
          <h3>Reactive FormBuilder</h3>
          <form [formGroup]="group">
            <rv-listbox
              controlId="e2e-builder"
              label="Builder city"
              [options]="options"
              [keyOf]="keyOf"
              formControlName="city"
            />
          </form>
          <output class="debug" data-testid="builder-value">{{ group.controls.city.value }}</output>
        </section>

        <section class="fixture-section">
          <h3>Template-driven ngModel</h3>
          <rv-listbox
            controlId="e2e-template"
            label="Template city"
            [options]="options"
            [keyOf]="keyOf"
            [(ngModel)]="templateValue"
          />
          <output class="debug" data-testid="template-value">{{ templateValue }}</output>
        </section>

        <section class="fixture-section">
          <h3>Signal Forms</h3>
          <rv-listbox
            controlId="e2e-signal"
            label="Signal city"
            [options]="options"
            [keyOf]="keyOf"
            [formField]="signalForm.city"
          />
          <output class="debug" data-testid="signal-value">{{ state().city }}</output>
        </section>
      </div>
      <button type="button" data-testid="reset-reactive" (click)="reactive.reset('alpha')">
        Reset Reactive to Alpha
      </button>
    </div>
  `,
})
export class FormsFixtureComponent {
  readonly options: readonly RiviniaSelectOption<string, string>[] = [
    { key: 'alpha', value: 'alpha', label: 'Alpha' },
    { key: 'beta', value: 'beta', label: 'Beta' },
  ];
  readonly keyOf = (value: string): string => value;
  readonly reactive = new FormControl<SelectValue<string>>('alpha');
  readonly group = new FormBuilder().group({
    city: new FormControl<SelectValue<string>>('alpha'),
  });
  templateValue: SelectValue<string> = 'alpha';
  readonly state = signal<{ city: SelectValue<string> }>({ city: 'alpha' });
  readonly signalForm = form(this.state);
}
