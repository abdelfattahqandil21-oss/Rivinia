# Core: Collection Infrastructure

Status: PROPOSED

Owner: @rivinia/core

Capability candidates: CORE-CAP-015 through CORE-CAP-021

## Purpose and scope

Provide justified reusable identity, registration, navigation and matching mechanisms.

## Intended consumers

Select, Menu and Table; other consumers only when justified.

## Historical source evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

The following paths are relative to the historical reference.

- `projects/select/src/lib/select-controller.ts`
- `projects/select/ui/src/lib/services/select-popup.ts`
- `projects/menu/src/lib/menu-controller.ts`
- `projects/table/src/lib/services/rivinia-table.ts`
- `projects/table/src/lib/utils/table-page-items.ts`

They identify evidence to retain or replace, not
implementation contracts that must be copied unchanged.

## Requirements

### CORE-COL-001: Identity separation

**Requirement:** Business identity, runtime registration identity and DOM identifiers MUST remain distinct concepts.

**Acceptance:** Two instances using equal business keys do not produce conflicting runtime registrations.
### CORE-COL-002: Stable registration

**Requirement:** Collection registration MUST define duplicate, update, removal and ordering semantics.

**Acceptance:** Duplicate registration and removal of unknown items preserve registry invariants.
### CORE-COL-003: Navigation policy

**Requirement:** Navigation MUST allow domain-defined eligibility and boundary behavior.

**Acceptance:** Wrapping and non-wrapping movement, disabled items and empty collections are independently testable.
### CORE-COL-004: Active identity

**Requirement:** Active identity MUST remain distinguishable from selected identity and hover state.

**Acceptance:** Removing or replacing an active item resolves the approved fallback without changing unrelated selection.
### CORE-COL-005: Typeahead

**Requirement:** Typeahead MUST define its buffer lifetime, reset behavior and matching policy.

**Acceptance:** Repeated characters, timeout expiry, no matches and changing collections are covered.
### CORE-COL-006: Locale-sensitive matching

**Requirement:** Text matching MUST NOT impose one normalization policy on all languages and consumers.

**Acceptance:** Arabic and English examples verify configurable matching without corrupting original display text.

## Contract direction


Identity and ordered registration do not own selection.

Navigation computes eligible movement using a supplied
domain contract rather than a universal keyboard policy.

Typeahead and text matching are separate capabilities.

Pagination and virtualization remain deferred candidates
until concrete shared-consumer requirements justify extraction.


## Edge cases


Duplicate keys; empty collection; disabled items;
reordered data; remote page replacement; removed active item;
RTL; locale-sensitive matching; repeated input;
virtualized active descendants.


## Non-goals

No generic Table implementation, Select selection state, Menu actions or forced virtualization dependency.

## Pending design decisions

Finalize identity types, registration contracts, navigation inputs, typeahead policy and admission of matching. Pagination and virtualization require additional justification.

## Verification

Each requirement must receive applicable acceptance evidence.

Prepare pure logic, Angular integration, browser, SSR,
resource cleanup, and packed-consumer coverage as relevant.

No acceptance case is reported as executed in this document.
