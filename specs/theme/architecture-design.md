# Theme V2 — historical audit and proposed architecture (T01)

Status: DESIGN IN REVIEW. Target: 2.0.0-alpha.2.
Current baseline: 3bd51c74b4afa4ac77cb63255cb7d2328b79eb39.
Historical reference: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78, including archived working-tree material.
Snapshot SHA256: 0c93d475e8c991899d5ba67f203a8f32a4f0eee7aa7f71dc2b90e1cc018d2b3d.
Scope: 104 historical and 55 current text files. Historical paths below are reference-relative, not links to rebuilt files. No new runtime or browser test was executed in T01.

## Findings and disposition

| Source evidence | Finding | Disposition |
| --- | --- | --- |
| projects/theme/styles/theme.css | 11 colors plus 9 shared design values; dark declarations repeated for system mode; dark scope inherits some dimensions whereas light scope redeclares them | Generate all modes from canonical data; mode must not reset unrelated density/shape |
| projects/theme/schematics/ng-add/index.cjs | Hardcoded light/dark/shared arrays mirror CSS; generated complete semantic defaults can pin older defaults | Generate consumer template from the same source; preserve user-owned files |
| projects/theme/styles/bootstrap.css | Unlayered root mappings override explicit Rivinia dark even when Bootstrap has no explicit mode | Introduce explicit Bootstrap-owned adapter scope; no implicit document ownership |
| projects/theme/styles/tailwind.css | Inline utilities correctly resolve at use site; adapter includes base | Retain inline mapping; define base/adapter inclusion exactly |
| e2e/fixtures/theme/tailwind.v3.config.cjs | Mapping exists only in fixture | Publish an optional dependency-free preset with generated mappings |
| projects/theme/package.json | CSS style condition is load-bearing; Angular peers optional; jsonc-parser is setup dependency | Verify generated export map and physical CSS paths; isolate tooling and runtime |
| projects/theme/headless/src/lib/theme-controller.ts | Root singleton, starts light, browser restoration afterNextRender, no SSR document reflection, storage event checks key but not storageArea, always observes media | Explicit scoped owner; configured initial state; application-controlled reconciliation; filter storage events and clean up |
| projects/theme/toggle/src/lib/theme-toggle.component.ts | Unconditional motion service injection; realm-sensitive instanceof, assertions; discarded motion promise | Remove unconditional runtime motion import; explicit activation; native keyboard and focus semantics |
| projects/theme/toggle/src/lib/theme-toggle.component.css | --global--rv-* and unprefixed classes violate current namespace; hardcoded dimensions; selected text derived from surface | Canonical component tokens; on-primary pair; semantic dimensions; no old alias |
| projects/theme/motion/src/lib/theme-transition.service.ts | Pending older callback is flushed before newer update; running flag is instance-local; document-owned temporary styles restored unconditionally; no DestroyRef cleanup | Design document-coordinated motion, latest eligible intent, scoped restoration and terminal cleanup |
| projects/i18n/src/ui/language-toggle.component.css (current) | Existing foreground/background/border/radius/font/focus chain; gap, padding, height and disabled opacity use local defaults | Keep existing component overrides; align additional semantic reads in integration slice |

The historical baseline evidence records 11 package-check tests, 22 dark cascade cases, nine compatibility builds, and 69 passed/3 skipped Chromium compatibility cases. It does not establish current rebuilt behavior. C3 recorded 34 characterization assertions, not approval of Bootstrap conflict behavior. C4 was initially documented as not run. Do not transfer earlier historical PASS marks to this rebuild.

## Architecture and non-goals

Theme owns shared visual vocabulary, stylesheet generation, optional mode management and explicit adapters. It does not own component behavior, document direction, application layout, feature permissions, Angular component lifetimes, or overlay positioning. Core remains the owner of overlay infrastructure. i18n remains the owner of language and direction. No global reset, mandatory JS initialization, framework installation, external behavioral library, or runtime registry is introduced by CSS imports.

