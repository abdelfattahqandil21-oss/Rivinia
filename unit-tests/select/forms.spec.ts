// @vitest-environment jsdom
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormBuilder, FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';
import { afterEach, describe, expect, it } from 'vitest';
import { RiviniaListboxComponent } from '@rivinia/select/list';
import type { SelectValue } from '@rivinia/select/headless';

@Component({
  imports: [RiviniaListboxComponent, ReactiveFormsModule, FormsModule, FormField],
  template: `
    <rv-listbox
      controlId="reactive"
      label="Reactive"
      [options]="options"
      [keyOf]="keyOf"
      [formControl]="reactive"
    />
    <form [formGroup]="group">
      <rv-listbox
        controlId="builder"
        label="Builder"
        [options]="options"
        [keyOf]="keyOf"
        formControlName="city"
      />
    </form>
    <rv-listbox
      controlId="template"
      label="Template"
      [options]="options"
      [keyOf]="keyOf"
      [(ngModel)]="templateValue"
    />
    <rv-listbox
      controlId="signal"
      label="Signal"
      [options]="options"
      [keyOf]="keyOf"
      [formField]="signalForm.city"
    />
  `,
})
class FormsFixtureComponent {
  readonly options = [
    { key: 'a', value: 'a', label: 'Alpha' },
    { key: 'b', value: 'b', label: 'Beta' },
  ];
  readonly keyOf = (value: string) => value;
  readonly reactive = new FormControl<SelectValue<string>>('a');
  readonly group = new FormBuilder().group({ city: new FormControl<SelectValue<string>>('a') });
  templateValue: SelectValue<string> = 'a';
  readonly state = signal<{ city: SelectValue<string> }>({ city: 'a' });
  readonly signalForm = form(this.state);
}
function pick(root: unknown, id: string): void {
  if (!(root instanceof HTMLElement)) throw new Error('Missing fixture root');
  const list = root.querySelector(`#${id}-list`);
  const rows = list?.querySelectorAll<HTMLElement>('[role="option"]');
  if (!(list instanceof HTMLElement) || !rows?.[1]) throw new Error('Missing rendered listbox');
  list.focus();
  rows[1].click();
}
describe('packed Select Angular forms', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('round trips Reactive Forms, FormBuilder, ngModel and Signal Forms', async () => {
    const fixture = TestBed.createComponent(FormsFixtureComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    for (const id of ['reactive', 'builder', 'template', 'signal']) {
      pick(fixture.nativeElement, id);
      fixture.detectChanges();
      await fixture.whenStable();
    }
    const host = fixture.componentInstance;
    expect(host.reactive.value).toBe('b');
    expect(host.group.controls.city.value).toBe('b');
    expect(host.templateValue).toBe('b');
    expect(host.state().city).toBe('b');
    host.reactive.reset('a');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host.reactive.value).toBe('a');
    expect(host.reactive.pristine).toBe(true);
    host.reactive.disable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    pick(fixture.nativeElement, 'reactive');
    expect(host.reactive.value).toBe('a');
  });
});
