# Research evidence, performance and implementation gates

Status: PROPOSED

Target: 2.0.0-alpha.2

## Historical evidence

The inspected active workspace contains core/env/http/i18n/select/theme and has no Table target. Select uses explicit entry points and a consumer loader (`projects/select/src/data/remote-options.ts`) with `createLatestOperation`, guarded commit, explicit dispose, no cache. Its UI declares `SelectAppearance = 'outline' | 'filled' | 'underline' | 'plain'`. Current governance targets alpha.2, zero legacy, explicit API review.

Historical alpha.1 contains `projects/table/src/lib/services/rivinia-table.ts` (server mode explicitly rejected around lines 555–558), `table-pipeline.ts`, `spans.ts` (dense matrix), `table-cell-editing.ts`, typed column factory, pager and CSV helpers; UI CSS uses grid/display:contents. Preserve knowledge and valid regression behavior, not old layout or export surface. Old types use `any` to support heterogeneous column arrays; redesign and prove typed consumer inference. Historical UI `tableActionColumn` and helpers are candidates only, not mandatory exports.

Historical unit files (file-level provisional mapping, individual test disposition not yet audited):

| Test | Candidate disposition |
|---|---|
| table-pipeline.spec.ts | ADAPT filter/sort/paging and disabled fast paths |
| spans.spec.ts | ADAPT geometry and owner semantics; rewrite renderer assumptions |
| rivinia-table.spec.ts | ADAPT state, identity, selection; ADD remote lifecycle |
| table-cell-editing.spec.ts | ADAPT typed edits, validation and cancellation |
| table-page-items.spec.ts | KEEP/ADAPT compact pagination algorithm |
| table-pager.spec.ts | ADAPT pager UI and accessibility |
| ui-table.spec.ts | REWRITE native DOM assertions; preserve valid behavior |
| table-public-consumer.spec.ts | REWRITE new approved API AOT checks |
| table-csv.spec.ts | MOVE to optional export backlog, not delete |

Historical E2E: `aria.spec.ts`, `lifecycle.spec.ts`, `performance.spec.ts`, `integration.spec.ts`, `datepicker.spec.ts`: ADAPT behavior to new contracts; rewrite grid-layout-specific assumptions. Test-by-test classification with stable requirement IDs is mandatory before implementation of each affected feature; no unreviewed removal.

## Research references (accessed 2026-11-30)

External sources are design evidence only, not dependencies or copy targets.

