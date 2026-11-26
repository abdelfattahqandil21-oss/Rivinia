# State and Event Naming

## CV-NAME-015: State

Use descriptive nouns for data and meaningful predicates
for boolean state.

Examples: selectedItems, selectedCount, isOpen, canClose.

Do not append Signal to every signal-backed property.

Use a dollar suffix only for Observable-valued members
where the convention improves interoperability.

## CV-NAME-016: Mutation

Keep writable state private to its owner.

Expose readonly signals or other readonly contracts
and explicit mutation operations.

A readonly reference to a WritableSignal does not
make the signal itself readonly.

## CV-NAME-017: Events

Name events after the occurrence they represent.

Examples:

- selectionChange
- opened
- closed
- requestFailed

Do not prefix Angular outputs with on.
Internal handlers may use handleKeydown or handleSelection.

Distinguish requests, notifications, guards, and completed
operations. An output is not implicitly a cancellation guard.

Enforcement: Angular linting, typed linting, API review.