Package root stays CSS-first with an empty JS public surface if required by Angular packaging. A CSS-only consumer must be able to install and use it without Angular. No mandatory Rivinia dependency is proposed. Native matchMedia and scoped ownership are adequate for initial optional runtime; reconsider reuse of Core observeMediaQuery during runtime design, rather than install Core for CSS-only users.

## Canonical token source and generated outputs

Proposed source: `projects/theme/tokens/` with versioned JSON data (schema, default palette, shared dimensions, optional named brands). Node-only deterministic generator validates unique names, required keys, data kinds, approved color literals, finite numeric dimensions and complete light/dark pairs. Reject arbitrary CSS fragments in structured user input, unknown keys and unsafe selectors. Generate CSS, consumer template, adapter mappings and reference tables from the same source. Check mode compares generated bytes without writing. No timestamps or machine-specific paths. Keep source/generation tooling outside runtime FESM. CSS is the customization contract, not the JSON build implementation. Any public JSON schema or palette export must be expressly admitted.

### Proposed token naming and roles

Retain existing semantic names (not V1 aliases):

- Colors: --rv-color-primary, surface, surface-raised, text, text-muted, border, focus, danger, success, info, warning (all with --rv-color- prefix).
- Dimensions: --rv-radius-sm/md/lg, --rv-space-1/2/3/4, --rv-shadow-md, --rv-font-family.

New token candidates for T02/T03 (exact values subject to generated palette and contrast review):

| Family | Candidate suffixes or names | Intended role |
| --- | --- | --- |
| --rv-color- | on-primary, primary-hover, primary-active, secondary, on-secondary | Filled control foreground and interactive brand states |
| --rv-color- | surface-hover, surface-active, surface-selected, on-selected, surface-disabled, text-disabled, border-strong, backdrop | Interaction and overlay roles |
| --rv-color- | danger-text/bg, success-text/bg, info-text/bg, warning-text/bg | Status text and background separate from indicator color |
| --rv-radius- | none, xs, xl, full | Shared radius vocabulary |
| --rv-space- | 0, 5, 6, 8, 10, 12 | Extend the existing 0.25rem scale |
| --rv-font- | size-xs/sm/md/lg/xl, weight-normal/medium/semibold/bold, family-mono | Typography |
| --rv-line-height- | tight, normal, relaxed | Line height |
| --rv-control- | height-sm/md/lg, padding-inline, padding-block, gap | Density-sensitive control dimensions; content may grow |
| --rv-focus- | width, offset | Keyboard focus geometry |
| --rv-opacity- | disabled | Disabled appearance; forced colors override as needed |
| --rv-shadow- | sm, lg | Elevation; do not define overlay z-index ownership |
| --rv-motion- | duration-fast/normal/slow, easing-standard | Local transitions, not global motion enablement |

Use rem for intrinsic spacing/size/typography, logical properties, and sensible minimum interactive targets. Component-specific dimensions and consumer layout remain independent. Tokens are not a mandate to make all controls visually identical.

### Brand, appearance, density and shape

Default brand retains recognizable blue; default mode light; system explicitly follows OS. Add a separately imported gold/black example palette only as a candidate, not as a required asset in the base bundle. Brand data contains complete light and dark color roles and on-color pairs. An arbitrary primary seed does not automatically guarantee contrast or generate a valid dark palette. Theme exports complete editable CSS; a future palette editor may generate this data without runtime coupling.

Proposed CSS strategy: base root declares separate light/dark palette slots (`--rv-palette-light-*`, `--rv-palette-dark-*`) and resolves semantic colors at root and every explicit mode boundary. This avoids a root-computed alias freezing nested values. Named brand CSS declares palette slots at a brand boundary. A nested brand boundary must also declare `data-rv-theme=light|dark|system` on the same element; do not silently infer inherited mode in CSS. Nested mode boundaries within a brand inherit its slots and re-resolve semantics there. Consumer direct semantic overrides inherit until another mode boundary resets the relevant semantic values. Palette overrides intended to survive mode changes target the palette slots instead. Validate nested default/custom brand, nested system and light-in-dark cases before promising them.

