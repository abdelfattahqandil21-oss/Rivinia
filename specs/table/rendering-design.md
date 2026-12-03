# Rendering, visual design and accessibility

Status: PROPOSED

Target: 2.0.0-alpha.2

## TABLE-RENDER-001: Appearance

Single native renderer, CSS-only variants; appearance does not change query behavior or recreate row DOM. Candidate public names and defaults:

| appearance | Visual contract |
|---|---|
| `outline` (default) | perimeter border, horizontal separators, rounded wrapper token |
| `filled` | tinted surface, restrained horizontal separators |
| `underline` | horizontal separators only, no perimeter |
| `plain` | no separators/perimeter; spacing and typography provide structure |
| `grid` | perimeter plus horizontal and vertical cell borders; not CSS Grid or ARIA grid |

Independent `density: 'compact'|'comfortable'|'spacious'` (comfortable default), `headerAppearance: 'plain'|'filled'|'brand'` (filled default), `striped`, `hoverable`, `showIndex`, `stickyHeader` (false defaults). Tokens control radius, padding and sizes instead of numerous inputs. Candidate spacing prototypes 8/12/16px block padding, not approved pixel contract; verify touch and text zoom. Color is not sole status cue. No appearance-specific controllers or separate components.

Theme fallback chain component token → existing semantic token → standalone CSS fallback. Active Select CSS already reads `--rv-color-surface`, `--rv-color-text`, `--rv-color-border` and `--rv-color-focus`. Theme exposes these through its styling mappings along with motion duration tokens. Confirm Table’s specific fallback mapping during visual review; do not shadow inherited tokens on host. Candidate tokens `--rv-table-bg`, `--rv-table-border-color`, `--rv-table-radius`, `--rv-table-header-bg`, `--rv-table-header-color`, `--rv-table-row-hover-bg`, `--rv-table-row-selected-bg`, `--rv-table-row-stripe-bg`, `--rv-table-cell-padding-block`, `--rv-table-cell-padding-inline`, `--rv-table-focus-color`, `--rv-table-row-error-bg`, `--rv-table-skeleton-bg`, `--rv-table-skeleton-highlight`, `--rv-table-motion-duration`. Use logical properties, no !important or ::ng-deep, support RTL, light/dark, high contrast, reduced motion, standalone styling and optional Theme. CSS classes rv-; library data attrs data-rv- (not unprefixed data-state).

**Acceptance:** five appearances × light/dark × LTR/RTL, density, hover, selection, error, loading, CSS/SCSS/Tailwind/Bootstrap integration without dependencies; changing appearance preserves tracked DOM/focus.

## TABLE-RENDER-002: Native HTML renderer

Prefer actual table, caption, colgroup/col, explicit thead/tbody/tfoot, tr, th and td. Use normal table layout, optional fixed layout only with a width contract. Never use display:contents or CSS Grid as the default renderer; no arbitrary wrappers between table/sections/rows. Angular @for tracks stable keys; `$index` used for display only. Index column optional, may be page-local or continuous according to pagination knowledge; no persistent per-row index field solely for display. Utility columns (index/selection/actions) must be included in rendered colspan but excluded from logical business column indices. Header/footer and body share one consistent column layout. Native horizontal scroll default on mobile, no forced card conversion. Sticky headers/columns use logical offsets, test stacking, overflow, border model and RTL. Resize/measurement only when enabled, batched frame read/write, release observers. Column hide/reorder may require span re-resolution; width-only change should not rerun query.

**Acceptance:** valid parsed DOM, actual merged geometry, 320–1440px, zoom 200%, overflow keyboard access, dynamic content, nested table, print, all target engines.

## TABLE-RENDER-005: Span semantics

Use native positive integer rowspan/colspan after validation; no zero/negative/NaN, no implicit rowspan=0. Candidate column options `rowSpan: number | ((ctx) => number)` and `colSpan: number | ((ctx) => number)`; optional contiguous equal-value merge sugar `merge` and combined resolver `span` only if actual use case justifies another API. Row/column groups and header paths independently defined. Resolver receives logical visible coordinates and row identity, pure synchronous, no DOM lookup. Layout resolves an anchor and covered positions; covered cells not rendered. No eager full dataset matrix. Recompute when rendered rows/order/columns/span rules change, not on hover/selection. Validate bounds, overlaps and region ownership. Page-local span policy: no span crosses page or tbody row-group boundary, no silent clipping of explicit invalid spans; explicit page-local group merge may calculate valid clipped extent. Default reject invalid span configuration with diagnostic and safe non-merged layout or explicit error; precise failure UX is approval gate. Never merge synthetic selection/index/action columns across business cells by default. No span across pin regions; nested details break span region. Header group association uses actual colgroups/row groups when applicable; complex cross-cutting hierarchies use explicit id/headers instead.

