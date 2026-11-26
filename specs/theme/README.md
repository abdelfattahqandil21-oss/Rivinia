# Theme Specifications

Package: @rivinia/theme

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own semantic tokens, component styling contracts and optional theme-mode and transition integrations.

## Core integration

Environment and transition mechanisms only when extraction is justified.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/theme/styles/theme.css`
- `projects/theme/headless/src/lib/theme-controller.ts`
- `projects/theme/motion/src/lib/theme-transition.service.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Requirements

### THEME-TOK-001: Token hierarchy

**Requirement:** Components MUST preserve component-token, semantic-token and fallback precedence.

**Acceptance:** Consumer component overrides and semantic palette overrides remain effective.

### THEME-TOK-002: CSS-only baseline

**Requirement:** The basic token stylesheet MUST NOT require Angular runtime theme initialization.

**Acceptance:** A stylesheet-only consumer resolves documented tokens without runtime feature imports.

### THEME-TOK-003: Safe fallbacks

**Requirement:** Components MUST remain usable without the optional Theme package where documented.

**Acceptance:** Standalone component consumers render with appropriate built-in fallback values.

### THEME-MODE-001: Theme modes

**Requirement:** Supported explicit and system-resolved modes MUST be distinguishable.

**Acceptance:** System changes update only consumers using the system-following policy.

### THEME-MODE-002: Persistence

**Requirement:** Theme persistence MUST handle unavailable or invalid storage.

**Acceptance:** Denied storage and SSR preserve usable theme defaults.

### THEME-CSS-001: Customization

**Requirement:** Consumer customization MUST NOT require important declarations or deep selectors.

**Acceptance:** Computed styles demonstrate valid consumer overrides.

### THEME-CSS-002: Stack compatibility

**Requirement:** Supported styling-stack integrations MUST preserve token behavior.

**Acceptance:** Verify CSS, SCSS, Tailwind v3 and v4, Bootstrap, Less and combined-stack fixtures.

### THEME-MOTION-001: Optional motion

**Requirement:** Theme transitions MUST be optional and respect reduced motion.

**Acceptance:** Unsupported transition APIs and rapid toggles preserve final intended theme state.

### THEME-PERF-001: Feature isolation

**Requirement:** Optional toggle and motion implementations MUST NOT enter a stylesheet-only consumer unnecessarily.

**Acceptance:** Inspect packed consumer output and emitted runtime chunks.


## Pending design decisions

Finalize token naming, generated palette artifacts, cascade contract, mode APIs, optional entry points and transition extraction.

## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

No runtime acceptance tests have been executed.
