import type { ResourceHandle } from '../resources/resource-scope';

const areas = [
  'resources',
  'ownership',
  'overlay',
  'positioning',
  'interaction',
  'collections',
  'operations',
  'environment',
] as const;
const events = [
  'registered',
  'activated',
  'updated',
  'requested',
  'resolved',
  'blocked',
  'cancelled',
  'disposed',
  'failed',
] as const;

export type DiagnosticArea = (typeof areas)[number];
export type DiagnosticEvent = (typeof events)[number];

export interface DiagnosticInput {
  readonly area: DiagnosticArea;
  readonly event: DiagnosticEvent;
  /** Caller-supplied time, in milliseconds, from one clock. */
  readonly timestamp: number;
}

export interface DiagnosticEntry extends DiagnosticInput {
  readonly sequence: number;
}

export interface DiagnosticSnapshot {
  readonly entries: readonly DiagnosticEntry[];
  readonly dropped: number;
}

export interface DiagnosticTrace extends ResourceHandle {
  readonly capacity: number;
  record(input: DiagnosticInput): boolean;
  snapshot(): DiagnosticSnapshot;
  clear(): void;
}

/** Opt-in, bounded, metadata-only trace. No global sink or automatic instrumentation. */
export function createDiagnosticTrace(capacity = 128): DiagnosticTrace {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 4096) {
    throw new RangeError('Diagnostic trace capacity must be an integer from 1 to 4096.');
  }
  const buffer: DiagnosticEntry[] = [];
  let cursor = 0;
  let sequence = 0;
  let dropped = 0;
  let disposed = false;
  const clear = (): void => {
    buffer.length = 0;
    cursor = 0;
    dropped = 0;
  };
  return {
    capacity,
    get disposed() {
      return disposed;
    },
    record(input) {
      if (disposed) return false;
      const { area, event, timestamp } = input;
      if (
        !areas.includes(area) ||
        !events.includes(event) ||
        !Number.isFinite(timestamp) ||
        timestamp < 0
      ) {
        throw new RangeError('Invalid diagnostic metadata.');
      }
      if (sequence === Number.MAX_SAFE_INTEGER)
        throw new RangeError('Diagnostic sequence exhausted.');
      sequence += 1;
      const entry = { area, event, timestamp, sequence };
      if (buffer.length < capacity) {
        buffer.push(entry);
      } else {
        buffer[cursor] = entry;
        cursor = (cursor + 1) % capacity;
        dropped += 1;
      }
      return true;
    },
    snapshot() {
      const entries = [...buffer.slice(cursor), ...buffer.slice(0, cursor)].map((entry) => ({
        ...entry,
      }));
      return { entries, dropped };
    },
    clear,
    dispose() {
      if (disposed) return;
      disposed = true;
      clear();
    },
  };
}
