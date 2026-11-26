# Testing Conventions

Convention: CV-13

## CV-TEST-001: Contract coverage

Tests verify approved observable contracts and
meaningful internal invariants.

Link acceptance evidence to requirement identifiers.

## CV-TEST-002: Test preparation

Prepare tests during Build and perform the unified
verification campaign during Test.

Preserve historical regression cases when applicable.

Do not weaken valid assertions to match defective code.

## CV-TEST-003: Test organization

Identify the logical package or integration owner.

Use separate fixtures for browser, schematic,
SSR, and packed-consumer responsibilities.

Final physical test paths belong to testing architecture.

## CV-TEST-004: Environment correctness

Use the configured Angular runner for Angular tests.

Use pure-TypeScript runners only for appropriate
independent targets.

Real-browser layout, focus, scrolling, and geometry
must not be inferred solely from DOM emulation.

## CV-TEST-005: Browser coverage

Verify applicable Chromium, Firefox, and WebKit behavior.

Relevant Firefox failures block release.

Record unsupported or skipped cases with their reasons.

## CV-TEST-006: Artifact verification

Build and test the actual package artifacts.

Verify public imports, type contracts, runtime behavior,
SSR, and optional-feature bundle isolation.

## CV-TEST-007: Evidence

Record passed, failed, skipped, and not-run separately.

Do not treat historical test results or test preparation
as current implementation verification.

Enforcement: test runners, CI, requirement coverage,
and evidence review.
