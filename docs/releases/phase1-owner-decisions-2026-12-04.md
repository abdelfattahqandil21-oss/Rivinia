# Phase 1 owner decision sheet — 2026-12-04

Superseded for release status by the owner's final alpha authorization and
[`alpha-acceptance-policy.md`](alpha-acceptance-policy.md). The options below
are historical context, not unresolved approval requests. Accepted deferrals,
Table performance policy, stable-readiness distinction, and the final publish
approval boundary are recorded in the active policy.

Reply with the selected option letters (or a revised choice) for each numbered decision. **Do not change readiness from this sheet alone.** Existing automated evidence is reused; results and remaining human checks are in [verification](phase1-verification-2026-12-04.md) and the [walkthrough](phase1-owner-acceptance-checklist-2026-12-04.md).

## Classification

| Class | Current items |
| --- | --- |
| Confirmed technical defect/gap | Core R04 sibling arbitration can leave an older sibling open; fix shared behavior under the selected policy before admitting affected overlay use. R02 has no admitted visibility API; transformed clipping has a known geometry discrepancy outside the candidate’s supported scope. |
| Mandatory release requirements | Approved contracts for public behavior being shipped; behavior and lifecycle evidence for admitted scope; Env support/prompt scope; Table performance disposition; physical device/AT checks for any mobile/accessibility support claimed. These remain gates until approved and verified. |
| Proposed requirements, not yet contracts | The R02 candidate API behavior, the numeric Table budgets below, exact R06 dimensions/fallback, Windows support scope, and Env interactive mode. The owner must choose before the affected claims become requirements. |
| Optional improvements | Extra feature combinations and browser/AT pairings listed at the end. They do not block Phase 1 unless separately admitted. |

## Mandatory release decisions

### 1. Core R02 — visibility API admission

**Requirement:** Core regression R02; `PLAT-005`, `OVL-007/008`; API admission under `CV-API-001–006`. R02 blocks floating Select and Datepicker anchors.

**Current contract:** There is no admitted Core visibility-observation contract. Existing positioning computes geometry, and the DOM connection detects detach; neither determines whether an anchor is CSS-hidden or fully outside its clipping viewport. The candidate below is already implemented/exported and used by Select, but its public admission is still blocked.

There is no prior admitted TypeScript signature to preserve. The **current worktree** exposes the candidate signature below; option A would approve that exact signature as the proposed contract (not silently expand it).

**Exact candidate TypeScript signature:**

```ts
export type ElementVisibilityState = 'pending' | 'visible' | 'not-visible' | 'detached';

export interface ElementVisibilityOptions {
  readonly element: Element;
  readonly onChange: (state: ElementVisibilityState) => void;
  readonly onError: (error: unknown) => void;
}

export interface ElementVisibilityHandle extends ResourceHandle {
  readonly state: ElementVisibilityState;
  requestUpdate(): void;
}

export function observeElementVisibility(
  options: ElementVisibilityOptions,
): ElementVisibilityHandle;
```

**Behavior difference:** Candidate begins `pending` (no synchronous callback); reports `visible` only for renderable elements with positive native intersection, including partial intersection; reports `not-visible` for hidden/nonintersecting anchors; retires on detachment/changed ancestry; has explicit `requestUpdate()` and terminal `dispose()`. It does not guarantee occlusion, hit testing, or opacity. It rejects closed shadow roots and missing observer APIs. Transformed clipping is unsupported: WebKit reported a positive 0.5-pixel native intersection where independent geometry measured zero overlap.

**Select impact:** Current floating adapter closes with reason `anchor-hidden` on `not-visible` or `detached`, reports setup/runtime observation failures through its failure path, and does not reopen automatically when visibility returns. Partial positive intersection remains eligible.

- [ ] **A — Admit this candidate with transformed clipping explicitly unsupported (recommended).** It closes the hidden-anchor gap with bounded geometry claims and matches the current consumer. Preserve the limitation and add a persistent regression for it.
- [ ] **B — Admit only after a stricter transformed-clipping geometry algorithm is implemented and verified.** Better geometry guarantee; keeps Select/Datepicker floating integration blocked and requires new implementation/evidence.
- [ ] **C — Defer R02 and remove the candidate from public API admission.** Keeps Core surface smaller; floating Select/Datepicker anchors remain blocked and must not rely on the candidate.

**Approval consequence:** A admits the candidate signature and stated limitations; B requires further engineering; C preserves the release blocker. None authorizes unrelated visibility behavior.

