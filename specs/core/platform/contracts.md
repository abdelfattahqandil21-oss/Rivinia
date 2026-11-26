# Platform Contracts

Status: PROPOSED API CONTRACT

Requirements: CORE-PLAT-001 through CORE-PLAT-006

## Context

```ts
export type PlatformContext =
  | { readonly kind: 'browser'; readonly document: Document; readonly window: Window }
  | { readonly kind: 'server' };

export function resolvePlatformContext(document: Document | null): PlatformContext;
```

Use explicit context, with no module-level browser global access. A document without an associated browsing context is not a usable browser context. Resolve the realm from the supplied document; never fall back to an unrelated global window. Angular adapters use native DI. A browsing context alone does not prove that every browser API is supported; guard capabilities at execution.

## Composed DOM

```ts
export function composedParent(node: Node): Node | null;
export function composedContains(ancestor: Node, descendant: Node): boolean;
```

Account for assigned slots, ordinary parents and accessible shadow-root host relationships. Containment includes the ancestor itself. Do not claim access to hidden closed-shadow internals. Avoid realm-dependent instanceof checks that reject legitimate foreign-realm nodes. Composed traversal does not establish logical ownership.

## Geometry

Separate readonly physical rectangles, declared coordinate spaces, DOM measurement and pure computation. Support top, bottom, left and right with start/end alignment; direction affects logical alignment, not physical axes. Define preferred placement, ordered fallbacks, clipping bounds, main-axis spacing, edge padding, resolved coordinates and overflow. Zero spacing and fractional coordinates are valid. Reject non-finite inputs. Oversized content is not fully contained; do not silently resize a panel. Convert into the actual positioning context; unsupported transforms require explicit failure or approved fallback. Finalize exact geometry types alongside overlay connection design.

## Boundaries

No overlay registration, domain selection or document language mutation. Browser operations are guarded at execution.

See [platform requirements](README.md).
