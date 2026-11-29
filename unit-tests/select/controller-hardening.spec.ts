import { describe, expect, it } from 'vitest';
import { RiviniaSelectController } from '../../projects/select/src/headless/select-controller';
import type { SelectValue } from '../../projects/select/src/headless/select-controller';

const rows = ['alpha', 'beta', 'gamma'].map((value) => ({ key: value, value, label: value }));
function setup(mode: 'single' | 'multiple', commitMode: 'immediate' | 'apply') {
  const commits: SelectValue<string>[] = [];
  const queries: string[] = [];
  const control = new RiviniaSelectController<string>({
    mode,
    commitMode,
    keyOf: (value) => value,
    onCommit: (value) => {
      commits.push(value);
    },
    onQuery: (query) => {
      queries.push(query);
    },
  });
  control.setOptions(rows);
  control.setSearchMode('local');
  return { control, commits, queries };
}

describe('Controller transaction hardening', () => {
  it('CTRL-H01: preserves order and emits exactly one value event per changed immediate action', () => {
    const { control, commits } = setup('multiple', 'immediate');
    control.open();
    expect(control.select('beta')).toBe(true);
    expect(control.select('alpha')).toBe(true);
    expect(control.select('beta')).toBe(true);
    expect(control.select('beta')).toBe(true);
    expect(control.remove('missing')).toBe(false);
    expect(control.clear()).toBe(true);
    expect(control.clear()).toBe(false);
    expect(commits).toEqual([['beta'], ['beta', 'alpha'], ['alpha'], ['alpha', 'beta'], []]);
    control.dispose();
  });

  it('CTRL-H02: cancels 500 independent draft sessions without emitting a value event', () => {
    const { control, commits } = setup('multiple', 'apply');
    control.writeValue(['alpha']);
    for (let index = 0; index < 500; index++) {
      control.open();
      expect(control.select('beta')).toBe(true);
      expect(control.remove('alpha')).toBe(true);
      expect(control.selected().map(({ value }) => value)).toEqual(['alpha']);
      expect(control.workingSelection().map(({ value }) => value)).toEqual(['beta']);
      control.close();
      expect(control.workingSelection().map(({ value }) => value)).toEqual(['alpha']);
    }
    expect(commits).toEqual([]);
    control.dispose();
  });

  it('CTRL-H03: applies a changed draft once and suppresses an unchanged draft', () => {
    const { control, commits } = setup('multiple', 'apply');
    control.writeValue(['alpha']);
    control.open();
    control.select('beta');
    control.select('beta');
    expect(control.apply()).toBe(false);
    expect(control.opened()).toBe(false);
    control.open();
    control.select('gamma');
    expect(control.apply()).toBe(true);
    expect(control.apply()).toBe(false);
    expect(commits).toEqual([['alpha', 'gamma']]);
    control.dispose();
  });

  it('CTRL-H04: cancels drafts on disabled and readonly transitions, without reverting external writes', () => {
    const { control, commits } = setup('multiple', 'apply');
    control.writeValue(['alpha']);
    for (const [disabled, readonly] of [
      [true, false],
      [false, true],
    ] as const) {
      control.open();
      control.select('beta');
      control.writeValue(['gamma']);
      control.select('alpha');
      control.setAvailability(disabled, readonly);
      expect(control.opened()).toBe(false);
      expect(control.selected().map(({ value }) => value)).toEqual(['gamma']);
      expect(control.clear()).toBe(false);
      control.open();
      expect(control.opened()).toBe(false);
      control.setAvailability(false, false);
      expect(control.opened()).toBe(false);
    }
    expect(commits).toEqual([]);
    control.dispose();
  });

  it('CTRL-H05: blocks stale visible options while external search awaits results', () => {
    const { control, commits, queries } = setup('single', 'immediate');
    control.setSearchMode('external');
    control.writeValue('alpha');
    control.open();
    control.search('beta');
    control.search('beta');
    expect(control.visibleOptions()).toEqual([]);
    expect(control.select('alpha')).toBe(false);
    control.setOptions([{ key: 'beta', value: 'beta', label: 'Server label' }]);
    expect(control.visibleOptions().map(({ key }) => key)).toEqual(['beta']);
    expect(control.select('beta')).toBe(true);
    expect(control.select('beta')).toBe(false);
    control.close();
    control.open();
    expect(control.query()).toBe('');
    expect(queries).toEqual(['beta']);
    expect(commits).toEqual(['beta']);
    control.dispose();
  });

  it('CTRL-H06: rejects invalid payload/key updates without mutating committed state', () => {
    const { control, commits } = setup('multiple', 'immediate');
    control.writeValue(['alpha']);
    const before = control.options();
    expect(() => {
      control.setOptions([{ key: 'wrong', value: 'beta', label: 'Beta' }]);
    }).toThrow(/key/);
    expect(() => {
      control.writeValue(['alpha', 'alpha']);
    }).toThrow(/duplicate/i);
    expect(control.options()).toBe(before);
    expect(control.selected().map(({ value }) => value)).toEqual(['alpha']);
    expect(commits).toEqual([]);
    control.dispose();
  });
});
