# Core Architecture

Package: @rivinia/core

Core is the shared runtime foundation for Rivinia.

## Responsibilities

- Platform-safe primitives.
- Resource ownership and cleanup.
- Logical ownership and scope relationships.
- Shared overlay infrastructure.
- Reusable collection behavior.
- Operation coordination where justified.
- Shared environment and preference mechanisms.
- Optional diagnostics infrastructure.

## Non-goals

Core is not a UI component library.

Core does not own domain-specific selection,
calendar, dialog, notification, or table business rules.

Core does not replace Angular dependency injection
or implement a new reactive framework.

Core is not a miscellaneous utilities package.

Core does not contain repository release automation.

## Extraction policy

Read historical source and regression evidence.

Extract common mechanisms rather than domain policies.

Implement a capability only when its ownership,
consumers, invariants, lifecycle, and benefit
have been established.

Do not create all candidate abstractions eagerly.

## Runtime scope

Document-level infrastructure and application-level
ownership may have different lifetimes.

Independent consumers must not share mutable
domain state merely because they share infrastructure.

Detailed contracts belong to specs/core/.

See [capability inventory](capabilities.md).