### 2. Env — supported operating systems and interactive prompts

**Requirements:** `ENV-SETUP-001/002`, `ENV-SAFE-001–004`. Current evidence covers Linux CLI/package execution; Windows filesystem/symlink behavior and interactive prompt installation are not verified. These are unresolved support/acceptance scope, not known product defects.

- [ ] **Windows scope — A:** Support Windows alongside Linux/macOS and require Windows filesystem/path/symlink verification before readiness (recommended for a generally distributed Angular CLI package). **B:** Explicitly support Linux/macOS only for alpha.2 and document Windows as unsupported; no Windows verification gate for this release. **C:** Defer Env deployment until Windows verification can be completed.
- [ ] **Prompt scope — A:** Interactive multi-select only when attached to a TTY; preserve explicit `--project(s)` flags for automation and fail clearly when selection is ambiguous (recommended). **B:** Flags only; omit interactive selection from the alpha.2 contract. **C:** Interactive mode required for all supported installs, with flags only as an explicit override.

Acceptance in the recommended prompt option: one app may be inferred; multiple apps require explicit selection; no implicit “all”; cancellation performs no partial writes; explicit empty selection remains invalid; noninteractive behavior is deterministic.

**Approval consequence:** Windows A requires a Windows runner/person before `READY_FOR_DEPLOY`; B narrows supported platform docs. Prompt A/C admits interactive UX and needs a real TTY CLI run; B removes that acceptance requirement but changes the contract/docs.

### 3. Select — contract choices

**Mandatory existing requirements:** `SELECT-SEL-001–005`, `SELECT-COMBO-001–003`, `SELECT-UI-001–004`, `SELECT-LIFE-001–002`, plus Core R02/R04/R05/R06 and integration `INT-OVL-001–003`, `INT-LIFE-001`. The current Select spec is PROPOSED; answers below are required only for the supported alpha.2 surface.

**3a. Value and identity — `SELECT-SEL-001/003/005`**. `TValue` is the consumer payload; `TKey` is stable identity. Payload binding needs deterministic key extraction and cannot distinguish equal payloads at different keys. Key binding round-trips identity but requires consumers to resolve payload/labels. Empty-vs-selected-`null`, comparator, duplicate identity, and same-key payload replacement are unresolved.

- [ ] **A:** Payload binding; `null` means no single selection; multi is ordered readonly values; stable `TKey` mapping; reject duplicate keys/ambiguous equal payloads atomically (recommended, preserves domain-shaped forms).
- [ ] **B:** Key binding; keys are form values and consumer resolves payload/label (best identity round-trip, consumer API changes).
- [ ] **C:** Tagged value wrapper to distinguish empty from selected null (most explicit, changes every binding shape).

**3b. Floating overlay — `SELECT-LIFE-001`, `SELECT-UI-001/004`, Core R04/R05/R06.** Current Core R04 can leave an older sibling open when an event is inside the newest sibling. R05 uses stable primary `pointerup` for all primary pointer types; historical mouse/pen behavior was `pointerdown`. R06 needs exact constrained-viewport sizing/fallback.

- [ ] **R04 A:** Adopt the documented protected-logical-branch/outside-candidate rule; siblings outside that branch dismiss deterministically in either registration order (recommended; fix/test shared Core behavior). **B:** Explicit exclusive sibling groups. **C:** Siblings coexist independently.
- [ ] **R05 A:** Unified stable primary `pointerup` after movement/cancel/second-pointer checks (recommended; preserves drag/cancel and consistent touch semantics). **B:** Historical mouse/pen `pointerdown`, stable touch tap (earlier close but cancellation/drag semantics differ).
- [ ] **R06 A:** Trigger inline-size preferred width, cap to viewport with logical padding, resolve available height for chosen placement, and keep search/actions outside the independently scrollable options (recommended); choose exact min/max/fallback values. **B:** Keep current measured behavior and defer floating Select/Datepicker hosts.

**3c. SSR DOM identity — `SELECT-UI-001/003`, SSR integration.** Candidate needs deterministic, document-unique option IDs across hydration, multiple roots and renderer windows.

- [ ] **A:** Deterministic control namespace plus type-aware key encoding, stable from server through hydration (recommended; reject collisions).
- [ ] **B:** Consumer supplies a unique control ID; enforce/diagnose uniqueness at runtime (more consumer burden).
- [ ] **C:** Defer floating/SSR listbox support until identity contract is admitted.

