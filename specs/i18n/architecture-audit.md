# I09 architecture audit and regression routing

Source baseline: 29787248b25e68bc9c2be9111005cac10cad403d.
Historical baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78.
Current snapshot SHA256: dd71ff7d2e45a176409a0293713481340783e68588283a1feccd62c785758933.

Status: implementation candidate, corrections prepared, runtime and integration
verification pending. Not READY_FOR_DEPLOY.

## Evidence

98 current files supplied, including generated declarations. I07 build/static
gates and hooks passed in the supplied terminal log. Root FESM: 45,251 bytes;
UI FESM: 15,503 bytes (pre-I09a raw artifacts, not consumer bundle costs).
12 root runtime exports and 2 UI exports. No mandatory Rivinia dependency.
Angular common and tooling peers are optional. Actual packed consumer and
runtime verification are not established by these facts.

## Requirement review

| Requirement | Implementation candidate | Outstanding acceptance |
| --- | --- | --- |
| I18N-LANG-001 | Language model and provider validation | Runtime invalid input, packed type tests |
| I18N-LANG-002 | Startup resolver and explicit intent | Preference conflicts and reconciliation |
| I18N-LOAD-001 | Five loader factories and store | Transport, SSR URLs, cancellation |
| I18N-LOAD-002 | Switch intent and per-language generations | Refresh races, reentrancy |
| I18N-LOAD-003 | Typed results and retained cache | Failure/retry and fallback settlement |
| I18N-TR-001 | Lookup, fallback locale and reports | Reactive reporting and pipe integration |
| I18N-TR-002 | Bounded MF1 subset, Intl | Six Arabic categories, timezone parity |
| I18N-TR-003 | Registry and CLI parity | Packed augmentation and negative compilation |
| I18N-ENV-001 | Document synchronization and opt-out | Multiple owners, RTL, disposal |
| I18N-ENV-002 | Scoped transfer and reconciliation | Real SSR, hydration, request isolation |
| I18N-UI-001 | Separate toggle/trigger | Select, managed UI, Theme, packed isolation |
| I18N-CLI-001 | AST schematic and CLI | Actual multi-app setup and repeat execution |

## I09a correction scope

Publish the newest validated active dictionary independently of switch status.
Preserve request-visible cookie at deferred startup without transfer. Settle
fallback failure even when the initial fallback generation was superseded.
Namespace library-owned data attributes with data-rv-. Correct stale README.

## Open obligations

- R01: Review reentrant loaders, noncooperative initialization, stale failure
  ordering and same-language retry; I09a is not proof of all concurrency cases.
- R02: Transfer namespace uniqueness remains caller-owned. Verify real
  serialization, disposal callbacks, request isolation and hydration. Browser
  detection without a matching language currently falls back to configured
  default; resolve reconciliation policy for this case.
- R03: Review complete runtime configuration validation, including per-call
  strategy and malformed language inputs; descriptor mutation boundaries.
- R04: Explicit constructor/dispose ownership contract and packed API review.
- R05: Prepare managed toggle success, failure, manager replacement and destroy
  tests; custom template accessibility, keyboard, narrow layout and SSR.
- R06: Theme contract must align font, foreground, surface, border, radius,
  gap, padding, hover, focus and disabled opacity. No local token shadowing.
  Verify component > semantic > fallback, forced colors and scoped themes.
- R07: Select composition after Select V2; optional motion after coordinated
  design with Theme. No legacy Popup or Select imports.
- R08: CLI parity is not full ICU syntax validation; real packed setup,
  idempotence and failure cases remain open.
- R09: Raw network byte limits, timeout policy, noncooperative loaders and
  actual lazy chunk inclusion remain explicit limitations.
- R10: Complete individual historical test case mapping and missing test
  preparation before the unified Test campaign. No historical pass transfers.

## Historical regression routing

43 historical test/SSR files, 467 lexical it/test call-site matches
(including potential non-test calls; not runner discovery). 22 files ADAPT,
13 REWRITE, 8 MOVE. Classification is file-level, not individual case-level.

