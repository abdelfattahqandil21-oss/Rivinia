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

export function resolveNavigation<TKey extends CollectionKey>(
  options: NavigationOptions<TKey>,
): TKey | null {
  const { items, activeKey, direction, wrap } = options;
  const keys = new Set<TKey>();
  if (activeKey !== null) validateKey(activeKey);
  for (const item of items) {
    validateKey(item.key);
    if (keys.has(item.key)) throw new Error('Duplicate collection key.');
    keys.add(item.key);
  }
  const size = items.length;
  const forward = direction === 'next' || direction === 'first';
  const step = forward ? 1 : -1;
  const activeIndex = items.findIndex((item) => item.key === activeKey);
  const boundary = direction === 'first' || direction === 'last' || activeIndex === -1;
  const start = boundary ? (forward ? 0 : size - 1) : activeIndex + step;
  for (let offset = 0; offset < size; offset++) {
    let index = start + offset * step;
    if (index < 0 || index >= size) {
      if (!wrap || boundary) break;
      index = ((index % size) + size) % size;
    }
    const item = items[index];
    if (item?.eligible) return item.key;
  }
  const active = items[activeIndex];
  return !boundary && active?.eligible ? active.key : null;
}