**3d. Other contracts required for enabled baseline features:** `SELECT-SEL-004` keeps committed values when remote result pages omit them; `SELECT-SRCH-002–005` keeps remote fetch/filter authority in consumer and distinguishes loading/count states; `SELECT-COMBO-002` suppresses commit/search while IME composition is active; `SELECT-COMBO-003` follows listbox/combobox semantics; `SELECT-LIFE-002` closes and cancels on disable without reopening. Confirm these proposed rules as the alpha.2 behavior or identify the rule to change. Forms must prove independent CVA and Signal Forms value ownership before both are admitted.

**Optional, not baseline blockers unless separately admitted:** editable multi-select, standalone ComboBox, Tree/List, recent/pinned/history persistence, additional hosts, runtime mode switching, optional virtualization, custom coordinate writers, close-on-scroll, and grid navigation. Page Up/Down behavior is not a release requirement for the current contract; the implementation candidate’s viewport-sized movement remains a proposal.

### 4. Table — performance admission (`TABLE-PERF-002/003`, `CV-PERF-004/005`)

The specification requires equivalent baselines, medians/p95, stage isolation, resource/DOM observations, and no unexplained regression against an **approved** budget. It sets no absolute time budget; 16.7 ms is a frame reference, not a table requirement.

**Measured evidence (Chromium, current controlled fixture):** headless 10k median/p95: identity validation 1.37/5.05 ms; sort+page-slice 5.41/14.09 ms; filter+slice 0.89/2.54 ms; search+slice 1.58/4.24 ms; pagination slice 0.007/0.025 ms. Paired 1k total median/p95 baseline→current: 163.4/177.4→166.6/177.1 ms. Paired 10k: 1729.9/2288.7→1706.9/2403.9 ms (only six 10k samples; noisy tail). Current 10k virtual path: 10 rows rendered; scroll 19.5 ms median / 22.5 ms p95 (30 samples). Paginated page **render** has not been isolated as a distinct browser measurement; do not infer it from headless slice cost. Existing 100-row first-render reference is 18.2 ms median / 26.7 ms p95 from a different run.

**Proposed options — these are new candidate budgets, not existing requirements:**

| Path | Proposed acceptance threshold | Current evidence / effect |
| --- | --- | --- |
| Headless 10k transforms | Each isolated stage p95 ≤16.7 ms; no accidental superlinear growth. | Current sort+slice p95 14.09 ms; other measured stages ≤5.05 ms. This is an engineering budget, not a user interaction guarantee. |
| Pagination | Page-size ≤100: pagination slice p95 ≤1 ms; browser update-to-settled-render p95 ≤50 ms; preserve focus and accessibility. | Slice p95 is 0.025 ms at 10k. Page-render p95 still needs a targeted measure before a pass/fail claim. |
| Full DOM, 1k rows | Initial settled render p95 ≤200 ms, matched fixture/browser. | Paired current total p95 177.1 ms, meets this proposed value. |
| Full DOM, 10k rows | Either cap supported full-DOM use at owner-approved N and recommend paging/virtualization above it, or set a measured absolute p95 ceiling. | Current p95 2403.9 ms; any 1s ceiling would fail and require more optimization. No size cap exists today. |
| Virtual scroll, 10k source | Keep rendered rows bounded to viewport+overscan (current 10; observed max <20); scroll update p95 ≤50 ms. | 22.5 ms p95, passes this proposed screening budget. |

- [ ] **A — Approve relative regression guard only for full DOM; approve headless and virtual budgets above; collect paginated-render p95 before setting its threshold (recommended least scope).** Existing 10k performance remains disclosed; no API cap.
- [ ] **B — Require full-DOM 10k p95 ≤1,000 ms.** Strong user-facing budget; current candidate fails and Table stays blocked for optimization.
- [ ] **C — Require full DOM only through an agreed row cap (choose N); above N, consumers must page or opt into virtualization.** Establishes a predictable envelope but adds a public/documentation constraint.
- [ ] **D — Keep all absolute budgets unapproved; accept only equivalent-baseline/no-unexplained-regression evidence.** Lowest contract change; performance admission is relative, with 10k limitation explicitly documented.

**Recommendation:** A (or D if the owner does not want any proposed absolute gate). Do not treat 10k full DOM’s latency as hidden or solved. Choose B/C only if that workload is a release promise.

