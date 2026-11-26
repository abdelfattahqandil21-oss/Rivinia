# Resource Contracts

Status: PROPOSED API CONTRACT

Requirements: CORE-RES-001 through CORE-RES-006

```ts
export interface ResourceHandle {
  readonly disposed: boolean;
  dispose(): void;
}

export interface ResourceScope extends ResourceHandle {
  own(cleanup: () => void): ResourceHandle;
}

export function createResourceScope(): ResourceScope;
```

## Ownership and failure semantics

A scope starts active and empty. Each successful own registers one cleanup and returns an independent disposal handle. Disposing a registration releases only that registration. Disposing a scope releases remaining registrations in reverse registration order. Mark a registration disposed before invoking its callback and the scope disposed before terminal cleanup. Each callback runs at most once; repeated disposal is a no-op. Registration after disposal throws without taking ownership; the caller retains responsibility for the unregistered resource.

Cleanup failure must not prevent remaining cleanup attempts. Aggregate cleanup failures after terminal cleanup; finalize the exception contract before implementation. Disposed resources cannot reactivate. Release already-acquired resources if later acquisition fails. Angular DestroyRef integration disposes the associated scope; pure ownership does not depend on Angular DI.

## Scheduling

Scheduled callbacks belong to an explicit lifetime. Cancelled or disposed pending callbacks must not mutate inactive state. Already-running synchronous code cannot be interrupted; callbacks that can reenter or yield must check eligibility before subsequent mutations. Use the relevant realm for frame scheduling and explicit clock boundaries where justified. No mandatory global timer or observer pool.

## Acceptance additions

- Independent disposal preserves sibling resources.
- Scope cleanup follows reverse registration order.
- Reentrant disposal does not repeat callbacks.
- Errors do not prevent remaining cleanup.
- Partial initialization failures roll back acquired resources.
- Superseded callbacks cannot update disposed state.

See [resource requirements](README.md).
