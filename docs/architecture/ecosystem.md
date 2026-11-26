# Ecosystem Architecture

Rivinia is Angular-first, modular, and headless-capable.

## Responsibility layers

1. Native platform and Angular primitives.
2. Shared Rivinia runtime infrastructure.
3. Domain-specific library behavior.
4. Optional ready-made UI and integrations.
5. Consumer-owned application behavior.

Use framework-independent algorithms where natural.
Do not sacrifice Angular integration for hypothetical
multi-framework support.

React, Vue, Solid, and other framework implementations
are outside the V2 rebuild scope.

## Ownership

Core owns reusable infrastructure mechanisms.

Domain libraries own their behavior, state,
configuration, and public product contracts.

Consumers own business policy, permissions,
application workflows, and data persistence.

## Engineering infrastructure

Build, release, dependency analysis, and test
orchestration are engineering tooling.

They do not belong in the consumer runtime bundle.

## Rebuild

No legacy compatibility layer is planned.

Previous contracts may be retained when justified,
but their implementation and evidence must satisfy
the new architecture.
