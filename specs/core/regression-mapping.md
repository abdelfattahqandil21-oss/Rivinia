# Core historical regression mapping

Status: historical regression ledger. Current admitted-scope status is in the requirement table; this ledger preserves older case-level evidence and open migration work.

Original regression inventory baseline: `3b6e710b8402325680ac4418eec3e44f8dbd3dc4`.
Current design review HEAD is 72cf495a3c5397807305dd3d4135dd00f5272ae5. The earlier 60142c7 baseline in the Core index refers to earlier static gates. Both it and 3b6e710 are verified ancestors of HEAD. C10A is 56bb33f and C10B is 72cf495. Element Visibility is uncommitted over C10B.

Historical baseline: `0f3c63eb447027cbfd1fd0add1a13ae43fda2d78` (historical working tree includes documentation changes; not a pristine checkout).
Input snapshot SHA256: `c5f32f0f9c90d8cced5ef3576b4d9a5d901e27d7a7ac45ecbac9b7b5c0e0267e`.

## Scope and evidence

181 historical test paths inventoried, 73 historical test bodies supplied by the keyword filter, 95 historical files in total and 67 current files. This ledger classifies the eight direct Popup test files, the cross-library overlay lifecycle suite, and the mutation-tooling suite at declaration level. Other historical test paths are routed to their domain owners below; they are not claimed to have completed case-level review. No runtime tests were executed during the original historical mapping audit. Subsequent scoped verification is recorded separately.

Current unit destinations named by short stem refer to `unit-tests/core/<stem>.spec.ts` and are prepared, not verified. Destinations called browser fixtures, domain policy or consumer are planned, not existing test paths. `ADAPT` does not mean identical assertions have already been ported. `REMOVE` is limited to obsolete contracts, not their useful behavior. IDs in tables use CORE- prefix implicitly, e.g. OVL-002 = CORE-OVL-002. Lines refer to the historical source reconstructed from the snapshot, not the report.

## Blocking gaps and behavior decisions

| ID | Evidence and required disposition | Gate |
| --- | --- | --- |
| R01 | Core calibrated positioning supports independent two-dimensional translate and positive scale. C10B passed scoped unit and real-browser verification, including nested transforms and unsupported geometry rejection. Persistent regression coverage and UI consumer integration remain required. Automatic transformed clipping remains unsupported. | Before UI overlay admission |
| R02 | Hidden/fully clipped anchor: [owner approved](platform/element-visibility-contract.md) the exact exported candidate for renderability and positive native intersection. Partial intersection is eligible; Select closes on hidden/detached and does not auto-reopen. Transformed clipping remains unsupported with a preserved regression; no geometry algorithm is admitted. Targeted Core visibility and Select close/reopen browser cases pass. | Satisfied for the admitted geometry scope; unsupported transformed clipping remains documented |
| R03 | Core automatic direction mechanism implemented and scoped runtime-verified in C10A. Origin, ancestor, document root, body, open Shadow DOM and slot notifications passed. Persistent browser coverage and actual i18n/overlay consumer integration remain required. | Before i18n + overlay integration |
| R04 | Owner approved protected-logical-branch sibling dismissal. Core protects actual path participants and ancestors, resolves the newest eligible outside candidate within the applicable root/modal barrier, and does not use consumer-specific listeners. Unit and browser tests cover registration orders, nested branches, parent clicks and independent roots. | Core implementation and affected integration verification |
| R05 | Owner approved unified stable primary `pointerup`. Existing Core cancels movement, pointer cancellation, secondary/additional pointers, long touch and prevented sequences; preserve non-stealing focus and run affected interaction regressions. | Existing Core behavior retained; affected integration verification |
| R06 | Owner approved 8px logical viewport padding, preferred configured placement, opposite-side fallback then greatest usable space; trigger-width preference for Select and intrinsic preference for Datepicker; cap to clipping viewport; no overflowing minimum; safely close when no usable space; preserve RTL/zoom/nested clipping in supported geometry. | Implement and verify as admitted contract |
| R07 | Native dialog/Toast inertness, focus, backdrop, transitions and scroll locks require real browser/integration proof; logical ordering is not sufficient. | Unified Test |
| R08 | CSS anchor feature-specific assertions and old Angular Popup directive are not mandatory V2 implementation contracts. Preserve actual behavior through new browser and consumer fixtures; do not recreate deprecated package. | Consumer design / Test |
| R09 | Reactive placement options, custom writer and close-on-scroll require concrete consumer review. No new generic API by default. | Consumer design |

## Subsequent scoped verification

### C10A — R03 direction observation

Date: 2026-11-27.

Core fixed positioning now observes direction attribute changes through
its owned automatic-direction connection.

- Core unit regression: 106/106 passed.
- Original cross-browser direction matrix: 24/24 passed.
- Additional document root and body matrix: 6/6 passed.
- Combined scoped browser evidence: 30/30 passed.
- Chromium, Firefox and WebKit passed without skips.
- No new runtime dependencies or public signatures.

See [fixed-position contract](platform/fixed-position-contract.md).

