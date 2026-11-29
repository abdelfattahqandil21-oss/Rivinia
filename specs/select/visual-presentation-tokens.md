# Select visual presentation tokens

Review candidate (UI Polish 02–03); manual sign-off pending. No public TypeScript API or Core behavior changes.

Consumer CSS custom properties are inherited from the Select host or a themed ancestor, including native popovers. Override semantic Theme colors first (`--rv-color-primary`, `--rv-color-on-primary`, `--rv-color-surface`, `--rv-color-text`, `--rv-color-surface-hover`, `--rv-color-surface-selected`, `--rv-color-on-selected`, `--rv-color-border`, `--rv-color-focus-ring`). Provide foreground/background pairs with sufficient contrast in both themes. Do not use `!important` or `::ng-deep`.

| Scope | Supported overrides in this pass |
| --- | --- |
| Floating panel, combobox, tree | `--rv-select-panel-bg`, `--rv-select-panel-border`, `--rv-select-panel-radius`, `--rv-select-panel-shadow` |
| Underline / plain floating panel | `--rv-select-underline-panel-bg`, `--rv-select-underline-panel-border`, `--rv-select-underline-panel-radius`, `--rv-select-underline-panel-shadow`; analogous `--rv-select-plain-panel-*` |
| Rows | `--rv-select-option-radius`, `--rv-select-option-min-height`, `--rv-select-option-gap`, `--rv-select-option-padding-block`, `--rv-select-option-padding-inline` (floating, listbox and combobox only; tree retains indentation), `--rv-select-option-hover-bg`, `--rv-select-option-active-bg` |
| Selection | `--rv-select-selected-bg`, `--rv-select-single-selected-bg`, `--rv-select-single-selected-fg`; floating-only `--rv-select-selected-hover-bg`, `--rv-select-single-selected-hover-bg` |
| Scrollbars | `--rv-select-scrollbar-width` (`auto`, `thin`, `none`), `--rv-select-scrollbar-thumb`, `--rv-select-scrollbar-track`; legacy WebKit fallback: `--rv-select-scrollbar-size`, `--rv-select-scrollbar-radius`, `--rv-select-scrollbar-thumb-hover` |
| Floating chips | `--rv-select-chip-bg`, `--rv-select-chip-fg`, `--rv-select-chip-radius`, `--rv-select-chip-min-height`, `--rv-select-chip-gap`, `--rv-select-summary-bg`, `--rv-select-summary-fg` |
| Floating footer and retry | `--rv-select-footer-bg`, `--rv-select-footer-border`, `--rv-select-footer-padding`, `--rv-select-footer-action-color`, `--rv-select-footer-action-hover-bg`, `--rv-select-footer-action-height` |
| Floating status and loading | `--rv-select-status-fg`, `--rv-select-status-padding`, `--rv-select-loading-indicator-color`, `--rv-select-loading-indicator-size`, `--rv-select-skeleton-bg`, `--rv-select-skeleton-gap`, `--rv-select-skeleton-radius`, `--rv-select-skeleton-row-height`, `--rv-select-skeleton-line-height`, `--rv-select-skeleton-line-width`, `--rv-select-error-fg`, `--rv-select-error-bg` |

Standard scrollbar styling intentionally uses browser-defined thickness and shape. Pixel width, thumb radius and hover color are fallback-only where the standard color property is unsupported. Native accessibility and touch scrolling are preserved; avoid `none` unless an accessible alternative exists.

Initial load uses three decorative skeleton rows. Searching uses an indicator and skeleton rows only when no options are visible. Append retains existing rows with a compact indicator and one decorative skeleton row. Error and retry retain existing state and events. Skeletons are not options and do not enter keyboard navigation. Reduced motion stops loading animation; forced colors retains system focus indicators. No automatic pagination or new templates are introduced. Existing option and selected-value templates remain supported. Virtual row height is consumer-owned; padding must fit that height. This pass does not change overlay placement or remote data policy.

Example (consumer stylesheet):

```css
.my-brand {
  --rv-color-primary: #06477c;
  --rv-color-on-primary: #fff;
  --rv-color-surface-selected: #e4eef8;
  --rv-color-on-selected: #06477c;
  --rv-select-scrollbar-thumb: #6594b5;
  --rv-select-underline-panel-radius: 0.25rem;
  --rv-select-footer-action-color: #06477c;
}
```

