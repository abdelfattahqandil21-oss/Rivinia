# @rivinia/theme

CSS-first shared Rivinia design tokens. Target version 2.0.0-alpha.2 (unreleased).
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

The adapters, schematic and optional Angular runtime are subsequent slices.
Current build artifacts and prepared checks are not release authorization or
proof of packed consumer/browser behavior.