**Acceptance:** normal fast path, row/col span combined, hidden/reordered columns, pagination split, invalid overlap/overflow, group/summary rows, deletion of anchor, keyboard anchor resolution, SSR deterministic geometry.

Candidate implementation comparison: no-span fast path; dense page-local matrix O(P×C) storage and O(1) owner lookup; sparse rectangles O(S) storage with O(S) naive lookup, or row interval/sweep index with extra storage; choose after adversarial benchmarks. Row interval storage depends on total row extents, not just count S. Full data grid never allocated for a single merged cell on another page. Page-local scan O(P×C) if callback inspected per cell, even with sparse storage. No universal O(1) promise for merged lookup.

## TABLE-RENDER-003: Template and loading presentation

`rvToolbar` is an admitted optional `ng-template[rvToolbar]` slot. It is
context-free, appears before and outside the native `<table>`, and accepts one
template containing any number of consumer-defined controls or layout rows.
It replaces the built-in search toolbar when present. It has no filter model,
default fields, debounce, submit/apply event, query binding or API behavior.
The consumer owns its form state, validation, layout, debounce, requests,
cancellation, response mapping, export actions and business rules; it updates
the `rows` input when its result changes. No projected toolbar is required for
simple use. Without one, `[searchable]="true"` retains the optional built-in
search. The existing managed `load` query path is independent and optional.

Other candidate selectors include `rvCell`, `rvHeader`, `rvEditor`, `rvFilter`
keyed by column ID; `rvRowActions`, `rvRowDetails`, `rvFooter`, `rvSkeleton`,
`rvEmpty` and `rvError`. Use typed context guards with an input carrying the
column type when value inference is required. A string ID alone does not carry
that type. Verify actual Angular inference with positive and negative fixtures.
No arbitrary DOM extraction to build model. Example
`<ng-template rvCell="status" let-row>{{ row.status }}</ng-template>`:
proposed implicit row plus named context/value; validate template type inference.
Consumer may compose Select/Datepicker/Menu/Modal and owns their business
behavior.

Initial/new page loading: render bounded skeleton rows with matching visible column geometry, default page size capped at 100 (accepted unpaged count or five when unknown), decorative and outside keyboard navigation. Preserve caption/header when possible. Same-query refreshing: existing rows by default, optional skeleton replacement via refreshAppearance. Empty dataset and no matching results distinct. Error with retry, preserve old rows only if same query and label stale/error; no mixed paginator. Loading accessible status, aria-busy, no announcements for each skeleton cell. Respect reduced motion, no mandatory animation. Row/cell pending independent from table loading.

**Acceptance:** geometry/layout shift, refresh retains focus, new page doesn't show old page as new, errors and retry, localized status/labels, keyboard ignores skeleton.

## TABLE-RENDER-004: Row motion

CSS-first, candidate duration 150ms, opt out through `animations` and reduced-motion. `data-rv-state` hook for pending; Angular `animate.enter`/`animate.leave` candidate for actual row insertion/removal, not a global View Transition dependency. Do not delay API until animation completion; no cloned full-table snapshot or retained detached DOM. Row opacity/inner content transition first; native tr height collapse is not assumed to work. Prototype FLIP or View Transition only if necessary; layout/measurement budget and browser fallbacks required. For complex spans, sticky overlap or virtualization, disable unsafe movement and perform immediate semantic update with simple state transition. Focus leaves removed row safely; leaving row must not remain keyboard-interactive. Cleanup animation even if query changes, rollback or destroy during motion.

**Acceptance:** delete success, rollback, keyboard focus, reduced motion, rapid mutations, rowspan anchor, sticky and nested overlays; bounded DOM after finish.

## TABLE-A11Y-001: Table relationships