| Reference | Implication |
|---|---|
| [WHATWG HTML table model](https://html.spec.whatwg.org/multipage/tables.html) | Native sections, spans, scope, header IDREFs; DOM cellIndex not grid coordinate |
| [WAI irregular headers](https://www.w3.org/WAI/tutorials/tables/irregular/) and [multi-level headers](https://www.w3.org/WAI/tutorials/tables/multi-level/) | Real groups for scope and explicit headers for complex relationships |
| [APG table](https://www.w3.org/WAI/ARIA/apg/patterns/table/) / [grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) / [grid properties](https://www.w3.org/WAI/ARIA/apg/practices/grid-and-table-properties/) | Native table default; interactive grid has distinct keyboard and ARIA duties |
| [Angular control flow](https://angular.dev/guide/templates/control-flow), [signals](https://angular.dev/guide/signals), [hydration](https://angular.dev/guide/hydration), [DOM APIs](https://angular.dev/guide/components/dom-apis) | Track stable keys; derive state; preserve Angular DOM ownership |
| [Angular HTTP](https://angular.dev/guide/http/making-requests) | Unsubscribe cancels client request; consumer callback cancellation requires ownership |
| [Angular enter/leave](https://angular.dev/guide/animations), [CSS animations](https://angular.dev/guide/animations/css) | Native animation lifecycle and reduced motion; verify actual table geometry |
| [TanStack row models](https://tanstack.com/table/latest/docs/guide/row-models), [client/server](https://tanstack.com/table/latest/docs/guide/client-side-vs-server-side), [Angular pagination](https://tanstack.com/table/latest/docs/framework/angular/guide/pagination) | Stage isolation, pre-paginated data is not repaginated, explicit authority |
| [AG Grid spans](https://www.ag-grid.com/angular-data-grid/column-spanning/), [row spanning](https://www.ag-grid.com/angular-data-grid/row-spanning/), [editing](https://www.ag-grid.com/angular-data-grid/cell-editing/) | Advanced features have combination constraints; typed editor use cases |
| [MUI row spanning](https://mui.com/x/react-data-grid/row-spanning/) and [virtualization](https://mui.com/x/react-data-grid/virtualization/) | Dynamic heights and spans/column virtualization require explicit constraints |
| [PrimeNG v19 Table](https://v19.primeng.org/table) (historical comparison) | Angular template and lazy/grouped table use cases |
| [Bootstrap 5.3 Tables](https://getbootstrap.com/docs/5.3/content/tables/) | Orthogonal border/stripe/hover visual options |
| [EF Core pagination](https://learn.microsoft.com/en-us/ef/core/querying/pagination), [concurrency](https://learn.microsoft.com/en-us/ef/core/saving/concurrency) | Offset drift, unique order, keyset tradeoffs and backend concurrency authority |

## TABLE-PERF-003: Complexity contract

N = loaded complete local data count; C = visible logical columns; P = page rows; V = virtual window including overscan; F = filter predicates; K = sort levels; S = span rectangles; Q = retained query pages; R = retained row references across cached pages; M = pending/selected identities as applicable; B = serialized query length; A = cleanup work. Assume bounded primitive accessor/comparator work; strings, custom callbacks and Intl costs additional. These are design targets, not measured results or JS language guarantees.

| Operation | Time target | Additional space |
|---|---|---|
| position/offset calculation | O(1) | O(1) |
| stable key lookup, when indexed | expected O(1) | O(N) index, optional |
| index construction / validation | O(N) | O(N) |
| filter | O(N×F) | O(N) references |
| search | O(N×C) worst case excluding string work | O(N) references |
| stable comparison sort | target O(K×N log N) typical | O(N) copy + engine workspace |
| pagination slice | O(P) | O(P) references |
| page DOM creation | O(P×C) cells | O(P×C) visible DOM/context |
| virtual DOM creation | O(V×C) cells without column virtualization | O(V×C) |
| span page scan | O(P×C) + resolver/validation | candidate dense O(P×C) or sparse O(S) descriptions + index |
| selection/state lookup | expected O(1) | O(M) |
| selected Set replacement (if immutable signal update) | O(M) copy | O(M) |
| select all loaded | O(N) | O(N) |
| guarded latest operation check | O(1), cancellation adds O(A) | O(1) active handle + owned resources |
| cache key generation | at least O(B), canonical sorting may add key sort cost | O(B) |
| cache hit/touch/write | expected O(1) map ops + key cost; eviction O(entries evicted) | O(Q + R + key bytes) |
| invalidation | O(Q) scan if selective; full clear and GC engine-dependent | no unbounded history |
| local immutable row update | O(N) typical | O(N) references |
| disposal | O(owned resources + released collection work) | bounded, no retained resources |

No claim all operations are O(N). Array.sort, Map, GC and browser layout have implementation-dependent costs. Native layout may do more work than a cell-count estimate, especially with spans and auto widths. No deep copy; avoid full-data cell objects, per-cell listeners/observers/signals, repeated linear lookup inside cell loops. Benchmark before adding an index/worker/virtualizer.

**Acceptance:** instrumentation of accessor/comparator/stage counts, scaling curves and allocation/DOM measurements, worst-case span overlap inputs; no quadratic accidental scans.

## TABLE-PERF-002: Performance and bundle gates

Representative datasets 100, 1k, 10k, 100k local rows; 10/25/50/100 columns where applicable; pages 20/50/100, server dataset 1M with partial pages only; grouped report spans, variable-height text, nested editors and RTL. Compare equivalent old/native/new fixtures on same hardware/build/browser, report median and p95 with repetitions, cold and warm measurements separately. Record filter/sort/page/render duration, main-thread long tasks (>50ms), frame times (16.7ms at 60Hz is whole-frame reference, not table budget), heap after controlled GC where possible, detached DOM, node counts, request counts, layout shift, accessibility. No fabricated thresholds: CV-PERF-004 requires representative baseline before approving hard size budgets. Report raw/gzip/Brotli production consumer delta and chunk/module ownership for base, UI, data/cache, editing, virtualization, two lazy routes, multi-package and SSR fixtures. Conditional DOM rendering alone does not prove tree shaking. Release blocked on unexplained regression against approved budgets, unbounded heap/resource growth, stale query result, accessibility/hydration failures or browser failure. Firefox failures block as do Chromium/WebKit regressions.

**Acceptance:** Establish representative baselines and report production bundle deltas, module ownership, runtime scaling and retained resources against approved budgets.

## TABLE-TEST-001: Verification matrix

| IDs | Required evidence |
|---|---|
| TABLE-API-001/002/003/004 | AOT positive/negative types, callback count, precedence, errors, output order, exports/declarations |
| TABLE-ID-001/002 | stable key after replacement/filter/sort/page, duplicate keys, merged anchor, old index edit |
| TABLE-QUERY-001/002 | local stages, null/date/Arabic, page reset/clamp, server no double transforms, cursor boundaries |
| TABLE-LIFE-001 | deferred fake responses 1→2→1 cache hit, 1→2→3, late error/loading, same-key generation, invalidation, sync completion |
| TABLE-CACHE-001/002 | LRU/TTL/row limit, tenant isolation, request count, external insert drift, equal total revision, mutation during fetch |
| TABLE-MUT-001/002 | optimistic/pessimistic, rollback while navigation, timeout, parallel writes, span-anchor removal, nested editor Escape |
| TABLE-LIFE-002 | 1,000 page changes, 100 create/destroy loops as initial stress workloads, scopes/observers/HTTP counts, detached nodes, pending destroy |
| TABLE-RENDER-001/002/003/004 | visual snapshots, native DOM validity, responsive/RTL/theme, skeleton and animations, focus and reduced motion |
| TABLE-RENDER-005 | property tests for coverage/overlap, valid sections, geometry, page and pin constraints |
| TABLE-A11Y-001 | keyboard, axe supplemental, screen reader manual, complex headers, focus across paging |
| TABLE-SSR-001 | concurrent SSR requests, import, deterministic markup and IDs, hydration, transferred initial data |
| TABLE-UI-006 | Strict AOT and packed SSR/browser fixture for one multi-row `rvToolbar`; custom controls update consumer-owned rows, do not mutate Table query, suppress built-in search, remain outside native table and pass keyboard/axe checks |
| TABLE-PERF-002/003 | scaling/profile/bundle evidence above |

Production packed consumer fixture, unit tests, Chromium/Firefox/WebKit E2E, SSR/hydration, integration Table inside Modal with Select/Datepicker/Forms/Menu/Toast templates (when those packages are available), multiple independent/lazy instances. Test fake clock for TTL and deferred requests; do not use wall-clock sleeps for race correctness. Record baseline commit, commands, output, browser versions, failures and exceptions. No test run against new Table exists yet; specs only.

**Acceptance:** Trace all canonical and applicable supplemental obligations to prepared fixtures and report results by environment and artifact.

## Ordered delivery proposal

0. Approve specs and API decisions; local repo baseline, historical test-by-test mapping, renderer/typing proofs (non-production spikes only after approval).
1. Minimal package + generic column/row identity and state contracts, native basic renderer and SSR fixture.
2. Local search/filter/sort/page stages, default behavior and callback dispatch; stage instrumentation.
3. Delegated data result/authority, guarded callbacks, cache/invalidation/refresh, race and cleanup tests.
4. Native headers and spans, index semantics, complex report fixtures and accessibility; prototype dense vs sparse.
5. Appearance/density/tokens, templates, loading/error/empty, responsive, RTL, sticky header, visual tests.
6. Row selection and actions, sparse row states, mutation UX/animation, editing and typed context; focus and rollback tests.
7. Column pinning/resize/reorder, details/nested tables, group/tree/aggregation/summary and export only under approved compatibility contracts.
8. Virtualization and grid-navigation research/implementation only where supported; bundle isolation and performance comparison.
9. Full integration, SSR, browser/accessibility, packed consumers, audit exports and performance budgets; owner review for READY (no publication).

Prepare applicable tests during Build and use static checks there. Execute runtime acceptance and packed-consumer evidence in the unified Test phase. Separately approved Design prototypes may de-risk decisions.

## Decisions requiring owner approval / open blockers

- Entry points, names (`createTable`, `tableColumn`, `load`, `setQuery`, etc.) and API inventory are proposed, not approved. Need local workspace packaging convention confirmation and strict consumer compile proof. Direct key shorthand and heterogeneous typed template inference unresolved.
- Query authority/override composition: `true` local on complete rows, delegates with configured shared remote loader; per-feature callback replaces intent dispatch, not comparator. Approve or revise the shared-load rule for combinations, initialization, returned result shape and controlled-state behavior. Do not implement ambiguous combinations silently.
- Cache enabled default on managed remote pages, 10 entries/30s/1000 rows are provisional, tune with measured representative use. TTL vs freshness tradeoff and revision/context key contract need approval.
- Five appearances and proposed defaults, token names, exact motion and row state hook require visual review; native span/sticky/animation prototype, no guarantee of all feature combinations.
- Explicit span invalid-config behavior, grouping page units, cursor metadata, multi-sort/filter type rules, edit blur/validation contract, grid/virtualization boundary, default index behavior for cursor unknown, and SSR initial-fetch scheduling need precise approval before affected implementation.
- No actual runtime edits, git commits, tests, benchmarks or release performed. Supplied archives are evidence, not a live repo. No Core addition justified yet. User confirmation is required before mandatory contracts are implemented.

## Batch 00 audit

**Batch 00 disposition at audit time: BLOCKED for Batch 01.** The review is complete. The specifications remain
PROPOSED and implementation awaits architect and owner
approval and the minimum contract proofs below.

### Workspace baseline

- Branch `v2/rebuild`, HEAD `23a431991944381770ce1aab17540a9869d53495`.
  Initial worktree contained only the four untracked Table proposals.
- Installed Node `24.21.0`, Angular Core and CLI `22.3.0`, TypeScript
  `6.0.3`, pnpm `12.18.0` (also the manifest pin). Strict templates are enabled.
- Library targets Core, Select, Http, i18n, Theme and Env use the Angular library
  builder. Application targets are the Select showcase and consumer. Table is
  listed as PLANNED in release readiness and has no active package or target.
- Core exposes a root entry and has no Angular peer. Select exposes root,
  headless, list, UI, combobox, data and tree. Existing dist manifests agree
  on those entry sets (plus package metadata) and target alpha.2. This is
  source/artifact inventory, with no rebuild or package provenance assertion.
- Testing patterns include Vitest/jsdom, Select unit resolution through
  built public exports, Playwright browser and hydration fixtures, and packed
  consumer checks. Table needs its own fixtures under approved boundaries.

### Findings and decisions

| Severity | Finding and proposed disposition |
|---|---|
| Blocker for Batch 01 | Approve entry points, typed column and explicit key contracts, stable failure behavior, and the minimum input/template surface. Angular context guards describe context, while strict generic inference needs a binding that carries the type. Prove heterogeneous columns, slot inference and negative cases before freezing exports. [Angular template type checking](https://angular.dev/tools/cli/template-typecheck) |
| Blocker for delegated data | Feature override, notification and shared loader could each trigger a request if their ownership is underspecified. Choose one dispatcher per accepted intent and one guarded writer. Approve normalized equality, state ordering, loading/error ownership, invalid-input handling, result shape and termination, and initialization/refresh behavior. |
| High | Cache hits, invalidation and destroy must supersede pending reads. Cancel before eviction and prevent reentrant abort/cleanup from publishing retired results. Opt-in cache is recommended pending context fencing, key bounds, freshness, revision and representative measurements. |
| High | Server offset drift can duplicate or omit rows. Agree total/revision invalidation, cursor metadata/offset semantics, once-per-intent correction and its terminal fallback. Keep last accepted state associated with its displayed query. Verify timeout and concurrent writes without automatic rollback. |
| High | Complex native geometry needs parsed DOM, accessibility and browser proof. Approve span rejection or full fallback, header ID policy, focus fallback and SSR snapshot matching. Prototype sticky intersections, nested scroll and row leave with spans before admitting combinations. |
| Medium | Approve appearance and token names against Theme semantics, index presentation, editing eligibility versus commit dispatch, row versus cell state, and focus rules for pending rows. Defer multi-sort/filter operator expansion, grouping, cursor, grid, virtualization and export until their contracts have evidence. |
| Medium | Broad state snapshots and value accessor work inside comparators can multiply invalidation and work. Instrument stage execution and accessor counts before adding indexes or memoization. |

### Core and Select reuse matrix

| Mechanism | Active evidence | Table proposal |
|---|---|---|
| Lifetime | Core `createResourceScope` owns cleanup handles, drains in reverse and aggregates failures. Select floating panel scopes its listeners and UI uses Angular DestroyRef. | Use Angular lifetime for basic UI. Admit an operation scope only for a distinct resource lifetime. Terminal cleanup registration requires explicit handling. |
| Read authority | Core `createLatestOperation` provides current, finish, abort and terminal disposal. Select data guards publishing and starts no request on construction. | Reuse for delegated reads. Table owns query, cleanup ordering and cache. Select append/cursor history and Promise-only loader are specific to Select. |
| Ownership and platform | Core `createOwnershipTree` is symbol-based. `resolvePlatformContext` isolates document/window. Select floating panels scope ownership. | Use native/Angular instance nesting for ordinary tables. Ownership tree and overlays only for a proven nested interaction requirement. Use platform guard for browser-only work when needed. |
| Focus and scroll | Core `focusFirstEligible` and `revealInScrollContainer` target eligible elements and an explicit container. Select inline session separates interaction intent from mounted focus. | Table owns active identity, eligible fallback and scroll region. Use Core helpers only if native focus and scrolling need them. One-dimensional list navigation does not resolve spans. |
| Generic collections | Core registry has registration, ordered entries and disposal. Select exports generic option and selection types through explicit entry points. | Prefer derived rows and stable keys, with an index only for measured repeated lookup. Avoid persistent cell registration and any Select dependency. |
| Presentation and packaging | Select exposes a standalone UI, component tokens with semantic fallbacks, and explicit entry exports. | Use a single native renderer and logical CSS. Verify actual Theme names and packed import isolation. Keep navigation, overlays, observers and optional features out of the initial runtime unless required. |

### Canonical requirement coverage plan

Canonical definitions and original acceptance remain in the [README](README.md#requirements).
Eight reused IDs were reconciled by assigning unique supplemental IDs.
The ordered mappings are DATA-001/002 to QUERY-001/002 for their supplemental
topics, UI-001 through UI-004 to RENDER-001 through RENDER-004 in the former
draft order, SPAN-001 supplement to RENDER-005, and PERF-001 supplement to
PERF-003. The original IDs keep their original meaning. The table below maps by
behavior and helps classify historical cases before the affected build slice.

| Baseline ID | Planned evidence and supplemental scope |
|---|---|
| TABLE-DATA-001 | Strict TypeScript/AOT and packed fixtures for flat, nested and computed values, invalid key and wrong inferred value. API-001. |
| TABLE-DATA-002 | Deferred transport fixture asserts typed normalized intent, one callback/request, no HTTP dependency, no duplicate transform or slicing. API-002/003, QUERY-001/002, LIFE-001, CACHE-001/002. |
| TABLE-DATA-003 | Reorder, page away/back, replace objects and preserve state; reject ambiguous keys atomically. ID-001/002. |
| TABLE-COL-001 | Uneven header depths, hidden leaves, shared widths and same-table header IDREFs in browser and SSR. RENDER-002/005, A11Y-001, SSR-001. |
| TABLE-SPAN-001 | Unit/property occupancy, native slot geometry, owner/covered cells and bounded page regions. RENDER-005. |
| TABLE-SPAN-002 | Overlap, out-of-bounds and invalid numeric or region inputs exercise the approved failure policy without partial geometry. RENDER-005. |
| TABLE-SEL-001 | Visible page, loaded rows and unsupported server-wide behavior are distinguishable. Assert labels, off-page IDs and no silent claims of full selection. API-004, A11Y-001. |
| TABLE-EDIT-001 | Draft, cancel, commit, rejected parse, IME, stale result and current-row removal. MUT-002. |
| TABLE-EDIT-002 | Typed old/new values and stable row/column IDs through reorder and merged-anchor cases. ID-002, MUT-002. |
| TABLE-EDIT-003 | Consumer accept/reject/defer, optimistic and pessimistic updates, timeout/revalidation and destroy without hidden persistence. MUT-001/002, LIFE-002. |
| TABLE-UI-001 | Typed custom controls, nested overlays and actions in packed browser fixture. API-001, RENDER-003, INT-DATA-001. |
| TABLE-UI-002 | Expanded detail within a spanning cell, nested table ID scoping and no parent action/ownership leakage. RENDER-002/005, A11Y-001, SSR-001. |
| TABLE-UI-003 | Mobile viewport, zoom, logical alignment, no document overflow, theme and visual states. RENDER-001/002. |
| TABLE-UI-004 | Nested wheel, touch and keyboard scrolling and sticky intersection in LTR and RTL. RENDER-002. |
| TABLE-UI-005 | Preserve a surviving control through replacements, otherwise restore eligible focus; no focus steal or leaving/skeleton tab stops. RENDER-003/004, A11Y-001. |
| TABLE-UI-006 | Packed AOT/SSR and browser proof for custom toolbar precedence, multiple consumer rows, accessible controls, consumer-owned row replacement and no Table query coupling. RENDER-003, A11Y-001, SSR-001. |
| TABLE-PERF-001 | Stage, accessor, layout, DOM and retention measurements over scaling fixtures; lazy bundle and lifecycle evidence. PERF-002/003, LIFE-002, INT-PERF-001. |

Historical cases reviewed by test name include the concrete column array
(ADAPT to strict AOT), custom template context (ADAPT to typed native slots),
div-only grid structure (REWRITE for parsed native markup), off-page selected
row replacement (ADAPT), invented-position protection (ADAPT), external stale
response (ADAPT to guarded reads), and listener cleanup during projected
control destruction (ADAPT). Legacy roving-grid assertions stay tied to an
optional grid decision. The archive also exercised external feeds despite the
direct historical server option being rejected. Full test-by-test classification
remains pending for affected slices. Archive files are preserved.

### Complexity and retained memory

- Cache active sort accessors by row for a sort pass only if call counts justify
  the O(N×K) key allocation. Compilation of filter predicates and query
  normalization belongs outside row loops. Measure accessor count separately
  from comparisons. Isolate page, width, selection and hover invalidation from
  local transforms. Avoid source and derived whole-array copies per cell.
- An O(P×C) candidate scan does not bound span validation. Include sum of
  covered areas, repeated invalid rectangles, interval lookup and header depth
  plus emitted IDREF bytes. Test dense resolution and a no-span fast path first.
  Avoid per-cell linear scans of rectangles or all columns. Measure browser
  layout separately from model resolution.
- Cache row-reference caps do not cap consumer object graphs or key bytes.
  No DOM, subscriptions, callbacks or event contexts in cached values. Verify
  retirement of state/cache/key indexes and scope resources after churn,
  owner destruction and late writes. Per-cell subscriptions and signals
  require evidence. Prefer native structure/CSS, then Angular, then admitted
  Core behavior for a demonstrated need.
- Bundle deltas require packed production consumers since a secondary
  entry point or conditional rendering alone cannot prove feature isolation.

### Minimal Batch 01 plan after approval

1. Freeze the minimum exports and failure semantics. Before production code,
   obtain approval and prove a mixed typed column/slot fixture plus flat native
   SSR shape in scoped design prototypes. Classify the historical tests
   relevant to the initial slice.
2. Build one typed column declaration path, explicit row identity and readonly
   rows/columns, one native component with caption and flat headers, stable data
   rows, and a typed custom cell path. Keep reusable pure helpers internal until
   a public headless contract is approved. Prepare strict AOT, identity,
   parsed native DOM, SSR/hydration and packed-export fixtures.
3. Keep delegated reads, cache, advanced pagination, grouping, spans, selection,
   editing and motion outside this slice. Prepare tests during Build and
   execute the applicable runtime gates in unified Test. Return evidence to
   the architect and owner before expanding scope.

### Inspection inventory

Brace expressions below enumerate filenames. Source review included targeted
sections and symbol searches where the complete file was outside Table scope.

- Workspace: `AGENTS.md`, `package.json`, `angular.json`, `tsconfig.json`,
  `.prettierignore`, `e2e/select-consumer/tsconfig{,.app}.json`.
- Governance/architecture: `docs/governance/{README,authority/approvals,agents/operating-policy,lifecycle/sdlc,policies/rebuild}.md`,
  `docs/reference/README.md`, `docs/architecture/{README,ecosystem,package-boundaries,dependency-direction,feature-isolation,core/README,core/capabilities}.md`,
  `docs/decisions/README.md` and `docs/decisions/v2-adr-000{1,2,3,4,5,6,7,8}-*.md`.
- Conventions/testing: `docs/conventions/{README,angular/README,accessibility/README,dependencies/README,performance/README,lifecycle/README,state/README,styling/README,testing/README,contracts/README,contracts/public-api,contracts/visibility,contracts/configuration,naming/symbols,naming/angular,documentation/organization,documentation/requirements,documentation/specifications,documentation/traceability}.md`,
  `docs/testing/{README,ownership,verification,consumer-fixtures,regression-migration}.md`,
  `docs/engineering/{README,workspace,toolchain}.md`,
  `docs/releases/{README,readiness}.md`.
- Specifications: `specs/{README,integration/README,core/README,core/foundation-boundaries,core/resources/contracts,core/operations/latest-operation-contract,select/README,select/architecture-design,select/search-and-loading-contract,select/visual-presentation-tokens}.md`
  and all five Markdown files under `specs/table/`.
- Active packages: `{projects,dist}/{core,select}/package.json`,
  `projects/core/src/public-api.ts`,
  `projects/core/src/lib/{operations/latest-operation,resources/resource-scope,platform/platform-context,ownership/ownership-tree,interaction/focus,interaction/scroll,collections/collection-registry}.ts`,
  `projects/select/src/{public-api,{headless,list,ui,combobox,data,tree}/public-api,data/remote-options,headless/select-controller,lib/inline-interaction-session,overlay/floating-panel,ui/select.component}.ts`,
  `projects/select/src/ui/select.component.css`,
  `projects/theme/tokens/{default,dimensions}.json`,
  `projects/theme/{tokens/consumer-tokens,consumer-tokens,motion,tailwind,bootstrap-mapping}.css`.
- Tooling: `tooling/{core-test,select-test}.config.mts`,
  `tooling/governance/check-workspace.mjs`. Browser/pack path inventory
  included `e2e/select/playwright*.config.ts` and
  `tooling/select/check-package.mjs`.
- External alpha.1 archive: `projects/table/src/lib/{services/rivinia-table,services/table-cell-editing,utils/spans,utils/table-pipeline,utils/table-page-items}.ts`,
  `projects/table/ui/src/lib/components/rv-table/rv-table.css`,
  `unit-tests/table/{table-public-consumer,ui-table,rivinia-table}.spec.ts`
  and `e2e/table/{aria,lifecycle,performance,integration,datepicker}.spec.ts`
  via targeted searches. The historical unit file table above also includes
  inventory-only matches.

Files changed are `specs/table/{README,architecture-api,data-lifecycle,rendering-design,verification}.md`.
The four drafts were present before the audit and remain untracked.

### Commands and validation

| Executed command or procedure | Result |
|---|---|
| `git status --short --branch`, `git rev-parse HEAD`, `git diff --stat`, `git diff --name-only`, `git ls-files --others --exclude-standard` | Confirmed baseline and Table-only documentation changes. |
| `pnpm --version`; Node `-p` read of `process.version`, installed Angular Core/CLI and TypeScript package versions, root `packageManager`, workspace projects and scripts | Confirmed versions and target inventory above. |
| Node `-e` manifest inspection of `{projects,dist}/{core,select}/package.json`; focused `cat`, `rg`/`rg --files`, `sed`, `find`/`awk`, `ls` and `wc` | Inspected the files above and inventoried historical tests. Read WHATWG, WAI and Angular primary sources for native layout and type/SSR contracts. |
| `pnpm run check:governance` | Intermediate draft failed on duplicate ID and missing acceptance labels. After corrections, 160 Markdown documents and 236 unique IDs passed, with local link and acceptance checks. |
| `pnpm run verify:static` | Passed governance, governance test (1), workspace lint, ESLint probes (6), configured formatting and Theme token/adapter checks. Workspace Prettier ignores Markdown. |
| `git diff --check`; Python documentation assertions reading `git show HEAD:specs/table/README.md` | Original README bytes preserved after removing the inserted links/glossary section. All 16 canonical IDs mapped and all five documents PROPOSED. |
| Table package build, strict AOT prototype, packed consumer, unit/runtime, browser, manual accessibility, SSR/hydration, bundle, benchmarks and retention | Not run in this documentation audit. No acceptance gate marked skipped or verified. |

## Batch 01 contract proof

The owner cleared the Batch 01 public-contract gate on 2026-12-01.
The strict Angular prototype compiled a row-key property and accessor,
a heterogeneous descriptor array and descriptor-bound string, number,
nested and boolean templates before renderer implementation. Negative
prototype diagnostics rejected a boolean identity field and incompatible
value access. The packed fixture repeats the proof against the published
entry-point shape and checks required row keys, typed rows and values.

The Batch 00 blockers for unrelated and later capabilities remain open.

### Baseline and implementation inventory

The branch was `v2/rebuild` at `23a431991944381770ce1aab17540a9869d53495`.
The working tree already contained a modified Table README and four
untracked Table proposals. Batch 01 added to those documents and retained
the existing requirement IDs. Core and Select required no integration or
changes. The build target uses the existing Angular library builder.

| Path | Change |
| --- | --- |
| `angular.json` | Added the Table library build target |
| `specs/table/{README,architecture-api,data-lifecycle,rendering-design,verification}.md` | Recorded the limited approval, contract and evidence |
| `projects/table/{LICENSE,README.md,package.json,tsconfig.json,tsconfig.lib.json}` | Created the package, consumer example and build configuration |
| `projects/table/src/{public-api.ts,lib/table-column.ts}` | Created the public column factory and types |
| `projects/table/src/headless/{public-api.ts,table-state.ts}` | Created the reactive identity and snapshot contract |
| `projects/table/src/ui/{public-api.ts,table-cell.directive.ts,table.component.ts,table.component.html,table.component.css}` | Created native rendering, typed templates and standalone styling |
| `unit-tests/table/{table.spec.ts,tsconfig.json}`, `tooling/table-test.config.mts` | Created Table foundation tests and their runner configuration |
| `tooling/table/check-consumer.mjs` | Created the tarball, strict compiler, prerender and bundle checks |
| `e2e/table/{playwright.config.ts,table.spec.ts,performance.spec.ts,tsconfig.json}` | Created browser tests and the local performance probe |
| `e2e/table/fixture/{baseline.ts,consumer.ts,contracts.ts,headless.ts,index.html,main.server.ts,main.ts}` | Created packed-consumer fixture sources |

Public entry points and names are recorded in the
[approved foundation](architecture-api.md#batch-01-approved-foundation).
The [package README](../../projects/table/README.md) has a minimal typed
consumer example. The single direct dependency is `tslib`. Angular Core
and Angular Common are peers. There is no separate data entry.

### Cost model

With R rows, C columns and T projected templates, candidate validation
does one pass over the columns and one pass over the rows, including one
row-key lookup per row. Expected time and temporary set space are
O(R + C), assuming bounded-length IDs and constant-time consumer key
access. Long string IDs add their character-processing cost. An accepted
snapshot has an array and R identity wrappers pointing to the original
rows, and shares the original column array. An invalid candidate retains
the last accepted snapshot. Validation retains no identity map.

Template selection builds an instance-local O(T) descriptor map.
Rendering a full body visits R × C data cells and R optional index cells.
It resolves values and template lookups in expected O(R × C) time,
excluding the consumer's accessor and template costs and browser layout.
The native DOM and Angular views occupy O(R × C) space. Table has no
logical cell matrix or cell-level signal, subscription, or registry.
Only displayed custom cells get a context. Angular owns those outlet
views and their teardown. Cell and row indexes derive from render order.
No production code attaches DOM listeners, timers or observers.

Production source totals 305 physical lines including types and blank
lines, with 198 TypeScript, 84 template and 23 stylesheet lines.

### Executed checks

| Command | Result |
| --- | --- |
| `pnpm exec ng build table` | Passed. Three production entry points |
| `pnpm exec vitest run --config tooling/table-test.config.mts` | 15 passed across one file |
| `pnpm exec tsc -p projects/table --noEmit`, `pnpm exec tsc -p unit-tests/table`, `pnpm exec tsc -p e2e/table` | All passed |
| `node tooling/table/check-consumer.mjs` | Passed strict TypeScript and Angular AOT against the extracted tarball. Six TypeScript negative expectations and seven Angular diagnostics verified. Production headless and UI builds passed |
| `NODE_OPTIONS=--max-old-space-size=4096 pnpm run verify:static` | Passed. 160 Markdown documents, 236 requirement IDs, 3 governance tests and 6 lint probes. Workspace lint, formatting and token checks passed |

The package verifier observed byte-identical HTML from two production
prerenders. The no-JavaScript browser fixture parses the caption,
sections, headers, rows and cells before hydration. The interactive
fixture then checks reused server row, header and cell nodes after
hydration and reordering, a same-ID replacement descriptor with an
incompatible template value type, rejected candidate recovery,
independent sibling state, repeated destruction, and automated axe.
The fixture uses a prerendered local dataset. Dynamic SSR under request
load, manual assistive-technology testing and long-running memory
profiling were outside this batch's evidence.

### Measured production artifacts

Sizes are bytes. Compression was measured per JavaScript file and summed
for each browser fixture. Browser deltas include Angular code retained
by the fixture and the fixture itself.

| Artifact | Raw | gzip | Brotli |
| --- | ---: | ---: | ---: |
| Root FESM | 304 | 197 | 163 |
| Headless FESM | 2,543 | 974 | 841 |
| UI FESM | 10,993 | 2,161 | 1,819 |
| Empty Angular browser fixture | 138,920 | 47,373 | 42,048 |
| Headless browser fixture | 144,438 | 49,095 | 43,632 |
| Headless delta | 5,518 | 1,722 | 1,584 |
| Hydrated UI browser fixture | 178,011 | 59,916 | 53,054 |
| Hydrated UI delta | 39,091 | 12,543 | 11,006 |

The npm tarball was 8,995 bytes. Build metadata attributed 5,512 raw
browser bytes to the Table modules in the hydrated fixture. Headless
included the root and headless modules. The baseline included no Table
modules.

### Browser and runtime results

`pnpm exec playwright test --config e2e/table/playwright.config.ts --workers=1`
passed 10 tests in the final run, with 4 in Chromium, 3 in Firefox and 3 in
WebKit. No tests failed or were skipped. The fourth Chromium test captured
the local benchmark below.

Timing starts at the fixture click and ends after the updated body is
laid out. It includes fixture row creation, Angular rendering, browser
scheduling and layout. Each size has one first sample and 15 warm samples.
The cells count includes five data columns and one index cell per row.

| Body rows | Body cells | First ms | Warm median ms | Warm p95 ms | Live JS heap delta | Cleared JS heap delta |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 600 | 25.8 | 13.2 | 18.7 | 2,740,304 B | 1,607,616 B |
| 1,000 | 6,000 | 134.6 | 91.8 | 115.5 | 13,349,684 B | 1,844,072 B |

Chromium measured JS heap after forced GC against the initial empty-body
baseline. The delta after destroying the measured instance was
1,731,304 bytes. These are whole-fixture retained-heap deltas and do not
identify allocation ownership or establish a long-run memory bound. No
hard timing or memory budget was inferred from these samples.

Batch 01 is ready for owner review. Batch 02 needs separate scope approval.

## TABLE-FINAL verification checkpoint

### Repository and historical regression classification

Branch `v2/rebuild` remained at `23a4319`. The accepted Batch 01 work
was present in the working tree and formed the implementation baseline.
Canonical requirement IDs and the historical archive were preserved.
Core and Select source files were untouched. Table uses the existing Core
latest-operation and resource-scope mechanisms. Direct dependencies are
Core and tslib, with Angular Core and Angular Common as peer dependencies.

| Historical surface | Classification |
| --- | --- |
| `table-pipeline.spec.ts` | Reimplemented local search, filtering, stable sorting and slicing. Legacy coercion and comparator APIs are intentionally changed |
| `rivinia-table.spec.ts` | Reimplemented column visibility, data replacement and managed selection/paging. Legacy imperative service API intentionally changed |
| `table-cell-editing.spec.ts` | Reimplemented identity-based editing and consumer ownership. Legacy change-tracker revisions are unsupported by the view-owned draft contract |
| `table-csv.spec.ts` | Reimplemented delimiters, quoting, hidden columns and formula-string neutralization |
| `table-page-items.spec.ts`, `table-pager.spec.ts` | Reimplemented previous/next, known and unknown totals. Legacy condensed page-number component and presets are unsupported |
| `spans.spec.ts` | Reimplemented native anchor and coverage resolution. Legacy merge shorthand and scroll positioning internals intentionally changed |
| `table-public-consumer.spec.ts` | Reimplemented packed, strict TypeScript and AOT coverage. Removed legacy exports and unguarded external-result assumptions |
| `ui-table.spec.ts` | Reimplemented presentation, editing, selection and nested rows. The legacy div grid, its keyboard model and DOM assumptions are intentionally replaced by native semantics |
| `e2e/table/{aria,datepicker,integration,lifecycle,performance}.spec.ts` | Native association, lifecycle, integration and performance fixtures were rebuilt. Dedicated Datepicker integration and legacy grid keyboard behavior remain unverified |

This is a contract-level mapping of the historical suites. It does not
claim a one-to-one migration of every historical assertion.

### New and updated files

- Workspace: `angular.json` retained the Table target and admitted the
  existing Core dependency for its build.
- Package: `projects/table/{README.md,package.json,tsconfig.json}` and
  `projects/table/src/{public-api.ts,lib/table-column.ts,lib/table-edit.ts,lib/table-query.ts}`.
- Headless: `projects/table/src/headless/{public-api.ts,local-query.ts,query-key.ts,remote-query.ts,table-aggregate.ts,table-cache.ts,table-csv.ts,table-identity.ts,table-state.ts,table-tree.ts}`.
- UI: `projects/table/src/ui/{public-api.ts,column-presentation.ts,row-groups.ts,table-layout.ts,table-window.ts,table.component.ts,table.component.html,table.component.css}`.
- Tests: `unit-tests/table/{tsconfig.json,query.spec.ts,export.spec.ts,scale.spec.ts,tree.spec.ts}`.
- Browser tests: `e2e/table/{tsconfig.json,enterprise.spec.ts,layout-prototype.spec.ts,performance.spec.ts,playwright.config.ts,table.spec.ts}`.
- Fixture sources: `e2e/table/fixture/{consumer.ts,enterprise.ts,dynamic.ts,dynamic.browser.ts,dynamic.server.ts,request.server.ts}`.
- Tooling: `tooling/{table-test.config.mts,table/check-consumer.mjs,table/check-retention.mjs}`.
- Specifications: all five files under `specs/table`.

### Algorithms and known limits

Identity validation performs one bounded pass over rows and columns.
Local filtering is O(R × F) for F active leaves. Search is O(R × C)
excluding text and accessor costs. Sorting evaluates each accessor once
per row and criterion, then compares cached keys. Comparison sort targets
O(R log R) for a fixed number of criteria and uses O(R × S) temporary
space for S criteria. Pagination slices O(P) rows. Selection membership
is an expected O(1) set lookup. An individual selection update copies
the selected keys to publish a readonly view. Tree projection visits
expanded visible nodes. Grouping partitions rows once into native bodies.

Cache hits use expected constant-time map lookup after O(query size)
key construction. A commit scans the bounded cache for incompatible
metadata within its query family. Cache space is bounded by entry and
row limits. It retains no timer per entry. Layout without spans uses the
column array directly. Configured spans visit the displayed cells and
store occupied positions for merged rectangles. The sum of occupied
positions is bounded by the rendered page grid. Affected rows get one
projected column array. Rendering is proportional to cells. There is no
logical-cell subscription or permanent cell model.

One editor session owns its draft. The consumer owns mutation lifetimes
and the pending-row projection. Optimistic rejection reveals a row only
in the currently matching result. No application rollback uses an
outdated array index. The supported rendering combinations are in the
[compatibility matrix](rendering-design.md#final-implementation-checkpoint).

### Verification commands

- Package and unit tests: `pnpm exec ng build table` and
  `pnpm exec vitest run --config tooling/table-test.config.mts`.
- Strict TypeScript: `pnpm exec tsc -p projects/table --noEmit`,
  `pnpm exec tsc -p unit-tests/table` and `pnpm exec tsc -p e2e/table`.
- Packed consumer and SSR: `node tooling/table/check-consumer.mjs`.
  It packs Core and Table offline, installs their contents in the generated
  fixture, checks the package surface, runs strict TypeScript and Angular AOT,
  and builds empty, headless, prerendered and request-rendered variants.
- Browser: `pnpm exec playwright test --config e2e/table/playwright.config.ts --workers=1`.
- Workspace static: `NODE_OPTIONS=--max-old-space-size=4096 pnpm run verify:static`
  and `git diff --check`.
- Workspace regression: `pnpm exec vitest run --config tooling/core-test.config.mts --maxWorkers=2`,
  repeated with the Angular and Select configurations, and
  `pnpm exec vitest run unit-tests/env --maxWorkers=2`.

### Bundle, lifecycle and performance evidence

The implementation is 2,756 physical source lines including blank lines
and contracts. The entry-point and declaration layer accounts for 208,
headless for 909 and UI for 1,639, including HTML and CSS.

| JavaScript artifact | Raw bytes | gzip | Brotli |
| --- | ---: | ---: | ---: |
| Root FESM | 1,823 | 660 | 560 |
| Headless FESM | 25,055 | 6,533 | 5,825 |
| UI FESM | 90,453 | 13,394 | 11,261 |
| Empty Angular fixture | 138,920 | 47,373 | 42,048 |
| Headless fixture | 155,756 | 53,126 | 47,236 |
| Headless fixture delta | 16,836 | 5,753 | 5,188 |
| Hydrated enterprise fixture | 237,422 | 78,073 | 68,868 |
| Hydrated enterprise fixture delta | 98,502 | 30,700 | 26,820 |

The Table npm tarball was 61,979 bytes. Stats attributed 49,593 raw
browser bytes to Table. The complete UI fixture delta also includes
Angular, Core and fixture code. Batch 01 attributed 5,512 raw browser
bytes to Table and measured an 11,006-byte Brotli UI fixture delta with
a smaller fixture. The packed headless consumer still excludes Table UI.

The headless stress ran 1,000 transitions across 100 owners, took
1,100 loads with forced LRU eviction and released all 1,100 owned
cleanups. Guards rejected late results and errors after cache hit,
invalidation and destruction. A million-row synthetic remote dataset
was paged without loading the entire dataset. Headless probes loaded
10,000 and 100,000 rows, filtered half, sorted and rendered a 100-row
page. Three measurements for each size were 18.8/8.8/7.6 ms and
54.9/57.9/36.5 ms respectively.

Chromium heap snapshots exposed a retained first hydrated table node
after repeated destroy/create. The other 99 retired nodes were
collectible. The strong path passes through an Angular listener and
hydration's `segmentHeads`. An isolated Angular-only hydrated native
table with the same conditional mount reproduces that same strong
path, with Playwright tracing off. The strict zero-retired-node
assertion remains in the browser suite. The diagnostic command is
`node tooling/table/check-retention.mjs`. The ignored workspace
artifacts `dist/table-retained-node.heapsnapshot` and
`dist/table-native-control.heapsnapshot` preserve the evidence.

#### Render measurements and Batch 01 comparison

Chromium measured the simple table from the fixture click until body
layout. The current fixture also mounts the enterprise examples. Live and
cleared JS heap are deltas after forced GC relative to the empty measured
table. These values include the whole fixture and cannot isolate library
allocation costs. At 100 and 1,000 rows the median and p95 use 15 warm
runs. At 10,000 rows they use three warm runs.

| Rows | Cells | Body elements | First ms | Warm median ms | p95 ms | Observed long tasks | Live heap delta | Cleared heap delta |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 600 | 800 | 24.7 | 14.7 | 19.5 | 0 | 2,954,264 B | 1,638,432 B |
| 1,000 | 6,000 | 8,000 | 139.0 | 100.3 | 132.8 | 16 | 15,548,296 B | 1,869,040 B |
| 10,000 | 60,000 | 80,000 | 1,434.0 | 1,353.0 | 1,413.5 | 8 | 138,020,752 B | 1,906,832 B |

Batch 01 warm medians were 13.2 ms for 100 rows and 91.8 ms for 1,000.
The final simple-path changes reduced the intermediate 134 ms median at
1,000 rows. The final result remains 9.3% above Batch 01 at 1,000 rows.
The post-destroy heap delta was 1,763,992 bytes for the render probe.
After 100 browser create/destroy cycles the post-GC delta was 1,570,084
bytes, with only retired ordinal zero still reachable.

The virtual fixture counted 10,001 accessible rows including its header
and rendered fewer than 20 actual data rows from 10,000. Home and End
changed the viewport and preserved focus on the scroll region. The native
layout prototype also showed variable heights invalidate fixed-height
arithmetic, and dropping a spanning anchor removes its header reference
and active focus. Those combinations remain disabled.

### Requirement and test disposition

| Requirement | Evidence at this checkpoint |
| --- | --- |
| TABLE-DATA-001, TABLE-DATA-003, TABLE-UI-001 | Batch 01 behavior preserved. Packed TypeScript and Angular AOT preserve mixed descriptor value types and reject invalid bindings |
| TABLE-DATA-002 | Local staged query, consumer override, managed offset paging and guarded cache verified by unit and packed browser fixtures |
| TABLE-COL-001 | Ordered visibility and sizing model, logical flat pinning and dynamic native headers implemented. Exhaustive combinations remain unverified |
| TABLE-SPAN-001, TABLE-SPAN-002 | Native anchor and covered-position resolution, grouped headers and rejection fallback implemented. Complex grouped hydration executed |
| TABLE-SEL-001 | ID selection survives local and remote page transitions. Native page selection is explicit |
| TABLE-EDIT-001, TABLE-EDIT-002, TABLE-EDIT-003 | Cell and row drafts, consumer commit, numeric validation and editing across a sort executed. No library CRUD |
| TABLE-UI-002, TABLE-UI-003, TABLE-UI-004 | Nested content, native horizontal overflow, sticky layout and fixed-height readonly virtualization exercised in selected combinations |
| TABLE-UI-005 | Focus relocation after a row disappears passed in the enterprise fixture. Comprehensive focus and overlay combinations remain unverified |
| TABLE-PERF-001 | Render and heap measured at 100, 1,000 and 10,000 rows, with 100,000 loaded records probed headlessly. Baseline and strict hydrated heap gates remain open |

- Table unit suites passed 33 tests across five files. Strict TypeScript
  and packed Angular AOT passed six TypeScript negative expectations and
  seven Angular negative fixtures.
- The browser suite passed 19 of 20 cases. Chromium passed seven with
  one heap failure. Firefox and WebKit each passed all six. No browser
  case was skipped. Axe passed in each engine.
- Two production prerenders emitted byte-identical HTML. The interactive
  browser fixtures hydrated native grouped, merged and virtual markup.
  Four concurrent dynamic requests isolated their request-specific data.
- Workspace runtime regression passed 655 tests, with 207 Core, 303
  Angular-package, 84 Select and 61 Env tests.
- Workspace static and documentation verification passed. Governance
  checked 160 Markdown documents and 236 unique requirement IDs.
  Three governance tests and six lint probes passed.

### Remaining gates and readiness

TABLE-FINAL has a substantial implementation and remains below READY.
The hydrated detached-node check fails in Angular 22.3.0 and reproduces
with an Angular-only control. Resolving that retaining path or formally
adjudicating the framework behavior is required for the strict heap gate.
Comparable simple-table performance also needs a release decision or
further reduction relative to Batch 01. Manual screen reader verification,
the full forced-colors/RTL matrix, long-run nested editor stress, and
one-to-one migration of every historical regression remain incomplete.
Variable-height and interactive span-aware virtualization require
additional design and evidence before admission. The build, tests and
generated package artifacts do not authorize a release.

## TABLE-HARDENING

This pass used the accepted working tree at `23a4319` on `v2/rebuild`.
No requirement IDs, public exports, workspace dependency versions, or
release credentials changed.

### Hydration and lifecycle isolation

The production diagnostics use the same Angular app shell, routing and
eight-row, six-cell native body for the four controls. The plain variant
renders native table elements directly. The Rivinia variant uses the shipped
component and descriptor templates. Both serve static prerendered HTML in
the hydrated case. For the client-rendered control, the server sends an
empty app shell and the same browser script with the hydration provider
omitted. This switch is confined to the diagnostics. The packed production
fixture still hydrates.

Chromium 159.0.8154.6 measured checkpoints at 100, 500 and 1,000
conditional cycles, then at 100, 500 and 1,000 routed cycles, followed by
`ApplicationRef.destroy()`. Each checkpoint forces GC twice after the
render settles and captures JS heap, document, node and event-listener
counts. The test keeps only weak references to retired tables and checks
that every surviving table is detached. Every variant executed its
2,001 fixture destroy hooks. The retained table element subtree in these
controls contains 75 elements. Element counts measure the DOM structure
and the JS heap measures the whole page.

| Angular 22.3.0 control | Retired after 1,000 conditional cycles | Retired after 1,000 routed cycles | After application destroy |
| --- | ---: | ---: | ---: |
| A. Plain native, hydrated | 1 | 1 | 0 |
| B. Rivinia, hydrated | 1 | 1 | 0 |
| C. Plain native, client rendered | 0 | 1 | 2 |
| D. Rivinia, client rendered | 0 | 1 | 2 |

During conditional cycles, the hydrated controls retain ordinal 0 only.
The routed phase in this sequence retains ordinal 1,000 in all four
controls. The client-rendered controls also retain the final table
after application destruction. Matching plain and Rivinia patterns bound
the observed retired-table counts in this harness. Full-page JS heap rose
during the cycles, so these samples establish bounded observed table-node
retention and stable listener counts rather than a general heap bound.

The prior independent heap snapshots show Angular's strong
`segmentHeads` retainer for the first hydrated DOM in both the native
and Rivinia fixtures. The open [Angular issue #72010](https://github.com/angular/angular/issues/72010)
documents a similar framework path. The [22.3.1 release](https://github.com/angular/angular/releases/tag/v22.3.1)
was checked separately. Both `npm view @angular/core@22.3.1` and the direct
public npm tarball URL returned HTTP 404 in this environment. A valid
22.3.1 runtime could not be installed, so persistence of the path on that
version remains unverified.

An owner-reviewed exception could apply narrowly to the first hydrated
DOM on 22.3.0 if the owner accepts the bounded retention verified by the
controls. The strict browser assertion remains intact and continues to
gate readiness. The other routed and app teardown observations are
recorded separately from that proposed exception.

### Final 100-cycle retention comparison

Angular 22.3.0 and headless Chromium 159.0.8154.6 reproduced the
retention in two runs of the production control. Each scenario used a
fresh browser context and reported 100 creations, 100 removals and 100
fixture destroy hooks. The probe returned only by-value counts, released
its CDP object group, discarded console entries and forced two GCs before
each heap sample. The final snapshot was taken without reading a weak
reference or passing DOM nodes back to the runner.

| Control | Hydration | Post-GC heap before (B) | Post-GC heap after (B) | Delta (B) | Detached TABLEs |
| --- | --- | ---: | ---: | ---: | ---: |
| A. Native HTML | Enabled | 3,485,688 | 3,996,572 | +510,884 | 1 |
| B. Rivinia | Enabled | 4,118,248 | 5,239,276 | +1,121,028 | 1 |
| C. Native HTML | Disabled | 3,441,804 | 3,853,864 | +412,060 | 0 |
| D. Rivinia | Disabled | 3,971,356 | 5,048,212 | +1,076,856 | 0 |

Both hydrated snapshots show ordinal 0 (120 shallow bytes). The strong
path begins at the live window, runs through an event callback and Angular's
tracked-view map, and reaches the original detached subtree via
`LView[HYDRATION].segmentHeads[2]`. The packed fixture's original console
path enters through the fixture's Toggle button. Angular's renderer
callback wraps the template listener and captures the surviving parent
view. Angular stores the first hydrated block node in that view's
`segmentHeads`. Removing the block detaches the DOM while that slot still
references it. A second packed-fixture capture confirmed the listener
through CDP and released its handles before GC. The snapshot still labeled
a DevTools console path. Excluding that edge with
`hardening-heap.mjs --exclude-devtools-console <snapshot>` exposed an
independent path from the live window through the same Toggle and
`segmentHeads[16]`. Whole-page heap
deltas include runtime allocations and do not measure the retained size
of the table subtree.

Reproduce with `pnpm exec ng build table` (with `dist/core` available),
`node tooling/table/hardening-build.mjs retention-gate`,
`node tooling/table/hardening-probe.mjs retention retention-gate`, and
`node tooling/table/hardening-heap.mjs dist/table-hardening/retention-gate-*.heapsnapshot`.

The packed Playwright consumer exercises Rivinia destruction on the
client-rendered shell and has a separate hydration test. Both require
zero retained tables after 100 cycles. The client-rendered test passed
with a +1,545,392 B post-GC heap delta. The hydrated test retained ordinal
0 with a +1,591,748 B delta. The full suite recorded 49 passes and one
failure across Chromium, Firefox and WebKit. The hydrated test continues
to gate readiness while the Angular issue remains unresolved or awaits
an explicit owner decision.

### Rivinia-owned retention and request stress

A managed refresh exposed a separate retaining path. The consumer's
completed context still held a closure over the previous render result.
An isolated `node --expose-gc` check holds both completed contexts and
uses a weak reference to the preceding result's row, with cache disabled.
The row survived before the patch and was collectable after it. The same
latest row remained visible while stale commit attempts returned false.
Terminal contexts now discard their request callbacks and previous-result
reference. Late cleanup executes once with the existing error-report
contract, and a disposed owner receives no late cleanup error.

A focused unit stress runs 1,000 superseding transitions with a request
pending on every transition. Exactly one synthetic subscription is
active during the run. A total of 1,001 aborts and cleanups leave zero
active subscriptions after final disposal. Obsolete commits and errors
leave the current loading state unchanged. The suite also exercises a
same-total collection-revision change, retry, cache hit, bounded LRU,
TTL, source replacement and page correction.

### Performance comparison and complexity

The Batch 01 bundle was not present in the checkout or build artifacts.
Historical Batch 01 figures remain reference values rather than
same-session measurements. The pre-hardening library was copied into
an isolated build directory before edits. The comparison alternated
before and after in one Chromium process at 1,200 × 800. Both builds use
eight starting rows, five data columns, an index, four typed templates,
the same generated rows and equivalent production flags. Four warmup
iterations precede sampling. The timed interval starts at the browser
click and ends at the forced body layout. JS fixture creation is marked
separately; click-to-DOM includes Angular scheduling and DOM mutation.

| Rows | Samples per version | Prior median / p95 / MAD ms | Hardened median / p95 / MAD ms |
| ---: | ---: | ---: | ---: |
| 100 | 24 | 13.3 / 19.3 / 2.4 | 14.8 / 25.3 / 2.8 |
| 1,000 | 24 | 131.0 / 160.7 / 14.6 | 124.0 / 168.3 / 11.1 |
| 10,000 | 6 | 1,604.5 / 1,700.3 / 60.1 | 1,665.1 / 2,202.7 / 81.0 |

At 1,000 rows, fixture creation was 0.1–0.2 ms median. Click-to-DOM
medians were 80.3 and 77.7 ms. The forced style/layout barrier medians
were 49.7 and 45.0 ms. The 7 ms median difference is smaller than either
run's MAD, and tail latency was higher in the optimized sample.
Separate trace captures contain native style/layout and JS-call event
durations. Their nested calls cannot be added to produce elapsed time.
The measurements identify two large cost regions and cheaply exclude
fixture data creation. They do not establish a unique cause for the
historical Batch 01 timing gap or demonstrate a performance acceptance
pass. The later query and span-path changes are inactive in this simple
benchmark.

| Runtime area | Before hardening | After hardening |
| --- | --- | --- |
| Identity validation | One O(N + C) validation after either input changes | Independent O(N) row and O(C) column stages publish the same atomic snapshot |
| Simple cell templates | O(R × C) descriptor lookup during the embedded body loop | O(C) pre-resolved template columns, with O(R × C) rendering and contexts only for projected templates |
| Disabled body features | The top-level template reads grouped-body and span layout computations | Advanced bodies evaluate those computations only in their branch |
| Column header inputs | Page/row changes can recompute column derivations | Stable displayed-column signal isolates rows and appearance without caching history |
| Pagination-only query | Rebuilds an O(C) column map and serializes criteria repeatedly | Uses accepted snapshot with no fresh column map or local criteria serialization |
| Span anchors | Visits all R × C displayed positions before skipping unconfigured columns | Pre-indexes S configured columns and visits R × S potential anchors. Constant spans need no callback context |
| Managed context lifetime | A retained consumer endpoint can retain replaced page data | Terminal endpoint drops accessors and result references. Cache still stores up to its configured E entries and row cap |

Here N is loaded rows, R is rendered rows, C is columns, S is configured
span columns, and E is cache entries. The additional span work remains
O(covered positions + affected rows × C). Column header grouping can
still incur O(C × depth²) prefix work, and header association text costs
scale with the number of emitted ID references. Sorting remains
O(N log N) comparisons for a fixed number of sort fields and evaluates
keys once per row and field. Local filters are O(N × active filters).
Page slicing remains O(page rows). Cache lookups are expected O(1) plus
canonical query-key generation, and version drift detection can scan E.
Selection uses expected constant-time membership with an O(selected)
copy at publication. Edit drafts are scoped to the current session.
Flat virtualization renders O(window × C), with full-source validation
O(N) on replacement. Focus searches run on focus events or relocation.
CSV and numeric aggregation traverse their requested scope, and tree
projection traverses expanded rows.

### Files and reproduction

Production changes are confined to
`projects/table/src/headless/{table-state,query-key,remote-query}.ts`
and `projects/table/src/ui/{table-layout.ts,table.component.ts,table.component.html}`.
Verification changes are
`unit-tests/table/{table,query}.spec.ts`,
`e2e/table/{hardening.spec.ts,layout-prototype.spec.ts,fixture/enterprise.ts}`,
`tooling/table/{hardening-build,hardening-probe,hardening-remote}.mjs`
and `tooling/table/fixture/{hardening,hardening.browser,hardening.server}.ts`.
The hardening contract and evidence are recorded in the existing
`specs/table/{data-lifecycle,rendering-design,verification}.md`.

- `node tooling/table/hardening-build.mjs baseline` before source edits,
  then `node tooling/table/hardening-build.mjs optimized` to preserve each
  production artifact.
- `node tooling/table/hardening-probe.mjs bench baseline optimized`
  for serial interleaving and Chrome trace artifacts.
- `node tooling/table/hardening-probe.mjs memory baseline` and
  `TABLE_CAPTURE_HEAP=1 node tooling/table/hardening-probe.mjs memory final`
  for the four controls and heap snapshots.
- `node --expose-gc tooling/table/hardening-remote.mjs baseline optimized`
  for the independent row-retention proof.
- `npm view @angular/core@22.3.1 version --registry=https://registry.npmjs.org`
  and a direct request for the published tarball checked version availability.
- The package, unit, browser, TypeScript, workspace and static commands
  are unchanged from the preceding verification checkpoint.

## Final architect review — 2026-12-01

Branch: v2/rebuild
Baseline: 23a4319
Target: 2.0.0-alpha.2

### Functional hardening

- Query and initial page validation.
- Dataset and cache isolation.
- Invalid numeric and date filter rejection.
- Stale cell and row draft retirement.
- Stable query coordinates during optimistic hiding.
- Explicit complex row header associations.
- Row editor focus recovery.
- Dataset-scoped selection, expansion and editing.

### Verification results

| Suite | Passed | Total |
| --- | ---: | ---: |
| Core | 207 | 207 |
| HTTP, i18n and Theme | 303 | 303 |
| Select | 84 | 84 |
| Env | 61 | 61 |
| Table | 41 | 41 |
| Chromium | 14 | 15 |
| Firefox | 11 | 11 |
| WebKit | 11 | 11 |
| Total | 732 | 733 |

Production build, strict TypeScript, packed Angular AOT,
static verification, governance, deterministic prerender,
concurrent SSR isolation and automated accessibility passed.

### Source and package size

Production source: 2,947 physical lines.

| Entry | Raw bytes | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| Root | 1823 | 660 | 560 |
| Headless | 28003 | 7141 | 6355 |
| UI | 94372 | 14049 | 11864 |

The packed hydrated fixture delta was 105421 raw,
32591 gzip and 28622 Brotli bytes.

Table module attribution was 52395 raw bytes.
These measurements are not interchangeable.

### Controlled performance comparison

Baseline: pre-hardening implementation.
Final artifact: final-20261201-200523.

| Rows | Samples per version | Baseline median | Final median | Baseline p95 | Final p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 100 | 24 | 16.2 ms | 16.0 ms | 21.8 ms | 21.9 ms |
| 1000 | 24 | 135.4 ms | 135.1 ms | 148.6 ms | 160.8 ms |
| 10000 | 6 | 1357.0 ms | 1391.6 ms | 1583.1 ms | 1750.6 ms |

Median differences were smaller than the measured MAD.
Tail latency increased at larger rendered sizes.

The comparison does not reproduce the original Batch 01
artifact and does not independently satisfy that baseline gate.

### Lifecycle and memory

Four independent controls completed 2001 destroy hooks each.

Hydrated native and Rivinia controls retained one detached
table through the conditional and routed checkpoints.

Client-rendered controls retained no retired table nodes.

All four controls retained zero retired tables after
application destruction.

Event listener counts remained stable during cycling.
Total page heap increased, so a general heap bound
has not been established.

The retired remote row was collectible while stale
consumer contexts remained reachable.
Obsolete commits were rejected.

The strict Chromium hydration retention test still fails
with retainedNodes equal to [0].

The assertion has not been weakened or skipped.

### Visual review

Fifteen Chromium screenshots were inspected across five
appearances, three viewport configurations, LTR, RTL,
light, dark and forced colors.

Merged layout and appearance differences were visible.

Native control styling, edit-button spacing, narrow
horizontal scrolling and forced-color border visibility
remain manual review observations.

Manual assistive-technology verification remains open.

### Disposition

Implementation and regression verification are substantially
complete. Release readiness remains blocked.

Remaining decisions:

- Owner adjudication of bounded Angular hydration retention.
- Original performance baseline acceptance.
- Manual accessibility and visual acceptance.
- Outstanding historical integration coverage.
- Explicit final release authorization.

No Core or Select source changes were reported.
No commit, push, merge or publication was performed.


## Final candidate evidence gates (pending execution)

| Contract | Prepared evidence |
|---|---|
| TABLE-DX-001 | `external-page.spec.ts`, `controlled.spec.ts`: external no reprocessing, one event, accepted coordinates and ordering |
| TABLE-THEME-001 | Packed asset/export, real theme/Bootstrap mapping tokens, application layer override, bare CSR |
| TABLE-MOTION-001 | Local/controlled navigation, RTL/reduced motion, placeholder count, no fake local loading |

Run previous unit/AOT/SSR/browser regression suites as well. The Bootstrap
fixture exercises the actual Rivinia mapping with representative Bootstrap
variables, not a full installed Bootstrap app; Tailwind/Bootstrap coexistence
is additionally a real-consumer verification item. Known Angular hydration
retention remains deferred; do not interpret a skip as a fix. READY remains
false until local/browser/consumer evidence is reviewed.


Visual regression gate: search icon logical spacing in both directions; no extra
horizontal overflow during accepted page motion; real wide content still scrolls;
flat-row numeric skeleton geometry; distinct stripe and hover styles with
non-interactive placeholders. Run the controlled browser suite on all three
engines; real-consumer visual acceptance remains separate.

## 2026-12-03 Visual hardening checkpoint

Owner authorized closing the Table development batch and creating a local commit.
The visual-hardening vendor is `@rivinia/table@2.0.0-alpha.2`.
SHA-256: `fc7d606f39ce386ccac3b0f066808b3f97e33801070c9871d3522cc68950ef74`.

- Source and packed unit suites: 57/57 each.
- Targeted browser suite: 18/18 across Chromium, Firefox and WebKit.
- Full browser suite: 70 passed, zero failed, one deferred.
- Packed AOT, seven invalid binding rejections, deterministic prerender,
  four concurrent isolated SSR requests, CSS export and headless isolation passed.
- CSR teardown: 100 created, 100 destroyed, no retained nodes.
- Real Consumer: vendor bytes matched and production build passed.
  Initial bundle 683.23 kB; existing 500 kB warning and peer warnings remain.
- Hydration retention is deferred, not fixed. The strict hydration gate
  remains open. Manual assistive-technology and historical integration
  coverage remain open. Full installed Bootstrap/Tailwind coexistence
  has not been established by the representative token fixture.
- Consumer visual approval is not equivalent to exhaustive accessibility
  acceptance. Operations migration is optional and was not performed.

### Isolated current render measurements

One Chromium worker, existing verified packed fixture, no concurrent suite.
These are current measurements, not a same-session comparison with V4 or
Batch 01. No new threshold or performance waiver is inferred.

| Rows | Warm samples | Median ms | p95 ms | Cleared heap delta B |
| --- | ---: | ---: | ---: | ---: |
| 100 | 15 | 18.20 | 26.70 | 1620780 |
| 1000 | 15 | 140.60 | 217.10 | 1893872 |
| 10000 | 3 | 1989.50 | 2042.70 | 1931480 |

Disposition: development checkpoint; TEST_PREPARED, not READY_FOR_DEPLOY.
Performance baseline comparison and remaining acceptance gates need review.
No push, tag, merge or publication authorized by this checkpoint.
