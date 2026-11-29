/** @vitest-environment jsdom */
import { Component, signal, type Type } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RiviniaSelectOption } from '@rivinia/select';
import type { SelectValue } from '@rivinia/select/headless';
import { RiviniaSelectComponent } from '@rivinia/select/ui';

vi.mock('@rivinia/core', async (importActual) => ({
  ...(await importActual<typeof import('@rivinia/core')>()),
  raiseManualPopover(): void {},
  registerDocumentOverlay: () => ({ dispose(): void {} }),
  connectFixedPosition: () => ({ requestUpdate(): void {}, dispose(): void {} }),
  observeElementVisibility: () => ({ dispose(): void {} }),
}));

interface RichValue {
  readonly code: string;
  readonly flag: string;
  readonly initials: string;
  readonly icon: string;
  readonly detail: string;
}

const EGYPT = {
  key: 'eg',
  value: {
    code: 'EG',
    flag: '🇪🇬',
    initials: 'EG',
    icon: '🌐',
    detail: 'Country · +20',
  },
  label: 'Egypt',
} satisfies RiviniaSelectOption<string, RichValue>;

const OPTIONS: readonly RiviniaSelectOption<string, RichValue>[] = [
  EGYPT,
  {
    key: 'sa',
    value: {
      code: 'SA',
      flag: '🇸🇦',
      initials: 'SA',
      icon: '📍',
      detail: 'Country · +966',
    },
    label: 'Saudi Arabia',
  },
  {
    key: 'oa',
    value: {
      code: 'OA',
      flag: '🇪🇬',
      initials: 'OA',
      icon: '👤',
      detail: 'Profile · Frontend engineer',
    },
    label: 'Omar Ali',
  },
];

@Component({
  imports: [RiviniaSelectComponent],
  template: `
    <ng-template #optionRow let-option>
      <span class="test-flag">{{ option.value.flag }}</span>
      <span class="test-avatar">{{ option.value.initials }}</span>
      <span class="test-icon">{{ option.value.icon }}</span>
      <span class="test-label">{{ option.label }}</span>
    </ng-template>

    <ng-template #selectedRow let-option>
      <span class="test-selected-flag">{{ option.value.flag }}</span>
      <span class="test-selected-avatar">{{ option.value.initials }}</span>
      <span class="test-selected-label">{{ option.label }}</span>
    </ng-template>

    <rv-select
      [options]="options"
      [keyOf]="keyOf"
      controlId="single-rich"
      label="Country or profile"
      placeholder="Choose a country or profile"
      [value]="value()"
      [searchMode]="searchMode()"
      (valueChange)="value.set($event)"
      appearance="filled"
      [labelMode]="labelMode()"
      [size]="size()"
      [optionTemplate]="optionRow"
      [selectedValueTemplate]="selectedRow"
    />
  `,
})
class SinglePresentationHost {
  readonly searchMode = signal<'none' | 'local'>('none');
  readonly labelMode = signal<'floating' | 'external' | 'stacked'>('floating');
  readonly size = signal<'medium' | 'small' | 'large'>('medium');
  readonly options = OPTIONS;
  readonly keyOf = (value: RichValue): string => value.code.toLowerCase();
  readonly value = signal<SelectValue<RichValue>>(EGYPT.value);
}

@Component({
  imports: [RiviniaSelectComponent],
  template: `
    <rv-select
      [options]="options"
      [keyOf]="keyOf"
      controlId="multiple-rich"
      label="Countries"
      placeholder="Choose countries"
      [value]="value()"
      (valueChange)="value.set($event)"
      mode="multiple"
      appearance="underline"
      labelMode="placeholder"
    />
  `,
})
class MultiplePresentationHost {
  readonly options = OPTIONS;
  readonly keyOf = (value: RichValue): string => value.code.toLowerCase();
  readonly value = signal<SelectValue<RichValue>>([EGYPT.value]);
}

async function createPresentationFixture<T>(component: Type<T>): Promise<ComponentFixture<T>> {
  TestBed.configureTestingModule({ imports: [component] });
  await TestBed.compileComponents();
  return TestBed.createComponent(component);
}

