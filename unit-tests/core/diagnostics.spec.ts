import { describe, expect, it } from 'vitest';
import { createDiagnosticTrace, createResourceScope } from '../../projects/core/src/public-api';
import type { DiagnosticInput } from '../../projects/core/src/public-api';

const input: DiagnosticInput = { area: 'overlay', event: 'registered', timestamp: 0 };

describe('diagnostic trace', () => {
  it('bounds storage and returns retained entries in insertion order after repeated wraparound', () => {
    const trace = createDiagnosticTrace(2);
    for (let index = 0; index < 7; index++) {
      expect(trace.record({ ...input, timestamp: index })).toBe(true);
    }
    expect(trace.snapshot()).toEqual({
      entries: [
        { ...input, timestamp: 5, sequence: 6 },
        { ...input, timestamp: 6, sequence: 7 },
      ],
      dropped: 5,
    });
  });
  it('retains only whitelisted primitive metadata and detaches snapshots', () => {
    const trace = createDiagnosticTrace();
    const supplied = { ...input, extra: { privateValue: 'not retained' } };
    trace.record(supplied);
    supplied.timestamp = 42;
    const snapshot = trace.snapshot();
    const entry = snapshot.entries[0];
    expect(entry).toEqual({ ...input, sequence: 1 });
    if (entry === undefined) throw new Error('Expected diagnostic entry.');
    Reflect.set(entry, 'timestamp', 99);
    expect(trace.snapshot().entries).toEqual([{ ...input, sequence: 1 }]);
  });
  it('clears storage and drop count without reusing sequence identities', () => {
    const trace = createDiagnosticTrace(1);
    trace.record(input);
    trace.record(input);
    trace.clear();
    expect(trace.snapshot()).toEqual({ entries: [], dropped: 0 });
    trace.record(input);
    expect(trace.snapshot().entries).toEqual([{ ...input, sequence: 3 }]);
  });
  it('validates capacity and invalid timestamps without mutating the trace', () => {
    for (const capacity of [0, -1, 1.5, Number.NaN, Infinity, 4097]) {
      expect(() => createDiagnosticTrace(capacity)).toThrow(RangeError);
    }
    const trace = createDiagnosticTrace();
    for (const timestamp of [-1, Infinity, Number.NaN]) {
      expect(() => trace.record({ ...input, timestamp })).toThrow(RangeError);
    }
    expect(trace.snapshot()).toEqual({ entries: [], dropped: 0 });
    trace.record(input);
    expect(trace.snapshot().entries).toEqual([{ ...input, sequence: 1 }]);
  });
  it('disposes through an owner scope and refuses late records', () => {
    const scope = createResourceScope();
    const trace = createDiagnosticTrace();
    scope.own(() => {
      trace.dispose();
    });
    trace.record(input);
    scope.dispose();
    trace.dispose();
    expect(trace.disposed).toBe(true);
    expect(trace.record(input)).toBe(false);
    expect(trace.snapshot()).toEqual({ entries: [], dropped: 0 });
  });
  it('isolates separate instances and preserves insertion order across clock regressions', () => {
    const first = createDiagnosticTrace();
    const second = createDiagnosticTrace();
    first.record({ ...input, timestamp: 10 });
    first.record(input);
    expect(first.snapshot().entries.map((entry) => entry.timestamp)).toEqual([10, 0]);
    expect(second.snapshot()).toEqual({ entries: [], dropped: 0 });
  });
});
