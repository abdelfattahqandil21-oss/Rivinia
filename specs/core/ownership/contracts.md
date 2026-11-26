# Logical Ownership Contracts

Status: PROPOSED API CONTRACT

Requirements: CORE-OWN-001 through CORE-OWN-007

```ts
export type OwnershipId = symbol;

export interface OwnershipNode {
  readonly id: OwnershipId;
  readonly parentId: OwnershipId | null;
  readonly depth: number;
}

export interface OwnershipTree {
  register(parentId: OwnershipId | null): OwnershipId;
  has(id: OwnershipId): boolean;
  find(id: OwnershipId): OwnershipNode | undefined;
  childrenOf(id: OwnershipId): readonly OwnershipNode[];
  ancestorsOf(id: OwnershipId): readonly OwnershipNode[];
  descendantsOf(id: OwnershipId): readonly OwnershipNode[];
  rootOf(id: OwnershipId): OwnershipNode | undefined;
  removeSubtree(id: OwnershipId): readonly OwnershipId[];
}

export function createOwnershipTree(): OwnershipTree;
```

## Identity and relationships

Runtime identity is not a business key, DOM id, array index or visual order. Each tree is an independent logical scope. Registration creates a new symbol; null creates a root. An explicit parent must be live in the same tree. Reject stale or foreign parents; never reuse retired identities. Reparenting is outside the initial contract.

Root depth is zero. Children follow registration order; ancestors run from immediate parent to root. Descendants follow depth-first preorder excluding the queried node. rootOf returns the root including self when appropriate. Unknown IDs return undefined or empty collections according to the return type. Snapshots must not expose mutable internal references.

## Removal

Remove the requested node and descendants, returning identities in depth-first postorder with children in registration order. Unknown IDs return an empty collection. Tree mutation is synchronous and atomic and executes no domain callbacks. Removing a node does not itself close a dialog, commit selection, cancel a request or destroy a component.

## Boundaries

Application ownership is separate from document-level coordination; document association belongs to the platform or overlay registration contract. No universal business registry.

See [ownership requirements](README.md).
