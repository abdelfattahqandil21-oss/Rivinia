# Requirement Identification

Convention: CV-01

## CV-DOC-013: Stable identifiers

Every independently verifiable requirement must
have a stable, unique identifier.

Use the following format for capability requirements:

    <OWNER>-<CAPABILITY>-<NUMBER>

Owner and capability codes begin with an uppercase ASCII letter
and may contain uppercase ASCII letters and digits.
Use a zero-padded numeric sequence.

Illustrative examples:

- CORE-OVL-001
- CORE-FOC-001
- SELECT-SRCH-001
- MODAL-LIFE-001

Owner and capability codes must be defined in
their owning specification index.

Do not derive identifiers from file paths or
implementation class names.

## CV-DOC-014: Requirement semantics

A requirement describes an observable obligation,
constraint, or invariant.

Use precise normative language:

- MUST: mandatory.
- MUST NOT: prohibited.
- SHOULD: expected unless an approved exception applies.
- MAY: permitted but optional.

Separate mandatory behavior from recommendations
and implementation examples.

## CV-DOC-015: Atomicity

A requirement must be independently understandable
and verifiable.

Avoid combining unrelated obligations into one
requirement identifier.

A requirement may have multiple acceptance cases
when they prove the same obligation.

## CV-DOC-016: Requirement definition

Each requirement must establish:

- Identifier and descriptive title.
- Normative statement.
- Scope and relevant preconditions.
- Acceptance criteria.
- Dependencies or exceptions where applicable.

Record rationale and historical references when
needed to explain the contract.

## CV-DOC-017: Identifier stability

Do not renumber requirements when documents move.

Do not reuse retired requirement identifiers.

Editorial corrections may preserve the identifier.

Material semantic changes require an approved
revision or replacement with explicit traceability.

## CV-DOC-018: Decision identifiers

New V2 architecture decisions use:

    V2-ADR-0001

Decision files follow:

    v2-adr-0001-descriptive-title.md

The number identifies a decision, not its priority
or implementation order.

Historical decision identifiers retain their
original meaning in the historical reference.

## Enforcement

Future governance checks should detect duplicate
identifiers, invalid formats, and unresolved references.

Semantic correctness requires engineering review.
