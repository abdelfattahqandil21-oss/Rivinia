# Core: Logical Ownership and Scopes

Status: PROPOSED

Owner: @rivinia/core

Capability candidates: CORE-CAP-007, CORE-CAP-008

## Purpose and scope

Represent logical parent-child relationships independently of DOM hierarchy and visual ordering.

## Intended consumers

Overlay, Modal, Select, Menu, Datepicker and scoped diagnostics.

## Historical source evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

The following paths are relative to the historical reference.

- `projects/popup/src/lib/connection/popup-session.ts`
- `projects/popup/src/lib/connection/connect-popup.ts`
- `projects/popup/src/lib/dismissal/dismissal-coordinator.ts`
- `projects/modal/src/lib/services/rivinia-modal.ts`

They identify evidence to retain or replace, not
implementation contracts that must be copied unchanged.

## Requirements

### CORE-OWN-001: Unique live identity

**Requirement:** An ownership tree MUST reject duplicate live node identities.

**Acceptance:** Duplicate registration leaves the original node unchanged.
### CORE-OWN-002: Valid parent

**Requirement:** A child MUST reference an eligible live parent when a parent is explicitly required.

**Acceptance:** Stale or missing parents do not silently create unrelated roots.
### CORE-OWN-003: Acyclic hierarchy

**Requirement:** Ownership operations MUST prevent cycles and self-parenting.

**Acceptance:** Direct and indirect cycles are rejected without partial mutation.
### CORE-OWN-004: Relationship queries

**Requirement:** Ownership MUST support meaningful parent, root, ancestor, descendant, depth and subtree queries.

**Acceptance:** Queries produce consistent results across multiple roots.
### CORE-OWN-005: Subtree isolation

**Requirement:** Subtree operations MUST NOT affect independent roots.

**Acceptance:** Removing one root preserves unrelated ownership trees.
### CORE-OWN-006: Scope boundaries

**Requirement:** Application ownership and document-level infrastructure MUST remain distinguishable.

**Acceptance:** Multiple application scopes sharing a document do not share unintended domain state.
### CORE-OWN-007: Mutation consistency

**Requirement:** Failed ownership mutations MUST leave the tree consistent.

**Acceptance:** Reentrant registration, removal and callback failure preserve all tree invariants.

## Contract direction


Ownership is not a visual stack.

The tree records relationships. Domain owners decide
whether a requested operation closes, cancels or destroys
their corresponding entities.

Consider readonly tree queries and explicit mutation contracts.


## Edge cases


Stale parent; destroyed owner; multiple roots; deep hierarchy;
reentrant removal; document mismatch; independent applications;
rapid replacement of identities.


## Non-goals

No application router, workflow engine, custom DI or generic business state registry.

## Pending design decisions

Finalize node identity, scope API, reparenting policy, subtree mutation ordering and notification semantics.

## Verification

Each requirement must receive applicable acceptance evidence.

Prepare pure logic, Angular integration, browser, SSR,
resource cleanup, and packed-consumer coverage as relevant.

No acceptance case is reported as executed in this document.
