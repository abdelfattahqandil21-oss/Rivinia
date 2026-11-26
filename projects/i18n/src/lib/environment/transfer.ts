import { makeStateKey } from '@angular/core';
import type { TransferState } from '@angular/core';
import type { LanguageModel } from '../models/language';
import { normalizeDictionary } from '../messages/dictionary';
import type { Dictionary } from '../messages/dictionary';

export function transferKey(namespace: string) {
  return makeStateKey<unknown>(`${namespace}:v1`);
}
export interface Transferred<L extends string> {
  readonly active: L;
  readonly dictionaries: ReadonlyMap<L, Dictionary>;
}
export function consumeTransfer<L extends string>(
  transfer: TransferState,
  namespace: string,
  model: LanguageModel<L>,
): Transferred<L> | undefined {
  const key = transferKey(namespace);
  if (!transfer.hasKey(key)) return undefined;
  const value = transfer.get(key, undefined);
  transfer.remove(key);
  if (
    typeof value !== 'object' ||
    value === null ||
    !('active' in value) ||
    !('dictionaries' in value) ||
    !('version' in value) ||
    value.version !== 1 ||
    typeof value.active !== 'string' ||
    !Array.isArray(value.dictionaries)
  )
    return undefined;
  const active = model.find(value.active)?.id;
  if (active === undefined) return undefined;
  const dictionaries = new Map<L, Dictionary>();
  try {
    const entries: readonly unknown[] = value.dictionaries;
    for (const entry of entries) {
      if (
        typeof entry !== 'object' ||
        entry === null ||
        !('id' in entry) ||
        !('dictionary' in entry) ||
        typeof entry.id !== 'string'
      )
        return undefined;
      const id = model.find(entry.id)?.id;
      if (id === undefined || dictionaries.has(id)) return undefined;
      dictionaries.set(id, normalizeDictionary(entry.dictionary));
    }
  } catch {
    return undefined;
  }
  return { active, dictionaries };
}
