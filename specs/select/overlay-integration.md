# Overlay integration

Status: PROPOSED. Floating Select is BLOCKED.

Requirements: SELECT-LIFE-001, SELECT-LIFE-002, SELECT-UI-001, SELECT-UI-004, INT-OVL-001 through INT-OVL-003 and INT-LIFE-001

## Ownership and lifetime proposal

The Select session makes close decisions and owns the visible panel, focus policy and close notifications. Use the same document registration system as Modal and Menu, with a live explicit parent ID and matching scope from the owning presentation when nested. Use an independent root only when the control is actually independent. A portal or DOM ancestor cannot determine logical ownership. Choose the native presentation after proving it remains interactive inside the actual modal host.

After browser connection, prepare a session-specific panel and establish the document registration, fixed positioning and visibility observation where admitted. Bind each obtained handle to one session scope and roll back partial setup, observers, registration, styles and presentation if any acquisition or show fails. Complete open only after the required host resources are established. Keep width and viewport fit in the presentation contract. Position or visibility failure is a domain input with an explicit error/teardown path.

A dismissal request identifies the current registration and reason. Revalidate both the session and its eligibility before applying a guard or accepting an asynchronous outcome. A rejected guard preserves focus, value, query and registration. Before removing the panel, capture whether its logical scope owned focus. A concluded close disables interaction, cancels session work and reveal, retires child and parent resources in dependency order, dismisses or removes presentation, resets query and active state, and reports completed closure once. Forced cleanup for owner teardown, disabled transition or invalid host retires resources even with a pending guard. Registration onDispose can result from parent disposal or detachment. Treat it as forced teardown of the affected Select session, with an idempotent path that does not remove independent roots.

Restore focus after accepted Escape or single pick only when the interaction owns focus and its origin is still connected, eligible and within the active modal. For pointer and Tab, let the new focus target retain ownership. A lost origin, disabled control or retired parent precludes restoration to that origin. Prove native tab progression from portalled content. Reactivation requires a fresh eligible open. No automatic reopening after visibility restoration.

## Core regression gates

See [Core R01–R09](../core/regression-mapping.md#blocking-gaps-and-behavior-decisions) for canonical scope.

| ID | Select disposition and acceptance |
| --- | --- |
| R01 | C10B records calibrated translate/positive-scale evidence. Prove Select placement and cleanup, including rejection of unsupported geometry. Automatic transformed clipping is outside admitted behavior. |
| R02 | BLOCKED pending admission of the current visibility candidate or an approved composition. Test hidden styles, fully clipped and partially visible anchors, detachment, changed ancestry and error cleanup. Partial visibility remains eligible under the proposal. No auto-reopen. |
| R03 | C10A direction mechanism has scoped evidence. Verify LTR/RTL transitions in a live Select host, including container overrides and supported shadow/slot cases. |
| R04 | **BLOCKED.** Core chooses the newest candidate inside the applicable root and returns null if it is on the clicked path. Clicking a newer sibling can leave the older sibling open. Approve whether siblings coexist, are exclusive within an explicit group, or dismiss according to a revised shared rule. Test clicks in both registration orders, parent-only and outside paths, independent roots and active Modal. |
| R05 | **BLOCKED.** Historical mouse/pen outside logic closed on pointerdown, while Core waits for a stable primary pointerup for every pointer type. Approve timing through real tests covering pointerdown-to-click order, outside focus retention, mouse/pen/touch drag, long touch, cancellation, multiple pointers, capture and guards. Do not introduce a Select-local global listener to bypass the conflict. |
| R06 | Define explicit placement, gap, padding, alignment, size and fallback against constrained viewports including 320px and short height. Verify the option viewport scrolls without hiding search or actions. Legacy width floors, main-axis clamping and implicit defaults require explicit review. |
| R07 | Verify native Modal, nested Select, footer Menu and Toast order, inertness, Escape, focus, backdrop and cleanup in real browsers. Coordinator logical order is insufficient to prove native top-layer behavior. |
| R08 | Replace Popup and CSS-anchor implementation assertions with native-host behavior and packed consumer tests. Preserve reachable options, leading alignment, viewport fit and effective teardown. |
| R09 | Admit reactive placement only for a documented use case. Existing direction observation is supported. Other changes may require full reconnect with guarded lifecycle. Custom coordinate writers and close-on-scroll are BLOCKED without consumer evidence and approval. |

Before Build, obtain explicit policy decisions for R04 and R05 for any affected overlay path. During Test cover rapid reopen, transition interruption, guard rejection, stale callbacks, escape during IME, parent destruction and repeated resource baselines.


## Browser evidence

The `/overlay-review` consumer fixture uses a native modal dialog, the
packaged Select and two menu-like native popovers registered with Core.
It exercises the shared overlay contract with real browser input.

- Escape closes the nested Select first and restores its field focus.
  A second Escape closes the dialog and restores focus to the opener.
- With either sibling registration order, clicking the newest menu keeps
  both siblings open. Clicking the older menu closes the newest sibling.
- An outside mouse press keeps the latest menu open until a stable release.
  A drag keeps it open. A touchscreen tap outside closes the latest menu
  while keeping the older menu and dialog open.
- At 320 × 480, hiding the field closes the Select. Showing the field
  keeps it closed until reopened. Five consecutive dialog cycles restored
  focus and kept the open listbox in view.

These observations document current behavior in Chromium, Firefox and
WebKit. The fixture models a native dialog and menu-like popovers. R04 and
R05 still require policy approval. Native pen, pointer capture, multiple
pointers, backdrop and Toast integration remain open.

## R04 policy decision

Independent coexistence keeps sibling panels open and needs an explicit dismissal rule when focus moves between them. Explicit exclusive groups retire a prior member at activation time but require group authority and guard negotiation. **Proposed recommendation:** deterministic outside dismissal among siblings outside the event's protected logical branch. Protect the targeted participant and its logical ancestors. Resolve only within that root and the active modal barrier, then choose the newest eligible outside candidate under an explicit sibling policy. Preserve existing child dismissal when the event is in its parent. For unrelated roots, retain their independence on recognized in-root events. Unowned outside paths retain the applicable scope precedence. A veto must not cascade to another candidate. Verify A then B and B then A registration, click inside either sibling, child and parent paths, independent roots, and a modal barrier. **BLOCKED** pending Core and consumer owner approval.

## R05 policy decision

**Proposed recommendation:** unified pointerup confirmation. It gives mouse, pen and touch a consistent deliberate gesture and a chance to cancel on movement, pointer cancellation or a second pointer. It changes the mouse and pen ordering relative to focus and click. Confirm that native focus proceeds and that the approved guard can run without stealing focus, double dismissal or stale click behavior. The alternative is historical mouse and pen pointerdown plus stable touch tap. It preserves early action ordering but can dismiss before a drag or cancellation becomes apparent and can affect focus and downstream handlers. Exercise guards, preventDefault, pointer capture, multiple pointers and the complete event sequence in all required engines. **BLOCKED** pending owner approval. Use the shared document adapter without a Select-local listener.

## R06 sizing decision

**Proposed:** use trigger inline size as a preferred width, cap it to available viewport width with explicit logical padding, and permit the available space to override any preferred minimum. Decide exact minimum, maximum and fallback placements with the presentation owner. Resolve available height against the actual placement and viewport before sizing the option viewport. Keep search and actions in separate reachable regions and constrain option scrolling to its own viewport. Define the fallback when search and actions alone exhaust available height. Use logical start/end in RTL and verify that a 320px or short viewport supports long labels, visible focus, scroll, and reachable actions without horizontal overflow. **BLOCKED** until sizing and fallback are approved.
