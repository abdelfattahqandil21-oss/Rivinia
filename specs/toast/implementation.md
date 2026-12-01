# Toast implementation candidate

Target: 2.0.0-alpha.2. Development build candidate; not a release approval.

The existing [requirements](README.md) remain authoritative. This candidate uses the existing Core resource scope, owned timeout and manual popover contracts. Domain behavior is implemented in the root entry point without UI; the headless entry point exposes the manager contracts and factory, and the UI entry point consumes the public root API. No reverse dependency or required Theme/i18n runtime is introduced.

## Decisions for owner review

- Flat independent cards, four visible and 32 waiting by default; queue overflow rejects the new item. No stacked-card mode or swipe gestures.
- Five notification kinds, optional title, message signals, optional progress, close button, action, custom content and icon. Default duration 5000 ms; loading persistent.
- Dedupe replaces in place. Update restarts the timer only for kind or duration changes. Pause reasons overlap independently. Hidden documents and pending actions hold timing.
- Synchronous or asynchronous actions are locked per invocation. Retired action settlements cannot affect replacement notifications. Consumer owns network cancellation and error reporting.
- One viewport per manager; global viewport does not bypass modal inertness. SSR service discards transient shows. UI uses CSS semantic tokens and native manual popovers; no Core changes.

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

Packed production build, strict TypeScript and AOT, static checks, unit tests and browser tests must execute in the owner's actual workspace. No verification result is presumed. Historical regression classification, full multi-viewport visual acceptance, nested modal interoperability and manual screen-reader verification remain release gates. No publish, push, merge, commit, dependency installation or modification of enforcement rules is authorized by this candidate.
