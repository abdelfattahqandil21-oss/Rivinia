# Angular Forms integration

Status: PROPOSED

Requirements: SELECT-SEL-001 through SELECT-SEL-005, SELECT-COMBO-001, SELECT-LIFE-002 and FORMS-INT-001

## Compatibility matrix

| Integration | Evidence | Proposed direction and gate |
| --- | --- | --- |
| Angular Reactive Forms | Archived panel used value/touch metadata. Archived headless root also registered a ControlValueAccessor. Historical fixtures cover FormControl and formControlName. Angular 22.3.0 is pinned in the rebuild. | Use Angular ControlValueAccessor. Verify FormControl and formControlName in packed fixtures. |
| Angular template-driven Forms | Archived ngModel fixtures exist. Angular exposes ControlValueAccessor for this binding. | Use Angular ControlValueAccessor. Verify registration, external writes, user updates, disable and reset in a real ngForm. |
| Angular Signal Forms | Angular specifies FormValueControl with a value model and form-provided state bindings. Archived fixture exercise includes formField. | Use Angular FormValueControl. Verify Angular 22.3 round-trip, touch and validation, including host-directive exposure if chosen. |
| Rivinia Forms | FORMS-INT-001 keeps Select-based controls optional. The Forms spec has pending field and control contracts. The archived phone control composed Select and other field behavior. | BLOCKED for package-specific adapter and shared field contracts. Keep Select independently compatible with Angular. Forms may own specialized field composition after design admission. |
| Standalone or externally controlled | Archived manual binding and shared-controller examples establish use cases. | One authority per control. A controlled application write and a form binding cannot both own the value. Exact conflict behavior and binding surface require approval. |

Sources: [Angular custom controls and interoperability](https://angular.dev/guide/forms/signals/custom-controls), [Angular ControlValueAccessor](https://angular.dev/api/forms/ControlValueAccessor), and [Rivinia Forms requirements](../forms/README.md).

## Synchronization and events

- Angular owns model, validators, reset defaults, disabled state and dirty, touched, required, pending and invalid metadata when bound. Selection is a single coherent projection of that value and one commit path. A framework model, private engine and adapter must avoid independent writable copies with competing effects.
- A valid external value, including an initially absent or disabled option, updates display and selection without a user callback. An actual user mutation emits once through the binding path and any separately approved notification contract. Reconciliation, draft/search updates, repeated no-op clears and navigation emit no user value event. Verify changes with Angular's updateOn policies and independently of framework-generated form events.
- The logical focus boundary includes trigger/input, popup and admitted owned descendants. Touch is generated when focus leaves the boundary. Internal transitions, Escape restoration within the widget, initialization and programmatic reset do not independently generate touch. Treat transient null relatedTarget and portalled descendants with a scoped focus check. A later genuine blur must still report after reset.
- On form disable, reject new open and stale commit, close the session, preserve value and reject detached or disabled refocus. Re-enable stays closed. Readonly and disabled need distinct rules if both surfaces are admitted. Inputs for forms metadata may reflect framework updates without creating a second source of truth.
- Reset applies the value emitted by Angular, including non-nullable defaults, and preserves framework pristine/untouched state. The Select layer never synthesizes a user commit. A value write alone cannot distinguish reset from another write in all adapter shapes. Reset-specific query and overlay effects are **BLOCKED** without a verified framework signal.
- Validation is form-owned. Map required, invalid, pending, errors and descriptions through admitted field semantics. An option missing from the current page cannot alone invalidate the model. Required-multi emptiness and async validation need fixture coverage.

The compatibility matrix is design evidence. The CVA and Signal Forms bindings are independent adapters over one authority. Exactly one adapter is active per control. Exact signatures, provider placement and any Rivinia-specific adapter remain **BLOCKED** pending explicit approval and runtime proof.
