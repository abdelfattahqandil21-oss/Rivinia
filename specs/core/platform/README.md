# Core: Platform and Geometry

Status: PROPOSED

Owner: @rivinia/core

Capability candidates: CORE-CAP-001, CORE-CAP-002, CORE-CAP-003

## Purpose and scope

Provide platform-safe context, composed-tree traversal and deterministic positioning primitives.

## Intended consumers

Overlay, Select, Menu, Modal, Datepicker, Theme, and i18n where a real platform capability is needed.

## Historical source evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

The following paths are relative to the historical reference.

- `projects/popup/src/lib/platform/composed-dom.ts`
- `projects/popup/src/lib/platform/viewport.ts`
- `projects/popup/src/lib/platform/visibility.ts`
- `projects/popup/src/lib/positioning/compute-position.ts`
- `projects/popup/src/lib/positioning/dom-positioning.ts`

They identify evidence to retain or replace, not
implementation contracts that must be copied unchanged.

## Requirements

### CORE-PLAT-001: Server-safe imports

**Requirement:** Platform entry points MUST be import-safe without a browser.

**Acceptance:** Import every applicable packed entry point during SSR without browser globals.
### CORE-PLAT-002: Explicit document context

**Requirement:** DOM operations MUST use the applicable owner document and realm.

**Acceptance:** Two documents and disconnected elements do not share incorrect platform state.
### CORE-PLAT-003: Composed traversal

**Requirement:** Containment and traversal MUST account for applicable slots and Shadow DOM boundaries.

**Acceptance:** Nested shadow roots, slotted elements and ordinary DOM produce the documented containment result.
### CORE-PLAT-004: Pure geometry

**Requirement:** Placement computation MUST be independent of Angular and DOM mutation.

**Acceptance:** Deterministic tests cover fractional coordinates, zero spacing, RTL, overflow and placement alternatives.
### CORE-PLAT-005: Positioning context

**Requirement:** DOM positioning MUST account for supported viewport, containing-block and clipping behavior.

**Acceptance:** Browser fixtures cover scrolling, transformed ancestors, visual viewport changes and constrained panels.
### CORE-PLAT-006: Unsupported geometry

**Requirement:** Unsupported coordinate transformations MUST NOT silently produce a claimed correct position.

**Acceptance:** Rotation, skew and unsupported cases receive the documented fallback or failure behavior.

## Contract direction


Separate pure rectangle/placement computation from DOM measurements.

Platform context is explicit. Avoid module-level browser access.

Keep preferred placement, resolved placement, available space,
visibility and coordinate transformation as distinct concepts.


## Element Visibility

The [R02 candidate contract](element-visibility-contract.md) records the current worktree behavior, scoped evidence and admission limits.

## Edge cases


Detached nodes; zero-sized anchors; fractional coordinates;
RTL; Shadow DOM; iframe realms; mobile visual viewport;
oversized panels; scaling; hidden ancestors; SSR.


## Non-goals

No component presentation or mandatory global positioning service.

## Pending design decisions

Finalize coordinate-space types, supported transforms, fallback policy and public versus internal geometry contracts.

## Verification

Each requirement must receive applicable acceptance evidence.

Prepare pure logic, Angular integration, browser, SSR,
resource cleanup, and packed-consumer coverage as relevant.

No acceptance case is reported as executed in this document.
