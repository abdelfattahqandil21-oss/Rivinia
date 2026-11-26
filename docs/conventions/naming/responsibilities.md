# Responsibility Vocabulary

## CV-NAME-010: Responsibility-based names

A class name must communicate its actual responsibility.

| Term | Responsibility |
| --- | --- |
| Controller | Owns the state and behavior of an entity |
| Coordinator | Coordinates multiple independent participants |
| Registry | Registers, retrieves, and unregisters entities |
| Resolver | Determines a result from inputs and rules |
| Observer | Observes and reports changes |
| Scheduler | Coordinates execution timing |
| Adapter | Translates between different contracts |
| Factory | Constructs entities |
| Store | Owns stored state and its mutations |
| Session | Represents a bounded interaction lifetime |
| Handle | Exposes controlled access to an existing entity |
| Scope | Represents ownership or lifetime boundaries |
| Context | Provides relevant execution information |
| Policy | Defines behavioral constraints |
| Strategy | Supplies replaceable behavior |
| Service | Provides a cohesive service |
| Manager | Manages entities when no more precise term fits |

Angular Injectable is not a reason to use Service
instead of a more accurate responsibility name.

## CV-NAME-011: Abstraction discipline

Do not create a Controller, Service, Registry, or Factory
when a pure function or existing primitive is sufficient.

Avoid catch-all managers and utility classes.

Enforcement: architecture review; syntax alone cannot
prove the semantic correctness of a responsibility name.