The Core mechanism for R03 has passed scoped runtime verification.
R03 consumer integration and persistent browser regression obligations
remain open. No whole-library verification or release readiness is claimed.

### C10B — R01 coordinate transformations

Date: 2026-11-27.

- Calibration unit tests: 19/19 passed.
- Full Core unit regression: 123/123 passed.
- Real-browser cases: 69/69 passed.
- Chromium, Firefox and WebKit: 23/23 each.
- Existing direction observation verified in transformed contexts.
- Unsupported transformations rejected with owned styles restored.
- Failed connections released ownership and allowed reconnection.

See [coordinate contract](platform/coordinate-contract.md).

R01 Core mechanism verification passed within the admitted calibrated
positioning scope. Persistent browser coverage and consumer integration
remain open. Transformed clipping is not admitted by this change.

### R02 — Element Visibility candidate

The [approved contract](platform/element-visibility-contract.md) records the owner-admitted signature, bounded renderability/intersection behavior, and preserved transformed-clipping limitation. The 2026-12-04 independent closure campaign passed 210 Core unit tests, 27 browser tests, and 61 targeted geometry/overlay regressions after final Core changes. R02 is satisfied for the admitted geometry scope; transformed clipping remains unsupported.

## Case-level mapping

### `unit-tests/popup/connection.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 5 | lets a child control consume Escape before applying popup dismissal | ADAPT | OVL-002,003 | document-overlay: Prior preventDefault is covered; keep browser propagation proof. |
| 17 | delegates coordinates to a host writer without overwriting its CSS positioning | REWRITE | PLAT-005 | Core positioning / consumer: Custom writer is absent; do not reintroduce legacy hook without a concrete consumer. |
| 31 | discovers a containing popup for auto parent ownership and closes one level | REWRITE | OWN-002,006; OVL-003 | overlay-coordinator / consumer: Explicit parent and scope replace auto-parent discovery; verify consumer wiring and one-level dismissal. |
| 49 | positions the panel immediately and restores owned inline styles on destroy | ADAPT | PLAT-005; RES-001 | fixed-position: Immediate update and inset restoration are prepared; connector does not own position styling. |
| 82 | updates positioning preferences without replacing the connection | REWRITE | PLAT-005; RES-005 | Core positioning / consumer: No update-options method; define reactive preferences via reconnect or justified update contract; avoid dropping behavior. |
| 97 | dismisses on an outside pointer and tears down its inline positioning | ADAPT | OVL-004,007,012 | document-overlay + fixed-position: Stable pointerup request; domain must dispose both handles. Old pointerdown timing changed. |
| 114 | keeps the popup open during an outside touch drag, but closes on a short tap | ADAPT | OVL-012 | document-overlay: Tap/drag/cancel prepared; real touch proof pending. |
| 137 | dismisses only the child when the pointer lands inside its parent | ADAPT | OVL-003,004 | overlay-coordinator + document-overlay: Parent/child request; integration must confirm actual closure. |
| 164 | dismisses a newer independent popup before an older nested popup | ADAPT | OVL-002,003 | overlay-coordinator: Unknown-path latest order; close sequence requires consumer disposal. |
| 212 | closes sibling popups when interacting inside another child | REWRITE | OVL-003,004 | overlay-coordinator: Sibling outside resolution must be tested in both registration orders; current single-candidate algorithm can miss an older sibling when clicking newest. |
| 269 | routes Escape from a portaled child to its logical popup before unrelated connections | ADAPT | OVL-002,003 | overlay-coordinator + document-overlay: Explicit portaled child owner; test unrelated roots and path priority. |
| 332 | uses one Escape for the top popup and leaves dialog cancellation untouched | ADAPT | OVL-002,005,008 | native-overlay: Native cancel path changed; preserve one close per Escape, browser default proof pending. |
| 363 | silently destroys dialog-owned nested connections on close and removes Escape handling | ADAPT | OVL-007,010 | native-overlay + document-overlay: Native close retires descendants; real dialog cleanup pending. |
| 395 | destroys a logical child connection when its parent panel is not its DOM ancestor | ADAPT | OWN-005; OVL-007 | document-overlay + foundation: Logical subtree cleanup prepared; verify portaled positioning handle composition. |
| 427 | dismisses when the origin is fully clipped by an ancestor | REWRITE | PLAT-005; OVL-007,008 | Core visibility / consumer: GAP: clipping bounds are not anchor visibility or dismissal; preserve fully clipped policy. |
| 450 | keeps a partly visible origin and dismisses after it becomes fully clipped | REWRITE | PLAT-005; OVL-007,008 | Core visibility / consumer: GAP: partial visibility versus fully clipped transition missing. |
| 478 | supports a close-on-scroll strategy for an origin inside the scrolling container | MOVE | OVL-008; PLAT-005 | Menu/Select domain policy: Close-on-scroll is a consumer policy, not an automatic Core default. |
| 500 | dismisses when the origin inline visibility changes without a geometry update | REWRITE | PLAT-005; RES-004; OVL-007 | Core visibility / consumer: GAP: style visibility mutation without resize. |
| 515 | dismisses when an ancestor class hides the origin without changing its size | REWRITE | PLAT-005; RES-004; OVL-007 | Core visibility / consumer: GAP: ancestor class hiding without size change. |
| 540 | dismisses when the origin receives the hidden attribute | REWRITE | PLAT-005; RES-004; OVL-007 | Core visibility / consumer: GAP: hidden attribute policy distinct from detach. |
| 555 | disconnects visibility observation when a connection is destroyed | REWRITE | RES-001,004,006 | Core visibility / consumer: Visibility observer cleanup required if observer admitted; detach observer is different. |
| 569 | dismisses and cleans up when the origin is detached from the document | ADAPT | OVL-007,010; RES-001 | document-overlay + fixed-position: Detach retirement prepared; independent positioning must be composed into domain lifetime. |

