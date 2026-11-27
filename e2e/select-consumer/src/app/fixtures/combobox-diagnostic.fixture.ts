import { Component, signal } from '@angular/core';
import { RiviniaComboboxComponent } from '@rivinia/select/combobox';
import type { RiviniaSelectOption } from '@rivinia/select';
import type { SelectValue } from '@rivinia/select/headless';

@Component({
  selector: 'e2e-combobox-diagnostic-fixture',
  standalone: true,
  imports: [RiviniaComboboxComponent],
  template: `
    <div class="fixture" data-testid="combobox-fixture">
      <h2>Editable single · diagnostic</h2>
      <p>
        Editable query, listbox popup, selected value projection and keyboard interaction.
        Floating-host acceptance remains gated.
      </p>
      <section class="fixture-section">
        <rv-combobox
          controlId="e2e-editable-city"
          label="Editable city"
          [options]="options"
          [keyOf]="keyOf"
          [value]="value()"
          (valueChange)="value.set($event)"
          [clearable]="true"
          clearLabel="Clear city"
          searchLabel="Search cities"
          (openedChange)="opened.set($event)"
          (panelError)="recordPanelError($event)"
        />
        <output class="debug" data-testid="combobox-value">{{ displayValue(value()) }}</output>
        <output class="debug" data-testid="combobox-opened">opened={{ opened() }}</output>
        <output class="debug" data-testid="combobox-errors">{{ panelErrors() }}</output>
      </section>
    </div>
  `,
})
export class ComboboxDiagnosticFixtureComponent {
  readonly options: readonly RiviniaSelectOption<string, string>[] = [
    { key: 'cairo', value: 'cairo', label: 'Cairo' },
    { key: 'alexandria', value: 'alexandria', label: 'Alexandria' },
    { key: 'giza', value: 'giza', label: 'Giza' },
  ];
  readonly keyOf = (value: string): string => value;
  readonly value = signal<SelectValue<string>>('giza');
  readonly opened = signal(false);
  readonly panelErrors = signal('');

  displayValue(value: SelectValue<string>): string {
    if (value === null) return '∅';
    if (typeof value === 'string') return value;
    return value.join(',');
  }

  recordPanelError(error: unknown): void {
    this.panelErrors.update((current) => `${current}${current ? ' | ' : ''}${String(error)}`);
  }
}
