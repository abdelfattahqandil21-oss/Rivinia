# Modal implementation candidate

Status: PROPOSED. Target: 2.0.0-alpha.2. Existing requirements in [Modal specifications](README.md) remain unchanged.

## Decisions for owner review

- Managed browser host, typed confirm/cancel/dismiss handles, no queue. Admission rejects beyond 16 headless entries. Explicit parent identity and optional caller DestroyRef. Native dialog and Core ownership, scroll locking, focus, Escape coordination; no new runtime dependency.
- Close guard sequence runs for all ordinary close intents. False or throw denies; repeated requests while pending are rejected. Nested confirmation may open while its parent awaits a guard. Default accepted parent close force-retires descendants; optional prevent-parent-close policy. Host/owner destruction bypasses guards.
- Optional title with required accessible name, close button, body template/component, custom footer, dynamic signal actions. Single action direct, multiple actions native disclosure. Escape enabled, backdrop static by default, medium size, no automatic footer. Immediate exit with reduced-motion-aware entry.
- Component input binding is consumer owned; typed component context injection, standalone unmanaged UI, minimization, reopen and menu-library action rendering are not in this candidate. Global Toast remains outside native modal interaction scope. Select overlay parent identity is exposed to templates; actual Select/Menu interaction verification remains pending.

## Acceptance evidence to collect

| Requirement | Candidate evidence |
| --- | --- |
| MODAL-LIFE-001 | Capacity rejection without queue |
| MODAL-LIFE-002 | Independent roots and descendants unit test |
| MODAL-LIFE-003 | Typed terminal result tests |
| MODAL-LIFE-004 | Denied and rejected guards |
| MODAL-LIFE-005 | Nested guard and confirmation unit/browser scenarios |
| MODAL-LIFE-006 | Descendant retirement and prevention tests |
| MODAL-LIFE-007 | Forced teardown and attachment stress tests |
| MODAL-LIFE-008 | Repeated close and stale guard completion tests; immediate exit policy |
| MODAL-UI-001 | Optional footer and managed content; browser verification pending |
| MODAL-UI-002 | Consumer signal actions; role-filtered example still pending |
| MODAL-UI-003 | Direct single and disclosure multiple actions; full matrix pending |
| MODAL-UI-004 | Async action and guard separation; browser stress pending |
| MODAL-INT-001 | Native focus/Escape, nested confirmation; Select/Menu integration pending |
| MODAL-INT-002 | Actual packed Toast + Modal browser scenario |

The owner must review the proposed contracts, visual design, historical regression classification and unresolved acceptance scenarios before release. No release status change, publication or dependency installation is performed by this candidate.