### `unit-tests/popup/geometry.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 7 | places logical start below the origin in LTR | ADAPT | PLAT-004 | geometry: Preserve LTR numerical fixture with explicit spacing. |
| 19 | aligns logical start to the right edge in RTL | ADAPT | PLAT-004 | geometry: RTL start alignment candidate exists. |
| 31 | flips to the opposite side when the requested side cannot fit | ADAPT | PLAT-004 | geometry: Use explicit fallback list; preserve flip result. |
| 43 | clamps the panel inside the viewport after choosing its side | ADAPT | PLAT-004 | geometry: Cross-axis clamp only; preserve compatible fixture. |
| 56 | supports explicit side and logical alignment preferences | ADAPT | PLAT-004 | geometry: Port explicit placement numerical fixture. |
| 69 | positions right-end with vertical end alignment | ADAPT | PLAT-004 | geometry: Port vertical end alignment numerical fixture. |
| 83 | flips a right-side popup to the left near the viewport edge | ADAPT | PLAT-004 | geometry: Port left fallback near right edge. |
| 97 | aligns logical end correctly in RTL | ADAPT | PLAT-004 | geometry: Port RTL end numerical fixture. |
| 109 | honors non-zero viewport bounds when flipping and clamping | ADAPT | PLAT-004 | geometry: Port nonzero bounds flip/clamp fixture. |

### `unit-tests/popup/popup-core.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 11 | aligns logical start/end using the explicit direction input | ADAPT | PLAT-004 | geometry: Retain logical alignment, set gap explicitly instead of legacy default. |
| 22 | flips vertically when the preferred side overflows and the opposite side fits | ADAPT | PLAT-004 | geometry: Explicit fallback and gap replace legacy implicit policy. |
| 34 | clamps oversized panels within the viewport inset | REWRITE | PLAT-004,005 | geometry / consumer: Old main-axis clamp intentionally replaced by truthful overflow; consumer must ensure usable constrained panel. |
| 121 | keeps legacy consumers on close-on-scroll when both anchor callbacks are omitted | REMOVE | OVL-008 | none (legacy contract): Remove implicit close-on-scroll specifically when old callbacks absent; retain explicit close-on-scroll use case separately. |
| 128 | coalesces outside scrolls into one reposition and stays open while the trigger is visible | ADAPT | PLAT-005; RES-005 | fixed-position: Frame coalescing prepared; visibility policy separate. |
| 140 | dismisses after reposition only when the trigger is wholly outside the viewport | REWRITE | PLAT-005; OVL-008 | Core visibility / consumer: Viewport exit dismissal is not implemented by position calculation alone. |
| 151 | repositions on height-only resize but closes on a width change | MOVE | PLAT-005; OVL-008 | Menu/Select domain policy: Height reposition vs width dismissal is consumer-specific; determine responsive contract. |
| 168 | does not close on touch down, drag, or cancellation, and closes on a short outside tap | ADAPT | OVL-012 | document-overlay: Touch down/drag/cancel/tap behavior prepared. |
| 207 | closes immediately for outside %s pointerdown | REWRITE | OVL-012,004 | document-overlay / browser: Mouse and pen now use stable pointerup, not immediate pointerdown; explicitly approve timing change and verify focus/action order. |
| 214 | cancels a pending animation frame and releases listeners when closed | ADAPT | RES-001,005; OVL-010 | fixed-position + document-overlay: Cancel frame and release listeners; verify composed owner. |
| 227 | is a no-op for a null server browser context | REWRITE | PLAT-001,002 | platform / SSR fixtures: Old Angular null-context no-op API removed; verify server-safe import and no browser registration. |

### `unit-tests/popup/popup-panel.directive.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 20 | updates signal inputs without replacing an active connection | MOVE | PLAT-005; RES-001 | Angular consumer adapters: No generic legacy directive; preserve reactive preference changes via actual Angular owner. |
| 52 | emits the dismissal reason and releases the connection | MOVE | OVL-007,008 | Angular consumer adapters: Preserve dismissal reason and owner cleanup, not old directive output signature. |

