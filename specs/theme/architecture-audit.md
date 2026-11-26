# Theme final architecture audit (T09)

Status: current Build implementation candidate; not VERIFIED or READY_FOR_DEPLOY.
Review baseline: `6bc57ec6d91059c4b56dc8647391647d61ea470e`, plus the unstaged
T08 i18n CSS alignment. Snapshot: 63 files, 212868 bytes; SHA256
`1d647d2a6b5496f1ce6a686c2d359f6fa0b7cb68da4504d15f7d5581795c1a79`
(the uploaded pasted text lacked the final newline; restoring it reproduced the hash).
Historical reference: archived workspace at `0f3c63eb447027cbfd1fd0add1a13ae43fda2d78`;
104 supplied historical files, including archived working-tree evidence.

## Evidence and limitations

The supplied T08 terminal log reports Angular 22.3.0 build success for Theme
(root, headless, toggle, motion) and i18n (root, ui); 125 Markdown documents,
197 requirements, ESLint, formatting and token generation checks passed.
The source and generated manifest/declarations were reviewed. T09 changes require
a fresh local build/static gate. No current browser, Angular unit, SSR,
packed consumer or schematic execution result is asserted here.

Pre-T09 raw artifact sizes, not incremental consumer bundle costs:

| Artifact | Bytes |
| --- | ---: |
| theme.css | 12286 |
| gold.css | 2969 |
| Root JS | 0 |
| Headless JS | 7302 |
| Toggle JS | 17350 |
| Motion JS | 2476 |
| i18n UI JS | 16169 |

The root style export, physical asset equality and exact runtime export counts
(0 / 4 / 2 / 2) are checked by tooling. Angular core/common and schematic
peers remain optional; the UI uses CSS tokens without adding a Theme package
runtime dependency. Artifact-level isolation is not consumer tree-shaking proof.

## Requirement review

All statuses are source/build candidates, not acceptance pass claims.

| Requirement | Candidate evidence | Outstanding acceptance |
| --- | --- | --- |
| THEME-TOK-001 | Generated schema; theme and i18n component read sites | Computed overrides and nested scopes in all browsers |
| THEME-TOK-002 | Empty JS root and stylesheet condition | CSS-only packed consumer without Angular |
| THEME-TOK-003 | Component fallbacks in toggle CSS | Standalone controls, all remaining UI libraries |
| THEME-MODE-001 | CSS explicit/system modes; optional controller | OS changes, nested and independent owners, SSR |
| THEME-MODE-002 | Explicit reconciliation; safe storage | Denied storage, storage events, hydration conflicts |
| THEME-CSS-001 | Layered defaults and explicit component fallbacks | Actual consumer cascade, forced colors, zoom |
| THEME-CSS-002 | Generated adapters and setup assets | Nine historical stack configurations and clean packed installs |
| THEME-MOTION-001 | Optional native crossfade and latest intent | Delayed callbacks, skip/rejection, reduced motion, concurrent owners |
| THEME-PERF-001 | Separate entry points and artifact gate | Production chunk inspection, raw/gzip/Brotli incremental cost |

## Findings and disposition

- T09-F01: Motion previously reserved intent for a foreign-document or disposed
  controller and could cancel a valid pending transition. Reject invalid mode or
  unavailable controller before arbitration; `canChangeModeIn` is an explicit
  narrow public query used by Motion. Prepared regression cases; not run.
- T09-F02: Managed toggle without a provider or explicit controller previously
  fell through to presentational emission. Disable it and guard activation;
  `managed=false` remains the explicit controlled path. Prepared Angular tests.
- T09-F03: T08 aligned i18n control spacing, min-height, radius, focus and disabled
  opacity. Static shared/component token namespace check added to the existing
  package gate. No package dependency added; actual styles are not verified yet.
- T09-F04: The generated consumer template duplicates default palette slots and
  dimensions deliberately to make them editable. It is a create-once snapshot,
  not an automatic upgrade contract. Check ordering, reduced motion, root/nested
  overrides and stale templates in packed fixtures. No forced migration.
- T09-F05: Bootstrap maps a subset of roles and uses Rivinia values for others;
  the 228 literal contrast checks do not cover actual Bootstrap palettes.
  Verify all mapped foreground/surface pairs; mode sync remains consumer-owned.
- T09-F06: Presentational radio focus and selection can temporarily diverge when
  the owner defers/rejects a request. Define and verify controlled keyboard behavior
  before release. Test real native focus and all direction/forced-color cases.
- T09-F07: CSS and JS system resolution may differ before explicit hydration-safe
  reconciliation. Test SSR and post-hydration changes. Direct external attribute
  writes and DOM adoption of owned targets are outside automatic synchronization.
