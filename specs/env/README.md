# Env Specifications

Package: @rivinia/env

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own Angular workspace environment setup and approved setup schematics.

## Core integration

No mandatory runtime Core dependency.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/env/schematics/ng-add.ts`
- `projects/env/schematics/analysis/workspace-discovery.ts`
- `projects/env/schematics/analysis/environment-analysis.ts`
- `projects/env/schematics/analysis/environment-plan-apply.ts`
- `projects/env/src/public-api.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Requirements

### ENV-SETUP-001: Setup scope

**Requirement:** Environment setup MUST discover the applicable Angular workspace and application.

**Acceptance:** Single-app and multi-app workspace fixtures identify the intended target.

### ENV-SETUP-002: Environment choices

**Requirement:** Supported environment names MUST be configurable through the approved setup interaction.

**Acceptance:** Development, staging, production, debug and custom names follow valid configuration rules.

### ENV-SAFE-001: Value preservation

**Requirement:** Existing environment values MUST NOT be overwritten without an approved mutation.

**Acceptance:** Existing custom values survive compatible setup.

### ENV-SAFE-002: Idempotency

**Requirement:** Repeated equivalent setup MUST NOT create unintended changes.

**Acceptance:** Run setup twice and compare the resulting workspace state.

### ENV-SAFE-003: Conflict handling

**Requirement:** Unsafe or ambiguous workspace mutations MUST be rejected or reported before application.

**Acceptance:** Conflicting replacement targets do not produce partial destructive edits.

### ENV-SAFE-004: Plan validation

**Requirement:** Approved plan application MUST validate its workspace preconditions.

**Acceptance:** Changing the workspace after plan generation invalidates unsafe application.

### ENV-PERF-001: Runtime isolation

**Requirement:** Setup tooling MUST NOT introduce an unnecessary application runtime dependency.

**Acceptance:** Inspect a generated consumer build and its runtime imports.


## Pending design decisions


Finalize the one-shot ng-add contract and separately review
inspect, plan, apply and revert workflow admission.

Reuse historical schematic safety evidence without assuming
all advanced workflows were previously verified.


## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

No runtime acceptance tests have been executed.
