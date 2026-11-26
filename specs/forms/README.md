# Forms Specifications

Package: @rivinia/forms

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own optional field foundations and specialized native-first controls.

## Core integration

Admitted focus, resource and operation mechanisms where justified.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/forms/src/lib/components/form-field/form-field.ts`
- `projects/forms/src/lib/components/password/password.ts`
- `projects/forms/src/lib/components/phone/phone.ts`
- `projects/forms/src/lib/components/file-input/file-input.ts`
- `projects/forms/src/lib/components/decimal-input/decimal-input.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Requirements

### FORMS-FIELD-001: Field semantics

**Requirement:** Field labels, hints, errors and pending status MUST have explicit accessible contracts.

**Acceptance:** Optional hints and errors render without empty mandatory containers.

### FORMS-FIELD-002: Layout ownership

**Requirement:** Consumers MUST control field width and surrounding layout.

**Acceptance:** Multiple fields fit supported responsive grid and flex layouts.

### FORMS-CTRL-001: Control specialization

**Requirement:** Specialized input types MUST retain their own semantics and interaction requirements.

**Acceptance:** Password, phone, numeric and other supported inputs do not share inappropriate generic behavior.

### FORMS-CTRL-002: Form integration

**Requirement:** Supported controls MUST implement verified Angular form integration.

**Acceptance:** Value, disabled, touched and validation behavior match approved form contracts.

### FORMS-CTRL-003: Numeric input

**Requirement:** Numeric editing MUST define draft, parse and mobile-input behavior.

**Acceptance:** Partial numbers, invalid input and supported decimal values remain predictable.

### FORMS-CTRL-004: Sensitive inputs

**Requirement:** Password and other sensitive field values MUST NOT enter unnecessary diagnostics or persistent state.

**Acceptance:** Inspect diagnostic payloads and storage behavior during sensitive input interactions.

### FORMS-FILE-001: File selection

**Requirement:** File input MUST distinguish selection, removal and external upload state.

**Acceptance:** Consumers can supply upload progress, completion, failure and retry intent.

### FORMS-FILE-002: Upload ownership

**Requirement:** File acceptance hints MUST NOT be treated as authoritative security validation.

**Acceptance:** Consumer and server validation remain explicit responsibilities.

### FORMS-PERF-001: Optional controls

**Requirement:** Importing one control MUST NOT require unrelated specialized control implementations.

**Acceptance:** Packed single-control consumers verify emitted runtime chunks.

### FORMS-INT-001: Optional Select integration

**Requirement:** Select-based form controls MUST remain optional.

**Acceptance:** Basic form fields do not pull in Select implementation unnecessarily.


## Pending design decisions


Finalize shared field contracts and supported control inventory.

Phone, national ID, OTP, password, number, file and image controls
require their own domain review where admitted.

Uploader is a future capability, not an automatically approved
Forms transport implementation.

Forms release admission remains pending.


## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

No runtime acceptance tests have been executed.
