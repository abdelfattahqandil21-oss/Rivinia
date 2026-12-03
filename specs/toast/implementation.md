# Toast implementation candidate

Target: 2.0.0-alpha.2. Development build candidate; not a release approval.

The existing [requirements](README.md) remain authoritative. This candidate uses the existing Core resource scope, owned timeout and manual popover contracts. Domain behavior is implemented in the root entry point without UI; the headless entry point exposes the manager contracts and factory, and the UI entry point consumes the public root API. No reverse dependency or required Theme/i18n runtime is introduced.

## Decisions for owner review

- Flat independent cards remain default, four visible and 32 waiting; queue overflow rejects the new item. Optional real-card stack with mouse/focus expansion and explicit keyboard/touch control. Covered cards are inert and retain manager timing semantics. Touch swipes toward the anchored horizontal edge dismiss unless disabled.
- Six notification kinds, optional title, message signals, optional progress, close button, action, custom content and icon. Default duration 5000 ms; loading and actionable shows without an explicit duration are persistent.
- Dedupe replaces in place. Update restarts the timer only for kind or duration changes. Pause reasons overlap independently. Hidden documents and pending actions hold timing.
- Synchronous or asynchronous actions are locked per invocation. Retired action settlements cannot affect replacement notifications. Consumer owns network cancellation and error reporting.
- One viewport per manager, enforced on browser rendering; global viewport does not bypass modal inertness. SSR service discards transient shows. UI uses a native manual popover and opt-in layered theme.css, with structural CSS retained. No Core changes.

## Acceptance evidence to collect

| Requirement | Prepared evidence |
| --- | --- |
| TOAST-LIFE-001 | Identity, update, isolated managers, deduplication |
| TOAST-LIFE-002 | FIFO, finite queue, reject, dismiss-oldest |
| TOAST-TIME-001 | Fake clock, overlapping pauses, loading transition |
| TOAST-TIME-002 | Repeated teardown and owned timer count |
| TOAST-UI-001 | Reentrancy, pending action, stale settlement, retry |
| TOAST-OVL-001 | Packed native-dialog browser fixture and screenshots; nested Rivinia Modal integration still pending |
| TOAST-OVL-002 | Focus and Escape assertions in native dialog fixture |
| TOAST-A11Y-001 | Live region semantics, axe, RTL, mobile; manual assistive technology remains pending |

Executed verification evidence and remaining acceptance gates are recorded in the final checkpoint below. The owner authorized the local development commit, not deployment.

## Hardening candidate

The promise observer uses a detachable settlement ticket. Queue rejection and SSR preserve the consumer promise; manual update, dismissal and destruction retire its notification ownership. Repeated deduplication advances announcement identity independently of timer changes. Native leave animation retains only presentation DOM and never delays queue promotion. Browser focus restoration and viewport ownership are presentation concerns.

The new tests cover promise resolution/rejection and stale settlement, repeated announcement DOM updates, stack keyboard expansion, CSS overrides, bare rendering and focus return. Actual assistive technology, modal-scoped interactions, forced-colors and full framework combinations remain manual or subsequent acceptance work. The checked-in candidate does not imply release approval.


## Stack visual hardening




### Presentation acceptance

The real-card deck keeps identity and manager state independent of presentation, uses actual inert cards behind the front, and expands to their natural heights. Logical start/end motion, centered block motion, reduced motion, touch dismissal, per-notification template composition and consumer CSS are exercised in browser gates. Restack motion is best effort, and manual visual review, assistive technology and native modal action interoperability remain separate acceptance gates.

## 2026-12-03 Presentation final checkpoint

The owner accepted the real-consumer appearance and authorized a local
Toast development commit. Candidate: `@rivinia/toast@2.0.0-alpha.2`.
SHA-256: `dff7e1c412cf4051a5b01a57cf7db14faddd6e9fa6a2e6d5a88dd7c16cdcad50`.

- Governance, formatting, strict TypeScript and ESLint passed.
- Source and packaged unit suites: 15/15 each, including persistent
  actionable notices, promise ownership and release of 1,000 owned timers.
- Packed strict AOT, production prerender, theme and bare builds passed.
- Browser regression: 42/42, fourteen per Chromium, Firefox and WebKit;
  no failed or skipped cases. Covers actual card deck, expansion, direction,
  swipe, composition, focus, timing, announcements and reduced motion.
- Real Consumer vendor bytes matched; production build passed. Initial
  bundle 731.84 kB, estimated transfer 178.02 kB. The existing 500 kB
  bundle budget and peer dependency warnings remain.
- Packed artifact: 39.2 kB; theme CSS 8.2 kB. Root and UI Brotli entries
  3,143 and 6,818 bytes respectively; not a total application footprint.

Disposition: development closed, `TEST_PREPARED`, not `READY_FOR_DEPLOY`.
Native dialog tests are not proof of Rivinia Modal action interoperability.
Remaining acceptance includes actual nested Rivinia Modal integration,
manual assistive technology (including urgency and repeated announcements),
full CSS framework cascade and visual matrix, historical regression
classification, and applicable shared Core gates. Owner visual acceptance
is not an exhaustive manual test result. Release approval remains separate.
No push, merge, tag or publication authorized by this checkpoint.
