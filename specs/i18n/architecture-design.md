# I01 — I18n historical audit and proposed V2 contracts

Status: PROPOSED — design review required; no implementation or runtime verification.
Target: 2.0.0-alpha.2
Current baseline: 79b500c1a431f1648d50d737ee2b5c70ff4f0c96
Historical baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

## Evidence and limitations

The supplied snapshot contains 118 historical and 44 current file sections.
The uploaded text is one final newline shorter than the original report;
restoring that newline reproduces SHA256
007a9d5f56f3ed47921bfa72977719ef1d86ebee2e12c74f6e85c04d0572e454.
There are 39 historical unit-test files and four browser/SSR files.
A lexical search found 444 test/it call sites; this is not runner discovery,
and includes SSR helper calls and potentially parameterized cases.
This review covers the runtime architecture, key contracts and test inventory.
It does not claim a case-by-case review of all historical tests.
No runtime tests have been executed.

## Historical findings and required changes

| Finding | Source (historical, relative to projects/i18n) | Required response |
| --- | --- | --- |
| Active language changes before visible dictionary is updated; lookup formats visible text with current locale | src/lib/services/rivinia-i18n.ts, applyLanguage and _lookupKey | Atomic committed snapshot; instant mode never borrows previous-language dictionary |
| Transfer key includes language only | src/lib/services/dictionary-store.ts, _transferKey | Deterministic application namespace and schema version |
| Browser-only preferences cannot be known on server | docs/i18n/ssr-browser-storage.md (repository path) | Explicit hydration precedence and deferred client reconciliation |
| Shared foreground load counter spans distinct intents; failures for a pending target need explicit results | src/lib/services/dictionary-store.ts, load; src/lib/services/rivinia-i18n.ts, setLanguageAsync | Separate pending-switch status from dictionary fetch status |
| No abort signal in loader contract | src/lib/models/loaders.ts | Per-fetch cancellation and generation guard, separate from switch intent |
| Network JSON is returned without shape validation | src/lib/services/remote-loader.impl.ts, http-loader.impl.ts, json-loader.impl.ts | Treat input as unknown; validate and normalize before cache/publication |
| Repeated initialize returns early rather than awaiting shared work | src/lib/services/rivinia-i18n.ts, initialize | Idempotent shared initialization promise |
| Nested key lookup does not check own property at each segment; runtime permits number/boolean, CLI keeps strings only | src/lib/services/rivinia-i18n.ts, _resolveKey; cli/rivinia-i18n-keys.mjs | Common key/leaf semantics, safe own-property traversal |
| Reporter only checks current dictionary availability, and writes console output | src/lib/services/missing-key-reporter.ts | Wait for relevant lookup sources; bounded, opt-in callbacks; no console in runtime |
| Browser storage uses ambient window | src/lib/utils/i18n-utils.ts | Use supplied browser context and explicit server mode |
| Internal helpers and deprecated APIs are root exports | src/public-api.ts and models/i18n-config.ts | Explicit public surface; remove aliases |
| Existing ICU parser uses recursive parsing/rendering | src/lib/utils/icu.ts | Preserve MF1 subset; test and bound depth, input size and caches |

## Responsibility boundaries

- Angular facade: providers, signals, pipe, application initialization, destruction.
- Internal language model: validate identity, canonical locale, direction and startup precedence.
- Internal dictionary store: normalized immutable dictionaries, per-language fetch generation,
  deduplication, invalidation, retry, transfer serialization.
- Internal switch coordinator: latest valid explicit intent, committed state and pending state.
- Internal environment adapters: request/document context, storage and direction.
- Internal message subsystem: ICU parse/render, locale-correct fallback, bounded diagnostics.
- Optional UI: toggle and trigger; select composition only after the new Select public API exists.
- Tooling: schematic and typed-key CLI, outside runtime imports.

Core dependency decision: do not add a mandatory dependency in I02.
Current createLatestOperation is a useful candidate for switch intent but cannot
replace per-language shared fetch generations. Cancellation of an intent must
not abort a dictionary fetch still needed by another consumer. Review extraction
again with actual integration; do not duplicate a generic abstraction solely to
avoid a dependency. No dependency on HTTP, Theme or Select in the root runtime.

## Proposed configuration defaults