### `e2e/popup/anchor-gate.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 46 | the shipped stylesheet still carries the anchor @supports rules | REWRITE | PLAT-005,006 | Core/Select/Menu browser fixtures: Old CSS anchor implementation assertion is not a V2 contract; verify actual positioning and any admitted CSS path. |
| 77 | the answer each engine gives on the whole condition matches the path it should take | REWRITE | PLAT-005,006 | Core/Select/Menu browser fixtures: Do not assume old engine feature support matrix; verify fallback on all engines. |
| 103 | an engine that takes the condition has every feature the block uses | REWRITE | PLAT-005,006 | Core/Select/Menu browser fixtures: Feature detection only if CSS anchor strategy is admitted. |
| 122 | the accepted block is live, and the excluded one is not | REWRITE | PLAT-005,006 | Core/Select/Menu browser fixtures: Verify actual active strategy and fallback, not mandatory legacy stylesheet. |

### `e2e/popup/conformance.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 418 | outside pointerdown closes without stealing focus back to the trigger | REWRITE | OVL-004,012; INT-002 | Select/Menu browser fixtures: Pointerup replaces pointerdown; preserve non-stealing outside focus. |
| 441 | a pointer gesture that starts inside and ends outside keeps the panel open | ADAPT | OVL-004,012 | Select/Menu browser fixtures: Inside-to-outside gesture remains open. |
| 459 | Escape closes and returns focus to the trigger | ADAPT | OVL-002; INT-002 | Select/Menu browser fixtures: Escape and focus restoration remain domain integration behavior. |
| 479 | page scroll keeps the panel attached while its trigger stays visible | ADAPT | PLAT-005; RES-005 | Core/Select/Menu browser fixtures: Follow visible trigger under scroll. |
| 539 | scrolling the trigger completely out of view closes it | REWRITE | PLAT-005; OVL-008 | Core visibility / consumer browser fixtures: GAP: fully out-of-view anchor closure. |
| 555 | scroll inside the panel leaves it open | ADAPT | OVL-004; INT-004 | Select/Menu browser fixtures: Internal scrolling must not dismiss. |
| 570 | closing cancels pending positioning work and removes every listener | ADAPT | RES-001,005,006; OVL-010 | Core/Select/Menu browser fixtures: Pending frames and listeners return to baseline. |
| 592 | destroying the open panel removes every global listener | ADAPT | OVL-007,010; RES-001 | Core/Select/Menu browser fixtures: Owner destruction and all resources. |
| 646 | a height-only resize keeps the panel open and attached | ADAPT | PLAT-005 | Core/Select/Menu browser fixtures: Height resize including visual viewport. |
| 685 | a width change closes it while focus remains inside the panel | MOVE | OVL-008; PLAT-005 | Select/Menu domain browser fixtures: Width change policy must follow admitted responsive presentation; not automatic Core dismissal. |
| 698 | without the top layer it still opens, positions and picks | ADAPT | OVL-005,006; PLAT-005 | Select/Menu browser fixtures: Preserve functional non-top-layer presentation or documented supported fallback. |
| 729 | ${adapter.name}: an outside touch tap closes on pointerup | ADAPT | OVL-012 | Select/Menu browser fixtures: Outside touch tap on pointerup. |
| 769 | ${adapter.name}: page scroll alone keeps the visible trigger's panel attached | ADAPT | PLAT-005; OVL-012 | Select/Menu browser fixtures: Preserve scroll attachment; historical Firefox mobile skip not a new exception. |
| 825 | ${adapter.name}: a drag-scroll with a visible trigger keeps the panel attached | ADAPT | PLAT-005; OVL-012 | Select/Menu browser fixtures: Preserve drag-scroll attachment; historical Firefox mobile skip not a new exception. |

### `e2e/popup/fixed-containing-block.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 6 | fixed popup aligns inside an independent CSS translate ancestor | ADAPT | PLAT-005,006 | C10B: independent CSS translate verified in calibrated positioning across all three browsers. Retain persistent browser and consumer coverage. |
| 36 | fixed popup aligns inside an independent CSS scale ancestor | ADAPT | PLAT-005,006 | C10B: independent positive CSS scale verified in calibrated positioning across all three browsers. Retain persistent browser and consumer coverage. |
| 69 | repositions an open connected popup when document direction changes | ADAPT | PLAT-005; RES-004 | C10A: Core automatic document-direction response verified without resize or explicit update. Retain persistent browser coverage and verify actual i18n consumer integration. |

### `e2e/popup/native-modal.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 4 | Escape closes an inner menu before the native modal | ADAPT | OVL-002,005,006; INT-002 | Modal/Menu browser fixtures: Native dialog and child Escape ordering with real focus. |
| 33 | clipping inside a native modal dismisses the menu | REWRITE | PLAT-005; OVL-005,008 | Modal/Menu browser fixtures: GAP: fully clipped anchor dismissal in native dialog. |

