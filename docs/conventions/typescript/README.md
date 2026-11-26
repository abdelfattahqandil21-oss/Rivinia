# TypeScript Conventions

Convention: CV-03

## CV-TS-001: Strict compiler baseline

The target library compiler profile requires:

- strict
- noUncheckedIndexedAccess
- exactOptionalPropertyTypes
- noImplicitOverride
- noImplicitReturns
- noFallthroughCasesInSwitch
- noPropertyAccessFromIndexSignature
- isolatedModules
- forceConsistentCasingInFileNames

Evaluate verbatimModuleSyntax against the actual
Angular and packaging toolchain.

Require full declaration checking with skipLibCheck
disabled in the applicable verification profile.

Compiler targets, module resolution, and supported
versions are established during toolchain design.

## CV-TS-002: Type safety

Do not introduce explicit any, implicit any,
unchecked assertions, or double casts.

Use unknown at untrusted boundaries and narrow
through validation or type guards.

Do not use non-null assertions to hide absent state.

Legitimate platform or framework typing limitations
require a narrowly scoped approved exception.

## CV-TS-003: Type modeling

Prefer discriminated unions for distinct states.

Use optional properties for genuine absence.
Include undefined explicitly only when it is part
of the intended contract.

Model invalid state combinations out of the type
system where practical.

## CV-TS-004: Public contracts

Public functions and methods have explicit
meaningful parameter and return contracts.

Use type-only imports and exports where appropriate.

Runtime dependency injection tokens must remain
runtime imports.

Do not expose third-party implementation types
without an approved dependency contract.

## CV-TS-005: Generics

Generics express relationships, not unnecessary
abstraction or unrestricted type parameters.

Constrain only what the implementation requires.

Avoid generic defaults that silently erase useful typing.

## CV-TS-006: Immutability

Expose readonly collections and contracts when mutation
is not an intended consumer capability.

Readonly does not imply deep runtime immutability.
Document snapshots, references, and mutation semantics.

## CV-TS-007: Suppressions

Do not use ts-ignore or ts-nocheck.

Use ts-expect-error only for justified negative
type tests or explicitly approved narrow exceptions.

Do not weaken compiler options to pass validation.

Enforcement: compiler, typed ESLint, declaration tests.

References:

- https://www.typescriptlang.org/tsconfig/
- https://www.typescriptlang.org/tsconfig/exactOptionalPropertyTypes.html
- https://www.typescriptlang.org/tsconfig/noUncheckedIndexedAccess.html
