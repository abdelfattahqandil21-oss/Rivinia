# @rivinia/core

Shared runtime primitives for Rivinia. Core is independent of Angular runtime
imports and does not own consumer domain state or UI.

Version: 2.0.0-alpha.2 (unreleased). Implementation candidate; runtime and
integrated consumer verification pending.

Capabilities include resource ownership, scheduling, ownership trees,
geometry, overlay coordination, focus and scroll primitives, collections,
latest-operation coordination, media queries, and optional diagnostic traces.

Import only the required functions and types from `@rivinia/core`.
Consumers own their registrations and must dispose resources on destruction.