| Historical path | Lexical matches | Routing | Obligation |
| --- | ---: | --- | --- |
| `e2e/i18n/i18n.spec.ts` | 26 | MOVE | Rebuild browser/SSR fixture under centralized e2e architecture. |
| `e2e/i18n/language-select.spec.ts` | 6 | MOVE | Rebuild fixture under centralized e2e architecture; Select case waits for Select V2. |
| `e2e/i18n/language-toggle.spec.ts` | 19 | MOVE | Rebuild browser/SSR fixture under centralized e2e architecture. |
| `e2e/i18n/ssr-smoke.mjs` | 12 | MOVE | Rebuild browser/SSR fixture under centralized e2e architecture. |
| `unit-tests/i18n/cookies.spec.ts` | 5 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/dictionary-store.spec.ts` | 17 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/document-direction-applier.spec.ts` | 8 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/fallback-after-init.spec.ts` | 3 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/i18n-utils.spec.ts` | 4 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/icu-compact.spec.ts` | 8 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/icu-hardening.spec.ts` | 16 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/icu.spec.ts` | 28 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/init-cli.spec.ts` | 15 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/language-ids-types.spec.ts` | 3 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/language-name.spec.ts` | 8 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/language-select-surface.spec.ts` | 13 | MOVE | Track in deferred Select, Theme or motion integration; no legacy adapter. |
| `unit-tests/i18n/language-select.spec.ts` | 15 | MOVE | Track in deferred Select, Theme or motion integration; no legacy adapter. |
| `unit-tests/i18n/language-storage.spec.ts` | 15 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/language-toggle-manager.spec.ts` | 7 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/language-toggle.spec.ts` | 23 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/language-trigger.spec.ts` | 5 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/load-errors.spec.ts` | 3 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/load-race.spec.ts` | 13 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/loader-context.spec.ts` | 15 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/loader-resolution.spec.ts` | 2 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/loaders.spec.ts` | 10 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/message-formatter.spec.ts` | 9 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/missing-key-reactive.spec.ts` | 2 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/missing-key-reporter.spec.ts` | 11 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/missing-keys.spec.ts` | 10 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/reload.spec.ts` | 11 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/rivinia-i18n.spec.ts` | 41 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/rv-translate-pipe.spec.ts` | 4 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/schematics/ng-add/index.spec.ts` | 13 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/service-hardening.spec.ts` | 14 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/t-signal.spec.ts` | 7 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/typed-keys-cli.spec.ts` | 20 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/typed-keys-types.spec.ts` | 4 | ADAPT | Preserve applicable behavior; compare against new contracts and prepare missing cases. |
| `unit-tests/i18n/ui-surface.spec.ts` | 4 | REWRITE | Replace old signatures, ownership or diagnostic assumptions; preserve valid behavior. |
| `unit-tests/i18n/ui-theme-wiring.spec.ts` | 5 | MOVE | Theme owner: computed styles, no shadowing, standalone fallbacks. |
| `unit-tests/i18n/v2-naming.spec.ts` | 5 | REWRITE | Replace compatibility assertions with zero-legacy negative imports. |
| `unit-tests/i18n/view-transition-switch.spec.ts` | 3 | MOVE | Optional presentation integration; no switch-state authority. |
| `unit-tests/i18n/warn-on-load-error.spec.ts` | 5 | REWRITE | Replace console defaults with bounded opt-in callback contract. |

Remove only obsolete alias or console-default assertions after individual
mapping; preserve valid behavior. Current sources contain 88 lexical test
call sites before I09a, plus four proposed service regression cases and
compile-only type files. Actual discovery remains pending.

## Handoff

After I09a build/static gates pass, shift active focus to Theme. Keep i18n
integration and outstanding test preparation open. Complete individual
regression mapping and acceptance before the unified Test campaign.
No deployment or publishing authorization.