| Option | Proposed default |
| --- | --- |
| defaultLanguage | first configured language |
| fallbackLanguage | none |
| switchStrategy | preload-first (intentional change from historical instant) |
| loadOnInit | true |
| detectBrowserLanguage | false |
| persist | true, explicit successful switch only |
| storageStrategy | local (SSR clients reconcile after hydration) |
| storageKey | rivinia.i18n.language |
| syncDocumentLanguage | true for the single document-owning provider |
| loader | conventional jsonLoader if omitted; explicit inline-only loader available |
| transferNamespace | rivinia.i18n; distinct stable namespace required for multiple providers sharing TransferState |
| viewTransition | disabled; optional design after switch contract is proven |

Configuration must be validated before registration or document mutation.
Language ids are non-empty trimmed unique strings; locale must be a valid
BCP-47 tag (defaults to id, so custom ids require explicit locale). Direction
is explicitly ltr/rtl. Case-insensitive ambiguity in detection must be rejected
or resolved deterministically before implementation. Duplicate/default/fallback
validation is mandatory at runtime; tuple type checking is supplementary.
Snapshot input configuration to prevent external mutation.

## Proposed switch contract

Retain canonical switchLanguage; remove setLanguage, setLanguageAsync and
other deprecated aliases. Proposed per-call strategy override:
switchLanguage(id, options?: { strategy?: SwitchStrategy }): Promise<LanguageSwitchResult<L>>.
Result discriminant status: switched, unchanged, superseded, failed, invalid, disposed.
Success contains the committed id; failure carries the requested id and error.
Exact exported type definitions must be finalized in I02 before implementation.
A valid re-selection of current id supersedes a pending different id.
Invalid ids do not supersede valid pending work.
Commit guard is checked after every async boundary, including deferred
transition callbacks. Persist and document updates occur only for the winner.
Destroy prevents later commits, reporting or document/storage mutations.

Preload-first: old committed language and dictionary remain consistent until
a valid target dictionary is available; failure keeps the committed state.
Instant: commit target language with its own cached/inline dictionary or an
empty target dictionary; never expose old-language text as target-language text.
Failure can be represented as failed with target already active; result must
distinguish active language from requested language.
Switch promise reports the final switch outcome, not merely issuance.
Separate initialization readiness, pending target and current dictionary status.
The full API contract for instant error state and transitions must be locked
before coding the switch coordinator.

## Dictionary and loader contracts

Proposed recursive dictionary values: string, number, boolean and nested
plain objects; reject arrays, null, non-finite numbers and unsupported values
at validation. Empty string is a valid value. Literal dotted key wins over
nested lookup; each segment is own-property only. Reject unsafe key segments
at normalization; CLI must apply the identical rules.
Decide whether a malformed dictionary rejects the whole load (recommended)
or reports individual invalid leaves before implementation.
Use readonly normalized snapshots; no externally mutable cache values.

Proposed TranslationLoader.load(language, context, signal): Promise<Dictionary>.
Context distinguishes browser and server independently of REQUEST presence,
and provides explicit absolute base when required. Missing SSR request/base
for a relative URL is a documented recoverable load error.
Loader input is validated before use; network errors must not leak sensitive
headers or signed query values through diagnostics.
Keep JSON, HTTP endpoint, remote URL and custom descriptors, and add
an explicit inline-only source to avoid unnecessary network calls.
Only one active fetch per language/generation; descriptor initialization
shared, retryable. Reload supersedes that language's fetch, preserving the
last valid dictionary until replacement. Explicit switch can share a fetch,
but owns its own activation guard. Do not allow stale continuations to
mutate dictionary or transfer state.
Cache only validated dictionaries. Keep bounded caches and request-local
runtime state. No global mutable dictionary or authorization state.

## Translation and ICU

Lookup: active dictionary -> configured fallback -> supplied default -> key.
Render each found message using the locale of its originating dictionary.
Retain translate, translateSignal, rvTranslate, inline translation, formatNumber,
formatDate and formatIcu. Use angular signals; no framework replacement.
Keep historical supported MF1 subset: interpolation, plural, selectordinal,
select, offset, exact selectors, #, nesting, apostrophe quoting, supported
number and date styles. No claim of full ICU conformance.
Arabic acceptance uses zero, one, two, few, many, other; preserve exact
selectors before category, and offset before category and # rendering.
Civil date-only input remains date-only across host timezones.
Explicit timezone options are required when identical SSR/client instant
formatting is needed. Bound parsing/render recursion and caches; malformed
input preserves raw segment where possible without throwing.
No HTML rendering or sanitizer bypass. Missing parameter keeps placeholder.
Reporting is opt-in and bounded; report after relevant dictionary sources
settle, outside computations; no callbacks after destruction.
Decide dedupe semantics (recommended per scope/language/key/parameter)
and align CLI parity with runtime parser.

