# @rivinia/i18n

Angular-first localization. The initial I02/I03 implementation owns the
language model, dictionary normalization, message formatting and loader contracts.
Angular providers, switching and SSR policy are implemented candidates; UI and tooling remain pending.
No runtime verification or release authorization yet.

## Reactive runtime

Use `provideRiviniaI18n` or a typed `defineRiviniaI18n` definition at bootstrap.
Use `RiviniaTranslatePipe` for `rvTranslate` and `translateSignal` for reactive text.
Preload-first switching is the default. SSR transfer is opt-in for safe dictionaries;
reconcile browser preferences only after a verified hydration-safe point.
Runtime and consumer verification remain pending.
