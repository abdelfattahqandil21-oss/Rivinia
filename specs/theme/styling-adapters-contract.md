# Styling adapter and setup contract

Implementation candidate; packed and browser verification pending.

The adapter generator consumes the canonical model. Tailwind v4 includes base
CSS and uses inline theme aliases; v3 is a CommonJS preset extending colors,
spacing, type, radii, shadows and motion values. Import base CSS separately for
v3. Direct CSS variables are not a promise of Tailwind opacity modifiers.
Consumer Tailwind configuration and precedence remain consumer-owned.

Sass forwards base CSS through the public `scss` export; use the Node package
importer for standalone Sass. Less uses the physical `theme.css` file. Import
styles globally, never from an encapsulated component stylesheet.

Bootstrap mapping activates only on the same element with
`data-rv-adapter="bootstrap"` and `data-bs-theme="light|dark"`. It resolves all
color roles from that mode's palette, replacing matching roles with available
Bootstrap variables; missing variables fall back to that mode. It sets
color-scheme. Other dimensions and elevation remain Rivinia-owned; set a
matching Rivinia mode if mode-dependent elevation is desired. Do not set
conflicting mode attributes on that scope. Bootstrap custom palettes and mixed
mapped/unmapped roles require separate contrast verification. A nested explicit
Rivinia mode can resolve its own palette. Unlayered consumer declarations win
on the same element. Combined Tailwind v4 and Bootstrap usage imports
`tailwind.css` and `bootstrap-mapping.css`, not `bootstrap.css` as well.

The conventional Angular application schematic selects an explicit project for
multi-app workspaces, preserves JSONC comments through targeted edits, appends
base and consumer tokens in that order, creates the editable template once,
and refuses explicit override flags against an existing token file. Existing
named configuration styles overrides, nonstandard entries and directly visible
Theme imports require manual setup. Transitive stylesheet imports are not
statically analyzed: consumers must check them before installation. Existing
framework dependencies and configuration are never changed. Schematics and
jsonc-parser are optional tooling peers; the latter must be resolvable when
running setup. No runtime provider is installed.

Build checks verify asset equality and export targets. Prepared tests cover
adapter mappings and setup safety; actual Sass/Less/Tailwind/Bootstrap builds,
combined stacks, nested scopes, contrast and schematic installation against
packed artifacts remain verification obligations.
