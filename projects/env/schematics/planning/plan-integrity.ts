import { createHash } from 'node:crypto';

export function sha256(value: Uint8Array | string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function compareCodeUnits(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}

export function canonicalJson(value: unknown): string {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  ) {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return '[' + value.map(canonicalJson).join(',') + ']';
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value).sort(compareCodeUnits);

    const entries = keys.map((key) => {
      const member: unknown = Reflect.get(value, key);

      return JSON.stringify(key) + ':' + canonicalJson(member);
    });

    return '{' + entries.join(',') + '}';
  }

  throw new Error('Value is outside the canonical JSON contract.');
}