Shape and density are independent of mode and brand. Proposed `data-rv-shape=rounded|square|pill` and `data-rv-density=compact|comfortable|spacious`, with rounded and comfortable defaults. A shape scope adjusts appropriate control-radius semantics, not every panel radius. Pill controls do not turn modal/table containers into pills. Density adjusts control sizing and padding, not arbitrary spacing or font scale everywhere. Consumer CSS can override dimension tokens without declaring attributes. Exact radius/density values finalized in T04. Do not reset these tokens on a nested mode change.

### Component read sites and cascade

Required chain: `var(--rv-<component>-<role>, var(--rv-<semantic-role>, <safe fallback>))`. Do not declare a component-local default custom property shadowing the theme or inherited override. For example, filled button uses primary background and on-primary foreground, not surface foreground. Components own their CSS, variants, icons, slots, local state and geometry. No hard dependency on Theme for basic UI. Keep current i18n `--rv-i18n-toggle-*` override names; align missing shared reads after token contract freezes. Use rv- classes, --rv- variables, data-rv- attributes.

Proposed layer order: `rivinia-theme`, `rivinia-adapter`, `rivinia-consumer-tokens`. Ordinary unlayered rules override these layers on the same element; normal CSS inheritance and cascade still apply across distinct elements. Generated consumer defaults use palette slots and dimension values, not a competing semantic color block that would override an active adapter. Explicit consumer semantic overrides can remain unlayered. Explain that a later nested scope can redeclare tokens, and that arbitrary consumer layers need appropriate declared ordering. No !important or deep selectors.

Top-layer native dialog/popover inherits from its DOM ancestors, not from visual placement. Test actual ancestor scope. A reparented portal outside that scope cannot automatically inherit the original tokens; preserve DOM ancestry when possible or establish a documented scope at the portal host. Do not snapshot all computed styles, inject Theme runtime into Core, or invent a global z-index system to solve this.

### Contrast evidence and obligations

Calculated from historical hex literals using sRGB relative luminance, not the older documentation table:

| Role | Light surface | Light raised | Dark surface | Dark raised |
| --- | ---: | ---: | ---: | ---: |
| Primary / focus | 5.98 | 5.58 | 7.88 | 6.73 |
| Text | 17.89 | 16.67 | 15.33 | 13.10 |
| Muted text | 8.36 | 7.79 | 10.32 | 8.81 |
| Border | 4.54 | 4.23 | 5.15 | 4.40 |
| Danger | 4.83 | 4.50 | 5.95 | 5.08 |
| Success | 3.30 | 3.07 | 9.44 | 8.07 |
| Info | 5.17 | 4.82 | 6.47 | 5.53 |
| Warning | 3.19 | 2.97 | 9.86 | 8.42 |

Default palettes must meet normal text 4.5:1 and required graphical/control indicators 3:1 against actual adjacent backgrounds. Check on-primary, on-secondary, selected/hover/active foreground pairs, status text on status background and surface, focus visibility on both surfaces, and required borders. Decorative borders need not be asserted as required indicators. Disabled controls have distinct semantics. Check unrounded values. Forced-colors uses system colors and visible outlines; reduced motion disables nonessential animation. Consumer and Bootstrap palettes require their own validation; no blanket AA claim.

## Styling-stack and package contracts (proposed)

| Entry | Responsibility |
| --- | --- |
| @rivinia/theme | CSS style condition; JS root empty |
| @rivinia/theme/theme.css | Explicit physical public CSS file for Less and bundlers |
| @rivinia/theme/scss | Sass module forwarding base; pkg: importer for Sass CLI |
| @rivinia/theme/tailwind.css | Tailwind v4 @theme inline utility aliases; includes base once |
| @rivinia/theme/tailwind-v3 | CJS preset mapping semantic colors/dimensions; base CSS imported separately |
| @rivinia/theme/bootstrap.css | Bootstrap 5.3 adapter plus base |
| @rivinia/theme/headless | Optional controller, provider, native button directive |
| @rivinia/theme/toggle | Optional styled single/segmented UI and icon template directive |
| @rivinia/theme/motion | Optional document transition coordinator |
| @rivinia/theme/motion.css | Opt-in global animation |
| ng add | Node-only setup asset; no runtime imports |

