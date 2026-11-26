# File Naming

## CV-NAME-003: Source files

Use kebab-case responsibility names and meaningful
dot suffixes where a recognized artifact role exists.

Examples:

- overlay.coordinator.ts
- ownership.registry.ts
- select.controller.ts
- select.component.ts
- select-trigger.directive.ts
- overlay.types.ts
- overlay.tokens.ts
- compute-position.ts

Pure functions do not require artificial class-role suffixes.

Avoid common.ts, helpers.ts, misc.ts, new-popup.ts,
legacy-popup.ts, and versioned implementation filenames.

## CV-NAME-004: Related artifacts

Related component files share the same basename:

- select.component.ts
- select.component.html
- select.component.css
- select.component.spec.ts

Test filenames identify the tested responsibility.

Standard configuration and package entry-point filenames
follow their toolchain contracts.

## CV-NAME-005: Directory names

Use kebab-case and meaningful ownership boundaries.

Avoid folders that exist only to contain another
generic folder or a single unnecessary abstraction.

Enforcement: filesystem naming and ownership checks.
