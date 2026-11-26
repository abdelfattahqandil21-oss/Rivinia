# Token foundation contract (T02–T05)

Status: implementation candidate; browser and packed consumer verification pending.

The [architecture design](architecture-design.md) defines the ownership boundaries.
The [generated token reference](token-reference.md) records the concrete values.
The canonical build-time data lives in projects/theme/tokens: schema, dimensions,
default and gold palette. The generator validates complete role sets, safe names,
restricted typed values and contrast, then emits deterministic CSS and reference
outputs. These JSON files and the generator are internal, not consumer APIs.
`pnpm check:theme:tokens` checks output drift without mutating the workspace.
`pnpm exec node projects/theme/tokens/generate.mjs --write` regenerates after an
intentional token data change. Palette slots and semantic CSS names are public
contracts; changes require design and consumer review.

The base has 80 semantic/design tokens, including 32 color roles. The 64 palette
slots provide complete light and dark source values. Backdrop alone admits alpha
hex; contrast tests exclude it and disabled roles. The opaque palette validation
checks 57 pairs per mode/brand, including normal text on four surface roles,
required indicators/borders/focus on those surfaces, filled foreground pairs,
and status text on status surfaces. No rounded threshold comparison. This checks
literal palette values, not actual browser colors, contrast of arbitrary overrides,
focus adjacency in every control, or full WCAG compliance. Consumer changes must
be revalidated in their own usage context. Gold is optional and separate.

Import theme.css globally, not inside encapsulated Angular component CSS. The
root's stylesheet condition and physical CSS assets must be verified in the
built manifest. The JS root has no runtime exports. No Angular or other Rivinia
runtime dependency is introduced in this slice. Adapters and runtime are deferred.

Default blue palette slots are declared at root and explicit default brand scopes.
Optional gold.css declares the same slots only at gold brand boundaries. The root
is implicitly light. A nested brand boundary must also declare an explicit theme
mode on the same element; an independent nested mode inherits the nearest brand
slots and computes semantic colors there. A direct semantic override survives
until a deeper mode declaration resets that semantic. Palette slot overrides are
resolved at the next mode boundary, not magically recomputed on descendants of
an already computed alias. Apply custom palette values to the mode scope or an
ancestor of that scope. Root mode selectors have lower specificity than explicit
mode selectors. Theme never changes dir or reparents elements.

Independent shape modes are rounded (0.5rem), square (0rem), and pill (999rem).
Only the control-radius role changes; panel radius remains independently owned.
Density is compact, comfortable or spacious; it changes min-height, padding and
gap only, and never sets fixed heights or widths. Control size can grow with
content; interactive target obligations remain with each component. Explicit
mode scopes change only color roles, color-scheme and elevation. Shared font,
spacing, shape and density tokens are not redeclared at mode boundaries.
Reduced-motion sets duration tokens to zero at root; components must still
respect media preferences in their own animations and explicit overrides.

Layers are declared in order rivinia-theme, rivinia-adapter,
rivinia-consumer-tokens. Unlayered consumer declarations beat layered defaults
on the same element. A deeper element's declared value beats an inherited one,
regardless of its ancestor's specificity. The generated consumer template pins
editable default palette slots and design values; it is never automatically
loaded by the base. It avoids competing semantic color declarations and skips
named brand scopes for default palette slots. It includes reduced-motion rules.
Application CSS remains the consumer customization authority.

Component declarations read component override -> shared semantic -> fallback.
Never locally redeclare a component token to a default. Theme does not supply
component layout or global styles/reset. Actual i18n alignment is scheduled in
T08, and future UI packages must use this contract. Portals use their actual DOM
ancestry; native top-layer positioning alone does not move a DOM node.

Prepared generator tests cover missing/unknown role rejection, invalid CSS input,
contrast failures, separate optional brand output and template semantics. Browser
mode inheritance, independent axes, nested brands, top layer, forced colors,
zoom, consumer build isolation and stack matrix remain unified test obligations.