Exact package exports and Angular library builder assets must be verified against installed Angular 22.3. Less ignores exports: ensure public theme.css exists physically at the package root. Use the root style condition as well. Do not rely on old ng-packagr metadata or suppress export warnings by removing style. CSS sideEffects accurate. Angular peers optional; no Tailwind/Bootstrap install imposed. Tooling dependencies justified separately (jsonc-parser for safe workspace edits, schematics peer if required). Never install or mutate external styling stack configuration automatically.

Tailwind v4 keeps direct inline semantic references. Test no-preflight, prefixed utilities and mixed Bootstrap. Tailwind v3 preset extends tokens without overriding consumer config; document no implied opacity modifier support for arbitrary CSS color values. Base CSS loaded once. Sass CLI uses `@use 'pkg:@rivinia/theme/scss'` with node importer; Angular bundler can resolve bare path. Less uses explicit CSS file. Browser without bundler uses a real stylesheet URL. Import global CSS, not Angular component-scoped CSS.

Bootstrap integration: proposed explicit `data-rv-adapter="bootstrap"` on the same element as `data-bs-theme=light|dark`. Only that scope maps Bootstrap semantic roles, and Bootstrap owns the palette and color-scheme on it; a conflicting Rivinia mode on the same scope is unsupported. No unconditional root mapping. Nested explicit Rivinia mode re-resolves its own palette, nested Bootstrap scopes opt in independently. Consumer unlayered overrides remain valid. Use mapped emphasis/subtle tokens only where semantics match; otherwise use Rivinia fallback roles, never assume Bootstrap custom palettes satisfy contrast. A runtime bridge, if later justified, is explicit and one-way from a single owner; not activated by CSS. Combined-stack entry/import recipe must avoid duplicate base.

## Setup tooling

Retain safe multi-app project selection, JSONC preservation, validation before Tree writes, create-once complete consumer token file, configurable path and framework detection as advice only. Reject duplicate entries, inject:false conflicts, traversal, unsupported configurations or ambiguous adapter imports without modifying files. Inspect named build configuration styles overrides before claiming global registration; if unknown, report manual steps. No overwrite of existing token files. No automatic runtime providers. Generation uses same canonical data as shipped CSS, editable palette and dimension values plus documented semantic overrides. Explicit color overrides accept validated opaque values unless alpha compositing has a defined contrast policy. Preserve existing source bytes. No runtime JSON parser included by importing CSS or UI.

## Optional runtime and motion (design targets for T07)

Mode type light/dark/system and resolved light/dark separate. `provideRiviniaTheme` and `RiviniaThemeController` proposed public runtime names. Defaults light, persistence off. Explicit document owner by configuration; non-owning/scoped controllers cannot mutate root. Resolve supplied initial mode or valid existing attribute deterministically; SSR uses server-visible state, no access to browser storage. CSS can resolve system before JS; server's resolved system signal is a configured fallback, not a prediction of device preference. App-controlled browser reconciliation after hydration, with explicit user intent taking priority; no afterNextRender hydration guarantee. Storage key scoped by owner, filter storageArea/key, decide deletion behavior; denied reads/writes nonfatal. Observe media only while needed, clean up on disposal. A later direct call after disposal must not mutate DOM or storage. Multiple root writers prohibited by contract; define detection before implementation. No direction mutation.

Native button directive and single/segmented toggle retained. Modes, labels, icons, shape, size and variant remain orthogonal; labels supplied by application (optional i18n), no i18n dependency. Keyboard focus, native disabled, logical RTL navigation, forced colors, reduced motion, selected state and narrow containers. Use real owning document realm. Default toggle must not statically import/inject motion implementation. Optional motion hook/adaptor admitted separately; errors handled without floating rejected promises. No compatibility alias for old exported types or CSS names.

