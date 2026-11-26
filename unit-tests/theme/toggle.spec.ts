// @vitest-environment jsdom
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { RiviniaThemeToggleComponent } from '../../projects/theme/src/toggle/public-api';
import type { ThemeMode } from '../../projects/theme/src/headless/public-api';

@Component({
  imports: [RiviniaThemeToggleComponent],
  template: `<rv-theme-toggle
    presentation="single"
    [managed]="managed()"
    [current]="current()"
    (modeChange)="requested.set($event)"
  />`,
})
class ToggleFixtureComponent {
  readonly managed = signal(true);
  readonly current = signal<ThemeMode>('light');
  readonly requested = signal<ThemeMode | null>(null);
}

function buttonOf(element: unknown): HTMLButtonElement {
  if (!(element instanceof HTMLElement)) throw new Error('Missing host.');
  const button = element.querySelector('button');
  if (button === null) throw new Error('Missing toggle button.');
  return button;
}

describe('theme toggle ownership', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });
  it('disables managed activation without a controller', () => {
    const fixture = TestBed.createComponent(ToggleFixtureComponent);
    fixture.detectChanges();
    const button = buttonOf(fixture.nativeElement);
    expect(button.disabled).toBe(true);
    button.click();
    expect(fixture.componentInstance.requested()).toBeNull();
  });
  it('emits a presentational request without mutating consumer state', () => {
    const fixture = TestBed.createComponent(ToggleFixtureComponent);
    fixture.componentInstance.managed.set(false);
    fixture.detectChanges();
    const button = buttonOf(fixture.nativeElement);
    expect(button.disabled).toBe(false);
    button.click();
    expect(fixture.componentInstance.requested()).toBe('dark');
    expect(fixture.componentInstance.current()).toBe('light');
  });
});
