# Core: Focus and Scroll Management

Status: PROPOSED

Owner: @rivinia/core

Capability candidates: CORE-CAP-013, CORE-CAP-014

## Purpose and scope

Provide focus, focus restoration, scoped scroll locking and reveal mechanisms with deterministic ownership.

## Intended consumers

Modal, Select, Menu, Datepicker, Table and Overlay.

## Historical source evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

The following paths are relative to the historical reference.

- `projects/modal/ui/src/lib/components/modal-scroll-lock/modal-scroll-lock.ts`
- `projects/select/ui/src/lib/components/popup/select-popup.ts`
- `projects/menu/ui/src/lib/components/menu/menu-panel.ts`
- `projects/table/ui/src/lib/components/rv-table/rv-table.ts`

They identify evidence to retain or replace, not
implementation contracts that must be copied unchanged.

## Requirements

### CORE-INT-001: Focus ownership

**Requirement:** Focus operations MUST respect the applicable interaction and ownership scope.

**Acceptance:** Closing a child overlay does not focus an unrelated underlying participant.
### CORE-INT-002: Focus restoration

**Requirement:** Restoration MUST use a valid eligible target or an approved fallback.

**Acceptance:** Removed, disabled and hidden triggers do not receive invalid focus restoration.
### CORE-INT-003: Scroll-safe focus

**Requirement:** Programmatic focus MUST NOT cause unintended document scrolling.

**Acceptance:** Focus inside nested overlays preserves the outer document position when appropriate.
### CORE-INT-004: Intentional reveal

**Requirement:** Keyboard navigation MUST reveal active content in its applicable scrolling container.

**Acceptance:** Moving the active item into view does not scroll unrelated ancestor containers unnecessarily.
### CORE-INT-005: Shared scroll lock

**Requirement:** Scroll locks MUST retain independent ownership.

**Acceptance:** Releasing one of multiple active locks keeps the applicable scroll lock active.
### CORE-INT-006: Style restoration

**Requirement:** Scroll lock release MUST restore the documented original style state.

**Acceptance:** Final release preserves pre-existing overflow and scrollbar-related configuration.
### CORE-INT-007: Browser interaction

**Requirement:** Focus and scroll correctness MUST be verified in real browsers.

**Acceptance:** Chromium, Firefox and WebKit cover applicable Tab, Shift+Tab, focus restoration and nested scroll.

## Contract direction


Separate focus-target resolution, focus movement,
restoration and scroll ownership.

Do not implement one global focus trap for every component.

Use native dialog semantics where applicable and
domain-specific keyboard policies where required.


## Edge cases


Disconnected targets; disabled controls; shadow roots;
nested scroll; transformed panels; virtualized options;
mobile keyboard; multiple modal locks; externally changed styles.


## Non-goals

No component-specific Tab sequence or keyboard mapping in Core.

## Pending design decisions

Finalize focus-target eligibility, restoration fallback, scroll reveal boundaries and concurrent style mutation handling.

## Verification

Each requirement must receive applicable acceptance evidence.

Prepare pure logic, Angular integration, browser, SSR,
resource cleanup, and packed-consumer coverage as relevant.

No acceptance case is reported as executed in this document.
