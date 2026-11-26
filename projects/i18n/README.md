# @rivinia/i18n

Angular-first localization. The initial I02/I03 implementation owns the
language model, dictionary normalization, message formatting and loader contracts.
Angular providers, switching, SSR policy, setup tooling and optional toggle/trigger are implemented candidates. Select integration remains pending.
No runtime verification or release authorization yet.

## Reactive runtime

Use `provideRiviniaI18n` or a typed `defineRiviniaI18n` definition at bootstrap.
Use `RiviniaTranslatePipe` for `rvTranslate` and `translateSignal` for reactive text.
Preload-first switching is the default. SSR transfer is opt-in for safe dictionaries;
reconcile browser preferences only after a verified hydration-safe point.
Runtime and consumer verification remain pending.

## Setup tooling

Use `ng add @rivinia/i18n` for conventional standalone applications, or
`npx rivinia-i18n-keys init` to generate a typed definition. The CLI supports
`--check` and `--parity`. Custom workspace layouts require manual setup.

## Optional language controls

Import `RiviniaLanguageToggleComponent` and `RiviniaLanguageTriggerDirective`
from `@rivinia/i18n/ui`. The managed toggle requests a confirmed preload-first
switch; presentational mode emits without mutating the owner. Select integration
remains pending. Runtime and packed consumer verification are not yet complete.
