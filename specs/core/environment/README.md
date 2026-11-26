# Core: Environment and Preferences

Status: PROPOSED

Owner: @rivinia/core

Capability candidates: CORE-CAP-026 through CORE-CAP-030

## Purpose and scope

Provide justified shared mechanisms for media observation, document context, persistence and presentation resolution.

## Intended consumers

Theme, i18n, Select and Datepicker.

## Historical source evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

The following paths are relative to the historical reference.

- `projects/theme/headless/src/lib/theme-controller.ts`
- `projects/theme/motion/src/lib/theme-transition.service.ts`
- `projects/i18n/src/lib/services/language-storage.ts`
- `projects/i18n/src/lib/services/view-transition.service.ts`
- `projects/i18n/src/lib/services/document-direction-applier.ts`
- `projects/datepicker/ui/src/lib/utils/panel-motion.ts`

They identify evidence to retain or replace, not
implementation contracts that must be copied unchanged.

## Requirements

### CORE-ENV-001: Media observation

**Requirement:** Media observation MUST define initial state, change notification and cleanup.

**Acceptance:** Multiple consumers observe changes independently and release registrations deterministically.
### CORE-ENV-002: Document ownership

**Requirement:** Document attributes MUST have explicit ownership and mutation policy.

**Acceptance:** Independent application contexts do not accidentally overwrite unrelated document state.
### CORE-ENV-003: Storage safety

**Requirement:** Optional persistence MUST tolerate unavailable or inaccessible storage.

**Acceptance:** SSR, denied storage and invalid stored values follow the documented fallback.
### CORE-ENV-004: Persistence scope

**Requirement:** Persisted values MUST use an explicit consumer-defined namespace and scope.

**Acceptance:** Changing user, tenant or dataset does not restore unrelated preference records.
### CORE-ENV-005: Responsive presentation

**Requirement:** Presentation resolution MUST use relevant context rather than a fixed device classification.

**Acceptance:** The same device can resolve different presentation modes for different containers and tasks.
### CORE-ENV-006: Transition fallback

**Requirement:** Optional transitions MUST NOT block state correctness when unsupported or interrupted.

**Acceptance:** Reduced motion, unavailable APIs and rapid updates preserve the final intended state.

## Contract direction


Separate media observation, document context,
storage access and presentation policy.

Libraries decide preference meanings and supported layouts.

Persistence and transition extraction remain conditional
on demonstrated common semantics.

Responsive presentation must not imply that every
component uses the same device breakpoint.


## Edge cases


Denied storage; malformed values; server rendering;
hydration; system preference changes; user or tenant changes;
reduced motion; interrupted transitions;
container resize; viewport orientation changes.


## Non-goals

No translation service, theme token system, history policy or fixed global breakpoint registry.

## Pending design decisions

Finalize media and document-context contracts. Storage and transition infrastructure require further extraction review.

## Verification

Each requirement must receive applicable acceptance evidence.

Prepare pure logic, Angular integration, browser, SSR,
resource cleanup, and packed-consumer coverage as relevant.

No acceptance case is reported as executed in this document.
