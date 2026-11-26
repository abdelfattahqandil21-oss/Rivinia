# I18n Specifications

Package: @rivinia/i18n

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own translation dictionaries, loaders, language switching, formatting, ICU and localization integration.

## Core integration

Admitted async coordination, document context, optional storage and transition mechanisms.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/i18n/src/lib/services/rivinia-i18n.ts`
- `projects/i18n/src/lib/services/dictionary-store.ts`
- `projects/i18n/src/lib/services/language-storage.ts`
- `projects/i18n/src/lib/utils/icu.ts`
- `projects/i18n/src/lib/providers/provide-i18n.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Requirements

### I18N-LANG-001: Language identity

**Requirement:** Configured language identifiers MUST be unique and valid under the approved contract.

**Acceptance:** Duplicate identifiers are rejected without partially applying configuration.

### I18N-LANG-002: Language resolution

**Requirement:** Default, stored, detected and explicitly selected language intent MUST have defined precedence.

**Acceptance:** Conflicting startup and user-selection cases resolve deterministically.

### I18N-LOAD-001: Loader contracts

**Requirement:** Local and remote dictionary loading MUST follow explicit typed contracts.

**Acceptance:** Each supported loader returns the expected dictionary or documented failure.

### I18N-LOAD-002: Latest intent

**Requirement:** A stale language request MUST NOT override a newer explicit language selection.

**Acceptance:** Resolve multiple asynchronous loaders out of order.

### I18N-LOAD-003: Loading failures

**Requirement:** Failed dictionary loading MUST follow a documented recoverable state contract.

**Acceptance:** Failure and retry preserve valid translation state.

### I18N-TR-001: Translation

**Requirement:** Translation lookup, interpolation and missing-key behavior MUST be deterministic.

**Acceptance:** Missing keys, parameters and nested dictionary values follow documented results.

### I18N-TR-002: ICU

**Requirement:** Supported ICU formatting MUST cover Arabic plural categories.

**Acceptance:** Verify zero, one, two, few, many and other categories.

### I18N-TR-003: Typed keys

**Requirement:** Typed translation-key support MUST preserve useful compile-time checking where enabled.

**Acceptance:** Valid keys compile and invalid keys fail in negative consumer type tests.

### I18N-ENV-001: Direction

**Requirement:** Language and text direction updates MUST follow explicit document ownership.

**Acceptance:** Arabic and English switching applies correct direction without stale mutations.

### I18N-ENV-002: SSR

**Requirement:** Server and browser language resolution MUST avoid unsupported browser-global access.

**Acceptance:** SSR and hydration fixtures verify applicable storage and direction behavior.

### I18N-UI-001: Optional language controls

**Requirement:** Language Toggle and Select integrations MUST remain optional.

**Acceptance:** A translation-only consumer does not include unnecessary control implementations.

### I18N-CLI-001: Setup tooling

**Requirement:** Supported setup and key-generation tooling MUST be independently verified.

**Acceptance:** Generated consumer configuration and repeated execution follow approved contracts.


## Pending design decisions

Finalize defaults, switching strategy, loader interfaces, ICU subset, typed-key tooling, UI integration and optional entry points.

## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

No runtime acceptance tests have been executed.
