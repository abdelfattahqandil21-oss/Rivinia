# Engineering Traceability

Convention: CV-01

## CV-DOC-019: Requirement traceability

Maintain a navigable relationship between:

- Requirements.
- Approved design contracts.
- Architecture decisions.
- Implementation ownership.
- Acceptance tests.
- Verification evidence.

Each capability must identify where its requirements
are implemented and verified.

Do not require meaningless comments on every
implementation line.

Use requirement identifiers where they provide
a durable link between contract and evidence.

## CV-DOC-020: Historical traceability

When rebuilding an existing capability, identify
the relevant historical source.

Record:

- Historical repository baseline.
- Relevant source or specification path.
- Existing behavior being retained or replaced.
- Relevant regression tests.
- Reasons for intentional behavioral changes.

For historical uncommitted or untracked content,
identify the archived snapshot rather than claiming
that the Git commit alone contains that content.

Consult the
[historical reference](../../reference/README.md).

## CV-DOC-021: Decision records

A decision record must establish:

- Context and problem.
- Decision identifier and status.
- Alternatives considered.
- Approved decision and rationale.
- Consequences and affected responsibilities.
- Related requirements and verification obligations.

Preserve the historical decision record.

A replacement decision must explicitly identify
the decision it supersedes.

## CV-DOC-022: Acceptance coverage

Each mandatory requirement must have an
applicable verification method.

Verification may include automated tests, static
analysis, artifact inspection, or documented
manual engineering review.

A prepared test is not a passing test.

A source-level result is not sufficient evidence
for a packed consumer or browser-specific contract.

## CV-DOC-023: Evidence integrity

Verification records must identify:

- The verified source commit or artifact.
- Environment and relevant tool versions.
- Command or verification procedure.
- Scope and requirement coverage.
- Passed, failed, skipped, and not-run checks.
- Known limitations.

Historical evidence does not automatically transfer
to a rebuilt implementation.

## Enforcement

Identifier integrity and reference resolution
should be automated where practical.

Engineering review remains necessary for meaningful
acceptance coverage and evidence validity.
