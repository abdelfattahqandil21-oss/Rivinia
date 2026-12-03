# Modal implementation candidate

Status: PROPOSED — implementation prepared, runtime acceptance required. Target: 2.0.0-alpha.2. Existing requirements in [Modal specifications](README.md) remain canonical.

## Approved direction and candidate decisions

- Native dialog, one managed host per service, independent roots and explicit parent IDs; omitted parent inferred from focused element inside a registered managed panel. `parentId: null` explicitly creates an independent root. Declarative `rv-modal` owns a local service and host; native document interaction is shared, logical ownership and inactive display are service-local.
- `open`, `openModal`, `openLazy`, projected HTML, template slots and dynamic Angular components. No domain data contract, mapping, automatic footer, or compulsory action descriptors. Namespaced `rvModalHeader`, `rvModalBody`, `rvModalFooter` avoid Table directive collisions. Header content and whole header are distinct; custom footer replaces the optional renderer. Angular inputs are passed unchanged; a typed result is caller-selected, and `injectModal<T>()` requires agreement on that type.
- Presets xs through 7xl, auto and full; viewport-clamped custom CSS lengths; `body`, `dialog`, `custom` scroll modes; optional maximize/restore and mobile fullscreen preserve the same content instance. Inactive same-manager dialogs keep state and may hide visually. Optional theme layer, consumer tokens for every region, native bare functionality.
- Consumer-controlled loading signal, skeleton/spinner/custom template, and lazy import error shell. Lazy completion ticket detaches when closed. No HTTP or business workflow dependency. Guard pending and loading are independent. Optional action renderer supports explicit footer/menu placement and visibility; legacy unplaced actions retain direct-single/disclosure-multiple behavior. No mandatory Menu package or Stepper engine.
- Native scroll lock and focus restoration; Escape/static backdrop; top-most ordinary accepted close may use a bounded opacity-only transition. Parent/forced teardown is immediate. Opening a child during guard is legal, opening one during actual retirement is rejected. No transform on the dialog ancestor (fixed overlays depend on its geometry).
- Core infers unscoped interactive overlay ownership only when origin and panel are physically within the same registered owner. Explicit parent/scope or `inferParent: false` overrides inference. Real Select and Table packed consumer cases; native modal scoped Toast case with distinct local manager. Global Toast routing with a single persistent manager remains an integration gate, not a solved feature. Menu and Datepicker are absent in the supplied alpha.2 source archive.

## Acceptance evidence to collect

| Requirement | Candidate evidence |
| --- | --- |
| MODAL-LIFE-001 | Capacity rejection without queue |
| MODAL-LIFE-002 | Independent roots and descendants unit test |
| MODAL-LIFE-003 | Typed terminal result tests |
| MODAL-LIFE-004 | Denied and rejected guards |
| MODAL-LIFE-005 | Nested guard and confirmation unit/browser scenarios |
| MODAL-LIFE-006 | Descendant retirement and prevention tests |
| MODAL-LIFE-007 | Forced teardown and attachment stress tests |
| MODAL-LIFE-008 | Pending transition, repeated close and forced teardown tests |
| MODAL-UI-001 | Declarative slots, lazy enterprise content, bare and themed builds |
| MODAL-UI-002 | Optional signal actions and arbitrary consumer templates |
| MODAL-UI-003 | Direct single, mixed placements and disclosure; visual review pending |
| MODAL-UI-004 | Lazy load, late retirement, guard/action separation |
| MODAL-INT-001 | Native focus/Escape and actual packed Select nested in enterprise modal; Menu/Datepicker pending |
| MODAL-INT-002 | Existing global Toast Escape test and local actionable Toast integration; single-manager routing pending |

## Complexity and performance

Headless records use Map lookup (expected constant time). Admission and snapshot publication are O(M) for M open dialogs; closing a subtree is O(M + K) for K retired records, plus registered cleanup work. Admission checks ancestor retirement in O(D), where D is ancestor depth. Default M is capped at 16. Active lookup is O(1) from the last snapshot entry. Action projection is O(A) for A consumer descriptors and is signal-derived. Core physical ownership inference scans N registered participants and traverses composed ancestry D in the worst case O(N·D); it runs on registration, not rendering or scrolling. No per-field Modal observers, polling or cloning. Content rendering cost remains consumer-owned. CSS controls sizing and scroll. No retained-heap guarantee is inferred from DOM cleanup. Record 30 reduced-motion browser round-trip samples per engine, median/p95 including Playwright overhead, and verify no connected dialogs or scroll lock after cycles. Existing 1000 headless cleanup cycles remain mandatory. Capture comparable heap/performance baseline before release.

The owner must review exact APIs, runtime results, visual matrix, assistive technology, historical regression classification, cross-manager inactive rendering and global Toast routing before release. No deployment readiness or acceptance result is inferred from the candidate.

### Global Toast routing candidate

The Core document adapter exposes active registered native modal observation; the Toast UI relocates the existing application viewport and restores its declaration position on retirement. Global notices retain their manager and identity across nested modal transitions. Explicit local viewports remain local. The packed consumer tests cover pointer actions, nested movement, identity and dismissal without closing the dialog. This does not assert manual assistive technology or Menu/Datepicker interoperability.

## Loading and motion acceptance

Consumer flags select backdrop, skeleton, spinner, overlay or custom loading; false restores the content. A hidden or covered shell is not recreated. Loading does not own HTTP, permission policy or close guards. Keep/hide/dim transitions retain the same parent state within a manager. Native scope and Toast routing are preserved. Consumer-defined CSS animation names, delays, duration and easing control entry and bounded exit; missing or cancelled motion settles safely. Optional scoped View Transition is restricted to maximize/restore with CSS/instant fallback and no document-wide capture. Cross-browser packed acceptance covers retained form DOM, loading modes, nested presentation, custom exit, reduced motion and global Toast regression. Manual screen-reader, framework cascade, retained heap and unavailable Datepicker/Menu integration remain release gates.
