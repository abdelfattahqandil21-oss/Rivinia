# Visibility and Stability

## CV-API-001: Contract categories

Public: supported consumer-facing contract.

Extension: deliberate customization or composition contract.

Internal: package-owned implementation contract.

Private: implementation detail of an owning entity.

Protected extension: subclass contract only when
inheritance is intentionally supported.

Template-only protected members are not supported
consumer inheritance contracts.

## CV-API-002: Language visibility

TypeScript visibility and package API stability
are separate concepts.

Use private or ECMAScript private fields according
to runtime encapsulation requirements.

Do not treat an internal annotation as runtime protection.

Do not expose writable state merely to support testing.

Enforcement: declaration analysis, linting, API review.
