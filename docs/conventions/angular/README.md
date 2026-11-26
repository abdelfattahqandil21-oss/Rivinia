# Angular Conventions

Convention: CV-04

## CV-NG-001: Framework baseline

Use the approved Angular 22 toolchain.

Verify API stability and signatures against the actual
installed Angular version before implementation.

Prefer standalone composition and native Angular APIs.

Do not reimplement Angular dependency injection,
reactivity, forms, or rendering.

## CV-NG-002: Change detection

Respect the installed framework's default strategy.

Angular 22 historical evidence identifies OnPush
as the default; verify production behavior.

Do not switch to Eager to hide reactivity defects.

Support zoneless consumers and verify zone-based
compatibility where the package contract requires it.

## CV-NG-003: Reactive APIs

Prefer signal inputs, outputs, queries, computed,
and appropriate model contracts.

Use effects for external synchronization, not
ordinary derivation or redundant state propagation.

Keep Angular-managed input, output, and query
references readonly where appropriate.

## CV-NG-004: Dependency injection

Use inject and explicit provider contracts.

Provider scope must match ownership and lifetime.

Do not create application-wide mutable singletons
for state that belongs to independent component instances.

Do not introduce injection tokens without a real
substitution, configuration, or ownership boundary.

## CV-NG-005: Rendering

Use semantic templates, stable tracking identities,
and appropriate Angular rendering lifecycle APIs.

Measure DOM only when the relevant browser and
render lifecycle permit it.

Keep template computation inexpensive.

## CV-NG-006: Forms

Verify actual supported CVA, reactive, template-driven,
and Signal Forms integration contracts.

Do not claim support that was not implemented and tested.

Separate value, draft, committed, disabled, touched,
dirty, validation, and pending state.

Keep validation and business persistence consumer-owned.

## CV-NG-007: Compiler

Require strictTemplates, strictInjectionParameters,
and strictInputAccessModifiers.

Review extended diagnostics and fail meaningful
contract violations.

Do not hide template errors using arbitrary $any calls.

Enforcement: Angular compiler, Angular ESLint,
production builds, and consumer integration tests.

References:

- https://angular.dev/style-guide
- https://angular.dev/reference/configs/angular-compiler-options