Verify light/dark, LTR/RTL, narrow viewports, keyboard focus, forced colors, virtual row bounds, and native scrolling. Real device visual review remains required.

## Appearance composition (UI Polish 03)

Floating single and multiple Select use the same appearance for field, native panel and rows. Outline keeps a framed, rounded panel; filled uses the raised field surface without a border; underline has only a panel bottom line and flat rows with subtle separators and a brand-colored selected underline; plain has no panel frame or row separators. Flat selected rows use a tint, not the solid single-selected fill. The logical inline-start keyboard marker stays visible in both directions. Forced colors retains explicit system focus and panel boundaries. No new behavior or public TypeScript API is introduced. Combobox, tree and inline listbox do not acquire new appearance inputs in this pass.

For outline and filled, the default panel and row radius follows the field radius. General panel and option radius overrides still apply to those appearances. Underline and plain default to zero radius independently of general radius tokens; explicit appearance-specific radius tokens override this. General colors, scrollbar, chip, loading and footer tokens from the previous pass remain supported. The general solid selected background/foreground tokens are for outline/filled; flat appearances intentionally use their own selection palette.

| Scope | Appearance-specific overrides |
| --- | --- |
| All four floating panels | `--rv-select-{appearance}-panel-bg`, `--rv-select-{appearance}-panel-border`, `--rv-select-{appearance}-panel-radius`, `--rv-select-{appearance}-panel-shadow` (`{appearance}` is `outline`, `filled`, `underline` or `plain`) |
| Panel line widths | `--rv-select-panel-border-width` (outline fallback), `--rv-select-outline-panel-border-width`, `--rv-select-filled-panel-border-width`, `--rv-select-underline-panel-line-width`, `--rv-select-plain-panel-border-width` |
| Field and row shapes | `--rv-select-plain-field-radius`, `--rv-select-{appearance}-option-radius` |
| Underline row lines | `--rv-select-underline-option-line`, `--rv-select-underline-option-line-width`, `--rv-select-underline-selected-line` |
| Flat row states (underline or plain) | `--rv-select-{appearance}-option-hover-bg`, `--rv-select-{appearance}-option-active-bg`, `--rv-select-{appearance}-selected-bg`, `--rv-select-{appearance}-selected-hover-bg`, `--rv-select-{appearance}-selected-fg` |
| Flat keyboard marker | `--rv-select-flat-active-line`, `--rv-select-flat-active-line-width` |

Ensure custom color pairs and focus markers remain legible in light/dark and forced colors. The virtual row's configured height remains authoritative; do not change it implicitly with borders or padding. Manual visual approval remains pending.

## Continuous multiple-selection surface (UI Polish 04)

Floating multiple Select uses contiguous rows instead of separate rounded selected tiles. The panel retains its appearance-specific outer surface and clips the rows to that surface. Underline separators, keyboard active indicators, selection colors, checkbox/checkmark semantics and the native scrollbar are unchanged. `--rv-select-multi-list-padding` (default `0`) and `--rv-select-multi-option-radius` (default `0`) let consumers opt into inset or rounded rows. Virtual row offsets and configured row heights are unchanged; avoid adding row margins to virtual layouts. The scrollbar gutter remains browser-owned. Single Select is unchanged.

### Visible row target (S11)

Floating `rv-select` accepts `[visibleRows]="20"` (positive safe integer; null or invalid values retain the legacy cap). The list uses the actual measured height of its first N available nonvirtual options, including spacing; variable-height later rows may yield a different number in view. Virtual collections use `virtualRowHeight * N` plus list padding. This is a viewport target, not a fetch size. A shorter collection shrinks naturally. The available space above or below the origin caps the panel using Core's 8px viewport padding and 4px gap; Core chooses placement. An explicit `--rv-select-panel-max-height` still caps it. The option area scrolls independently; if space is too small for one row and the actions, the panel can scroll as a fallback. The search remains in the field. The default without the input is unchanged. This input is only on `/ui`, not Tree, Listbox or Combobox. Position-only layout shifts without resize/scroll retain the existing Core invalidation limitation. Review short viewport, variable templates, and touch on real devices before release.
