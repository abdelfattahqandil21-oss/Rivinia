# Automated Engineering Enforcement

Convention: CV-14

## CV-GATE-001: Enforcement layers

| Layer | Responsibility |
| --- | --- |
| TypeScript | Type safety and declaration contracts |
| Angular compiler | Template and Angular contracts |
| ESLint | Source and template policies |
| Formatter | Consistent formatting |
| Custom governance | Naming, exports, ownership, dependencies |
| Git hooks | Fast local preflight checks |
| CI | Independent authoritative verification |
| Engineering review | Semantic and architectural correctness |

## CV-GATE-002: Planned commands

The target command surface includes:

- lint
- lint:fix
- format:check
- check:types
- check:architecture
- check:dependencies
- check:public-api
- check:governance
- check:legacy
- verify

These commands are not available until tooling
implementation and verification are complete.

## CV-GATE-003: Git hooks

Use fast scoped checks before commit.

Validate Conventional Commit messages.

Do not run the complete browser and consumer
verification matrix on every commit.

Hook success does not replace CI or release approval.

## CV-GATE-004: Rule protection

Do not weaken rules, exclusions, compiler settings,
or checks merely to obtain passing results.

Exceptions require explicit approval and evidence.

Do not bypass configured hooks or CI requirements.

## CV-GATE-005: Enforcement quality

Custom rules require positive and negative tests.

Rules must avoid incorrect assumptions about
generated files, framework contracts, and test fixtures.

Prefer AST or resolved dependency analysis over
fragile source-text heuristics for semantic rules.

## CV-GATE-006: Enforcement status

Distinguish documented, implemented, verified,
and actively enforced rules.

No convention is automatically enforced merely
because its documentation exists.

Exact package versions, ESLint configuration,
Husky hooks, and CI commands belong to tooling design.

Reference: https://typescript-eslint.io/rules/
