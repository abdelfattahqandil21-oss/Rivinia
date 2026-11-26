# Engineering Conventions

Engineering conventions define how Rivinia is designed,
implemented, documented, and verified.

They apply to production code, tests, tooling,
documentation, contributors, and automated agents.

## Convention groups

| ID | Group | Status |
| --- | --- | --- |
| CV-01 | [Documentation](documentation/organization.md) | Defined |
| CV-02 | Naming | Planned |
| CV-03 | TypeScript | Planned |
| CV-04 | Angular | Planned |
| CV-05 | API contracts and visibility | Planned |
| CV-06 | Lifecycle | Planned |
| CV-07 | State management | Planned |
| CV-08 | Error handling | Planned |
| CV-09 | Dependencies and imports | Planned |
| CV-10 | Styling | Planned |
| CV-11 | Accessibility and RTL | Planned |
| CV-12 | Performance and memory | Planned |
| CV-13 | Testing | Planned |
| CV-14 | Automated enforcement | Planned |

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
