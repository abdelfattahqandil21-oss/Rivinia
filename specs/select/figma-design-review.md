# Select V2 Figma design review

Plan and Design evidence. Checkout `v2/rebuild` at `e38378c`. The working tree already had five unrelated Env and i18n modifications.

## Design inventory

The [Figma design](https://www.figma.com/design/798WzZicy7vy3fgPVobo56/Rivinia-Design-System) shows semantic light and dark colors under review, independent label placement and appearance, three sizes, interaction and validation states, and four behavior boards for Single, Multi, Tree and ComboBox. Feedback examples cover hints, required errors, warnings, counts, loading, empty results and failures. Theme and Direction shows mirrored controls, flags, avatars and icons. That board contains Arabic sample strings despite the English-only review copy requirement. Keep runtime localization and RTL coverage when correcting review copy.

The Reusable Primitives board shows local glyphs and default, hovered, selected and disabled rows. The canvas overview shows the Interactive Playground and Review Prototype Components. The [Unified Review Hub](https://www.figma.com/design/798WzZicy7vy3fgPVobo56/Rivinia-Design-System?node-id=14-2124) shows Single, Multi Checkbox, Multi Summary, Tree, ComboBox and Preselected/Clear scenarios. This was visual inspection. Prototype transitions, individual prototype variants and the reported variable and interaction counts remain unverified.

## Current implementation and ownership

| Area | Current evidence and proposed boundary |
| --- | --- |
| Select | The candidate has a headless controller, UI, listbox, ComboBox, tree controller, remote data, history and floating adapter. The [UI template](../../projects/select/src/ui/select.component.html#L64) still puts search in the panel. The [UI API](../../projects/select/src/ui/select.component.ts#L38) offers appearance and label values that differ from the Figma axes. Treat current exports as candidate evidence. |
| Core collections | The [selection engine](../../projects/select/src/lib/selection-engine.ts#L2) uses the registry for identity and registration. The [interaction session](../../projects/select/src/lib/inline-interaction-session.ts#L2) uses navigation and typeahead. Reuse these for eligible items and active movement. Keep input queries, matching policy, committed selection, tree expansion and reconciliation in Select. Typeahead is a keyboard navigation capability. |
| Core operations | The [data adapter](../../projects/select/src/data/remote-options.ts#L2) already uses latest-operation authority. Keep query and page state in Select and fetch policy with the consumer. Verify superseded successes, failures and cleanup. |
| Popup and Core | [Popup consolidation](../../docs/decisions/v2-adr-0004-popup-consolidation.md) locates shared infrastructure in Core. The [floating adapter](../../projects/select/src/overlay/floating-panel.ts#L1) composes document overlay registration, manual popover, fixed positioning, visibility and resource disposal. Select owns field-width policy, focus behavior and open/close reasons. [R02, R04 and R05](overlay-integration.md) remain gates for floating admission. |
| Forms | Select and ComboBox currently implement Angular Signal Forms' value-control shape. [Forms integration](forms-integration.md) proposes a single value owner across adapters. Prove Signal Forms, Reactive Forms and template-driven integration. The [Rivinia Forms spec](../forms/README.md) is proposed. Consumers own validation rules and messages. |
| Theme and i18n | Compose Select CSS with inherited semantic values and logical properties. Review the token mapping against the [Theme spec](../theme/README.md). Use consumer-provided localized text and direction with the [i18n contracts](../i18n/README.md). Review examples in both directions and both color modes. |

## Proposed behavior and public naming

- Single Select uses the main field for editing. Opening starts with the full eligible collection and shows any committed label. Typing starts a fresh query. Removing query text preserves the value. The dedicated Clear action clears the value and preserves an open panel. Check explicit empty and falsy values and stable keys when option instances change.
- Multi Select keeps the editable field alongside chips. Commit converts a match to a chip, resets the query and keeps the panel open. Chip removal, clear-all and toggle are independent. Wrap and width-aware summary are independent from checkbox or checkmark rendering. Measure available space including the input and end actions.
- Tree Select shares eligible navigation and identity, with explicit expand/collapse state and ancestor context in filtered results. Evaluate independent, parent-only, leaf-only and cascading selection before choosing a policy. Define mixed-state derivation with that policy.
- ComboBox shares primitives and has its own text, suggestions, commit and cancellation semantics. Custom value admission requires a decision.
- Use the Figma terms Single Select, Multi Select, Tree Select and ComboBox in review. Keep label placement, appearance, size, validation and selection behavior as independent axes. Exact public symbols, input names, size defaults, theme tokens and shared field ownership require approval. Share field presentation locally while the Datepicker reuse boundary is evaluated.

## Phases and acceptance

1. **Design approval.** Reconcile the existing panel-search wording in SELECT-SRCH-001 and SELECT-UI-002 with the field-editing model. Resolve value semantics, naming, tree policy, ComboBox custom values, shared field ownership and floating admission before the affected build.
2. **Field and selection.** Start with Single and Multi against the existing engines. Verify the Cairo select/reopen/edit/clear sequence, stable panel DOM across edits, chip modes, valid falsy values, option data replacement and stale remote responses. Preserve an active option identity across filtering where eligible.
3. **Variants and integrations.** Add admitted Tree and ComboBox behavior and form adapters. Verify keyboard navigation, one focus owner, valid mounted active descendants, IME, logical direction, native focus during dismissal and distinct validation and loading announcements. Verify width-aware chips after font, resize and direction changes. Batch measurements and preserve DOM identity. Profile large lists, rapid edits and repeated open/close.
4. **Unified Test.** Run repository unit and integration suites, Chromium, Firefox and WebKit Playwright, SSR/hydration, visual responsive checks, accessibility and performance verification. Treat Firefox regressions as blocking. These runtime checks were not run in this review.

Use actual Angular components in the review playground with the six Hub scenarios. Add controls for label placement, appearance, size, theme, direction and viewport. Exercise local and delayed remote data, empty and failure states, validation and form bindings. Show committed value, query and open state so reviewers can observe the interaction independently of styling.
