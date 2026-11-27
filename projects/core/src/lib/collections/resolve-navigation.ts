export type CollectionKey = string | number;

export interface NavigationItem<TKey extends CollectionKey> {
  readonly key: TKey;
  readonly eligible: boolean;
}

export type NavigationDirection = 'next' | 'previous' | 'first' | 'last';

export interface NavigationOptions<TKey extends CollectionKey> {
  readonly items: readonly NavigationItem<TKey>[];
  readonly activeKey: TKey | null;
  readonly direction: NavigationDirection;
  readonly wrap: boolean;
}

function validateKey(key: CollectionKey): void {
  if (typeof key === 'number' && !Number.isFinite(key))
    throw new RangeError('Collection keys must be finite.');
}

export interface NavigationIndex<TKey extends CollectionKey> {
  resolve(activeKey: TKey | null, direction: NavigationDirection, wrap: boolean): TKey | null;
}

/** Capture and validate one ordered collection; navigation does not rebuild its index. */
export function createNavigationIndex<TKey extends CollectionKey>(
  items: readonly NavigationItem<TKey>[],
): NavigationIndex<TKey> {
  const positions = new Map<TKey, number>();
  const eligible: { key: TKey; index: number }[] = [];
  items.forEach((item, index) => {
    validateKey(item.key);
    if (positions.has(item.key)) throw new Error('Duplicate collection key.');
    positions.set(item.key, index);
    if (item.eligible) eligible.push({ key: item.key, index });
  });
  function lowerBound(index: number): number {
    let low = 0;
    let high = eligible.length;
    while (low < high) {
      const mid = low + Math.floor((high - low) / 2);
      const entry = eligible[mid];
      if (entry !== undefined && entry.index < index) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  return {
    resolve(activeKey, direction, wrap) {
      if (activeKey !== null) validateKey(activeKey);
      const forward = direction === 'next' || direction === 'first';
      const first = eligible[0];
      const last = eligible[eligible.length - 1];
      if (first === undefined || last === undefined) return null;
      const index = activeKey === null ? undefined : positions.get(activeKey);
      if (direction === 'first' || direction === 'last' || index === undefined)
        return forward ? first.key : last.key;
      const candidate = eligible[forward ? lowerBound(index + 1) : lowerBound(index) - 1];
      if (candidate !== undefined) return candidate.key;
      if (wrap) return forward ? first.key : last.key;
      return eligible[lowerBound(index)]?.index === index ? activeKey : null;
    },
  };
}

export function resolveNavigation<TKey extends CollectionKey>(
  options: NavigationOptions<TKey>,
): TKey | null {
  return createNavigationIndex(options.items).resolve(
    options.activeKey,
    options.direction,
    options.wrap,
  );
}
