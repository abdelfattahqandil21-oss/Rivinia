# Engineering Conventions

Engineering conventions define how Rivinia is designed,
implemented, documented, and verified.

They apply to production code, tests, tooling,
documentation, contributors, and automated agents.

## Convention groups

| ID | Group | Status |
| --- | --- | --- |
| CV-01 | [Documentation](documentation/organization.md) | Defined |
| CV-02 | [Naming](naming/README.md) | Defined |
| CV-03 | [TypeScript](typescript/README.md) | Defined |
| CV-04 | [Angular](angular/README.md) | Defined |
| CV-05 | [API contracts and visibility](contracts/README.md) | Defined |
| CV-06 | [Lifecycle](lifecycle/README.md) | Defined |
| CV-07 | [State management](state/README.md) | Defined |
| CV-08 | [Error handling](errors/README.md) | Defined |
| CV-09 | [Dependencies and imports](dependencies/README.md) | Defined |
| CV-10 | [Styling](styling/README.md) | Defined |
| CV-11 | [Accessibility and RTL](accessibility/README.md) | Defined |
| CV-12 | [Performance and memory](performance/README.md) | Defined |
| CV-13 | [Testing](testing/README.md) | Defined |
| CV-14 | [Automated enforcement](enforcement/README.md) | Defined |

## Convention contract

Each convention must establish:

- A stable identifier.
- Its rule and scope.
- The engineering rationale.
- Correct and incorrect examples where useful.
- Permitted exceptions.
- Its enforcement mechanism.

A convention may be enforced through the compiler,
lint rules, architecture checks, automated tests,
or manual engineering review.

Documentation does not prove automated enforcement.

## Authority

Conventions operate under
[project governance](../governance/README.md).

New conventions and exceptions require owner approval.

Historical conventions are evidence, not automatically
binding rules for the rebuilt architecture.
