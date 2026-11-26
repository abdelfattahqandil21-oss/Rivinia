# Error Handling and Diagnostics

Convention: CV-08

## CV-ERR-001: Error categories

Distinguish programmer errors, invalid configuration,
expected operation failures, cancellation, and
unsupported platform capabilities.

## CV-ERR-002: Error contracts

Use meaningful typed failures or exceptions
according to the approved API contract.

Do not silently swallow invariant violations.

Do not use blanket catch blocks to conceal defects.

## CV-ERR-003: Recovery

Define whether a failed operation leaves the
entity usable, retryable, or terminal.

Failure must not leak resources or corrupt state.

## CV-ERR-004: Diagnostics

Diagnostics must be optional where appropriate,
bounded, and safe to disable.

Do not retain DOM nodes, secrets, request bodies,
personal data, or unnecessary application state.

Do not introduce unsolicited network telemetry.

## CV-ERR-005: Logging

Do not add unconditional production console logging.

Developer diagnostics must have an explicit owner,
purpose, and configuration contract.

Enforcement: linting, failure injection,
resource tests, and diagnostics review.