Default native table semantics, not role=grid just because a header button or editor exists. Caption or accessible name; th scope=col/row, colgroup/rowgroup only when real corresponding groups exist; complex multi-level relationships explicit unique header `id` and cell `headers` list. Native spans and cellIndex have different semantics; do not use aria to duplicate valid native span attrs unnecessarily. Sort button with localized label and aria-sort on primary sorted header; multi-sort priority communicated separately. Checkbox labels and select-all scope (visible page vs all loaded vs all matching) explicit; all-matching across server needs backend contract and is deferred. Row selection keyed; not silently lost when off-page; selected data objects not retained just for IDs. Keyboard standard Tab through controls; no clickable-only div. A later opt-in interactive grid requires complete APG arrow/Home/End/Page navigation, roving focus, editing mode, merged anchor navigation, virtual ARIA positions and focus restoration; do not ship role=grid without this contract.

**Acceptance:** screen reader headers for complex report, keyboard sort/filter/edit/selection, NVDA/VoiceOver manual, axe supplemental, forced-colors, no duplicate IDs, nested overlays Escape topmost.

## TABLE-SSR-001: SSR and hydration

Distinguish HTML scope from Angular instance DI and Core resource scope. No mutable global table state, cache, ID counter or document references. Browser-only focus, scroll, ResizeObserver, measurements and animation deferred until valid browser render/hydration, using Core platform context and Angular render callbacks; no DOM manipulation that changes Angular-owned structure before hydration. Explicit tbody avoids parser insertion mismatch. Same initial rows/query/columns/locale/IDs and initial virtual window (if later supported) on server/client. Consumer-supplied deterministic `tableId` when generating header IDs; encode IDs collision-free, not raw concatenation with ambiguous delimiters. Remote SSR initialPage can seed initial state; do not automatically duplicate fetch during hydration when valid transferred result present. No automatic request in import/constructor; exact initialization scheduling and TransferState ownership require fixture and approval. Server data access belongs to consumer, no user data leakage.

**Acceptance:** server import safety, concurrent SSR requests, two nested tables, initial/loading/complex header hydration without ngSkipHydration, server output parsed valid, deterministic IDs and no duplicate client initial request under documented snapshot contract.

## Acceptance gaps and prototype boundaries

