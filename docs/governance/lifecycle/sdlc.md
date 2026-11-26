# Software Development Lifecycle

Rivinia follows six engineering stages:

Plan, Design, Build, Test, Deploy, and Maintain.

## Plan

- Inspect historical and current evidence.
- Establish scope, requirements, and consumers.
- Identify risks, dependencies, and constraints.
- Record acceptance criteria.

## Design

- Establish responsibility boundaries.
- Approve architecture and dependency direction.
- Define public contracts and naming.
- Define invariants, lifecycle, and failure behavior.
- Specify verification requirements.

Implementation must not begin with unresolved
mandatory design decisions.

## Build

- Implement approved contracts.
- Integrate shared capabilities into their consumers.
- Remove superseded implementations.
- Prepare and adapt relevant tests.
- Maintain documentation and requirement traceability.
- Apply available static governance checks.

During the V2 rebuild, implementation proceeds
by shared capability group and affected consumers.

## Test

The V2 rebuild uses a unified verification phase
after implementation and consumer integration.

Verification includes applicable:

- Unit and regression tests.
- Production builds.
- Cross-package integration.
- Chromium, Firefox, and WebKit browser tests.
- Accessibility and RTL.
- SSR and hydration.
- Packed external consumer applications.
- Bundle isolation and duplication.
- Resource lifecycle and cleanup.
- Public API and dependency verification.

Prepare tests during Build. Execute the unified
library test campaign during Test.

Static governance and syntax checks are permitted
during Build and do not constitute final acceptance.

Previous passing tests are historical evidence,
not verification of the rebuilt implementation.

A relevant Firefox failure blocks release.

## Deploy

Deployment requires completed verification,
approved release artifacts, and explicit owner
authorization.

A successful build or test run is not permission
to publish.

## Maintain

Investigate defects and regressions against the
approved contracts and released artifacts.

A confirmed regression may reopen verification.

## Readiness

Use evidence-based states:

- PLANNED
- DESIGNED
- IMPLEMENTED
- TEST_PREPARED
- VERIFIED
- READY_FOR_DEPLOY

Historical readiness is not inherited automatically
by a rebuilt library.