- T09-F08: View transitions are document-wide. Radial animation, coordination with
  unrelated application/i18n transitions, native rejection behavior and teardown
  under actual browser scheduling remain open obligations, not supported claims.
- T09-F09: Schematic does not analyze transitive style imports or modify named
  styles configurations. Verify real ng add with optional jsonc-parser available,
  preservation/idempotency and clear refusal for unsupported layouts.
- T09-F10: Portals inherit actual DOM ancestry. Native dialog/popover top layer,
  overlay reparenting, active controls during theme/direction changes and
  responsive layout must be tested with Core and each UI package.

## Regression migration ledger

File-level classification only. No claim that every old test has been ported or
executed. Historical fixtures, snapshots and scripts are evidence, not current
baselines. Historical production source/docs not in this ledger remain archived.

Mapped 54 historical verification/support files: ADAPT 29, MOVE 3, REWRITE 22.

| Historical path | Disposition | Target responsibility |
| --- | --- | --- |
| `e2e/fixtures/theme-visual/README.md` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme-visual/src/app/app.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme-visual/src/app/app.html` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme-visual/src/app/app.ts` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme-visual/src/index.html` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme-visual/src/main.ts` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme-visual/src/styles.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme-visual/tsconfig.app.json` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/.postcssrc.json` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/README.md` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/app/app.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/app/app.html` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/app/app.ts` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/index.html` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/main.ts` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/bootstrap-tailwind.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/bootstrap.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/custom.less` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/custom.scss` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/plain.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/tailwind-no-preflight.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/tailwind-prefix.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/tailwind-v3.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/tailwind.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/src/styles/token-overrides.css` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/tailwind.v3.config.cjs` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/fixtures/theme/tsconfig.app.json` | ADAPT | e2e/fixtures; rebuild against V2 component entry points |
| `e2e/theme-compat/fixture.spec.ts` | MOVE | e2e/tests/theme or integration; packed current consumers |
| `e2e/theme-visual/visual.spec.ts` | MOVE | e2e/tests/theme or integration; packed current consumers |
| `e2e/toast/theme-contract.spec.ts` | MOVE | e2e/tests/theme or integration; packed current consumers |
| `scripts/check-component-theme.mjs` | REWRITE | tooling/theme or browser test harness; preserve relevant assertions |
| `scripts/check-theme-dark.mjs` | REWRITE | tooling/theme or browser test harness; preserve relevant assertions |
| `scripts/check-theme-generated-tokens.mjs` | REWRITE | tooling/theme or browser test harness; preserve relevant assertions |
| `scripts/check-theme-package.mjs` | REWRITE | tooling/theme or browser test harness; preserve relevant assertions |
| `scripts/fixtures/component-theme/chromium-accent.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/chromium-dark-os.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/chromium-dark.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/chromium-forced-colors.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/chromium-light.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/chromium-rtl.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/firefox-accent.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/firefox-dark-os.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/firefox-dark.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/firefox-light.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/fixtures/component-theme/firefox-rtl.json` | REWRITE | browser baseline from current artifacts; retain historical reference |
| `scripts/theme-compat-build.mjs` | REWRITE | tooling/theme or browser test harness; preserve relevant assertions |
| `scripts/theme-compat-size.mjs` | REWRITE | tooling/theme or browser test harness; preserve relevant assertions |
| `scripts/theme-compat-test.mjs` | REWRITE | tooling/theme or browser test harness; preserve relevant assertions |
| `unit-tests/theme/check-theme-package.spec.ts` | REWRITE | unit-tests/theme; rebuild assertions against current public API |
| `unit-tests/theme/runtime/theme-controller-v2.spec.ts` | ADAPT | unit-tests/theme; rebuild assertions against current public API |
| `unit-tests/theme/runtime/theme-motion-v2.spec.ts` | REWRITE | unit-tests/theme; rebuild assertions against current public API |
| `unit-tests/theme/runtime/theme-toggle-v2.spec.ts` | ADAPT | unit-tests/theme; rebuild assertions against current public API |
| `unit-tests/theme/schematics/ng-add-tokens-v2.spec.ts` | REWRITE | unit-tests/theme; rebuild assertions against current public API |
| `unit-tests/theme/schematics/ng-add.spec.ts` | REWRITE | unit-tests/theme; rebuild assertions against current public API |

## Handoff

Current implementation work can move to Env after T09 build gates pass. This is
not release readiness. Preserve the [token contract](token-foundation-contract.md),
[adapter contract](styling-adapters-contract.md) and [runtime contract](runtime-contract.md)
for all future UI work. Complete the historical case-level migration, actual
browser/packed/SSR verification and outstanding integration acceptance before
READY_FOR_DEPLOY. No publication, push, merge or release is authorized here.
