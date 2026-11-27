# Select regression mapping and acceptance

Status: PROPOSED. Test plan only.

Read alongside the [historical audit](historical-audit.md) and [unified verification policy](../../docs/testing/verification.md).

## Historical suite map

Unit names below are relative to archived unit-tests/select and omit .spec.ts. Browser paths are relative to archived e2e. KEEP retains valid assertions. ADAPT preserves behavior under a changed interface. REWRITE changes the expected contract or technique. MOVE transfers coverage to its owner. REMOVE retires obsolete surface-specific assertions after approval.

| Historical suites | Action | Rebuild evidence expected |
| --- | --- | --- |
| select-controller, rivinia-select, readme-example, sync-convergence | KEEP stable identity, order, Arabic examples, convergence, stale-result guard and disabled commit refusal. REWRITE legacy prune, writable signals, token replay, disabled-active and wrap assumptions. | Selection, collection, search and loading units. Equivalent-array convergence Angular fixture. |
| select-di, select-ownership | ADAPT independent ownership and deterministic binding. REMOVE historical token, mode precedence and bound-controller swap assertions if those APIs are retired. | Independent Angular hosts, one authority, explicit ownership with separate sessions. |
| select-active-reveal, select-reopen, select-row-rename | ADAPT reopen, removal, active reveal, late registration, newer intent, rename and no page-scroll. | Logical reconciliation units, mounted ARIA and virtual scroll browser fixtures. |
| select-contract, select-panel, select-aria | ADAPT selection, clear, keyboard, filter ownership, focus and labels. REWRITE menu roles, prevented-key routing, Tab-to-row and physical focus assumptions. | Interaction units and accessible browser fixtures, with nested footer actions. |
| select-forms | ADAPT exactly-once, disabled restore, external update, clear, value binding and active-position continuity. | Reactive, template-driven and Signal Forms fixtures. |
| select-loading, select-search-sticky, select-option-template | ADAPT loader, status, pinned search, template rendering and footer. REWRITE raw element and reach-end dependency as approved renderer/session boundaries. | Request state units and custom presentation browser fixture. |
| select-multi-summary, select-variants, theme-wiring, panel-metrics | ADAPT selected summary, language reactivity, reduced motion, scoped themes, inline fit, long labels, isolation and forced colors. REWRITE exact historical tokens, variants, observer count and dimensions as admitted. | Theme and semantics fixtures plus packed bundle check. |
| popup-css | REMOVE legacy CSS anchor-gate assertions. MOVE common platform behavior to the owning Core checks. | R08 behavior in cross-engine Select positioning fixture. |
| select/select.spec.ts | ADAPT filtering, pick, disable, outside focus, multi continuity, ID isolation, narrow width/RTL and windowed scrolling. REWRITE checks tied to legacy modes and markup. | Chromium, Firefox and WebKit field fixtures. |
| select/a11y.spec.ts | ADAPT automated scans, labels, status separation, disabled roles, keyboard and RTL. REWRITE menuitemradio and menuitemcheckbox expectations. | Role/state, focus, name and live-region assertions, axe and manual AT. |
| select/combobox-integration.spec.ts | ADAPT mounted active reference, restore, free scrolling and three Forms systems. | Long-list and packed Angular Forms fixtures. |
| integration/overlay-lifecycle.spec.ts, popup/conformance.spec.ts, popup/anchor-gate.spec.ts | ADAPT nested Escape/Tab, footer ownership, clipping/scroll and resource cleanup. MOVE shared gestures/geometry. REMOVE legacy feature-gate assertions. Historical capability-conditional touch cases remain explicit coverage gaps. | R01–R09, real pointers and native modal lifecycle. |
| i18n/language-select.spec.ts, table/integration.spec.ts, theme-compat/fixture.spec.ts, archived unit-tests/i18n/language-select and language-select-surface, archived unit-tests/forms/phone-mask | ADAPT consumer direction, filters, saved values, optional field composition and theme isolation where separately admitted. | Cross-package fixtures owned by the integrating capability. |

## Migration evidence and gates

The table above inventories historical suites and classifies behavior families. Case-level migration remains pending. During Build, map each relevant source case and its location to a requirement, classification and destination, preserving applicable expectations. A prepared test is a checked-in assertion ready to run. Executed verification records the actual source, command, environment and outcomes separately.

