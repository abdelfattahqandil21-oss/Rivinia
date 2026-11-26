# Documentation Organization

Convention: CV-01

## CV-DOC-001: Accountable ownership

Each document must have one primary responsibility
and an identifiable logical owner.

Avoid duplicate authoritative contracts, unrelated
topics in the same document, and unnecessary nesting.

## CV-DOC-002: Canonical locations

| Location | Responsibility |
| --- | --- |
| README.md | Project introduction and current status |
| AGENTS.md | Agent instructions and policy routing |
| docs/governance/ | Mandatory project governance |
| docs/conventions/ | Engineering conventions |
| docs/architecture/ | Ecosystem architecture |
| docs/engineering/ | Engineering workflows and tooling |
| docs/testing/ | Verification standards |
| docs/releases/ | Release policies and release records |
| docs/decisions/ | Architecture decision records |
| docs/community/ | Contribution and community guidance |
| docs/reference/ | Historical reference information |
| specs/<library>/ | Library requirements and design contracts |
| projects/<library>/docs/ | Library implementation and consumer guidance |
| projects/<library>/README.md | Package entry and installation guide |

These are approved organizational destinations
when the corresponding responsibilities are established.

They do not imply that every directory already exists.

## CV-DOC-003: File naming

Use kebab-case Markdown filenames.

Examples:

- resource-ownership.md
- dismissal-contract.md
- public-api.md

Conventional filenames such as README.md, AGENTS.md,
LICENSE, CHANGELOG.md, CONTRIBUTORS.md, CONTRIBUTING.md,
and SECURITY.md retain their established names.

Decision records follow their own identifier convention.

## CV-DOC-004: Document size and composition

Prefer one cohesive topic per document.

Split a document when it contains independently
maintained responsibilities or unrelated contracts.

Do not split documents merely to satisfy an arbitrary
line count.

Do not create empty directories, placeholder documents,
or redundant navigation layers.

## CV-DOC-005: Language and links

Use English for canonical engineering documentation.

Use relative Markdown links for repository-local files.

Link to the authoritative contract instead of copying it.

External references must identify their source.
Version-sensitive claims must identify the relevant
version or evidence date.

## CV-DOC-006: Evidence and status

Distinguish:

- PROPOSED
- APPROVED
- SUPERSEDED
- REJECTED

Implementation and verification status are tracked
separately from design approval.

Historical evidence must identify its original context.

Do not present a planned feature as implemented or an
unperformed check as passing.

## CV-DOC-007: Information safety

Do not commit secrets, credentials, personal consumer
data, raw private logs, or machine-specific configuration.

Historical reference paths may use documented
environment variables and portable home-directory paths.

## Enforcement

Initially enforced through manual review and local
documentation checks.

Future automated enforcement must validate applicable
file naming, links, ownership, and document structure.

See:

- [Specifications](specifications.md)
- [Requirements](requirements.md)
- [Traceability](traceability.md)
