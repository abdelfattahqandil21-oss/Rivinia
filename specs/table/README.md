# Table Specifications

Package: @rivinia/table

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own generic structured data presentation, columns, table interactions, selection,
pagination, merged cells and editing. Consumers own business-specific filter
controls, filter semantics, API requests, debounce, export actions and
application workflows. Optional local query behavior remains a table feature;
a custom toolbar does not participate in that query pipeline.

## Core integration

Shared identity and admitted navigation, focus and scroll mechanisms.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Batch 01 approval

The owner approved the [Batch 01 foundation](architecture-api.md#batch-01-approved-foundation)
on 2026-12-01. The approval also covers its
[local validation](data-lifecycle.md#batch-01-local-source-validation) and
[flat native rendering](rendering-design.md#batch-01-native-renderer).
Other Table requirements and later batches remain proposed.

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/table/src/lib/services/rivinia-table.ts`
- `projects/table/src/lib/services/table-cell-editing.ts`
- `projects/table/src/lib/utils/spans.ts`
- `projects/table/src/lib/utils/table-pipeline.ts`
- `projects/table/src/lib/utils/table-page-items.ts`
- `projects/table/ui/src/lib/components/rv-table/rv-table.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Detailed proposals

This README is the canonical requirements baseline. The linked proposals
elaborate these requirements and require architect and owner approval.

- [Architecture and public API](architecture-api.md)
- [Data lifecycle](data-lifecycle.md)
- [Rendering and accessibility](rendering-design.md)
- [Verification and Batch 00 audit](verification.md)

Supplemental capability codes cover API, identity (ID), query (QUERY),
lifecycle (LIFE), CACHE, mutations (MUT), rendering (RENDER),
accessibility (A11Y), SSR, performance (PERF), and TEST.
The verification plan maps them back to the baseline.

## Requirements

### TABLE-DATA-001: Generic data

**Requirement:** Table MUST support typed consumer row models without requiring a specific backend schema.

**Acceptance:** Flat and nested row models render through approved column contracts.

### TABLE-DATA-002: External processing

**Requirement:** Consumers MUST be able to own server sorting, filtering and pagination.

**Acceptance:** Table emits typed intent without making application HTTP requests.

### TABLE-DATA-003: Stable identities

**Requirement:** Row identity MUST survive supported sort, page and data replacement operations.

**Acceptance:** Selection and active-row state remain consistent after valid replacement.

### TABLE-COL-001: Column structure

**Requirement:** Grouped headers and variable-depth column definitions MUST have explicit structure.

**Acceptance:** Unequal header group sizes render with correct logical relationships.

### TABLE-SPAN-001: Cell spans

**Requirement:** Row and column spans MUST follow a deterministic occupancy model.

**Acceptance:** Complex rowspan and colspan combinations produce correct cell placement.

### TABLE-SPAN-002: Invalid spans

**Requirement:** Overlapping or out-of-bounds spans MUST receive documented validation behavior.

**Acceptance:** Invalid configurations fail or recover according to the approved contract.

### TABLE-SEL-001: Selection scope

**Requirement:** Visible-page, loaded-data and server-wide selection MUST remain distinct where supported.

**Acceptance:** Remote pagination does not falsely imply every server row is selected.

### TABLE-EDIT-001: Edit state

**Requirement:** Draft cell edits and committed row data MUST remain distinct.

**Acceptance:** Cancel and commit preserve the correct original and proposed values.

### TABLE-EDIT-002: Change identity

**Requirement:** Edit results MUST identify the affected row, column and applicable value changes.

**Acceptance:** Consumers can determine exactly which cell changed.

### TABLE-EDIT-003: Persistence ownership

**Requirement:** Table MUST NOT own application save requests or business validation.

**Acceptance:** Consumer can accept, reject or defer persistence without hidden requests.

### TABLE-UI-001: Custom cells

**Requirement:** Consumer cell content and actions MUST remain composable.

**Acceptance:** Images, status cells, menus, buttons and editable controls render correctly.

### TABLE-UI-002: Nested content

**Requirement:** Supported expanded row details MUST preserve ownership and accessibility.

**Acceptance:** Nested details do not corrupt parent row identity or header associations.

### TABLE-UI-003: Responsive layout

**Requirement:** Table MUST handle narrow containers and explicit scrolling policies.

**Acceptance:** A narrow mobile fixture remains usable without accidental document overflow.

### TABLE-UI-004: Scroll ownership

**Requirement:** Nested table scroll regions MUST have explicit ownership.

**Acceptance:** Wheel, touch and keyboard scrolling work without unintended duplicate scrollbars.

### TABLE-UI-005: Focus continuity

**Requirement:** External data updates MUST preserve or validly relocate active focus.

**Acceptance:** Sort, page and replace rows while keyboard focus is inside the table.

### TABLE-UI-006: Consumer-owned toolbar

**Requirement:** Table MUST expose one optional, context-free Angular toolbar
template outside the native table. The consumer MUST own its controls, state,
validation, filter semantics, debounce, API requests, response mapping and
actions. The toolbar MUST NOT implicitly read or mutate `TableQuery`, invoke
`load`, or emit a library-defined filter event. When present, it replaces the
built-in search toolbar. When absent, the optional built-in search remains
available.

**Acceptance:** A strict AOT and browser fixture renders multiple consumer
controlled rows containing text, date, select and action controls. Consumer
interactions update consumer-owned rows; Table query state is not changed by
the slot. The custom toolbar is outside the native table, suppresses the
built-in search, preserves keyboard/accessibility behavior and hydrates
without DOM mismatch. A table without the slot still renders built-in search
when `searchable` is enabled.

### TABLE-PERF-001: Large data

**Requirement:** Performance features MUST preserve row and cell semantics.

**Acceptance:** Large-data stress tests verify supported rendering and navigation behavior.


## Pending design decisions


Finalize column contracts, span algorithms, editing lifecycle,
selection scopes, pagination, responsive presentation, export
behavior and virtualization feasibility.

Virtualization with merged cells requires a dedicated design.
Do not assume all span and virtualization combinations are supported.


## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

Runtime acceptance evidence and outstanding gates are recorded in verification.md.

## TABLE-FINAL checkpoint

See the [implemented contracts](architecture-api.md#final-implementation-checkpoint),
[lifecycle rules](data-lifecycle.md#final-implementation-checkpoint), and
[rendering compatibility matrix](rendering-design.md#final-implementation-checkpoint).
The verification report records the remaining readiness gates.


## TABLE-DX-001: Consumer-owned data

The default path MUST accept rows and typed columns without managed loading.
`externalPage` enables already-paged rows and `pageChange`/`sortChange` intent
events. The consumer owns acquisition, cancellation, persistence, sorting and
filtering. No local re-slicing/re-sorting of external results. `load` and query
context remain opt-in. Headless and UI share identity validation.

Acceptance: source and packed external-page tests verify identity, accepted
page metadata, and no local reprocessing of external records.

## TABLE-THEME-001: Optional appearance

Publish `@rivinia/table/theme.css` as a package asset and export with CSS side
effects. Keep native structural invariants in the UI component. Scope default
appearance to owned parts, honor existing Rivinia global token fallbacks and
consumer cascade layers; no runtime discovery, !important or ::ng-deep.

Acceptance: packed CSS export and browser cascade tests verify default,
consumer overrides, and functional rendering without the theme.

## TABLE-MOTION-001: Accepted-page motion and placeholders

Animate only accepted page transitions; no delay, fake loading, layout
recreation, or motion under reduced-motion preferences. Retain accepted rows
while refreshing unless opted out. Placeholder count follows the page size
within the 100-row cap; visible columns and control columns determine width.

Acceptance: packed browser tests across Chromium, Firefox, WebKit, source and
packed unit tests, no-theme CSR, actual theme/Bootstrap mapping, deterministic
SSR and strict AOT. Keep the known upstream hydration retention exception open.
