# Collection Navigation Contracts

Status: PROPOSED API CONTRACT

Requirements: CORE-COL-001 through CORE-COL-004

```ts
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

export function resolveNavigation<TKey extends CollectionKey>(
  options: NavigationOptions<TKey>,
): TKey | null;
```

Business keys are independent of runtime ownership IDs. Accept string and finite number keys. Reject duplicates within one collection; equal keys across collections do not imply shared state.

## Behavior

Navigation returns a candidate active identity without committing selection, activating an action, moving focus or scrolling. Domains determine eligibility; a disabled menu item may be focusable but not activatable. First and last return the first and last eligible item. Next and previous traverse supplied order, including from an existing ineligible active item. A missing active key starts from the first eligible item for next, last for previous. At a non-wrapping boundary retain the active identity only if eligible; otherwise return null. With wrapping, traverse the opposite boundary at most once. Empty or entirely ineligible collections return null. Never mutate input state.

## Boundaries

Keyboard mapping, selection, registration, typeahead, matching, pagination and virtualization are separate contracts. Registration and reconciliation require their own final design.

See [collection requirements](README.md).

## Indexed navigation candidate

`createNavigationIndex(items)` validates and captures the supplied order once.
It exposes `resolve(activeKey, direction, wrap)` with the same semantics as
`resolveNavigation`. A new immutable collection requires a new index.
Construction is O(n), lookup by key is expected O(1), and movement uses
O(log n) binary search in the eligible positions. The index is owner-scoped.
No runtime verification is claimed by this amendment.
