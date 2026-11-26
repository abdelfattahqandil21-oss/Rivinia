# Historical Reference

## Purpose

The historical reference preserves the previous
Rivinia workspace for the V2 architecture rebuild.

It provides engineering evidence, previous behavior,
implementation details, tests, decisions, and
contributor attribution.

## Location

Default local reference:

`$HOME/references/Rivinia/2.0.0-alpha.1`

An alternative local path may be supplied through
`RIVINIA_REFERENCE_PATH`.

The reference is outside the active repository and
must never be included in Git or published packages.

## Baseline

- Historical version: `2.0.0-alpha.1`
- Historical branch: `docs/v2-readmes`
- Historical HEAD:
  `0f3c63eb447027cbfd1fd0add1a13ae43fda2d78`
- Active rebuild branch: `v2/rebuild`
- Workspace reset commit:
  `e1efc0d269a7fdaf1e70897171632ab856d4be3c`
- Target release: `2.0.0-alpha.2`

The archive includes the complete historical working
tree, including uncommitted and untracked files.
The historical HEAD alone does not represent all
archived content.

## Reference Inventory

| Path | Responsibility |
| --- | --- |
| `projects/` | Historical package implementations |
| `docs/` | Documentation and engineering decisions |
| `specs/` | Historical specifications |
| `unit-tests/` | Unit and regression tests |
| `e2e/` | Browser and integration tests |
| `scripts/` | Engineering and release tooling |
| `.github/` | CI and publishing workflows |
| `.agents/` | Historical agent instructions |
| `dist/` | Historical build artifacts |
| `CONTRIBUTORS.md` | Contributor recognition |
| `.git/` | Historical repository metadata |

## Usage Policy

1. Treat the reference as read-only.
2. Do not modify, commit, push, or publish from it.
3. Read historical implementations before rebuilding
   existing capabilities.
4. Preserve valid behavioral and regression tests.
5. Extract requirements and rationale rather than
   blindly copying historical implementations.
6. Do not restore legacy or compatibility APIs.
7. Preserve licensing and contributor attribution.
8. Record the historical source when extracting
   or replacing an existing capability.

## Authority

Approved V2 specifications and engineering policies
take precedence over historical documents.

The historical reference is evidence, not an
authoritative contract for the rebuilt architecture.

Unresolved conflicts require an explicit engineering
decision before implementation.

## Archive Limitations

The archive is a verified local snapshot.
It is not a substitute for an independent,
off-device disaster recovery backup.