async function openSelect(fixture: {
  detectChanges(): void;
  whenStable(): Promise<void>;
  nativeElement: HTMLElement;
}): Promise<HTMLElement> {
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    getPropertyValue: (property: string) => (property === 'zoom' ? '1' : 'none'),
  } as unknown as CSSStyleDeclaration);

  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();

  const host = fixture.nativeElement;
  const trigger = host.querySelector<HTMLButtonElement>('.rv-select-trigger');
  if (trigger === null) throw new Error('Select trigger was not rendered');

  trigger.click();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return host;
}

describe('Select UI presentation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('renders rich option and selected-value templates without taking over option semantics', async () => {
    const fixture = await createPresentationFixture(SinglePresentationHost);
    const host = await openSelect(fixture);

    expect(host.querySelector('.rv-select-field')?.getAttribute('data-appearance')).toBe('filled');
    expect(host.querySelector('.rv-select-field')?.getAttribute('data-label-mode')).toBe(
      'floating',
    );
    expect(host.querySelector('.rv-select-label')?.textContent).toContain('Country or profile');

    expect(host.querySelectorAll('.rv-select-option')).toHaveLength(OPTIONS.length);
    expect(host.querySelectorAll('.test-flag')).toHaveLength(OPTIONS.length);
    expect(host.querySelectorAll('.test-avatar')).toHaveLength(OPTIONS.length);
    expect(host.querySelectorAll('.test-icon')).toHaveLength(OPTIONS.length);
    expect(host.querySelector('.test-selected-flag')?.textContent).toContain('🇪🇬');

    const selected = host.querySelector<HTMLElement>('.rv-select-option[aria-selected="true"]');
    expect(selected?.getAttribute('data-mode')).toBe('single');
    expect(selected?.getAttribute('aria-label')).toBe('Egypt');
    expect(selected?.querySelector('.rv-select-option-checkbox')).toBeNull();
  });

  it('keeps size and label placement independently configurable', async () => {
    const fixture = await createPresentationFixture(SinglePresentationHost);
    fixture.componentInstance.labelMode.set('external');
    fixture.componentInstance.size.set('small');
    fixture.detectChanges();
    await fixture.whenStable();
    const host: unknown = fixture.nativeElement;
    if (!(host instanceof HTMLElement)) throw new Error('Select host was not rendered');

    const field = host.querySelector('.rv-select-field');
    expect(field?.getAttribute('data-size')).toBe('small');
    expect(field?.querySelector('.rv-select-external-label')?.textContent).toContain('Country');

    fixture.componentInstance.labelMode.set('stacked');
    fixture.componentInstance.size.set('large');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(field?.getAttribute('data-size')).toBe('large');
    expect(field?.getAttribute('data-label-mode')).toBe('stacked');
    expect(field?.querySelector('.rv-select-label')?.textContent).toContain('Country');
  });

  it('keeps rich selected content in the closed searchable field', async () => {
    const fixture = await createPresentationFixture(SinglePresentationHost);
    fixture.componentInstance.searchMode.set('local');
    fixture.detectChanges();
    await fixture.whenStable();
    const host: unknown = fixture.nativeElement;
    if (!(host instanceof HTMLElement)) throw new Error('Select host was not rendered');
    const field = host.querySelector<HTMLInputElement>('input[role="combobox"]');
    expect(field?.value).toBe('Egypt');
    expect(host.querySelector('.test-selected-flag')?.textContent).toContain('🇪🇬');
  });

  it('uses independent checkbox indicators for multiple selection, not the single-select treatment', async () => {
    const fixture = await createPresentationFixture(MultiplePresentationHost);
    const host = await openSelect(fixture);

    const rows = [...host.querySelectorAll<HTMLElement>('.rv-select-option')];
    expect(rows).toHaveLength(OPTIONS.length);
    expect(rows.every((row) => row.getAttribute('data-mode') === 'multiple')).toBe(true);
    expect(rows.every((row) => row.querySelector('.rv-select-option-checkbox') !== null)).toBe(
      true,
    );
    expect(rows[0]?.getAttribute('aria-selected')).toBe('true');
    expect(rows[1]?.getAttribute('aria-selected')).toBe('false');
    expect(host.querySelector('.rv-select-field')?.getAttribute('data-appearance')).toBe(
      'underline',
    );
    expect(host.querySelector('.rv-select-field')?.getAttribute('data-label-mode')).toBe(
      'placeholder',
    );
  });
});
