# I04/I05: Reactive language and environment contract

Status: implementation candidate; runtime verification pending.

The facade is scoped to one provider. `defineRiviniaI18n` binds a typed DI token;
`provideRiviniaI18n` registers the default facade and bootstrap initializer.
One default facade per injector; use distinct definitions and namespace for
additional instances, and disable document synchronization for secondary owners.
No implicit global application ownership or cross-injector language state.

`currentLanguage`, `currentLanguageInfo`, `activeDictionary`, `locale` and `dir`
read a single committed signal. `pendingLanguage`, `loadingState`, `loadingError`
and `ready` describe intent/initialization, not an alternate active language.
Preload-first is the default. Instant commits only the target seed/cache or empty
snapshot; a failed instant switch may leave the target active without persisting it.
`switchLanguage` returns switched, unchanged, superseded, failed, invalid or disposed;
results carry requested and active IDs. Invalid input does not cancel current work.
A valid reselect supersedes older intent. Shared fetches remain independently owned;
superseded switch promises settle without waiting for an uncooperative loader.
`loadTranslations` caches a language without switching. `reload(id)` supersedes
that dictionary generation, retains last valid data and does not select a language.
A concurrent reload can supersede a switch for that same generation; retry explicitly.
Initialization shares one promise; its readiness refers to the initial load attempt.
`loadOnInit: false` leaves seeds available without implicit network work.
The configured fallback is loaded during initialization when enabled; fallback text
uses the fallback locale. Missing key hooks wait for relevant settled sources;
missing parameter and load hooks are opt-in, deduped and capped at 1024 per owner.
Hooks are deferred, isolated from failures and suppressed after disposal.
No implicit view transition in this slice. Translation pipe is impure so it reads
reactive dependencies; prefer `translateSignal` for stable repeated expressions.

Server identity is independent of request presence. Only browser owners write
preferences; cookie reads use the incoming request on server. Relative SSR network
URLs require a request origin; absent request is a recoverable loader error.
Cookie persistence is a best-effort one-year, path-root, SameSite=Lax preference
with Secure on HTTPS, not an authentication or response-cookie mechanism.
Default storage is local. Browser detection is opt-in. A successful explicit
selection persists only for the current intent; startup/reconciliation does not.
Transfer dictionaries are explicitly opt-in (`transferDictionaries: true`) and
must be safe to expose in HTML; a stable distinct `transferNamespace` is required
for every independent owner sharing TransferState. The v1 payload is validated,
consumed once, and only validated fetched dictionaries avoid refetch.
A transferred active language wins at startup. With `deferBrowserPreference: true`
and no transfer, the caller must ensure server/client initial configuration agrees.
The app calls `reconcileBrowserPreference()` after its own verified hydration-safe
point; no timer or afterNextRender is treated as a hydration completion guarantee.
A later explicit intent disables this startup reconciliation.
Failed or missing server dictionaries, mismatched configuration, SSR without a
request, and multiple document owners require explicit fixture verification.
No guarantee of flicker-free hydration is asserted by this source implementation.

Prepared tests cover reselect, stale intent, instant dictionary consistency,
fallback locale, disposal, transfer, cookie and browser preference reconciliation.
Angular DI, actual SSR serialization/hydration, concurrent reload and consumer
package behavior remain obligations of unified runtime verification.

## I09a content publication and cookie reconciliation

A validated latest cache snapshot may update the currently committed dictionary
without changing its language, direction, persistence, pending intent or loading
status. This includes a refresh that completes during a different preload-first
switch. Operation status remains guarded by the switch revision. A failed
fallback load settles the relevant lookup source even when it superseded the
initial fallback load. Deferred browser preference does not suppress a
request-visible cookie when no transfer payload is present. These corrections
are implementation candidates until regression tests execute.
