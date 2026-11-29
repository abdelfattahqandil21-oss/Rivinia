import { Component, signal } from '@angular/core';
import { RiviniaSelectComponent } from '@rivinia/select/ui';
import type { RiviniaSelectOption } from '@rivinia/select';
import type { SelectValue } from '@rivinia/select/headless';

@Component({
  selector: 'e2e-select-diagnostic-fixture',
  standalone: true,
  imports: [RiviniaSelectComponent],
  template: `
    <div class="fixture" data-testid="floating-fixture">
      <h2>Floating Select · diagnostic only</h2>
      <p>
        This route exercises the current floating implementation. It is not a release acceptance
        gate while the Select overlay requirements remain blocked.
      </p>
      <section class="fixture-section">
        <rv-select
          controlId="e2e-floating-city"
          label="City"
          [options]="options"
          [keyOf]="keyOf"
          [value]="value()"
          (valueChange)="value.set($event)"
          (selectionChange)="recordCommit()"
          searchMode="local"
          searchLabel="Search cities"
          [clearable]="true"
          clearLabel="Clear city"
          (openedChange)="opened.set($event)"
          (panelError)="recordPanelError($event)"
        />
        <output class="debug" data-testid="floating-value">{{ displayValue(value()) }}</output>
        <output class="debug" data-testid="floating-commits">commits={{ commits() }}</output>
        <output class="debug" data-testid="floating-opened">opened={{ opened() }}</output>
        <output class="debug" data-testid="floating-errors">{{ panelErrors() }}</output>
        <button type="button" data-testid="floating-outside">Outside focus target</button>
        <div class="outside-surface" data-testid="floating-outside-surface">
          Non-focusable outside surface
        </div>
      </section>
      <section class="fixture-section" data-testid="floating-multi">
        <rv-select
          controlId="e2e-floating-cities"
          label="Cities"
          mode="multiple"
          optionIndicator="checkmark"
          searchMode="local"
          searchLabel="Search cities"
          [options]="options"
          [keyOf]="keyOf"
          [(value)]="multiple"
          [clearable]="true"
        />
        <output data-testid="floating-multi-value">{{ displayValue(multiple()) }}</output>
      </section>
    </div>
  `,
})
export class SelectDiagnosticFixtureComponent {
  readonly options: readonly RiviniaSelectOption<string, string>[] = [
    { key: 'cairo', value: 'cairo', label: 'Cairo' },
    { key: 'alexandria', value: 'alexandria', label: 'Alexandria' },
    { key: 'giza', value: 'giza', label: 'Giza' },
  ];
  readonly keyOf = (value: string): string => value;
  readonly value = signal<SelectValue<string>>('giza');
  readonly multiple = signal<SelectValue<string>>(['cairo', 'giza']);
  readonly commits = signal(0);
  readonly opened = signal(false);
  readonly panelErrors = signal('');

  displayValue(value: SelectValue<string>): string {
    if (value === null) return '∅';
    if (typeof value === 'string') return value;
    return value.join(',');
  }

  recordCommit(): void {
    this.commits.update((count) => count + 1);
  }

  recordPanelError(error: unknown): void {
    this.panelErrors.update((current) => `${current}${current ? ' | ' : ''}${String(error)}`);
  }
}
