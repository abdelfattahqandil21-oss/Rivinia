# Search and loading

Status: PROPOSED

Requirements: SELECT-SRCH-001 through SELECT-SRCH-005, SELECT-COMBO-001, SELECT-COMBO-002, SELECT-HIST-001 through SELECT-HIST-003, SELECT-UI-002

## Search session

The selected value, editable draft, active option and optional recent entries are distinct. The proposed transient query is cleared after accepted close and starts empty on open. A denied close preserves query, active option, focus and results. No synthetic user query notification on reset. Once the filtered collection changes, retain an eligible current active key or choose the first eligible result. An editable single surface can display its committed label outside editing. Draft query changes never commit free text, clear selection or act as commands to the form.

Local search proposes trimmed, case- and accent-insensitive label substring matching, with an explicit locale and Arabic handling for tashkeel, tatweel and alef forms from the archived tests. Normalize both local query and label for comparison only. Compose/decompose consistently, strip Arabic marks and tatweel, and fold approved alef forms. Keep original labels, payloads and IDs intact. Validate policy for invalid or missing locale and representative Arabic cases before approval. Core typeahead takes a caller-provided normalizer and does prefix navigation. It is independent of filtering, with its own timed buffer and no filtering or remote requests. During IME composition preserve native editing, suppress selection keys and remote search updates, and publish the completed query once, accounting for engines that also send a final input event. Horizontal caret motion, modifiers and Space in an editable field stay native.

Remote search emits committed query intent to the consumer. The consumer owns normalization agreement with the backend, debounce, fetch, abort cooperation, cursor, authorization, cache and retry policy. Treat returned order and filtering as authoritative. Additional client filtering requires an explicitly approved mode. Clear Search resets the draft and its result generation while preserving committed values. Clear Selection changes the committed value through the mutation contract while preserving the current draft by default. Recent selections are a separate optional feature with approved user-commit triggers and user, tenant and dataset scope. Pinning and search history require separate policies. Nothing in baseline selection creates persistent records.

## Results and pagination

| State | Proposed surface |
| --- | --- |
| Initial load | Busy/status feedback until the first eligible result or failure. |
| Search refresh | Indicate pending state separately. Proposed display uses the last accepted results only when labeled and presented as stale, with selection disabled until the new generation is accepted. |
| Empty | Successful base dataset with no options and no active query. |
| No results | Successful accepted query with zero matching results. |
| Error | Initial and refresh failures have distinct context. Map safe localized copy and retry to the consumer. Do not confuse error with no results. |
| Load more | Keep current rows, active state and scroll. Show progress or retry adjacent to the collection. |
| Exhausted | Stop requesting additional pages. A known total and cursor termination may be verified separately. |

Track selected, visible, loaded and server-total counts independently. Virtual viewport count is a separate measurement. Unknown totals remain unknown. One page request per session, query generation and cursor is eligible at any time. Deduplicate repeated near-end intent while pending and stop on exhaustion. Validate a page as one update, preserve server order, and reject duplicate keys without partial merge. If overlapping pages are normal for an approved backend contract, define overlap reconciliation before admitting it.

The strict validation policy for the optional remote-data adapter rejects any non-null next cursor already accepted in the current search generation, including a return to an earlier cursor. A rejected page preserves the accepted rows, cursor and total and may be retried. A new search (including the same query), cancellation or disposal clears cursor history. If a page omits total, the last known total remains authoritative within that generation; reject a page that would exceed it. A supplied replacement total must be valid for the resulting collection. Unknown totals remain unknown. Cursor termination remains independent of total. These rules concern the optional data adapter, not consumer-owned transports or caching.

Use request identity through result publication. Starting a new query invalidates prior refresh and page eligibility synchronously. A completion checks live owner, session, generation and cursor before changing data, errors or pending flags. Cancellation is cooperative. Late success and error both lose authority, even if they arrive after a close, disable, retry or destruction. Reentrancy during abort or event emission must leave only the current operation eligible. Use the [Core operation contract](../core/operations/latest-operation-contract.md) where a consumer or integration owns operation handles. Never rely on abort alone. A later session may use a consumer cache through fresh, explicitly eligible input. The public intent/result protocol, overlap and caching semantics are **BLOCKED** pending approval.

## Field search implementation

The field owns the editable input and the controller owns the transient query separately from the committed selection. Open starts with an empty query. Close and cancel clear the query and preserve the existing immediate or staged selection lifecycle. The panel presents results and status. An editable combobox keeps focus on its input and identifies a mounted active option with aria-activedescendant. The standalone listbox keeps its own focus and keyboard contract. Arrow keys navigate from the editable field, Enter commits an eligible option, and IME composition suppresses selection and query publication until completion. Escape remains coordinated by the shared overlay. The control row is the overlay origin so field actions, including Clear, remain inside the known pointer boundary. The listbox is the scroll container for active-option reveal.

The internal Select search engine prepares the loaded option labels and filters them using trimmed case-insensitive substring comparison. Comparison strips combining marks and Arabic tatweel and folds alef forms. Original labels, values and keys are preserved. Prepared labels are reused for query edits. The existing comparison uses locale-independent lowercasing. Custom fields, matching policy and explicit locale currently have no public interface. External search continues through the separate data layer without applying local filtering.

Tree search can reuse the matcher on its own loaded labels. The tree owns ancestor inclusion, expansion and selection policy. Its field integration remains pending. The public bindings are preserved. Consumers with custom tests or selectors for the panel searchbox should target the field combobox for searchable Select. The visual variants and selected-value presentation require a separate review against Figma.
