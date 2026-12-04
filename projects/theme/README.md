# @rivinia/theme

CSS-first shared Rivinia design tokens. Target version `2.0.0-alpha.2` is an
alpha release candidate and has not been published. Alpha readiness does not
imply stable readiness.
No Angular initialization is needed for the baseline stylesheet.

Import once in a global stylesheet using a bundler that supports the style export:

```css
@import '@rivinia/theme';
@import '@rivinia/theme/gold.css'; /* optional example brand */
```

Use an explicit physical file `@rivinia/theme/theme.css` for Less or resolvers
that ignore the package export map. The optional gold stylesheet does not
include the base. Use real stylesheet URLs without a bundler.

```html
<html data-rv-theme="system" data-rv-density="comfortable" data-rv-shape="rounded">
  <section data-rv-brand="gold" data-rv-theme="dark">Gold scope</section>
</html>
```

Default blue palette, light appearance, comfortable density, rounded controls.
Modes are light/dark/system; density is compact/comfortable/spacious; shape is
rounded/square/pill. Nested brand scopes must declare a mode on the same element.
Shape changes control radius, not every surface. Theme never changes direction.

```css
:root {
  --rv-palette-light-primary: #3157a4;
  --rv-palette-dark-primary: #96baff;
}
```

Use palette slots for mode-dependent customization, or semantic overrides for a
specific scope. Unlayered declarations win over layered defaults on the same
element. Recheck on-primary and other contrast pairs after changing colors.
Components own their CSS and keep standalone fallbacks.

The styling adapters, schematic and optional Angular runtime are described below.
Current build artifacts and prepared checks are not release authorization or
proof of packed consumer/browser behavior.

## Styling integrations

Import globally. Use the base `@rivinia/theme` or explicit `theme.css` for
CSS/Less; use `@rivinia/theme/scss` for Angular Sass or
`@use 'pkg:@rivinia/theme/scss'` with `sass --pkg-importer=node`.
For Tailwind v3, add `require('@rivinia/theme/tailwind-v3')` to presets and
import base CSS separately. For Tailwind v4, import Tailwind and then
`@rivinia/theme/tailwind.css` instead of base CSS. Bootstrap 5.3 consumers
import Bootstrap CSS and `@rivinia/theme/bootstrap.css`, opt in with
`data-rv-adapter="bootstrap"` and explicit `data-bs-theme="light|dark"`.
For combined v4 and Bootstrap import `tailwind.css` and `bootstrap-mapping.css`
from Rivinia, not the full Bootstrap adapter again. No automatic attribute sync.
Check contrast for custom and Bootstrap palettes. Packed stack verification is pending.

## Setup

Install `jsonc-parser` as a dev dependency if it is not available, then use
`ng add @rivinia/theme` (with `--project` for multi-app workspaces). It registers
base CSS and creates editable `theme.tokens.css` within the source root once.
Existing files are preserved. Custom style overrides and existing adapter imports
may require manual integration. Do not use automatic setup when a transitive
stylesheet already imports Theme. Runtime initialization is not required.

## Optional Angular appearance management

Use `provideRiviniaTheme({ target: 'document', storage: 'local' })` from
`@rivinia/theme/headless` for explicit root ownership. Without target, the
controller owns state only. Call `reconcileBrowserPreference()` after the app's
hydration-safe point; CSS-only system mode is independent of JS reconciliation.
Use `RiviniaThemeToggleDirective` on a native button with `label`, or import
`RiviniaThemeToggleComponent` from `@rivinia/theme/toggle` for styled controls.
Set `managed=false` for consumer-owned mode requests; labels are configurable.
For opt-in motion, import and provide `RiviniaThemeMotion` through
`provideRiviniaThemeMotion()` from `@rivinia/theme/motion`, and connect
`modeChange` from a presentational toggle to `motion.run(controller, mode)`.
The returned promise must be observed. Import `@rivinia/theme/motion.css`
only when the global native root snapshot animation is desired. Crossfade is
supported as an implementation candidate; click-origin radial motion is deferred.
Browser and packed-consumer verification remain pending.
