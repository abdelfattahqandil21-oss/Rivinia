# Symbol Naming

## CV-NAME-006: Runtime classes

Use PascalCase.

Public runtime classes use the Rivinia prefix.
Internal classes use their responsibility name without
an unnecessary brand prefix.

Examples:

- RiviniaOverlayCoordinator
- RiviniaSelectComponent
- OverlaySession

Angular framework-generated or externally mandated names
may require explicitly documented exceptions.

## CV-NAME-007: Types and interfaces

Use PascalCase and domain-specific terminology.

Examples:

- OverlayPlacement
- SelectOption
- ModalResult
- OwnershipScope

Do not prefix interfaces with I or types with T merely
to identify the TypeScript declaration kind.

Use Rivinia only when needed for a meaningful public
namespace or to avoid ambiguity.

## CV-NAME-008: Members and functions

Use camelCase for variables, properties, methods,
functions, and ordinary object keys.

Use descriptive generic parameters when their
roles differ: TValue, TItem, TResult, TKey.

Avoid Hungarian notation and unexplained abbreviations.

## CV-NAME-009: Constants

Use UPPER_SNAKE_CASE for fixed module-level constants
and injection tokens.

Use ordinary camelCase for local values and
runtime-created state, even when declared with const.

Injection tokens use RIVINIA_ followed by the
domain and responsibility.

Enforcement: typed linting and export-aware checks.
