# Collection registration and typeahead contracts

Status: IMPLEMENTED / TEST_PREPARED after the C06 build gate; behavior verification remains pending.

## Collection registry

`createCollectionRegistry<TKey, TValue>()` is a caller-owned ordered registry, not a selection store or a reactive framework service.

- Keys are strings or finite numbers; duplicate registration fails without mutation. Map identity treats negative zero and zero as equal.
- Registration returns a lifetime handle. Updating changes only the registered value and does not reorder. Disposed handles reject updates and repeated disposal is harmless.
- `find()` and `entries()` return detached entry wrappers; values are caller-owned references, not deep clones.
- `reorder()` requires an exact permutation of registered keys and validates before replacing the order. No DOM order is inferred.
- `clear()` invalidates every current registration; future registrations remain possible. No selection, Angular queries or subscriptions are owned here.

## Typeahead

`resolveTypeahead()` is pure with caller-provided time, timeout, normalized text policy and ordered eligible items. The input is a committed text fragment, not a KeyboardEvent; the caller handles IME and modifiers.

- A new search starts after the active key, wrapping once. Repeating the same single-fragment query cycles matching eligible entries. Extending an existing query starts at the active entry.
- A timeout or clock moving backward resets the prefix. No result means `key: null`, not a request to clear selection. Empty normalized input leaves the previous state unchanged.
- Timing must be finite with a positive timeout; item keys and active key obey the navigation key contract. Duplicate items fail.
- No built-in language policy, remote data fetching, timers or DOM focus management.

## Verification

Prepared unit tests cover ordering, invalid operations, stale handles, repeated-prefix cycling, eligibility, timeout, Arabic normalization and no-match behavior. Consumer integration and browser keyboard/IME tests remain pending.