- **Headers and spans.** Prove variable-depth leaf header ranges, utility
  columns and collision-free IDs across sibling and nested instances.
  `headers` targets must be `th` elements in the same table. A column group
  contributes a native `colgroup` only when the actual column ranges allow it.
  Test positive integer HTML limits (colspan 1000, rowspan 65534), section
  boundaries, and atomic failure of an invalid occupancy model. Decide whether
  invalid spans report an error or render a complete unmerged fallback.
  [HTML table model](https://html.spec.whatwg.org/multipage/tables.html) ·
  [WAI multi-level headers](https://www.w3.org/WAI/tutorials/tables/multi-level/)
- **Scrolling and focus.** Prototype sticky block/inline intersections and
  nested horizontal overflow in LTR/RTL with native border models. Restore a
  surviving control by stable identity, otherwise use the approved eligible
  fallback. Verify no focus steal after focus leaves the owning table, and no
  focus transfer across parent and nested tables. Exercise wheel, touch and
  keyboard at boundaries and 200% zoom.
- **Loading and motion.** Prove parsed valid markup for skeleton and detail
  rows, full rendered width for spanning placeholders and no duplicate IDs
  during leave/undo. Verify with real browsers that a leaving span anchor
  cannot expose inconsistent geometry or active controls. Prototype opacity
  first and immediate removal for complex layout. A same-query refresh must
  preserve stable DOM where the focused control still exists.
- **SSR.** Compare parsed SSR output and hydrated DOM for explicit sections,
  uneven headers and nested instances. Agree initial snapshot matching and
  request scheduling before implementing delegated hydration. Test that no
  client request is repeated for an accepted snapshot.
  [Angular hydration](https://angular.dev/guide/hydration)

## Feature compatibility gates

| Combination | Initial proposed scope |
|---|---|
| Native table + pagination + sorting/filtering | Supported |
| Native table + row/colspan + grouped headers | Supported after span and a11y gates |
| Spans + local pagination | Page-local only |
| Spans + server pagination | Page-local with consumer metadata; no cross-page merge |
| Spans + hidden/reordered columns | Re-resolve and validate |
| Spans + sticky/pinned | No cross-region merges; prototype |
| Spans + detail rows | Separate regions; no spanning through details |
| Spans + editing | Anchor only or explicit mutation target |
| Spans + virtualization | Blocked until geometry/navigation proof |
| Dynamic heights + virtualization | Separate prototype, no blanket support |
| Row motion + complex spans | Safe fallback, no animated collapse guarantee |
| Remote data + local transformation of partial page | Not implicit; explicit future page-local feature only |
| Tree/grouping + pagination | Blocked until page-unit contract |
| Interactive grid + virtualization | Blocked until focus/ARIA proof |

## Batch 01 native renderer

The owner approved the flat native slice on 2026-12-01. The component
accepts `rows`, `columns`, `rowKey`, `caption` and `showIndex`.
The index is off by default. When enabled it appears first and is
one-based. The cell context uses zero-based business coordinates.
A column can opt into native row headers with `rowHeader: true`.
The body uses explicit `tbody` and tracks rows and columns by their IDs.

Bind a custom cell template with `[rvTableCell]="descriptor"`. Use the
same descriptor instance in the columns array and template binding.
Descriptor identity links the typed template to its accessor even when
a descriptor with the same stable ID replaces it. A cell template gets
the row as its implicit value and named `value`, `rowId`, `columnId`,
`rowIndex` and `columnIndex`. Create its context only for a rendered
custom cell. Other cells interpolate the accessor result. Empty rows
have a native spanning message when a column is present. With zero
displayed columns the component shows an empty-columns message.
A rejected replacement reports the error alongside the last valid table.
Use semantic color and border token fallbacks and logical spacing.

## Final implementation checkpoint

The native renderer emits variable-depth leaf and group headers, top-level
colgroups, separate grouped bodies, and a consumer footer. Complex
associations use deterministic IDs scoped by the consumer's unique table ID.
Body spans use page-local occupied positions. Out-of-bounds or overlapping
spans show a diagnostic and the complete unmerged layout. The simple render
uses the original columns when no configured span exists. Row groups form
only without pagination. Detail rows and merged rows that span vertically
are incompatible in this checkpoint.

| Combination | Current behavior |
| --- | --- |
| Native table, local or remote offset paging, sort and search | Implemented |
| Variable-depth grouped headers with native spans | Implemented with scoped IDs |
| Unpaged grouping and nested detail tables | Implemented |
| Pixel-width pinning with flat, unmerged layout | Implemented with CSS logical offsets |
| Pinning with grouped headers or active spans | Pin layout disabled |
| Row editor with configured spans | Row editing disabled, anchored cell editing available |
| Tree data | Consumer projects expanded rows with the headless helper |
| Fixed-height virtual window, flat read-only table | Implemented with native spacer rows, row counts and scroll-region keyboard focus |
| Variable heights, active spans, pinned columns or editors in a virtual window | Incompatible. Probe exposed lost header associations and focus when an anchor row left the window |

CSS provides appearance, density, striping, hover, sticky headers, pending
states and reduced-motion-aware opacity transition. Native controls expose
sort state, page selection and edit actions. The component restores focus
to the previous connected control or a nearby eligible control when the
focused row disappears and browser focus falls back to the document body.
An explicit move to another control takes precedence. Generalized grid
navigation, arbitrary portaled editor focus, and the manual
assistive-technology matrix remain unverified.

### Hardening evidence

The existing simple renderer resolves typed templates by visible column once
and evaluates advanced body layout only when that branch renders.
Span resolution indexes configured columns and allocates coordinates only
for callback spans. The supported virtual scope remains fixed-height,
flat and read-only. See the hardening verification for browser evidence.


## Optional appearance and page motion

Structural native layout is independent of public `theme.css`. Default visual
styles use `@layer rivinia-table`, native scope boundaries and the existing
`--rv-*` fallback chain. The consumer declares layer precedence; no runtime
style detection. Motion attaches to accepted page identity, is body-only,
direction-aware, and has a reduced-motion opt-out. Loading placeholders honor
visible/control columns, density line boxes and a capped page-size count.

Real-consumer visual hardening: search reserves the icon lane with logical
geometry and CSS tokens, independently of the appearance padding. Page motion
uses opacity plus directional clipping, not translation; genuine horizontal
overflow remains scrollable. Sticky, pinned and virtual bodies fade only.
For flat paged tables (or opted-in unpaged refresh), a browser render read
samples at most eight accepted row heights and first-row column proportions;
only numeric geometry is retained per layout. Initial, grouped, merged and
virtual skeletons use native layout/density fallbacks. No DOM measurement
runs on the server. Distinct row, stripe and hover tokens remain optional;
placeholder rows inherit row/stripe appearance but are not interactive.
Selection has priority over hover and stripe. No new runtime theme dependency.
