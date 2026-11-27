# Select implementation candidate

Status: IMPLEMENTATION CANDIDATE / VERIFICATION PENDING

Baseline: 72cf495a3c5397807305dd3d4135dd00f5272ae5 plus supplied worktree.

This candidate implements the owner's requested shared behavior-first direction.
The following concrete design choices are proposed for owner review with the
implementation; they do not supersede the existing decision register or certify
any unexecuted acceptance gate.

## Public entry points

| Entry | Responsibility |
| --- | --- |
| `@rivinia/select` | Keyed selection and listbox session extension contracts |
| `@rivinia/select/headless` | DOM-independent interaction controller, Angular field binding, listbox and option directives |
| `@rivinia/select/list` | Inline single or multiple listbox |
| `@rivinia/select/overlay` | Core-backed browser floating panel adapter |
| `@rivinia/select/ui` | Floating button and listbox with optional search and Apply/Cancel |
| `@rivinia/select/combobox` | Editable single-value combobox; no free-text commit |
| `@rivinia/select/data` | Explicit latest-intent remote search and page adapter |
| `@rivinia/select/history` | Bounded in-memory recency and consumer priority ordering |
| `@rivinia/select/tree` | Non-cascading headless tree traversal and selection; renderer not admitted |

The root uses the existing supplied/projected option engine, with stable string
or finite numeric identity. Payloads may be arrays in single mode; mode and
commit policy are fixed at construction. The Angular public value type is a
union of payload, readonly payload array and null. Null represents absence and
is accepted as a multiple reset; a user clear emits an empty array in multiple
mode. Consumers supply a stable key extractor and immutable option array.
Same-key replacement preserves committed payload; labels reconcile against
available data. Invalid identities and duplicate keys fail atomically.

A transient query is reset on close and starts empty on reopen. Search is
separate from committed values, and local normalization is comparison-only.
For externally loaded data use the explicit data entry to guard stale results;
call search on open and cancel on close. The control does not own transport.
Draft changes are not committed until Apply; cancel and external writes restore
or replace the draft. Clear while a draft is open clears only the draft.

Angular ready-made controls implement FormValueControl structurally with `value`
model, `touch` output, and optional form-owned metadata; no legacy CVA is
registered. The form owns validation. Tests exercise Reactive, Template-driven,
Signal Forms and FormBuilder; consumer AOT verification remains necessary.
The consumer supplies a deterministic, document-unique `controlId` for every
rendered control, including across SSR/hydration and application roots.

The basic UI uses component -> semantic -> fallback CSS tokens. No dependency
on Theme, i18n, HTTP, Forms package, Popup, CDK, or a third-party behavior engine.
Consumer supplies localized labels. Optional entries are not eagerly imported by
the root. Core indexed navigation validates once per collection and uses binary
search for repeated movement. Package byte measurements are not application
bundle deltas.

## Verification boundaries

Run the build, type checks, unit tests, package checker and static gates supplied
with this candidate. Full packed AOT consumer installation, real browsers,
manual screen reader acceptance, geometry across viewport and transform cases,
R04 sibling and R05 pointer policy, R06 dynamic sizing, resource stress, and
SSR/hydration proof remain open. Page Up/Down in a focused listbox uses an estimated viewport step from the
active row height, falling back to one eligible row. Mixed row heights and
virtualized page navigation require further browser evidence.
Tree rendering, virtual scrolling, editable multi, grid/table picker, adaptive
modal/sheet/fullscreen hosts, advanced grouped UI and persistent history remain
separate scope. Do not mark VERIFIED or READY_FOR_DEPLOY based on this script.
