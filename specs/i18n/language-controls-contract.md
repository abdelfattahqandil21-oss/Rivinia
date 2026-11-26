# Language controls contract

Status: implementation candidate; build and runtime verification separate.

The optional UI entry exports RiviniaLanguageToggleComponent and
RiviniaLanguageTriggerDirective. Select integration remains blocked until
Select V2. No runtime root, Core, Theme or Select import is required by the UI.
Angular common is an optional peer for the template outlet.

Managed mode owns neither translations nor language state. It reads the
manager's languages, current language and loading state; these supersede
presentational inputs. The native button requests preload-first explicitly.
Only a switched result matching the same manager and its active language
emits languageChange. A rejected custom manager or unsuccessful result does
not emit. A pending request blocks repeated clicks. Destroy suppresses late
emission, but does not cancel a switch owned by a shared service.
Presentational activation emits synchronously and leaves state to its owner.

Zero or one language produces no button. An unknown current or duplicate
identity produces no button. More than two valid languages produces a
focusable aria-disabled destination button; no activation. Explicit disabled
uses native disabled; pending uses aria-disabled and aria-busy to preserve
focus. Native button keyboard behavior is retained. The label is an optional
localized action fragment; visible text is the destination display name.
Custom trigger and icon templates are presentation only; do not project
interactive descendants. Trigger context supplies destination and busy.

Use destination locale and direction on the button; optional styling tokens
follow package, semantic and fallback precedence. No forced theme dependency,
no global cache, no custom keyboard listener, no DOM access in source.

Prepared coverage includes target selection, invalid lists, display names
and structural manager typing. Angular template rendering, pending/failure,
manager replacement, destroy, keyboard, accessibility, RTL, forced colors,
SSR and packed feature isolation remain verification obligations. The UI
entry point must not alter the root export set or tooling assets.