### `e2e/integration/overlay-lifecycle.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 10 | restores consumer-owned scrollbar gutter after modal close | ADAPT | INT-005,006,007 | integration browser fixtures: Preserve caller scrollbar gutter, lock and focus restoration. |
| 42 | keeps an open menu beneath the modal and closes one layer per Escape | ADAPT | OVL-001,002,005 | integration browser fixtures: Menu below modal stays alive and closes on next Escape. |
| 60 | Escape closes only the nested menu that owns focus | ADAPT | OVL-002,003; INT-002 | integration browser fixtures: Nested Menu path ownership and restore. |
| 79 | Escape in a Select footer menu leaves the owning Select open | ADAPT | OVL-002,003; INT-002 | integration browser fixtures: Select footer child Menu Escape leaves parent open. |
| 101 | Enter on a footer Menu trigger opens only that Menu | ADAPT | OVL-003; INT-001 | integration browser fixtures: Enter only opens footer Menu. |
| 116 | Space on a footer Menu trigger opens only that Menu | ADAPT | OVL-003; INT-001 | integration browser fixtures: Space only opens footer Menu. |
| 128 | a footer Menu owns its arrow keys | ADAPT | OVL-003; COL-003 | integration browser fixtures: Arrow keys owned by footer Menu. |
| 146 | Enter in a footer Menu activates one child row only | ADAPT | OVL-003; COL-001 | integration browser fixtures: Enter activates child only; no parent selection. |
| 166 | Select semantics keep the projected Menu footer outside the option menu | REWRITE | INT-001,007 | integration browser fixtures: Preserve valid accessible semantics and projected controls outside option roles; do not freeze old role if new Select mode differs. |
| 228 | plain projected button and input retain their own keyboard behavior | ADAPT | INT-001; OVL-003 | integration browser fixtures: Projected controls retain own keyboard behavior and query isolation. |
| 256 | Tab traverses the filter, Select row and footer before dismissing | ADAPT | INT-001,007 | integration browser fixtures: Filter/row/footer Tab and reverse order. |
| 298 | Shift+Tab from the filter closes the panel onto its trigger | ADAPT | INT-002,007 | integration browser fixtures: Shift+Tab from filter returns to trigger and closes. |
| 309 | Shift+Tab in a footer Menu returns to the Select without closing it | ADAPT | INT-001,007; OVL-003 | integration browser fixtures: Shift+Tab from child Menu returns to Select. |
| 325 | Tab from a footer Menu continues through footer controls before leaving Select | ADAPT | INT-001,007; OVL-003 | integration browser fixtures: Tab from footer Menu traverses remaining controls. |
| 344 | keeps a modal-owned toast interactive while the dialog is open | ADAPT | OVL-001,005,006; INT-001 | integration browser fixtures: Modal-owned Toast action remains interactive without stealing focus. |
| 358 | releases modal scroll lock when the active dialog owner is destroyed | ADAPT | OVL-007; INT-005; RES-001 | integration browser fixtures: Owner destruction releases scroll lock. |
| 370 | clears pending exit work when the modal owner is destroyed mid-transition | ADAPT | OVL-011; RES-005; INT-005 | integration browser fixtures: Destroy mid-transition cancels exit and lock. |

### `scripts/tests/check-popup-mutations.spec.ts`

| Line | Historical behavior | Action | Requirement | Destination / remaining work |
| ---: | --- | --- | --- | --- |
| 23 | reads the describe-prefixed title out of a red line, minus location and duration | MOVE | engineering G02/G04 | tooling tests: Retain red test title parsing if mutation gate adopted. |
| 29 | ignores green cases and the run summary | MOVE | engineering G02/G04 | tooling tests: Ignore green and summary lines. |
| 33 | keeps a red from another spec file, so an unexpected failure is reported as extra | MOVE | engineering G02/G04 | tooling tests: Report unexpected failure. |
| 41 | counts a retried case once, and returns a stable order | MOVE | engineering G02/G04 | tooling tests: Deduplicate retried failures. |
| 52 | takes the check name out of a FAIL line and drops the measured reason | MOVE | engineering G02/G04 | tooling tests: Parse named check failure. |
| 58 | ignores passing checks | MOVE | engineering G02/G04 | tooling tests: Ignore passing checks. |
| 62 | ignores the script’s own summary line, which contains FAILED but names no check | MOVE | engineering G02/G04 | tooling tests: Ignore summary failure marker. |
| 68 | de-duplicates and sorts, whatever order the gate printed | MOVE | engineering G02/G04 | tooling tests: Deduplicate and sort checks. |

## ADD — new V2 obligations

| Case | Requirement | Prepared evidence or proposed test |
| --- | --- | --- |
| Application scope isolation and cross-scope parent rejection | CORE-OWN-006, CORE-OVL-003 | `overlay-coordinator.spec.ts`, `document-overlay.spec.ts`; add two Angular apps sharing document with native modal barrier. |
| DOM detach and same-turn reparent across open shadow roots | CORE-OVL-007, CORE-RES-001 | `document-overlay.spec.ts`; add real browser shadow-root and detached observer cleanup. |
| Retired handles release payload/DOM ownership | CORE-RES-002, CORE-RES-006 | `foundation.spec.ts`, `collections.spec.ts`, `fixed-position.spec.ts`; heap/resource stress evidence remains pending. |
| Both sibling registration orders and multi-pointer cancellation | CORE-OVL-003, CORE-OVL-012 | Proposed coordinator + browser regression, including latest sibling path. |
| New calibration failure paths | CORE-PLAT-006 | `calibration.spec.ts`; C10B unit and temporary real-browser matrix passed. Persistent browser and consumer verification remain required. |
| Actual packed imports and unused-feature isolation | CORE-PLAT-001, CORE-DIAG-006 | Proposed SSR and packed production consumer fixtures; no bundle claim yet. |

