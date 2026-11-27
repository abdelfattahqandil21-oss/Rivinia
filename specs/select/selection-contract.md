# Selection and option collection

Status: PROPOSED

Requirements: SELECT-SEL-001 through SELECT-SEL-005, SELECT-COMBO-001, SELECT-LIFE-002

## Value and identity alternatives

TValue is the consumer payload. TKey is the stable option identity used for lookup, selection and reconciliation. Two admissible binding directions are under review. Payload binding preserves domain-shaped form values but requires deterministic key extraction and cannot round-trip indistinguishable payloads at distinct keys. Key binding round-trips identity directly and supports ambiguous payloads, but consumers must resolve payloads and labels themselves. A tagged value representation would distinguish empty and selected-null values while adding a wrapper to every binding. An untagged nullable scalar is simpler if null is reserved for absence. **BLOCKED** until the owner approves binding direction, null policy, comparator, empty payloads and failure semantics.

## Committed values

Stable option keys govern identity through filtering, reordering, object replacement and temporary absence. Propose a nullable single value and an ordered, readonly multi-value sequence with an empty sequence for no picks. External writes replace the ordered selection atomically. Interpret shape from the fixed mode, never from an array check alone. In single mode an array-valued TValue is one payload. In multiple mode the outer ordered sequence contains TValue elements, including arrays when allowed. Mode is fixed for a control lifetime in the proposed baseline. Runtime migration between modes is **BLOCKED** until there is a value-conversion contract.

Propose equality by stable key, with direct finite number or string identity for suitable primitives and a caller-supplied mapping for other payloads. Keep number and string keys distinct. The archived generic controller admitted symbols, while the archived Angular composition used strings and numbers. Core's CollectionKey is a string or number and rejects nonfinite numbers at its collection boundaries. Symbol description, string coercion, array index and mutable display text can collide or change. Use separate DOM IDs with a type-aware encoding and document-unique instance namespace.

Reject duplicate option keys and duplicate selection identities atomically, preserving the prior snapshot. Duplicate display labels are valid. Equal values that derive the same key are duplicates. Distinct keys representing identical externally observable values cannot round-trip through a value-only binding unless there is an unambiguous inverse. Their public representation and comparator policy remain **BLOCKED**. Validate that an option payload maps back to its declared key under a value-based contract.

## Proposed mutations and reconciliation

| Input | Committed value | Collection and interaction |
| --- | --- | --- |
| Eligible user single pick | Replace with the picked value once. A same-identity pick may complete the interaction without a duplicate value event. | Close the session on accepted pick. |
| Eligible user multi pick | Add at the end or remove in place. Re-adding appends. | Preserve active option, query and scroll while eligibility is unchanged. |
| Clear | User clear produces the empty value only when changed. External clear follows form synchronization rules. | Keep collection intact. A standalone user clear keeps query and focus unless the approved host contract says otherwise. |
| External write/reset | Accept valid values even when corresponding options are currently unavailable or disabled. No user commit notification. | Reconcile display without synthesizing navigation or opening the control. |
| Label or value change under the same key | Keep the committed payload until a real selection mutation or external write changes it. | Refresh display label and metadata. An approved explicit value-reconciliation policy would be needed to refresh committed object payloads automatically. |
| Option temporarily absent | Retain committed value and last available selected label. | If no label has ever been available, use an approved unresolved-value display. Label fallback and exposed metadata are **BLOCKED**. |
| Option returns, including after a page change | Preserve selected identity and order. | Reconcile the label to the current option record without generating a value event. |
| Explicit invalidation or removal from selected values | Only a consumer-authorized mutation can remove a now-disallowed value. | Ordinary collection removal alone never mutates the model. |
| Disabled transition | Preserve existing values. Refuse user selection, removal and clear while disabled. | Close the active session and reject late interaction. Re-enable without reopening. |

Selected, active, hovered and disabled states are independent. A disabled option remains visible when eligible for the filter, exposes its disabled status, and rejects commit. The proposed navigation eligibility skips disabled options. Any ability to remove an already selected disabled value via an explicit removal affordance needs the same policy across keyboard, pointer and forms.

## Registry lifecycle

One authoritative source per control, either a supplied collection or projected option registrations. Mixing sources is **BLOCKED** without precedence and reconciliation rules. A registration owns its metadata and identity for its lifetime. Metadata updates use the existing registration. Key changes are a remove plus new admission after validation. Registration disposal ends membership without clearing selection. Replacing or appending batches requires validating the complete proposed result before mutating Core handles. Reorders reflect authoritative keys and order, including items outside the viewport. Select owns validation, transaction semantics and reactive publication. Select publishes of a coherent reactive snapshot after a successful update. Dispose owned handles on control destruction. Validate reentrant updates and stale registration callbacks against both the current control and registration identity. A retired callback cannot modify a same-key replacement. Independent controls maintain separate registries, lifetimes and rendered maps.

A renderer window only registers rendered DOM bindings. It cannot remove data membership or erase a selected label when a row leaves the viewport. Selected label memory is bounded to currently committed keys. Key maps, rendered bindings and pending reveal resources should be released at their owner's lifetime boundary. Test that repeated equivalent inputs converge and rapid updates cannot expose mismatched selection, active key and option metadata.
