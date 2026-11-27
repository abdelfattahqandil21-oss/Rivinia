import { Component, signal } from '@angular/core';
import { RiviniaListboxComponent } from '@rivinia/select/list';
import type { RiviniaSelectOption } from '@rivinia/select';
import type { SelectValue } from '@rivinia/select/headless';

@Component({
  selector: 'e2e-listbox-fixture',
  standalone: true,
  imports: [RiviniaListboxComponent],
  template: `
    <div class="fixture" data-testid="listbox-fixture" [attr.dir]="direction()">
      <h2>Inline Listbox · consumer fixture</h2>
      <p>
        Inline single and multiple selection, local filtering, stable value ownership and keyboard
        interaction.
      </p>
      <div class="fixture-grid">
        <section class="fixture-section" data-testid="single-section">
          <h3>Single selection</h3>
          <rv-listbox
            controlId="e2e-single-city"
            label="Single city"
            [options]="options()"
            [keyOf]="keyOf"
            [value]="singleValue()"
            (valueChange)="singleValue.set($event)"
            (selectionChange)="recordSingleCommit()"
            searchMode="local"
            searchLabel="Search single cities"
            [clearable]="true"
            clearLabel="Clear single city"
            noResultsLabel="No matching cities"
            emptyLabel="No cities"
          />
          <div class="debug">
            <output data-testid="single-value">value={{ displayValue(singleValue()) }}</output>
            <output data-testid="single-commits">commits={{ singleCommits() }}</output>
          </div>
          <button type="button" data-testid="set-external" (click)="setExternalValue()">
            Set value externally to Alexandria
          </button>
          <button type="button" data-testid="toggle-disabled" (click)="toggleSingleDisabled()">
            {{ singleDisabled() ? 'Enable' : 'Disable' }} single control
          </button>
        </section>

        <section class="fixture-section" data-testid="multiple-section">
          <h3>Multiple selection</h3>
          <rv-listbox
            controlId="e2e-multiple-city"
            label="Multiple cities"
            [options]="options()"
            [keyOf]="keyOf"
            [value]="multipleValue()"
            (valueChange)="multipleValue.set($event)"
            (selectionChange)="recordMultipleCommit()"
            mode="multiple"
            [clearable]="true"
            clearLabel="Clear multiple cities"
          />
          <div class="debug">
            <output data-testid="multiple-value">value={{ displayValue(multipleValue()) }}</output>
            <output data-testid="multiple-commits">commits={{ multipleCommits() }}</output>
          </div>
        </section>
      </div>

      <div class="fixture-section">
        <h3>Browser controls</h3>
        <div class="fixture-grid">
          <button type="button" data-testid="outside">Outside focus target</button>
          <button type="button" data-testid="toggle-direction" (click)="toggleDirection()">
            Switch direction ({{ direction() }})
          </button>
        </div>
        <output data-testid="direction">direction={{ direction() }}</output>
      </div>
    </div>
  `,
})
export class ListboxFixtureComponent {
  readonly options = signal<readonly RiviniaSelectOption<string, string>[]>([
    { key: 'cairo', value: 'cairo', label: 'Cairo' },
    { key: 'alexandria', value: 'alexandria', label: 'أَسْكَنْدَرِيَّة' },
    { key: 'giza', value: 'giza', label: 'Giza' },
    { key: 'disabled', value: 'disabled', label: 'Disabled city', disabled: true },
  ]);
  readonly keyOf = (value: string): string => value;
  readonly singleValue = signal<SelectValue<string>>(null);
  readonly multipleValue = signal<SelectValue<string>>([]);
  readonly singleCommits = signal(0);
  readonly multipleCommits = signal(0);
  readonly singleDisabled = signal(false);
  readonly direction = signal<'ltr' | 'rtl'>('ltr');

  recordSingleCommit(): void {
    this.singleCommits.update((count) => count + 1);
  }

  recordMultipleCommit(): void {
    this.multipleCommits.update((count) => count + 1);
  }

  setExternalValue(): void {
    this.singleValue.set('alexandria');
  }

  toggleSingleDisabled(): void {
    this.singleDisabled.update((value) => !value);
  }

  toggleDirection(): void {
    this.direction.update((value) => (value === 'ltr' ? 'rtl' : 'ltr'));
  }

  displayValue(value: SelectValue<string>): string {
    if (value === null) return '∅';
    if (typeof value === 'string') return value;
    return value.join(',');
  }
}
