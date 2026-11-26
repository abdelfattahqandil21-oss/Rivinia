# Datepicker Specifications

Package: @rivinia/datepicker

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own calendar, date, datetime and time selection, formatting, validation and timezone semantics.

## Core integration

Shared positioning, overlay, focus, scoped exclusive activation and optional environment primitives.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/datepicker/src/lib/services/rivinia-calendar.ts`
- `projects/datepicker/src/lib/services/datetime-draft.ts`
- `projects/datepicker/src/lib/utils/time-zone.ts`
- `projects/datepicker/ui/src/lib/services/datepicker-panel-registry.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Requirements

### DATEPICKER-VAL-001: Distinct controls

**Requirement:** Datepicker, DateTimePicker and TimePicker MUST expose appropriate distinct value contracts.

**Acceptance:** Each control accepts and emits only its documented value kind.

### DATEPICKER-VAL-002: Draft state

**Requirement:** Draft edits MUST remain distinguishable from committed values.

**Acceptance:** Changing draft segments and cancelling preserves the committed value.

### DATEPICKER-VAL-003: Clear behavior

**Requirement:** Clear MUST follow explicit configuration and commit null where the value contract permits it.

**Acceptance:** Clearing a clearable control emits the documented empty value once.

### DATEPICKER-VAL-004: Input semantics

**Requirement:** Segment editing MUST support the approved numeric-entry and validation contract.

**Acceptance:** Invalid dates, partial segments and numeric keyboard input are covered.

### DATEPICKER-CAL-001: Calendar correctness

**Requirement:** Calendar arithmetic MUST correctly handle supported Gregorian calendar boundaries.

**Acceptance:** Leap years, month transitions and locale week starts are covered.

### DATEPICKER-CAL-002: Locale

**Requirement:** Calendar and time presentation MUST respect supported locale and direction contracts.

**Acceptance:** Arabic and English labels, formatting and navigation are verified.

### DATEPICKER-TIME-001: Time formats

**Requirement:** Supported hour cycles and optional seconds MUST have deterministic formatting and parsing.

**Acceptance:** 12-hour and 24-hour round trips preserve valid values.

### DATEPICKER-TIME-002: Timezone

**Requirement:** Timezone conversion MUST distinguish civil time from resolved instant semantics.

**Acceptance:** DST gaps, overlaps, invalid zones and fixed-offset cases are verified.

### DATEPICKER-UI-001: Panel composition

**Requirement:** Date-only, time-only and datetime panels MUST preserve their applicable behavior.

**Acceptance:** Switching supported panel modes does not corrupt draft values.

### DATEPICKER-UI-002: Commit actions

**Requirement:** Apply, cancel and clear MUST remain distinct operations and events.

**Acceptance:** Each action produces its documented draft and committed state.

### DATEPICKER-OVL-001: Exclusive activation

**Requirement:** Picker exclusivity MUST operate only inside its approved scope.

**Acceptance:** Opening another picker does not close unrelated dialogs or menus.

### DATEPICKER-OVL-002: Disable safety

**Requirement:** Disabled controls MUST NOT commit an active interaction unexpectedly.

**Acceptance:** Disable while open and attempt keyboard and pointer selection.


## Pending design decisions

Finalize date and timezone types, apply timing, event names, supported parsing, validation constraints and panel contracts.

## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

No runtime acceptance tests have been executed.
