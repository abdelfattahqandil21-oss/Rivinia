# Media query observation contract

Status: IMPLEMENTED / TEST_PREPARED after the C07 build gate; browser verification remains pending.

`observeMediaQuery(view, query, onChange)` accepts the owning Window and a caller-supplied CSS query. No default breakpoints, global window access, SSR guesses or device classification.

- `matches` starts from the MediaQueryList snapshot; no initial callback is emitted.
- The handle stores distinct change events before invoking the callback, so the callback may read the current state.
- Disposal removes its listener and suppresses subsequent events. The last value remains readable. Repeated disposal is harmless.
- Consumers decide when to observe, how to handle unsupported APIs, and when to dispose (optionally via their resource scope).

Prepared unit coverage verifies initial state, distinct notifications and disposal. Responsive consumer behavior, browser support and SSR integration remain pending.