Document View Transitions must be optional, single eligible operation per document, feature-detected and reduced-motion-aware. Keep committed mode independent of presentation. Newer intent must not allow old deferred callback to overwrite it. Define behavior for unrelated app/i18n transition, unsupported API, hidden document, rejection and destroy. Do not flush arbitrary stale business callbacks simply to complete animation. Restore only owned temporary attributes/properties; do not clobber consumer changes. Geometry finite and from correct realm, no retained DOM after cleanup. Explicit motion CSS opt-in; headless and toggle do not load motion JS unless explicitly composed. Exact signatures, result policy and concurrency tests before runtime coding.

## Requirement traceability

| Requirement | Delivery | Acceptance obligation |
| --- | --- | --- |
| THEME-TOK-001 | T02–T05 | Computed component override > semantic > fallback; nested brand/mode |
| THEME-TOK-002 | T02 | CSS-only packed consumer without Angular; physical/style exports |
| THEME-TOK-003 | T05 | Component standalone with no Theme, including i18n |
| THEME-MODE-001 | T04/T07 | Explicit/system resolution; nested boundaries, OS change and owner state |
| THEME-MODE-002 | T07 | SSR, denied/invalid storage, reconciliation, destruction |
| THEME-CSS-001 | T02–T05 | Layer ordering, independent axes, generated consumer overrides |
| THEME-CSS-002 | T06 | CSS, SCSS, Sass CLI, Less, Tailwind v3/v4, Bootstrap and mixed stacks |
| THEME-MOTION-001 | T07 | Unsupported/reduced motion, rapid requests, failure and restoration |
| THEME-PERF-001 | T02/T06–T08 | Packed CSS-only and optional JS consumers; no unused motion or toggle chunks |
| INT-ENV-001 | T08 and domain integration | Switch language and mode while nested overlays active; preserve state/focus/layout |

## Historical regression inventory (file-level, not completed case mapping)

| Historical source | Literal test call sites | Disposition |
| --- | ---: | --- |
| unit-tests/theme/check-theme-package.spec.ts | 11 | ADAPT: asset/export check, no hardcoded obsolete file count |
| unit-tests/theme/runtime/theme-controller-v2.spec.ts | 3 | REWRITE: explicit owner, reconciliation and media lifecycle |
| unit-tests/theme/runtime/theme-motion-v2.spec.ts | 5 | REWRITE: latest intent/document ownership and cleanup |
| unit-tests/theme/runtime/theme-toggle-v2.spec.ts | 3 | ADAPT: native semantics, RTL, no motion import |
| unit-tests/theme/schematics/ng-add-tokens-v2.spec.ts | 7 | ADAPT: canonical source and generated template |
| unit-tests/theme/schematics/ng-add.spec.ts | 14 | ADAPT: multi-app/JSONC/invalid configuration/idempotency |
| e2e/theme-compat/fixture.spec.ts | 8 | MOVE: rebuilt multi-library fixture, all stacks and engines |
| e2e/theme-visual/visual.spec.ts | 5 | ADAPT: visual/keyboard/mode variants |
| e2e/toast/theme-contract.spec.ts | 4 | MOVE: Toast domain and integration |

Counts are regex matches of literal it/test calls, not actual runner discovery; parameterized cases and browser scripts are separate. Adapt historical scripts check-theme-package, check-theme-dark, check-theme-generated-tokens and check-component-theme; preserve contrast and artifact isolation obligations from theme-compat-build/size/test. Historical snapshots contain 11 component-theme fixture JSON files; use as scenario evidence, not expected pixels for the rebuilt product. Full individual test mapping and new acceptance tests remain T08/T09 work.

## Delivery and readiness

T01: design review. T02–T05: canonical data, generated CSS, default brand, independent axes and component contract in one coherent foundation batch (lock exact new tokens/values first). T06: adapters and safe setup tooling. T07: optional runtime and separate motion. T08–T09: regression preparation, i18n token alignment, artifact/API audit and integration handoff. Cross-library visual/browser verification follows the unified Test phase. Component domains may introduce justified component tokens but must not invent competing semantic names. No production behavior is verified by this design report. No release authorization.
