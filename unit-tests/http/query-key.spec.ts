import { of } from 'rxjs';
import { expect, it } from 'vitest';
import { defineRiviniaQuery } from '../../projects/http/src/query/public-api';
import { encodeQueryKey, snapshotQueryKey } from '../../projects/http/src/query/query-key';

it('preserves primitive identity without collisions and canonicalizes negative zero', () => {
  const keys = [
    [1],
    ['1'],
    [true],
    ['true'],
    [null],
    ['null'],
    [],
    [''],
    ['a,b'],
    ['a', 'b'],
  ] as const;
  expect(new Set(keys.map((key) => encodeQueryKey(snapshotQueryKey(key)))).size).toBe(keys.length);
  expect(encodeQueryKey(snapshotQueryKey([-0]))).toBe(encodeQueryKey(snapshotQueryKey([0])));
});
it('rejects sparse, oversized and noncanonical key inputs without diagnostics containing keys', () => {
  const invalid: readonly unknown[] = [
    new Array<unknown>(1),
    Array.from({ length: 17 }, () => 0),
    ['x'.repeat(257)],
    [undefined],
    [{}],
    [Symbol()],
    [BigInt(1)],
    [NaN],
    [Infinity],
    [0.5],
    [Number.MAX_SAFE_INTEGER + 1],
    null,
    'not-an-array',
  ];
  for (const key of invalid)
    expect(() => {
      Reflect.apply(snapshotQueryKey, undefined, [key]);
    }).toThrow('Invalid query key.');
});
it('copies keys and freezes definitions and retention options', () => {
  const key = [1, 2];
  const snapshot = snapshotQueryKey(key);
  key[0] = 3;
  expect(snapshot).toEqual([1, 2]);
  expect(Object.isFrozen(snapshot)).toBe(true);
  const retention = { staleTime: 10, gcTime: 20 };
  const definition = defineRiviniaQuery({ load: () => of(1), retention });
  retention.staleTime = 99;
  expect(definition.retention).toEqual({ staleTime: 10, gcTime: 20 });
  expect(Object.isFrozen(definition)).toBe(true);
  expect(Object.isFrozen(definition.retention)).toBe(true);
});
it('rejects invalid retention and deadlines', () => {
  for (const retention of [
    { staleTime: -1, gcTime: 1 },
    { staleTime: 3, gcTime: 2 },
    { staleTime: 0, gcTime: Infinity },
  ]) {
    expect(() => defineRiviniaQuery({ load: () => of(1), retention })).toThrow();
  }
  expect(() => defineRiviniaQuery({ load: () => of(1), timeoutMs: 0 })).toThrow();
});
