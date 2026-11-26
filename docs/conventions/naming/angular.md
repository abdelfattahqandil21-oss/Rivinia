# Angular Naming

## CV-NAME-018: Selectors and pipes

Component selectors use rv- and kebab-case.

Directive attribute selectors and pipe names use
the rv prefix and camelCase.

Examples:

- rv-select
- rvSelectTrigger
- rvTranslate

Inputs and outputs do not repeat the library prefix.

## CV-NAME-019: Angular artifact names

Components, directives, and pipes use their meaningful
Component, Directive, and Pipe class suffixes.

Rivinia deliberately retains these artifact roles
for public-library discoverability.

Injectables use their actual semantic responsibility.

## CV-NAME-020: Providers

Use provideRivinia<Capability> for public provider functions.

Use injectRivinia<Capability> only when an injection
helper supplies a useful documented contract.

Use create<Capability> for construction and
define<Capability> for declaration or configuration
when those semantics genuinely differ.

## CV-NAME-021: Style namespaces

Library-owned CSS classes use rv-.
Custom properties use --rv-.
Library-owned data attributes use data-rv-.

Do not rename native platform attributes or consumer
business identifiers to satisfy branding rules.

Enforcement: Angular ESLint and namespace checks.

Reference: https://angular.dev/style-guide
