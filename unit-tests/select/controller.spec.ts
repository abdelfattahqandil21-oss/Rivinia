import { describe, expect, it } from 'vitest';
import { RiviniaSelectController } from '../../projects/select/src/headless/select-controller';
import type { SelectValue } from '../../projects/select/src/headless/select-controller';
const cairo = { key: 'c', value: 'c', label: 'القاهرة' };
const giza = { key: 'g', value: 'g', label: 'Giza' };
const alex = { key: 'a', value: 'a', label: 'أَسْكَنْدَرِيَّة' };
function setup(
  mode: 'single' | 'multiple' = 'single',
  commitMode: 'immediate' | 'apply' = 'immediate',
) {
  const commits: SelectValue<string>[] = [];
  const control = new RiviniaSelectController<string>({
    mode,
    commitMode,
    keyOf: (value) => value,
    onCommit: (value) => commits.push(value),
  });
  control.setOptions([cairo, giza, alex]);
  control.setSearchMode('local');
  return { control, commits };
}
describe('Select controller', () => {
  it('reopens with independent query and retains the committed payload when missing', () => {
    const { control, commits } = setup();
    control.open();
    control.search('giza');
    expect(control.visibleOptions().map(({ key }) => key)).toEqual([giza.key]);
    expect(control.select('g')).toBe(true);
    control.close();
    control.open();
    expect(control.query()).toBe('');
    expect(control.activeKey()).toBe('g');
    control.setOptions([cairo]);
    expect(control.selected()[0]?.value).toBe('g');
    expect(commits).toEqual(['g']);
  });
  it('removes a retained selection independently of the visible collection and honors cancel', () => {
    const { control, commits } = setup('multiple', 'apply');
    control.writeValue(['g']);
    control.open();
    control.setOptions([cairo]);
    expect(control.remove('g')).toBe(true);
    expect(control.workingSelection()).toEqual([]);
    expect(control.selected().map(({ key }) => key)).toEqual(['g']);
    expect(commits).toEqual([]);
    control.close();
    expect(control.workingSelection().map(({ key }) => key)).toEqual(['g']);
  });
  it('does not commit navigation or stale filtered keys; normalizes Arabic', () => {
    const { control, commits } = setup();
    control.open();
    control.search('اسكندرية');
    expect(control.visibleOptions().map(({ key }) => key)).toEqual(['a']);
    expect(control.select('c')).toBe(false);
    control.move('last');
    expect(control.activeKey()).toBe('a');
    expect(commits).toEqual([]);
    control.setAvailability(true, false);
    expect(control.select('a')).toBe(false);
  });
  it('moves multiple eligible steps without committing', () => {
    const { control, commits } = setup();
    control.open();
    control.move('next', 2);
    expect(control.activeKey()).toBe('a');
    expect(commits).toEqual([]);
  });
  it('isolates independent controls and keeps single array-valued payloads intact', () => {
    const a = setup();
    const b = setup();
    a.control.open();
    a.control.select('c');
    expect(b.control.selected()).toEqual([]);
    const array = new RiviniaSelectController<readonly number[]>({
      mode: 'single',
      keyOf: (value) => value.join(','),
      onCommit: () => undefined,
    });
    array.writeValue([1, 2]);
    expect(array.selected()[0]?.value).toEqual([1, 2]);
  });
  it('keeps Apply draft separate and external writes authoritative', () => {
    const { control, commits } = setup('multiple', 'apply');
    control.writeValue(['c']);
    control.open();
    control.select('g');
    expect(control.selected().map(({ key }) => key)).toEqual(['c']);
    expect(control.isSelected('g')).toBe(true);
    control.close();
    expect(control.isSelected('g')).toBe(false);
    expect(commits).toEqual([]);
    control.open();
    control.select('g');
    control.apply();
    expect(commits).toEqual([['c', 'g']]);
    control.open();
    control.select('a');
    control.writeValue(['g']);
    control.close();
    expect(control.selected().map(({ key }) => key)).toEqual(['g']);
  });
});
