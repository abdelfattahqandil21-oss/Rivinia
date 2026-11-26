// @vitest-environment jsdom
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import {
  RiviniaLanguageToggleComponent,
  RiviniaLanguageTriggerDirective,
} from '../../projects/i18n/src/ui/public-api';

@Component({
  imports: [RiviniaLanguageToggleComponent, RiviniaLanguageTriggerDirective],
  template: `<rv-language-toggle
    [languages]="languages"
    [current]="current()"
    [disabled]="disabled()"
    (languageChange)="selected.set($event)"
  >
    <ng-template rvLanguageTrigger let-language>{{ language.displayName }}</ng-template>
  </rv-language-toggle>`,
})
class ToggleFixtureComponent {
  readonly languages = [
    { id: 'en', displayName: 'English', dir: 'ltr' },
    { id: 'ar', displayName: 'العربية', dir: 'rtl' },
  ] as const;
  readonly current = signal<'ar' | 'en'>('en');
  readonly disabled = signal(false);
  readonly selected = signal<string | null>(null);
}

function buttonOf(element: unknown): HTMLButtonElement {
  if (!(element instanceof HTMLElement)) throw new Error('Missing host.');
  const button = element.querySelector('button');
  if (button === null) throw new Error('Missing toggle button.');
  return button;
}

describe('language toggle Angular integration', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });
  it('projects the destination and emits without mutating controlled state', () => {
    const fixture = TestBed.createComponent(ToggleFixtureComponent);
    fixture.detectChanges();
    const button = buttonOf(fixture.nativeElement);
    expect(button.textContent.trim()).toBe('العربية');
    expect(button.lang).toBe('ar');
    expect(button.dir).toBe('rtl');
    button.click();
    expect(fixture.componentInstance.selected()).toBe('ar');
    expect(fixture.componentInstance.current()).toBe('en');
  });
  it('blocks explicit disabled activation', () => {
    const fixture = TestBed.createComponent(ToggleFixtureComponent);
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    const button = buttonOf(fixture.nativeElement);
    expect(button.disabled).toBe(true);
    button.click();
    expect(fixture.componentInstance.selected()).toBeNull();
  });
});