**Build entry:** Explicit approval of the engine value/identity contract, collection sources and API boundary for the admitted slice. For interactive Build, also require the approved pattern and forms payload, focus, ARIA and reset semantics. Floating Build additionally requires R02, R04, R05 and R06 dispositions and an admitted host. Build exit requires mapped or justified case dispositions, prepared new regressions and passing applicable static governance.

**Unified Test:** Apply [G01–G14](../../docs/testing/verification.md) to the admitted scope. Require production and unit checks, Chromium/Firefox/WebKit, integration, RTL and manual accessibility, SSR/hydration, packed Forms and import fixtures, bundle isolation, cleanup and scalability, and documentation traceability. Conditional features require coverage once admitted. Record pass, fail, skip and not-run separately. Mandatory skips require an approved exception. A relevant Firefox failure blocks progression.

## Acceptance matrix

| Requirement IDs | Acceptance cases | Verification layer and owner |
| --- | --- | --- |
| SELECT-SEL-001–005 | Both modes, clear and no-op events, order, duplicate keys/derived identities, distinct numeric and string keys, disabled and absent external values, re-registration and label-only changes, atomic invalid batch, independent controls. | Select units, Angular fixture and packed type checks. |
| SELECT-SRCH-001–003, SELECT-COMBO-001–002 | Reset after accepted close and clean reopen, guard veto, active/selected/query independence, matching Arabic spellings and accents, IME composition and final input, local versus remote order, stale success/failure after close and retry. | Select units and real-browser events. |
| SELECT-SRCH-004–005 | Distinct pending/empty/no-results/error/exhausted states, page demand dedupe, retry, append, overlap policy, totals, cursor reuse across queries, pending page invalidation, disposal and once-only completion. | Select units and consumer data fixture. |
| SELECT-COMBO-003, SELECT-UI-001–004 | APG keyboard ownership, names, focus, announcements, description and status, option grouping, enabled navigation, RTL, portalled active reference, no dangling ID, responsive host and custom presentation equivalence. | Browser semantic/axe checks and manual desktop and touch AT. |
| SELECT-SEL-002–004, SELECT-COMBO-003, SELECT-UI-002 | Virtualized logical navigation across rendered windows, true counts, selected reopen and reveal, truthful references, free scroll, rapid stale-frame cancellation and no outer scrolling. | Optional renderer unit/browser fixture if admitted. |
| SELECT-SEL-005, SELECT-LIFE-002, FORMS-INT-001 | Reactive formControl/formControlName, template ngModel and Signal formField. External initialization, reset with defaults, touch after reset, disabled during open, validation metadata and exactly-once user changes. | Packed Angular Forms fixture and optional Rivinia Forms consumer. |
| SELECT-LIFE-001–002, SELECT-UI-004 | R01–R09 including both sibling registration orders, pointer action order, native child modal interaction, escape during composition, close veto, parent/detach cleanup and rapid reopen. Verify resource baseline after repeated cycles and setup failure. | Core and Select browser fixtures, all three engines. |
| SELECT-HIST-001–003 | Independent optional records, user commit only, no writes from external form updates, user/tenant/dataset scope isolation. | Conditional feature unit and packed consumer when approved. |
| SELECT-UI-005, SELECT-COMBO-003 | Deterministic SSR/hydration with multiple roots, no browser APIs during server render, explicit supported imports, rejected deep imports, baseline declarations and optional bundle isolation. | SSR/hydration, packed fixtures, declaration baseline and bundle comparison. |

ADD cases include colliding DOM ID candidates across key types, IME Enter/Escape, out-of-order success/error across separate sessions, close guard reentrancy, R04 click symmetry and R05 focus and pointer timing.

## Verification status

This review inspected source, tests, specifications and primary accessibility and Angular references. The [integration requirements](../integration/README.md) supplement these cases. Exercise the approved Select–Table filtering, live theme and direction changes, and mixed lazy-route isolation under INT-DATA-001, INT-ENV-001, and INT-PERF-001. Current implementation evidence and prior scoped Core results are recorded in the [Core audit](core-capability-audit.md).

- Passed, failed and skipped design checks are recorded in the final review report.
- Not run for this Plan and Design task: archived tests, Core runtime checks, Select units, Playwright, screen readers, SSR/hydration, packed consumers and production builds. Prepare the applicable runtime coverage during Build and run it during unified Test.