## Other historical test inventory routing

The following paths are routed, not semantically classified. Bodies absent from the snapshot must be retrieved from the historical reference during their owning library review. Bodies present are available for later review. No test is silently discarded.

| Historical path | Owner | Body supplied |
| --- | --- | --- |
| `e2e/datepicker/datepicker-integration.spec.ts` | integration / datepicker | yes |
| `e2e/i18n/i18n.spec.ts` | integration / i18n | no |
| `e2e/i18n/language-select.spec.ts` | integration / i18n | yes |
| `e2e/i18n/language-toggle.spec.ts` | integration / i18n | no |
| `e2e/menu/a11y.spec.ts` | integration / menu | yes |
| `e2e/menu/api.spec.ts` | integration / menu | yes |
| `e2e/menu/basic.spec.ts` | integration / menu | yes |
| `e2e/menu/composed-integration.spec.ts` | integration / menu | no |
| `e2e/menu/dynamic.spec.ts` | integration / menu | yes |
| `e2e/menu/edge.spec.ts` | integration / menu | yes |
| `e2e/menu/focus-contract.spec.ts` | integration / menu | yes |
| `e2e/menu/projected-content.spec.ts` | integration / menu | yes |
| `e2e/menu/styled.spec.ts` | integration / menu | no |
| `e2e/menu/two.spec.ts` | integration / menu | yes |
| `e2e/menu/usage.spec.ts` | integration / menu | yes |
| `e2e/select/a11y.spec.ts` | integration / select | yes |
| `e2e/select/combobox-integration.spec.ts` | integration / select | yes |
| `e2e/select/select.spec.ts` | integration / select | yes |
| `e2e/table/aria.spec.ts` | integration / table | no |
| `e2e/table/datepicker.spec.ts` | integration / table | yes |
| `e2e/table/integration.spec.ts` | integration / table | no |
| `e2e/table/lifecycle.spec.ts` | integration / table | yes |
| `e2e/table/performance.spec.ts` | integration / table | no |
| `e2e/theme-compat/fixture.spec.ts` | integration / theme-compat | yes |
| `e2e/theme-visual/visual.spec.ts` | integration / theme-visual | no |
| `e2e/toast/theme-contract.spec.ts` | integration / toast | no |
| `scripts/tests/api-surface.spec.ts` | engineering tooling | yes |
| `scripts/tests/capture-a11y-tree.spec.ts` | engineering tooling | yes |
| `scripts/tests/check-contrast.spec.ts` | engineering tooling | no |
| `scripts/tests/check-docs.spec.ts` | engineering tooling | no |
| `scripts/tests/check-governance.spec.ts` | engineering tooling | yes |
| `scripts/tests/check-pack.spec.ts` | engineering tooling | no |
| `scripts/tests/check-readmes.spec.ts` | engineering tooling | no |
| `scripts/tests/check-skill-compatibility.spec.ts` | engineering tooling | no |
| `scripts/tests/check-versioned-doc-links.spec.ts` | engineering tooling | no |
| `scripts/tests/consumer-smoke.spec.ts` | engineering tooling | no |
| `scripts/tests/publish-registry-verification.spec.ts` | engineering tooling | yes |
| `scripts/tests/release-archive.spec.ts` | engineering tooling | yes |
| `scripts/tests/release-source.spec.ts` | engineering tooling | yes |
| `scripts/tests/toast-fallback.test.ts` | engineering tooling | no |
| `unit-tests/datepicker/calendar-key.spec.ts` | datepicker | yes |
| `unit-tests/datepicker/calendar-month.spec.ts` | datepicker | no |
| `unit-tests/datepicker/calendar.ui.spec.ts` | datepicker | yes |
| `unit-tests/datepicker/date-format.spec.ts` | datepicker | no |
| `unit-tests/datepicker/date-math.spec.ts` | datepicker | no |
| `unit-tests/datepicker/date-pattern.spec.ts` | datepicker | no |
| `unit-tests/datepicker/datepicker.forms.spec.ts` | datepicker | no |
| `unit-tests/datepicker/datepicker.ui.spec.ts` | datepicker | yes |
| `unit-tests/datepicker/datetime-draft.spec.ts` | datepicker | no |
| `unit-tests/datepicker/datetimepicker.forms.spec.ts` | datepicker | no |
| `unit-tests/datepicker/datetimepicker.ui.spec.ts` | datepicker | yes |
| `unit-tests/datepicker/panel-motion.spec.ts` | datepicker | yes |
| `unit-tests/datepicker/public-api.spec.ts` | datepicker | no |
| `unit-tests/datepicker/rivinia-calendar.spec.ts` | datepicker | yes |
| `unit-tests/datepicker/time-zone-resolver.spec.ts` | datepicker | no |
| `unit-tests/datepicker/time.spec.ts` | datepicker | no |
| `unit-tests/datepicker/timepicker.ui.spec.ts` | datepicker | no |
| `unit-tests/datepicker/week-info.spec.ts` | datepicker | no |
| `unit-tests/env/environment-contract.spec.ts` | env | no |
| `unit-tests/env/schematics/ng-add.spec.ts` | env | no |
| `unit-tests/env/schematics/reviewed-apply.spec.ts` | env | yes |
| `unit-tests/forms/auth.spec.ts` | forms | no |
| `unit-tests/forms/choice.spec.ts` | forms | no |
| `unit-tests/forms/decimal-step.spec.ts` | forms | no |
| `unit-tests/forms/file-input.spec.ts` | forms | no |
| `unit-tests/forms/forms.spec.ts` | forms | yes |
| `unit-tests/forms/hosted-payment.spec.ts` | forms | no |
| `unit-tests/forms/image-input.spec.ts` | forms | no |
| `unit-tests/forms/phone-mask.spec.ts` | forms | no |
| `unit-tests/forms/range.spec.ts` | forms | no |
| `unit-tests/forms/saved-card.spec.ts` | forms | no |
| `unit-tests/forms/text-input.spec.ts` | forms | no |
| `unit-tests/http/http-type-safety.spec.ts` | http | no |
| `unit-tests/http/http-utils.spec.ts` | http | no |
| `unit-tests/http/rivinia-http.spec.ts` | http | no |
| `unit-tests/http/schematics/ng-add/index.spec.ts` | http | no |
| `unit-tests/i18n/cookies.spec.ts` | i18n | yes |
| `unit-tests/i18n/dictionary-store.spec.ts` | i18n | no |
| `unit-tests/i18n/document-direction-applier.spec.ts` | i18n | no |
| `unit-tests/i18n/fallback-after-init.spec.ts` | i18n | no |
| `unit-tests/i18n/i18n-utils.spec.ts` | i18n | no |
| `unit-tests/i18n/icu-compact.spec.ts` | i18n | no |
| `unit-tests/i18n/icu-hardening.spec.ts` | i18n | no |
| `unit-tests/i18n/icu.spec.ts` | i18n | no |
| `unit-tests/i18n/init-cli.spec.ts` | i18n | no |
| `unit-tests/i18n/language-ids-types.spec.ts` | i18n | no |
| `unit-tests/i18n/language-name.spec.ts` | i18n | no |
| `unit-tests/i18n/language-select-surface.spec.ts` | i18n | no |
| `unit-tests/i18n/language-select.spec.ts` | i18n | yes |
| `unit-tests/i18n/language-storage.spec.ts` | i18n | no |
| `unit-tests/i18n/language-toggle-manager.spec.ts` | i18n | no |
| `unit-tests/i18n/language-toggle.spec.ts` | i18n | no |
| `unit-tests/i18n/language-trigger.spec.ts` | i18n | no |
| `unit-tests/i18n/load-errors.spec.ts` | i18n | no |
| `unit-tests/i18n/load-race.spec.ts` | i18n | no |
| `unit-tests/i18n/loader-context.spec.ts` | i18n | no |
| `unit-tests/i18n/loader-resolution.spec.ts` | i18n | no |
| `unit-tests/i18n/loaders.spec.ts` | i18n | no |
| `unit-tests/i18n/message-formatter.spec.ts` | i18n | no |
| `unit-tests/i18n/missing-key-reactive.spec.ts` | i18n | no |
| `unit-tests/i18n/missing-key-reporter.spec.ts` | i18n | no |
| `unit-tests/i18n/missing-keys.spec.ts` | i18n | no |
| `unit-tests/i18n/reload.spec.ts` | i18n | no |
| `unit-tests/i18n/rivinia-i18n.spec.ts` | i18n | yes |
| `unit-tests/i18n/rv-translate-pipe.spec.ts` | i18n | no |
| `unit-tests/i18n/schematics/ng-add/index.spec.ts` | i18n | no |
| `unit-tests/i18n/service-hardening.spec.ts` | i18n | no |
| `unit-tests/i18n/t-signal.spec.ts` | i18n | no |
| `unit-tests/i18n/typed-keys-cli.spec.ts` | i18n | yes |
| `unit-tests/i18n/typed-keys-types.spec.ts` | i18n | yes |
| `unit-tests/i18n/ui-surface.spec.ts` | i18n | no |
| `unit-tests/i18n/ui-theme-wiring.spec.ts` | i18n | no |
| `unit-tests/i18n/v2-naming.spec.ts` | i18n | no |
| `unit-tests/i18n/view-transition-switch.spec.ts` | i18n | no |
| `unit-tests/i18n/warn-on-load-error.spec.ts` | i18n | no |
| `unit-tests/menu/consumer-api.spec.ts` | menu | no |
| `unit-tests/menu/menu-controller.spec.ts` | menu | yes |
| `unit-tests/menu/menu-panel-css.spec.ts` | menu | yes |
| `unit-tests/menu/menu-panel.spec.ts` | menu | yes |
| `unit-tests/menu/menu-position.spec.ts` | menu | no |
| `unit-tests/menu/readme-example.spec.ts` | menu | no |
| `unit-tests/menu/rivinia-menu.spec.ts` | menu | no |
| `unit-tests/menu/theme-wiring.spec.ts` | menu | no |
| `unit-tests/modal/modal-actions.spec.ts` | modal | no |
| `unit-tests/modal/modal-dialog.spec.ts` | modal | yes |
| `unit-tests/modal/modal-host.spec.ts` | modal | no |
| `unit-tests/modal/modal-loader.spec.ts` | modal | no |
| `unit-tests/modal/modal-scroll-lock.spec.ts` | modal | yes |
| `unit-tests/modal/modal-type-safety.spec.ts` | modal | no |
| `unit-tests/modal/rivinia-modal.spec.ts` | modal | yes |
| `unit-tests/modal/schematics/ng-add/index.spec.ts` | modal | no |
| `unit-tests/select/panel-metrics.spec.ts` | select | yes |
| `unit-tests/select/popup-css.spec.ts` | select | yes |
| `unit-tests/select/readme-example.spec.ts` | select | no |
| `unit-tests/select/rivinia-select.spec.ts` | select | no |
| `unit-tests/select/select-active-reveal.spec.ts` | select | yes |
| `unit-tests/select/select-aria.spec.ts` | select | yes |
| `unit-tests/select/select-contract.spec.ts` | select | yes |
| `unit-tests/select/select-controller.spec.ts` | select | no |
| `unit-tests/select/select-di.spec.ts` | select | no |
| `unit-tests/select/select-forms.spec.ts` | select | yes |
| `unit-tests/select/select-loading.spec.ts` | select | yes |
| `unit-tests/select/select-multi-summary.spec.ts` | select | yes |
| `unit-tests/select/select-option-template.spec.ts` | select | yes |
| `unit-tests/select/select-ownership.spec.ts` | select | yes |
| `unit-tests/select/select-panel.spec.ts` | select | yes |
| `unit-tests/select/select-reopen.spec.ts` | select | yes |
| `unit-tests/select/select-row-rename.spec.ts` | select | yes |
| `unit-tests/select/select-search-sticky.spec.ts` | select | yes |
| `unit-tests/select/select-variants.spec.ts` | select | yes |
| `unit-tests/select/sync-convergence.spec.ts` | select | no |
| `unit-tests/select/theme-wiring.spec.ts` | select | yes |
| `unit-tests/table/rivinia-table.spec.ts` | table | no |
| `unit-tests/table/spans.spec.ts` | table | no |
| `unit-tests/table/table-cell-editing.spec.ts` | table | no |
| `unit-tests/table/table-csv.spec.ts` | table | no |
| `unit-tests/table/table-page-items.spec.ts` | table | no |
| `unit-tests/table/table-pager.spec.ts` | table | no |
| `unit-tests/table/table-pipeline.spec.ts` | table | no |
| `unit-tests/table/table-public-consumer.spec.ts` | table | no |
| `unit-tests/table/ui-table.spec.ts` | table | no |
| `unit-tests/theme/check-theme-package.spec.ts` | theme | no |
| `unit-tests/theme/runtime/theme-controller-v2.spec.ts` | theme | yes |
| `unit-tests/theme/runtime/theme-motion-v2.spec.ts` | theme | yes |
| `unit-tests/theme/runtime/theme-toggle-v2.spec.ts` | theme | no |
| `unit-tests/theme/schematics/ng-add-tokens-v2.spec.ts` | theme | no |
| `unit-tests/theme/schematics/ng-add.spec.ts` | theme | yes |
| `unit-tests/toast/rivinia-toast.spec.ts` | toast | yes |
| `unit-tests/toast/schematics/ng-add/index.spec.ts` | toast | no |
| `unit-tests/toast/toast-list.spec.ts` | toast | no |
| `unit-tests/toast/toast-top-layer.spec.ts` | toast | yes |

## Accounting and handoff

Historical declaration rows: 92 across 10 files (including eight tooling declarations). Parameterized declarations are not expanded: conformance has three desktop adapters and two mobile adapters; legacy mouse/pen has two cases. This is not a runner discovery count.

Classifications: ADAPT=56, MOVE=13, REMOVE=1, REWRITE=22.

Other routed paths: 171. No KEEP is asserted because imports, fixtures or architecture change; no wholesale file removal is asserted. ADD rows describe new obligations separately.

Core may proceed to independent i18n, Theme, Env and HTTP design/build. It is not READY_FOR_DEPLOY. R01–R06 and R09 must be resolved or explicitly accepted within the named consumer design gates before affected integration; R07–R08 require browser/consumer verification. Unified G01–G14 remain authoritative. Historical passes do not transfer. No runtime test execution or publication is authorized by this ledger.
