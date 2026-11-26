# Method and Operation Naming

## CV-NAME-012: Operation vocabulary

| Verb | Meaning |
| --- | --- |
| create | Construct a new entity |
| initialize | Prepare an existing entity |
| register | Add an entity to a registry |
| unregister | Remove registration |
| connect | Establish a connection |
| disconnect | Terminate a connection |
| attach | Associate a resource with a host |
| detach | Remove that association |
| activate | Enable active behavior |
| deactivate | Stop active behavior without ending the entity |
| update | Modify existing state |
| resolve | Determine a result using inputs and rules |
| compute | Calculate a result |
| validate | Evaluate validity |
| assert | Throw on invariant violation |
| cancel | Request cancellation of an operation |
| reset | Restore the defined initial state |
| clear | Empty the relevant contents |
| dispose | End a disposable resource or handle lifetime |
| destroy | End an owning entity lifetime |

Do not use these verbs interchangeably.

## CV-NAME-013: Lifecycle semantics

Every lifecycle operation must document whether it is
terminal, reversible, idempotent, synchronous, or asynchronous.

Do not expose multiple cleanup methods that perform the
same operation without a real contractual distinction.

## CV-NAME-014: Queries and commands

Use is, has, can, and should for meaningful predicates.

Use get for retrieval and find when absence is expected.
Use require for retrieval that fails when unavailable.

Queries must not hide unrelated state mutations.

Avoid vague names such as process, execute, or handle
without a domain-specific responsibility.

Enforcement: naming checks, contract review, lifecycle tests.
