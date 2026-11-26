# Feature Isolation

## Runtime composition

A consumer imports only the required behavior,
presentation, and integrations.

Do not eagerly register optional capabilities
through shared package entry points.

Prefer explicit composition over a mandatory
global runtime registry.

## Isolation requirements

Unused optional behavior must not create
unnecessary DOM, listeners, observers,
services, or implementation chunks.

Type-only references must not introduce
runtime module imports.

Feature availability and feature activation
are different responsibilities.

## Instance boundaries

Independent instances own independent mutable state.

Shared services may coordinate common infrastructure
without merging unrelated consumer state.

## Verification

Verify packed packages in production consumer builds.

Measure eager and lazy chunks, shared module ownership,
raw size, gzip size, and Brotli size.

Check single-feature and multi-feature consumers,
multiple lazy routes, SSR, and cross-package integration.

Do not claim tree-shaking or deduplication from
source structure or entry-point declarations alone.

Fixture counts and performance budgets are
established in the testing specification.
