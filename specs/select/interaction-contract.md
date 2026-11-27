# Interaction and accessibility

Status: PROPOSED

Requirements: SELECT-SEL-002, SELECT-COMBO-001 through SELECT-COMBO-003, SELECT-UI-001 through SELECT-UI-004, SELECT-LIFE-001 and SELECT-LIFE-002

## Pattern comparison

| Pattern | Fit and proposed use |
| --- | --- |
| Editable combobox with listbox popup | Use for a single committed value with an editable query. Keep DOM focus in the input. Expose the active mounted option via aria-activedescendant. Use manual commitment. |
| Select-only combobox with listbox popup | Candidate for non-editable single dropdown. Focus stays on the controlling element under the proposed active-descendant model. APG example-specific commitment on blur or Tab requires an explicit owner decision if desired. This proposal leaves the committed value unchanged until explicit activation. |
| Single listbox | Candidate for inline single selection. One focusable listbox with virtual focus, separate active and selected states. |
| Multi-select listbox | Candidate for inline use or a named button opening a focusable listbox. Use aria-multiselectable and an independent selected state per option. Propose modifier-free navigation and Space toggling. Editable multi-select remains BLOCKED pending a coherent pattern and assistive-technology evidence. |
| Menu and menu button | Appropriate for command and action surfaces. Replace archived menuitemradio and menuitemcheckbox for Select options. An independently owned Menu in a footer retains its own semantics. |

Sources: [WAI-ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/), [WAI-ARIA listbox patterns](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/), and [WAI-ARIA menu and menubar pattern](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/).

## Initial interaction scope

Propose inline single listbox and inline multiple listbox as the first host coverage. Select-only single and editable single are the proposed floating patterns after R02, R04, R05 and R06 are resolved. A floating multiple listbox remains a separate host admission. The editable single pattern is part of Select. A standalone ComboBox product, editable multi, Tree, List, virtualization and additional overlay hosts remain separately gated.

## Focus and keys

- On ordinary reopen, prefer the first selected option in commit order that is present and eligible, then the first eligible option. With no selection, opening from Arrow Up may enter at the last eligible option. With no eligible option, omit the active ID. Data updates retain a still-eligible key. On removal or disablement choose the next eligible row from the previous visible position, then the preceding one, or no row. Pending initial focus expires on close or intervening user navigation.
- Arrow Up/Down move active state. Home/End move to boundaries when the listbox or non-editable control owns the key. Propose no wrapping unless a specific presentation contract approves it. Arrow movement never commits. Hover remains independent.
- Enter commits the eligible active option in the proposed single patterns. Space is native text input for editable controls, and commits or toggles only when a selection widget owns it. In a multi listbox, propose Enter and Space toggling without closing. Disabled, missing or stale active items cannot commit. Audit optional range selection and Select All separately.
- A text input owns text, selection, caret commands and IME. Non-editable typeahead owns unmodified printable keys in its widget scope. Nested controls own their keys before any Select action. Honor defaultPrevented and composing events.
- Escape requests closure without changing committed values. The innermost eligible overlay handles one Escape and a guard veto prevents fallthrough. Accepted Escape restores the eligible origin only when focus belonged to the closing surface. Obey the active modal boundary.
- Tab and Shift+Tab follow document order and do not commit. Close when focus exits the logical control, allowing tab stops in separately admitted footer or action regions first. If the browser is about to tab from a departing popup, coordinate closure so the next focus target remains reachable. No blanket Tab interception. Outside pointer dismissal leaves focus to the outside target.

## Semantic projection

Control and popup have a meaningful programmatic name and a stable relationship. A visible label participates in the accessible name. The current value, multi summary and status remain available to assistive technology without duplicating speech. The listbox owns options or valid grouping elements. Put search, loading/error/status, clear and other action controls outside the listbox. Option rows expose names, aria-selected and aria-disabled as applicable and contain no interactive descendants. Use an appropriate persistent, polite status region for meaningful loading and result transitions. Avoid announcing every navigation event through a separate region or exposing implementation error text.

The active descendant must refer to a mounted, visible, uniquely identified option owned by the relevant listbox and associated with the currently focused control. Clear the attribute when the relationship or target is invalid. Bind expanded and controls state to the admitted host and actual target lifetime. Present focus, active, selected and disabled visual states separately with forced-colors and reduced-motion support.

## Virtualization, SSR and RTL

Virtualization is an optional renderer. Navigate the logical eligible collection and ask the renderer to reveal an active key, mount and confirm the row, then publish the active descendant. Guard deferred work by session, current key, renderer generation and explicit navigation intent. Cancel pending reveal when a newer move, user scroll, close or destruction supersedes it. Free pointer scrolling must not snap back to an older active row. When a row scrolls out or unmounts, clear its ARIA reference without clearing committed selection. Publish accurate logical aria-posinset and aria-setsize where available, using the ARIA unknown size convention only for an admitted unknown-total renderer. Core reveal operates on an existing element. It cannot mount or locate offscreen data by key.

SSR renders deterministic state without focus, measurements, native overlays, observers or document listeners. Hydration must preserve labels and IDs and install browser resources after connection. Test repeated instances across roots, portalled associations and numeric/string key collision cases. Use logical layout in RTL, maintain visual and reading order, and preserve native text editing across LTR and RTL. Verify Arabic query and presentation separately from direction changes.

Manual acceptance requires speech and keyboard checks for label, value, role, expanded, active, selected, disabled and status transitions in both directions, including a nested overlay and a virtual window. Cover representative desktop screen readers with their supported browser pairings and touch screen reader interaction where the host is admitted. Automated semantics and axe checks supplement these cases.
