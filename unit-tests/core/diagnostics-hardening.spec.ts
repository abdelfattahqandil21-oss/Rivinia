import { describe, expect, it } from 'vitest';
import { createDiagnosticTrace } from '../../projects/core/src/public-api';
import type { DiagnosticInput, DiagnosticEntry } from '../../projects/core/src/public-api';

const input: DiagnosticInput = { area: 'resources', event: 'registered', timestamp: 0 };

describe('diagnostic trace hardening', () => {
  it.each([1, 17, 4096])('DIAG-H01: matches a bounded FIFO model at capacity %i', (capacity) => {
    const trace = createDiagnosticTrace(capacity);
    const model: DiagnosticEntry[] = [];
    let dropped = 0;
    for (let index = 0; index < 15000; index++) {
      if (index === 7000) {
        trace.clear();
        model.length = 0;
        dropped = 0;
      }
      const entry = { ...input, timestamp: index % 97 };
      expect(trace.record(entry)).toBe(true);
      model.push({ ...entry, sequence: index + 1 });
      if (model.length > capacity) {
        model.shift();
        dropped++;
      }
      if (index % 251 === 0) expect(trace.snapshot()).toEqual({ entries: model, dropped });
    }
    expect(trace.snapshot()).toEqual({ entries: model, dropped });
    const retained = trace.snapshot();
    trace.dispose();
    trace.dispose();
    expect(trace.snapshot()).toEqual({ entries: [], dropped: 0 });
    expect(trace.record(input)).toBe(false);
    expect(retained).toEqual({ entries: model, dropped });
  });
  it('DIAG-H02: rejects malformed metadata atomically even when the buffer is full', () => {
    const trace = createDiagnosticTrace(1);
    trace.record(input);
    const before = trace.snapshot();
    const invalidArea = { ...input };
    const invalidEvent = { ...input };
    Reflect.set(invalidArea, 'area', 'unknown');
    Reflect.set(invalidEvent, 'event', 'unknown');
    for (const invalid of [
      invalidArea,
      invalidEvent,
      { ...input, timestamp: -1 },
      { ...input, timestamp: Infinity },
    ]) {
      expect(() => trace.record(invalid)).toThrow(RangeError);
      expect(trace.snapshot()).toEqual(before);
    }
    trace.record(input);
    expect(trace.snapshot()).toEqual({ entries: [{ ...input, sequence: 2 }], dropped: 1 });
  });
  it('DIAG-H03: keeps independent snapshots stable through clear and reuse', () => {
    const trace = createDiagnosticTrace(3);
    trace.record(input);
    const snapshot = trace.snapshot();
    trace.clear();
    trace.record({ ...input, event: 'disposed' });
    expect(snapshot).toEqual({ entries: [{ ...input, sequence: 1 }], dropped: 0 });
    Reflect.set(snapshot.entries, 'length', 0);
    expect(trace.snapshot()).toEqual({
      entries: [{ ...input, event: 'disposed', sequence: 2 }],
      dropped: 0,
    });
  });
});
