import { computed } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { RiviniaSelection } from '../../projects/select/src/lib/selection-engine';

const alpha = { key: 'a', value: { title: 'Alpha' }, label: 'Alpha' };
const beta = { key: 'b', value: { title: 'Beta' }, label: 'Beta' };

describe('RiviniaSelection', () => {
  it('replaces single selection, suppresses same-key commits and clears once', () => {
    const engine = new RiviniaSelection<string, typeof alpha.value>('single', 'supplied');
    engine.replaceOptions([alpha, beta]);
    expect(engine.commit('a')).toBe(true);
    expect(engine.commit('a')).toBe(false);
    expect(engine.commit('b')).toBe(true);
    expect(engine.snapshot().selected).toEqual([beta]);
    expect(engine.clear()).toBe(true);
    expect(engine.clear()).toBe(false);
    expect(engine.snapshot().options).toHaveLength(2);
  });

  it('toggles multiple choices in commit order and appends reselected choices', () => {
    const engine = new RiviniaSelection<string, typeof alpha.value>('multiple', 'supplied');
    engine.replaceOptions([alpha, beta]);
    engine.commit('b');
    engine.commit('a');
    engine.commit('b');
    engine.commit('b');
    expect(engine.snapshot().selected).toEqual([alpha, beta]);
  });

  it('keeps numeric and string keys distinct and permits array-valued payloads', () => {
    const engine = new RiviniaSelection<number | string, readonly number[]>('multiple', 'supplied');
    engine.synchronize([
      { key: 1, value: [2, 3] },
      { key: '1', value: [2, 3] },
    ]);
    expect(engine.snapshot().selected.map(({ key, value }) => [key, value])).toEqual([
      [1, [2, 3]],
      ['1', [2, 3]],
    ]);
  });

  it('rejects duplicate keys, invalid keys and invalid single writes atomically', () => {
    const engine = new RiviniaSelection<string | number, typeof alpha.value>('single', 'supplied');
    engine.replaceOptions([alpha]);
    engine.commit('a');
    const before = engine.snapshot();
    expect(() => {
      engine.replaceOptions([beta, { ...alpha, key: 'b' }]);
    }).toThrow(/duplicate/i);
    expect(() => {
      engine.replaceOptions([{ ...beta, key: Infinity }]);
    }).toThrow(/finite/);
    expect(() => {
      engine.synchronize([alpha, beta]);
    }).toThrow(/at most one/);
    expect(() => {
      engine.synchronize([{ ...alpha, key: NaN }]);
    }).toThrow(/finite/);
    expect(engine.snapshot()).toBe(before);
  });

  it('rejects repeated selection identities and duplicate projected registration', () => {
    const engine = new RiviniaSelection<string, typeof alpha.value>('multiple', 'projected');
    const registration = engine.registerOption(alpha);
    const before = engine.snapshot();
    expect(() => {
      engine.synchronize([alpha, { ...beta, key: 'a' }]);
    }).toThrow(/duplicate/i);
    expect(() => engine.registerOption({ ...beta, key: 'a' })).toThrow(/duplicate/i);
    expect(engine.snapshot()).toBe(before);
    expect(registration.disposed).toBe(false);
  });

  it('preserves committed payload and last label through absence and reconciles returning labels', () => {
    const engine = new RiviniaSelection<string, typeof alpha.value>('single', 'supplied');
    engine.synchronize([alpha]);
    expect(engine.snapshot().selected[0]?.label).toBeUndefined();
    engine.replaceOptions([alpha]);
    engine.replaceOptions([]);
    expect(engine.snapshot().selected).toEqual([alpha]);
    engine.replaceOptions([{ ...alpha, value: beta.value, label: 'Renamed' }]);
    expect(engine.snapshot().selected).toEqual([{ ...alpha, label: 'Renamed' }]);
    expect(engine.snapshot().selected[0]?.value).toBe(alpha.value);
    engine.synchronize([{ ...alpha, value: beta.value }]);
    expect(engine.snapshot().selected[0]?.value).toBe(beta.value);
  });

  it('blocks disabled user changes and still accepts external synchronization', () => {
    const engine = new RiviniaSelection<string, typeof alpha.value>('single', 'supplied');
    engine.replaceOptions([{ ...alpha, disabled: true }, beta]);
    expect(engine.commit('missing')).toBe(false);
    expect(engine.commit('a')).toBe(false);
    engine.setDisabled(true);
    engine.synchronize([alpha]);
    expect(engine.commit('b')).toBe(false);
    expect(engine.clear()).toBe(false);
    expect(engine.snapshot().selected).toEqual([alpha]);
    engine.setDisabled(false);
    expect(engine.commit('b')).toBe(true);
  });

  it('updates projected labels and order, preserving selection when a registration retires', () => {
    const engine = new RiviniaSelection<string, typeof alpha.value>('multiple', 'projected');
    const first = engine.registerOption(alpha);
    engine.registerOption(beta);
    engine.commit('a');
    engine.reorderOptions(['b', 'a']);
    const before = engine.snapshot();
    expect(before.options.map((entry) => entry.key)).toEqual(['b', 'a']);
    expect(() => {
      engine.reorderOptions(['b', 'b']);
    }).toThrow();
    expect(() => {
      engine.replaceOptions([alpha]);
    }).toThrow(/mixed/);
    expect(engine.snapshot()).toBe(before);
    first.update({ ...alpha, label: 'Updated' });
    first.dispose();
    const replacement = engine.registerOption({ ...alpha, label: 'Replacement' });
    expect(() => {
      first.update(alpha);
    }).toThrow(/disposed/);
    first.dispose();
    expect(replacement.disposed).toBe(false);
    expect(engine.snapshot().selected[0]?.label).toBe('Replacement');
  });

  it('rejects reentrant writes and rolls back an interrupted replacement', () => {
    const engine = new RiviniaSelection<string, typeof alpha.value>('multiple', 'supplied');
    engine.replaceOptions([alpha]);
    const before = engine.snapshot();
    const reentrant = {
      key: 'c',
      value: beta.value,
      get label() {
        engine.clear();
        return 'unreachable';
      },
    };
    expect(() => {
      engine.replaceOptions([beta, reentrant]);
    }).toThrow(/reentrant/i);
    expect(engine.snapshot()).toBe(before);
    expect(engine.commit('a')).toBe(true);
  });

  it('publishes coherent immutable snapshots and skips equivalent updates', () => {
    const engine = new RiviniaSelection<string, typeof alpha.value>('single', 'supplied');
    engine.replaceOptions([alpha]);
    engine.commit('a');
    const labels = computed(() => {
      const snapshot = engine.snapshot();
      return [snapshot.options[0]?.label, snapshot.selected[0]?.label];
    });
    const before = engine.snapshot();
    expect(labels()).toEqual(['Alpha', 'Alpha']);
    engine.replaceOptions([{ ...alpha }]);
    engine.synchronize([{ ...alpha }]);
    expect(engine.snapshot()).toBe(before);
    engine.replaceOptions([{ ...alpha, label: 'New' }]);
    expect(labels()).toEqual(['New', 'New']);
    expect(before.options[0]?.label).toBe('Alpha');
    expect(Object.isFrozen(before)).toBe(true);
    expect(Object.isFrozen(before.options)).toBe(true);
    expect(Object.isFrozen(before.selected[0])).toBe(true);
  });

  it('retires handles once and isolates independent controls', () => {
    const first = new RiviniaSelection<string, typeof alpha.value>('single', 'projected');
    const second = new RiviniaSelection<string, typeof alpha.value>('single', 'projected');
    const registration = first.registerOption(alpha);
    second.registerOption(alpha);
    first.commit('a');
    expect(second.snapshot().selected).toEqual([]);
    first.dispose();
    first.dispose();
    registration.dispose();
    expect(registration.disposed).toBe(true);
    expect(first.snapshot().options).toEqual([]);
    expect(() => first.commit('a')).toThrow(/disposed/);
    expect(second.commit('a')).toBe(true);
  });
});