### 5. Physical-device and assistive-technology acceptance

**Mandatory requirements:** Select `SELECT-COMBO-002/003`, `SELECT-UI-004`, `SELECT-LIFE-001`; Datepicker keyboard/input/RTL/mobile acceptance; Table `TABLE-A11Y-001`; shared focus/overlay contracts for Core, Modal and Toast. Automated axe, keyboard and mobile emulation are already recorded and do not count as physical-device/AT evidence.

- [ ] **A (recommended):** Require one physical iOS Safari + VoiceOver pass and one Android Chrome + TalkBack pass for Select and Datepicker touch, RTL, focus, selection/input, and dismissal; desktop Chrome + NVDA for Core, Table, Modal, Toast and theme/locale cascades. Fail on inaccessible name/value/state, trapped/lost focus, unintended commit, inoperable target, incorrect row/header announcement, or overlay Escape ownership.
- [ ] **B:** Narrow alpha.2 support to one named mobile platform/AT pairing and one desktop pairing; document the excluded combinations. Still requires the selected physical device(s) and named AT runs.
- [ ] **C:** Defer mobile/AT support claims and do not mark affected libraries READY until those checks can be completed.

**Consequence:** No owner checkbox can truthfully stand in for running the device/AT walkthrough. Record browser/OS/AT versions and Pass/Fail using the route steps below.

## Optional improvements (not release blockers)

- [ ] Decide later whether to admit Select Page Up/Down behavior (candidate proposes viewport-sized movement).
- [ ] Consider Table absolute 10k performance limits or a documented row cap only if consumers need a hard latency promise.
- [ ] Consider extra browser/AT combinations beyond the approved minimum matrix.

Do not convert these optional items into blockers without an explicit scope decision.

## Shortest practical human walkthrough

Start the existing installed consumer (no setup or source edits):

```sh
cd ~/Desktop/Rivinia-Select-Real-Consumer
pnpm start
```

Use `/select`, `/datepicker`, `/modal`, `/toast`, `/table`, `/theme`, `/i18n` at `http://127.0.0.1:4300`. For Env, run its already prepared prompt acceptance in a Windows terminal only if Windows support is selected; interrupt once, confirm no partial files, then complete with explicit project/environment mapping and verify receipt/reversal bytes. Record PASS only when each expected result below is met; otherwise FAIL with browser/OS/AT versions and an issue.

1. **Select `/select`:** keyboard-only open, arrows, commit, Escape/focus return; narrow real-device touch filter/scroll/choose/dismiss; Arabic RTL; perform one IME composition and Enter. PASS: no mid-composition commit, correct accessible name/state, no clipped panel, focus returns only where required.
2. **Datepicker `/datepicker`:** keyboard date-segment input, arrows and Tab; narrow real-device touch open/select/cancel; Arabic RTL; disable while open. PASS: invalid/partial input is not committed, popup fits, disabled teardown leaves no overlay, date and focus are correct.
3. **Modal + Toast `/modal`, `/toast`:** open nested dialog, open nested Select/Datepicker if present, emit/dismiss Toast, press Escape twice, navigate away during an active timer/dialog. PASS: top eligible overlay closes one at a time, focus restores correctly, Toast does not steal it, no scroll lock remains.
4. **Table `/table`:** sort/filter/page, scroll the 10k virtual table, inspect grouped/merged headers with a screen reader. PASS: row/header relationships and counts are announced, focus remains usable, no stale hidden rows.
5. **Theme + i18n `/theme`, `/i18n`:** switch supported theme and English/Arabic direction while controls/overlay are active; enable forced-colors and reduced-motion where available. PASS: focus/contrast remain visible, text and `dir` update, current selection/overlay stays valid.

For automated commands/evidence already available (do not rerun completed suites): `pnpm exec playwright test --config e2e/select/playwright.config.ts --project=chromium`; `pnpm exec playwright test --config e2e/datepicker/playwright.config.ts --project=chromium`; `pnpm exec playwright test --config e2e/modal/playwright.config.ts --project=chromium`; `pnpm exec playwright test --config e2e/toast/playwright.config.ts --project=chromium`.

## New focused automation in this owner stage

Datepicker hydration now has a focused browser regression at `e2e/datepicker/datepicker.spec.ts`: assert prerendered content without JS, retain the server-rendered component through client hydration, interact with the popup, and fail on browser errors. It does not replace device/AT acceptance. No readiness flag is changed by this decision sheet.
