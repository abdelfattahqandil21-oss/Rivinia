# Rebuild Readiness

Target: 2.0.0-alpha.2

| Library | Engineering status | Release admission |
| --- | --- | --- |
| core | TEST_PREPARED | Target member |
| datepicker | TEST_PREPARED | Target member |
| env | TEST_PREPARED | Target member |
| forms | PLANNED | Pending |
| http | TEST_PREPARED | Target member |
| i18n | TEST_PREPARED | Target member |
| menu | PLANNED | Target member |
| modal | TEST_PREPARED | Target member |
| select | TEST_PREPARED | Target member |
| table | TEST_PREPARED | Target member |
| theme | TEST_PREPARED | Target member |
| toast | TEST_PREPARED | Target member |

## Status contract

Use the lifecycle states defined by
[SDLC](../governance/lifecycle/sdlc.md).

Do not mark a library DESIGNED while mandatory
contract decisions remain unresolved.

Do not mark a library VERIFIED using historical tests.

READY_FOR_DEPLOY requires completed applicable
verification and owner review.

Release admission and readiness are independent.

## Verification checkpoint

On 2026-11-27, the six implemented packages were built at the local
`v2/rebuild` worktree over `72cf495`. The active packages are Core, Env,
HTTP, i18n, Select, and Theme. The historical 2.0.0-alpha.1 archive remains
read-only evidence. Popup is retired in V2.

| Library | Current evidence | Remaining acceptance work |
| --- | --- | --- |
| Core | Production library build, 143 unit tests, and packed import smoke. | Finish the visibility export and R02 admission decision and the outstanding browser, consumer, and lifecycle cases in the [Core regression map](../../specs/core/regression-mapping.md). |
| Env | Complete package build, exact public surface, six packaged schematic factories and schemas, 61 unit tests, and offline packed CLI inspect, plan, validation, and apply. The full lifecycle and identical JavaScript for the type-only consumer passed in a second fixture without an installed formatter. Two package builds produced identical tarball hashes. Offline `ng add` installed the tarball and applied an explicit mapping. | Angular CLI formats tracked files after apply, invalidating the exact-byte receipt before revert. First-install CLI parsing also loses repeated array flags. The generated workspace has an upstream OXC/WASM peer mismatch. Finish these integration cases, prompt handling, and filesystem gates in the [Env build audit](../../specs/env/build-audit.md). |
| HTTP | Production build and public entry-point/bundle checks. Packed HTTP switch cancellation ran after hydration in three engines. | Finish native progress and the remaining cancellation cases, Signal Forms and SSR transfer behavior, and the acceptance and resource-lifecycle cases in the [HTTP build audit](../../specs/http/build-audit.md). |
| i18n | Production build, six tooling tests, packed key generation and parity, packed ICU and language toggle, SSR and hydration smoke, and keyboard, RTL, and scoped axe smoke in three engines. | Complete loader and environment integration, packaged setup, and the remaining accessibility and runtime matrix in the [i18n audit](../../specs/i18n/architecture-audit.md). |
| Select | Production build, 22 unit tests, and offline installation of packed Core and Select with Core deduplicated. An isolated build probe confirmed bare Core imports in JavaScript and declarations. Deferred focus now preserves the last-entry direction when options arrive. | Page Up/Down has no defined behavior. The public control and document-unique SSR identity remain gated in the [Select decision register](../../specs/select/architecture-design.md#owner-decisions). The package has no public listbox to verify with assistive technology. |
| Theme | Production build, token and adapter checks, packed CSS and toggle, SSR and hydration smoke, and keyboard and scoped axe checks in three engines. | Complete the remaining adapters, motion, forced-colors, and accessibility matrix in the [Theme audit](../../specs/theme/architecture-audit.md). |

HTTP, i18n, and Theme passed 303 combined Angular-oriented tests using
`pnpm exec vitest run --config tooling/angular-test.config.mts` after
building i18n and Theme. Core and Env passed 204 unit tests across their final individual runs.
Select ran through `tooling/select-test.config.mts` after the ordered
`pnpm run build:select` build. The packed Angular browser fixture was
`/tmp/rivinia-packed-app.byMTER`.

Datepicker, Forms, Menu, Modal, Table, and Toast have historical packages and
V2 requirement inventories. They still need approved detailed contracts
before Build. Modal and Toast remain dependent on Core overlay verification.
Menu and Datepicker also require the applicable Core overlay decisions.
Forms needs its Angular binding and public control contracts. Table needs
its public data, columns, and renderer contracts.

## Select candidate extension

The [implementation candidate](../../specs/select/implementation-candidate.md)
adds public entries and prepares new tests. The prior checkpoint describes the
earlier internal-only build; its results do not verify these new APIs. Select
remains TEST_PREPARED until actual applicable acceptance evidence is recorded.

## Table visual-hardening checkpoint (2026-12-03)

Table development and packed regression verification are substantially complete.
See [Table verification](../../specs/table/verification.md) for the 57 source,
57 packed, 70 passing browser cases, deferred hydration test, consumer build,
and isolated current performance measurements. The status stays TEST_PREPARED
until the remaining acceptance and performance gates are reviewed.

## Toast final presentation checkpoint (2026-12-03)

Toast development is closed following owner visual acceptance. Source and
packed tests passed 15/15 each, browser regression passed 42/42 across three
engines, and packed AOT, SSR, optional theme and Real Consumer build passed.
See [Toast implementation checkpoint](../../specs/toast/implementation.md)
for evidence and open gates. Status remains TEST_PREPARED pending actual
Rivinia Modal integration, manual accessibility, full framework cascade
and remaining acceptance review. Release approval is not inferred.

## Modal presentation checkpoint — 2026-12-03

The final presentation and routing candidate exported verified Core, Toast,
and Modal alpha.2 packages. Browser verification recorded 45/45 Modal,
42/42 Toast, 36/36 targeted Select, and 70/71 Table tests (one previously
deferred Angular hydration-retention test). The external consumer installed
matching package bytes and passed its production build; the owner accepted
the nested modal playground and authorized a local checkpoint.

Modal development is closed for this checkpoint, not admitted for deployment.
Keep TEST_PREPARED pending remaining applicable gates: Menu and Datepicker
integration, manual assistive technology, retained-heap baseline, complete
cascade coverage, cross-manager inactive presentation, and native scoped View
Transition verification beyond the tested fallback. No publication authorized.

## Datepicker engineering checkpoint — 2026-12-04

Final explicit-export candidate: 19 Datepicker and 376 regression unit tests,
54/54 Datepicker browser cases (18 per engine), packed strict TypeScript,
AOT, production prerender, static governance, and themed/bare builds passed.
Candidate SHA-256:
`bc8ffef20bd064221c32e3969ab85cc67c70b27743bf40a88f7aa1ddc83beb1e`.
The preceding presentation candidate was installed in the Real Consumer and
built successfully; final explicit-export candidate consumer verification is
not established by that earlier build.

Keep TEST_PREPARED pending the unified readiness review, applicable remaining
acceptance criteria, and owner review. In particular, verify hydration and
resource lifecycle, the manual accessibility matrix, consumer and integration
coverage, and resolve or explicitly defer outstanding features. This checkpoint
is not release admission or publication authorization.
