# Packed Consumer Fixtures

Test installed production tarballs in clean consumer
applications rather than relying only on workspace aliases.

## Fixture families

- Empty Angular baseline.
- Core-only infrastructure.
- Single-library consumers.
- Basic UI versus headless-only imports.
- Optional feature consumers.
- Multiple controls within one feature.
- Multiple lazy routes and repeated imports.
- Cross-library integration.
- Theme styling-stack combinations.
- Arabic and English direction switching.
- SSR and hydration.
- Schematic-generated Angular applications.
- Negative import and compile-time contract tests.
- Resource cleanup and repeated lifecycle stress.

## Measurement

Record raw, gzip and Brotli JavaScript sizes.

Inspect emitted chunks, actual module inclusion,
shared implementation duplication and stylesheet cost.

Compare equivalent production configurations.

Do not use npm tarball size as a substitute for
incremental consumer bundle measurements.

An optional feature is isolated only when evidence
supports the claimed runtime and bundle behavior.

The initial fixture count is not fixed.
Expand the matrix according to distinct contracts.
