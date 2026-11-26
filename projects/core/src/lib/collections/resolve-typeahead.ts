import type { CollectionKey, NavigationItem } from './resolve-navigation';

export interface TypeaheadItem<TKey extends CollectionKey> extends NavigationItem<TKey> {
  readonly label: string;
}

export interface TypeaheadState {
  readonly query: string;
  readonly lastInput: string;
  readonly lastInputAt: number;
}

export interface TypeaheadOptions<TKey extends CollectionKey> {
  readonly items: readonly TypeaheadItem<TKey>[];
  readonly activeKey: TKey | null;
  readonly input: string;
  readonly now: number;
  readonly timeoutMs: number;
  readonly previous: TypeaheadState | null;
  readonly normalize: (text: string) => string;
}

export interface TypeaheadResult<TKey extends CollectionKey> {
  readonly state: TypeaheadState | null;
  readonly key: TKey | null;
}

/** Pure prefix matching. The caller owns keyboard/IME policy, clock and normalization. */
export function resolveTypeahead<TKey extends CollectionKey>(
  options: TypeaheadOptions<TKey>,
): TypeaheadResult<TKey> {
  const { items, activeKey, input, now, timeoutMs, previous, normalize } = options;
  if (!Number.isFinite(now) || !Number.isFinite(timeoutMs) || timeoutMs <= 0)
    throw new RangeError('Invalid typeahead timing.');
  if (typeof activeKey === 'number' && !Number.isFinite(activeKey))
    throw new RangeError('Collection keys must be finite.');
  const keys = new Set<TKey>();
  for (const item of items) {
    if (typeof item.key === 'number' && !Number.isFinite(item.key))
      throw new RangeError('Collection keys must be finite.');
    if (keys.has(item.key)) throw new Error('Duplicate collection key.');
    keys.add(item.key);
  }
  const normalized = normalize(input);
  if (normalized === '') return { state: previous, key: null };
  const continuing =
    previous !== null && now >= previous.lastInputAt && now - previous.lastInputAt < timeoutMs;
  const repeated = continuing && previous.query === normalized && previous.lastInput === normalized;
  const query = continuing && !repeated ? previous.query + normalized : normalized;
  const state = { query, lastInput: normalized, lastInputAt: now };
  const activeIndex = items.findIndex((item) => item.key === activeKey);
  const start = activeIndex < 0 ? 0 : continuing && !repeated ? activeIndex : activeIndex + 1;
  for (let offset = 0; offset < items.length; offset++) {
    const item = items[(start + offset) % items.length];
    if (item?.eligible && normalize(item.label).startsWith(query)) return { state, key: item.key };
  }
  return { state, key: null };
}
