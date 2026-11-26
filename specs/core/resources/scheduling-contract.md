# Owned Scheduling Contract

Status: ADMITTED FOR BUILD ON OWNER EXECUTION

Trace: CORE-RES-001, CORE-RES-003, CORE-RES-005, CORE-RES-006.

One-shot timeout and animation-frame functions take an existing ResourceScope,
an explicit scheduler and a callback. A browser Window satisfies the scheduler
interfaces. The adapter must schedule asynchronously and return a numeric
handle; failed requests must not acquire an unreported resource. No default
browser realm is selected. Timeout delay is finite, non-negative and at most
2147483647 milliseconds. Fractional delay follows scheduler semantics.

Register cleanup before requesting the callback. On cancellation, release the
registration and cancel the scheduled handle, including handle zero. On normal
completion, remove the registration before invoking user code. A stale or
repeated callback is ignored. Scheduling failure rolls back the registration.
Already-running synchronous callbacks cannot be interrupted. Callback errors
propagate to the scheduler; do not swallow or retry them.

Observation, recurring timers, shared frame batching, Angular DestroyRef
adapters and general clock/deadline abstractions are not admitted in this slice.

Tests: `unit-tests/core/scheduling.spec.ts`. Runtime verification pending.
