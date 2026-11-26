# Bounded diagnostic trace contract

Status: IMPLEMENTED / TEST_PREPARED after the C08 build gate. Runtime verification and consumer instrumentation remain pending.

`createDiagnosticTrace(capacity = 128)` creates an explicitly owned, isolated diagnostic recorder. It implements the resource handle contract. No global instance, logging, persistence, transport, automatic clock or implicit instrumentation is created.

- Capacity is an integer from 1 to 4096. A ring retains only the newest entries. Recording is O(1); snapshot allocation and clearing are bounded by capacity.
- Inputs contain a predefined area, predefined event and caller-provided finite nonnegative timestamp in milliseconds from one clock. Core stores these primitives only, plus an internally allocated sequence. Arbitrary metadata, application IDs, user text, DOM references and Error objects are not supported. Callers must not encode sensitive values in timestamps.
- The sequence gives insertion order even if timestamps regress. Invalid inputs fail without changing state. Sequence exhaustion fails explicitly rather than silently reusing identities.
- Snapshots return detached arrays and entry copies, oldest retained first. The dropped count tracks overwritten entries since creation or the last clear. Clear releases retained entries and resets the dropped count, without resetting sequence identity.
- Disposal clears retained metadata, is idempotent and permanently disables recording. Late record calls return false. A previously returned snapshot remains caller-owned.
- Consumers opt in and decide what safe events to record. Domain-specific reason codes, correlation identifiers, diagnostic sinks and inspector tooling are deferred until justified. This slice does not claim that existing overlay or resource paths emit diagnostic events.

Prepared unit tests cover wraparound, metadata projection, snapshot isolation, clear, invalid input, resource disposal and instance isolation. Full requirement mapping and consumer adoption are reviewed at the Core architecture gate.
