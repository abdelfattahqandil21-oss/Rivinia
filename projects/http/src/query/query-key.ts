import type { QueryKey, QueryKeyPart } from './query.types';

export function snapshotQueryKey<K extends QueryKey>(key: K): K;
export function snapshotQueryKey(key: QueryKey): QueryKey {
  if (!Array.isArray(key)) throw new TypeError('Invalid query key.');
  const input: readonly unknown[] = key;
  const length = input.length;
  if (!Number.isSafeInteger(length) || length < 0 || length > 16)
    throw new TypeError('Invalid query key.');
  const parts: QueryKeyPart[] = [];
  for (let i = 0; i < length; i++) {
    if (!Object.hasOwn(input, i)) throw new TypeError('Invalid query key.');
    const part = input[i];
    if (part === null || typeof part === 'boolean') parts.push(part);
    else if (typeof part === 'string' && part.length <= 256) parts.push(part);
    else if (typeof part === 'number' && Number.isSafeInteger(part))
      parts.push(part === 0 ? 0 : part);
    else throw new TypeError('Invalid query key.');
  }
  // Validation preserves the tuple's primitive types and length; -0 is canonicalized.
  return Object.freeze(parts);
}

export function encodeQueryKey(key: QueryKey): string {
  return JSON.stringify(key);
}
