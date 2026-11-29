import { describe, expect, it } from 'vitest';
import { RiviniaSelection } from '../../projects/select/src/lib/selection-engine';

function random(seed: number): (max: number) => number {
  let state = seed;
  return (max) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * max);
  };
}

const options = Array.from({ length: 64 }, (_, key) => ({
  key,
  value: key * 10,
  label: `Option ${String(key)}`,
  disabled: key % 7 === 0,
}));

describe('Selection engine hardening', () => {
  it.each([17, 2026, 97421])('SEL-H01: matches an independent ordered model, seed %i', (seed) => {
    const next = random(seed);
    const engine = new RiviniaSelection<number, number>('multiple', 'supplied');
    let model: number[] = [];
    let visible = options.slice();
    let disabled = false;
    engine.replaceOptions(visible);
    for (let step = 0; step < 1500; step++) {
      const key = next(64);
      switch (next(7)) {
        case 0: {
          const eligible =
            !disabled && visible.some((option) => option.key === key && !option.disabled);
          expect(engine.commit(key)).toBe(eligible);
          if (eligible)
            model = model.includes(key) ? model.filter((entry) => entry !== key) : [...model, key];
          break;
        }
        case 1: {
          const changed = !disabled && model.includes(key);
          expect(engine.remove(key)).toBe(changed);
          if (changed) model = model.filter((entry) => entry !== key);
          break;
        }
        case 2: {
          expect(engine.clear()).toBe(!disabled && model.length > 0);
          if (!disabled) model = [];
          break;
        }
        case 3: {
          disabled = !disabled;
          engine.setDisabled(disabled);
          break;
        }
        case 4: {
          visible = options.filter((option) => (option.key + key) % 3 !== 0);
          if (key % 2 === 0) visible.reverse();
          engine.replaceOptions(visible);
          break;
        }
        case 5: {
          model = [...new Set([key, next(64), next(64)])];
          engine.synchronize(model.map((entry) => ({ key: entry, value: entry * 10 })));
          break;
        }
        default: {
          const before = engine.snapshot();
          expect(() => {
            engine.synchronize([
              { key, value: key },
              { key, value: key },
            ]);
          }).toThrow();
          expect(engine.snapshot()).toBe(before);
        }
      }
      const snapshot = engine.snapshot();
      expect(snapshot.disabled).toBe(disabled);
      expect(snapshot.options.map((option) => option.key)).toEqual(
        visible.map((option) => option.key),
      );
      expect(snapshot.selected.map((entry) => entry.key)).toEqual(model);
      expect(snapshot.selected.map((entry) => entry.value)).toEqual(
        model.map((entry) => entry * 10),
      );
    }
    engine.dispose();
  });

  it('SEL-H02: handles 100,000 supplied options and preserves missing committed payloads', () => {
    const engine = new RiviniaSelection<number, number>('multiple', 'supplied');
    const rows = Array.from({ length: 100000 }, (_, key) => ({
      key,
      value: key,
      label: `Row ${String(key)}`,
    }));
    engine.replaceOptions(rows);
    expect(engine.snapshot().options).toHaveLength(rows.length);
    for (const key of [99999, 0, 50000]) expect(engine.commit(key)).toBe(true);
    engine.replaceOptions(rows.slice(0, 10));
    expect(engine.snapshot().selected.map((entry) => entry.value)).toEqual([99999, 0, 50000]);
    engine.replaceOptions([{ key: 99999, value: -1, label: 'Updated' }]);
    expect(engine.snapshot().selected[0]).toEqual({ key: 99999, value: 99999, label: 'Updated' });
    engine.dispose();
    expect(engine.snapshot().options).toEqual([]);
    expect(engine.snapshot().selected).toEqual([]);
  }, 20000);

  it('SEL-H03: isolates stale projected registrations across 200 same-key replacements', () => {
    const engine = new RiviniaSelection<string, string>('single', 'projected');
    let previous = engine.registerOption({ key: 'same', value: 'first', label: 'First' });
    engine.commit('same');
    for (let index = 0; index < 200; index++) {
      previous.dispose();
      const label = `Label ${String(index)}`;
      const current = engine.registerOption({ key: 'same', value: label, label });
      previous.dispose();
      expect(() => {
        previous.update({ value: 'stale', label: 'stale' });
      }).toThrow(/disposed/);
      expect(current.disposed).toBe(false);
      expect(engine.snapshot().selected).toEqual([{ key: 'same', value: 'first', label }]);
      previous = current;
    }
    engine.dispose();
    expect(previous.disposed).toBe(true);
  });

  it('SEL-H04: validates late duplicate entries without losing prior selection or option order', () => {
    const engine = new RiviniaSelection<number, number>('multiple', 'supplied');
    engine.replaceOptions(options);
    engine.commit(3);
    const before = engine.snapshot();
    expect(() => {
      engine.replaceOptions([...options, { key: 63, value: 0, label: 'Duplicate' }]);
    }).toThrow();
    expect(engine.snapshot()).toBe(before);
    expect(engine.commit(63)).toBe(false);
    expect(engine.commit(62)).toBe(true);
    engine.dispose();
  });

  it('SEL-H05: copies metadata without cloning consumer-owned payloads', () => {
    const payload = { name: 'Original' };
    const row = { key: 'a', value: payload, label: 'Label', disabled: false };
    const engine = new RiviniaSelection<string, typeof payload>('single', 'supplied');
    engine.replaceOptions([row]);
    row.label = 'Mutated outside';
    row.disabled = true;
    expect(engine.commit('a')).toBe(true);
    expect(engine.snapshot().options[0]?.label).toBe('Label');
    expect(engine.snapshot().selected[0]?.value).toBe(payload);
    expect(Object.isFrozen(payload)).toBe(false);
    engine.dispose();
  });
});
