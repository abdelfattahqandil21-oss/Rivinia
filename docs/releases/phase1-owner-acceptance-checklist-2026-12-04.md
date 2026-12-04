# Human acceptance checklist — stable readiness follow-up

All checks below are explicitly deferred from the authorized `2.0.0-alpha.2`
release. They remain human evidence for future stable readiness; they are not
current alpha blockers. Automated tests and mobile emulation do not count as
physical-device or assistive-technology results.

## Start the prepared consumer

```bash
cd ~/Desktop/Rivinia-Select-Real-Consumer
pnpm start
```

Open `http://127.0.0.1:4300`. Record device/OS, browser/version, assistive
technology/version, and pass/fail for each scenario.

| Requirement | Exact route and actions | Expected result / pass criteria | Required environment |
| --- | --- | --- | --- |
| Physical touch and AT | `/select`: touch open, filter, scroll, choose, clear and dismiss; repeat in Arabic and during an active IME composition. | No selection commits during composition; popup stays visible; labels/value and RTL reading/navigation are understandable; all actions complete without unintended selection. | Physical iOS Safari + VoiceOver; physical Android Chrome + TalkBack; repeat keyboard/IME on desktop. |
| Physical touch and AT | `/datepicker`: touch open, enter numeric segments, navigate months, select/cancel in Arabic RTL, then disable while open. | Partial/invalid input is not committed; focus and selected date are announced; popup stays visible; disabling releases the open interaction; RTL order is usable. | Physical iOS Safari + VoiceOver; physical Android Chrome + TalkBack. |
| Table semantics | `/table`: navigate header/data relationships, sort, filter, page and scroll the virtual window using screen-reader table commands. | Headers, row/column context and virtual position are announced; focus survives data replacement; the expected row is reachable and stale hidden rows are not announced. | Chrome + NVDA; Firefox + NVDA. |
| Overlay AT behavior | `/modal` and `/toast`: open nested dialogs, move focus, dismiss the top eligible dialog, emit/dismiss Toast, then navigate away during motion/timers. | Dialog focus is contained/restored; Toast announcement does not steal focus or change overlay ownership; Escape affects only the eligible top dialog; reduced motion remains usable. | Chrome + NVDA, reduced-motion enabled. |
| Theme contrast | `/theme`: inspect focus, hover, disabled, loading, forced-colors and supported theme-adapter states. | Text and controls remain perceivable, focus indicator is visible, consumer overrides do not leak to unrelated controls, and all applicable WCAG 2.2 AA checks pass. | Chrome on Windows High Contrast; keyboard and NVDA. |
| Platform support expansion | Generated Env CLI workspace: run interactive `ng add`, cancel once, then complete with explicit mapping and undo. | Cancellation creates no partial mutation; apply reports exact changes; undo restores original bytes. Record Windows results before claiming Windows support. | Linux and Windows terminals with the documented Node/Angular CLI versions. |

Alpha.2 policy accepts the Table performance budgets and defers Env Windows and
interactive-prompt support. No additional owner decision is required for those
items in this release. The specific Table Angular hydration `segmentHeads`
exception remains separately documented in [readiness](readiness.md).
