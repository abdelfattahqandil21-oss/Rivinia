# Select implementation candidate

Status: IMPLEMENTATION CANDIDATE / VERIFICATION PENDING

Baseline: 72cf495a3c5397807305dd3d4135dd00f5272ae5 plus supplied worktree.

This candidate implements the owner's requested shared behavior-first direction.
The following concrete design choices are proposed for owner review with the
implementation; they do not supersede the existing decision register or certify
any unexecuted acceptance gate.

## Runtime architecture

The dependency chain is `@rivinia/select` (kernel) → `/headless` →
`/ui`, `/list` and `/combobox` (presentation consumers). Values and
option types flow into the presentation through the headless entry. The
kernel owns selection and collection interaction primitives. The
presentation entries are siblings and can be imported independently.
The `/tree` controller specializes kernel selection for hierarchical
data. The tree presentation consumes its headless controller in the same optional entry.
The `/data` adapter supplies options to a consumer and remains independent
of presentation and interaction lifecycle.

The root selection engine owns option identity, committed values and ordered
selection. The headless controller composes that engine with transient query,
active option and staged interaction state. Its internal local matcher prepares
option labels for Arabic and Latin substring comparison. The same controller
supports the inline listbox and the editable field. The editable input owns DOM
focus and exposes the mounted active option through `aria-activedescendant`.
The standalone listbox owns its own DOM focus.

The floating adapter passes the field row to Core as the overlay origin.
Core handles positioning, visibility, dismissal and resource cleanup. Select
owns the field, selection display, panel contents and option scrolling. The
data adapter separately manages the current request, cursor and loading state
using Core operation authority. The consumer supplies the transport.

The existing Desktop consumer imports the root types, the ready-made control
from `/ui` and value types from `/headless`. Preserve those imports in the
next candidate unless the owner approves a migration. The local matcher has
no public entry point. The tree entry exposes the headless controller and its floating presentation.
Nodes select independently from expansion. A matched descendant retains its ancestor path.

## Public entry points

| Entry | Responsibility |
| --- | --- |
| `@rivinia/select` | Keyed selection and listbox session extension contracts |
| `@rivinia/select/headless` | DOM-independent interaction controller, Angular field binding, listbox and option directives |
| `@rivinia/select/list` | Inline single or multiple listbox |
| `@rivinia/select/ui` | Floating field and results listbox with optional in-field search and Apply/Cancel |
| `@rivinia/select/combobox` | Editable single-value combobox; no free-text commit |
| `@rivinia/select/data` | Explicit latest-intent remote search and page adapter |
| `@rivinia/select/tree` | Non-cascading tree controller and floating tree presentation |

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

Select and ComboBox inherit Theme semantic colors for selection, hover, focus
and disabled text. The field also reads the Theme control height and radius.
Consumers can override component tokens on the field host. Floating Select
exposes independent `labelMode`, `appearance` and `size` settings. External,
floating and stacked labels are available alongside the existing
placeholder mode. The small, medium and large sizes resolve through Theme
control-height tokens. A selected single option displays a checkmark.
The Clear action uses an icon with a localized accessible name and restores
focus when activated from the keyboard. Searchable multi-select displays
wrapping chips and keeps the editable query beside them. Removing a chip
uses its key independently of the visible results and preserves the current
query. In Apply mode chips reflect the working selection and Cancel restores
the committed values. Consumers can supply localized remove labels and
choose checkbox or checkmark indicators. The summary layout measures the actual labels, chip actions, counter and input budget before showing a localized overflow count. No dependency
on Theme, i18n, HTTP, Forms package, Popup, CDK, or a third-party behavior engine.
Consumer supplies localized labels. Optional entries are not eagerly imported by
the root. Core indexed navigation validates once per collection and uses binary
search for repeated movement. Package byte measurements are not application
bundle deltas.

## Presentation and data responsibilities

Most consumers start with `/ui` for a floating Select or `/combobox` for an
editable single value. Use `/list` for a permanently rendered listbox and
`/data` for a consumer-owned cursor loader. The root and `/headless` serve
custom integrations. The floating panel adapter is internal to the ready-made
floating controls. Recency helpers were removed from this candidate.

Open and close are interaction transitions owned by the floating control and
coordinated by Core. Option activation closes an immediate single selection.
Multiple selection and Clear keep the panel open. Apply commits the draft.
Cancel and Escape discard the draft and preserve the last committed value.
Tab proceeds natively, and focus returns to the field only when the closing
interaction still owns it. Pointer presses in the editable area open the
panel without requiring the chevron. Typing can also open a closed field.
Select, ComboBox and Tree Select use the Theme slow duration for a
compositor-friendly opacity entrance. Reduced motion removes the entrance
animation. The interaction closes immediately, and Select can fade its
panel decoration using the Theme fast duration. Keep
geometric transforms away from the option scroll container. Use the field
width as the preferred panel width, capped by the viewport. Limit the panel
height to the smaller of the configured maximum and the room guaranteed on
at least one vertical side of the measured field. Scroll the options within
the panel when the collection exceeds that height.

| Operation | Data responsibility | Proposed presentation |
| --- | --- | --- |
| Local filtering | Use prepared labels synchronously. | Render filtered rows or no-results text. |
| Initial remote load | Request the first page while no results are available. | Announce loading and use a few inert, fixed-height skeleton rows if the load persists. |
| Remote query refresh | Supersede the last query and keep committed values. | Show a compact searching status. Earlier results can remain for context only if they are explicitly ineligible for commit. |
| Load more | Use the current cursor. Deduplicate requests, append atomically and reject stale responses. | Keep existing rows interactive and show progress at the end. A failed page keeps existing rows and allows retry. |
| Empty or failed request | Distinguish a successful empty result from transport failure. | Show empty or no-results text as appropriate. Show an error and retry for transport failures. Form validity remains separately consumer-owned. |
| Large loaded collection | Virtualization is a renderer concern. Pagination controls the data that is available. | Keep ordinary rendering for smaller lists. Admit virtualization only with measured benefit and stable keys, mounted active descendants, focus and scroll continuity, and accessible position/count evidence. |

The floating Select accepts the adapter status and emits Load more and Retry
intents. Initial data loading uses inert skeleton rows. Search and append each
have their own status. The consumer remains responsible for request timing and
transport. Form pending is separate. Fixed-height virtualization is opt-in
with `virtualRowHeight`. The active row stays mounted and has explicit position
and collection-size metadata. Use the standard renderer for variable-height
options.

## Verification boundaries

The candidate has a packed Angular production consumer build, browser coverage
in Chromium, Firefox and WebKit, scoped Axe checks, responsive captures, and a
prerender/hydration check for the review route. Tree rendering, editable
multi-select and fixed-height virtual rows are implemented and have browser
coverage. Page Up and Page Down in a focused listbox use an estimated viewport
step based on the active row height, falling back to one eligible row.

Release verification still requires manual screen-reader checks, broader SSR
and hydration coverage, positioning and resource stress across supported
viewport and transform cases, and resolution of the R02, R04, R05 and R06
[overlay gates](overlay-integration.md). Variable-height virtualization,
virtualized page navigation, grid and table pickers, adaptive modal or sheet
hosts, advanced grouping and persistent history remain outside this candidate.