## SSR and document ownership

Explicit server/browser platform identity; do not infer solely from REQUEST.
Startup without hydration: valid stored preference > enabled detection >
configured default. Explicit valid switch wins over startup and pending work.
Hydrating: use versioned transferred committed language and dictionary for
first client render. Read/reconcile browser-only preference after a verified
hydration-safe point; no unconditional initializer override.
Request-visible cookie is preferred for consistent SSR first paint; server
does not write response cookies. Browser persistence failures are recoverable.
Transfer state is scoped, consumed once, validated; request-private dictionaries
are transferred only with an explicit safe policy. No global dictionary caches.
Only explicit document owner writes lang/dir; secondary providers opt out.
No stale writes after owner destruction; verify multiple applications.
View transitions are optional presentation, not the switch state authority.

## Public entry points (proposed)

- @rivinia/i18n: headless service, provider/definition/injection helpers,
  translation pipe, loader contracts/factories, formatIcu and admitted types.
- @rivinia/i18n/ui: optional toggle and trigger, managed/presentational modes.
- @rivinia/i18n/select: optional composition over rebuilt Select; blocked until
  Select's new public contracts are available. No legacy package dependency.
- CLI and schematics: package assets, not runtime entry-point imports.

Use Angular library builder and explicit package exports. No ng-package.json.
Preserve typed language union inference; use negative consumer compile cases.
Internal cookie/browser helpers and ViewTransitionService are not root exports.
Remove legacy nativeName, preload, detectBrowser, autoApplyDirection,
setLanguage/setLanguageAsync, t and obsolete signal aliases.
Keep no deprecated compatibility facade. Exact component class names follow
the current conventions (Component/Directive/Pipe suffix).
Optional Theme tokens and CSS fallbacks; no forced Theme dependency.
No unverified claims about lazy chunks; inspect packed production consumers.

## Requirement ledger

All statuses below are DESIGN TARGETS; implementation and acceptance remain pending.

| Requirement | Delivery slice | Acceptance focus |
| --- | --- | --- |
| I18N-LANG-001 | I02 | Invalid/duplicate config, tuple typing, locale validation, no partial side effects |
| I18N-LANG-002 | I02/I04/I05 | Stored/detected/default precedence and explicit intent |
| I18N-LOAD-001 | I03 | JSON/HTTP/remote/custom/inline contracts, malformed payload, cancellation |
| I18N-LOAD-002 | I04 | Out-of-order loads, same-current reselect, reload races, transition callbacks |
| I18N-LOAD-003 | I03/I04 | Preserve last valid snapshot, explicit results, retry, silent fallback |
| I18N-TR-001 | I02/I04 | Literal dotted/nested keys, own properties, missing params, fallback locale |
| I18N-TR-002 | I02 | MF1 subset, Arabic six categories, limits, date/timezones |
| I18N-TR-003 | I02/I06 | Typed language and key declarations, compile negatives, parity |
| I18N-ENV-001 | I05 | Committed locale/direction, ownership, no stale writes |
| I18N-ENV-002 | I05 | SSR request isolation, prerender, TransferState, hydration preference conflict |
| I18N-UI-001 | I07/I08 | Headless-only packed app, toggle accessibility, optional Select composition |
| I18N-CLI-001 | I06 | Idempotent ng-add, multi-app, preserved dictionaries, keys/parity/check |

## Implementation sequence

1. I02: language/config validation, normalized dictionary lookup, ICU and typing;
   package target, initial tests and explicit public API.
2. I03: loader contracts, dictionary store, cancellation and reload.
3. I04: Angular facade, atomic switch state, signals/pipe, lifecycle.
4. I05: browser/server context, persistence, document ownership and hydration.
5. I06: setup schematic and typed-key tooling.
6. I07: optional language toggle/trigger.
7. I08: optional language Select integration after Select rebuild.
8. Audit, regression ledger completion, prepared tests, unified verification later.

Historical regression classification is provisional at subsystem level:
ICU behavior ADAPT; loaders/store/switch races REWRITE; canonical public
typing ADAPT and legacy alias tests REMOVE; UI composition ADAPT after
consumer contracts; CLI/schematics ADAPT with safety rewrites; SSR smoke
REWRITE for namespaced state and hydration mismatch; new lifecycle/security
cases ADD. Exact per-test mapping remains open and must be recorded as slices
are implemented. No historical test pass transfers automatically.

No commit, push, merge, or publication is authorized by this document.
