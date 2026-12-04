# Element Visibility contract

Status: APPROVED by owner on 2026-12-04. R02 candidate admitted for alpha.2.

## Candidate behavior

A consumer starts observation for a connected element in a live document. The initial snapshot is pending, with no synchronous notification. Pending represents an unknown sample. Select must avoid treating it as either hidden or confirmed visible. The candidate reports visible only when the element has rendered client rectangles, passes available CSS renderability checks, and a native IntersectionObserver supplies positive width and height with an intersecting entry. Partial positive intersection qualifies. A duplicate state does not emit another notification.

Connected observation uses native intersection, scoped mutation and optional resize observation, and coalesced refresh. This measures renderability and native intersection. It gives no guarantee about occlusion, hit testing, opacity, or independently calibrated overlap. A browser without required APIs, a disconnected initial element or a closed shadow root fails setup. Changes outside observed invalidation channels may require explicit refresh.

Detachment or document change retires observation before the detached notification. A same-turn reattachment with unchanged ancestry can remain live. Changed ancestry retires through the error path and requires a fresh connection. Setup errors throw after rollback. Later errors retire the handle and report through the error callback. Disposal is terminal and idempotent. Refresh after disposal has no effect. Consumers own guard decisions, visibility-driven closure and reconnect policy. Select proposes no automatic reopen.

## Evidence and limitation

The original R02 review reported 20/20 dedicated unit cases and 36/36 scoped browser acceptance cases; the later independent Core closure campaign passed 210 unit tests and 27 browser tests, with 61 targeted geometry/overlay regressions after the R04/R06 fixes. The owner approved this exact candidate on 2026-12-04, and the regression map records R02 as satisfied for its admitted geometry scope. WebKit can report native intersection width 0.5 when independently measured overlap is zero under transformed clipping. Transformed clipping remains explicitly unsupported; the preserved regression prevents that limitation from being silently admitted.

## Public API review

The owner-admitted signature is the active worktree export `observeElementVisibility(options: ElementVisibilityOptions): ElementVisibilityHandle`, with the exact state/options/handle fields declared in `projects/core/src/lib/platform/element-visibility.ts`. Under [CV-API-001–006](../../../docs/conventions/contracts/README.md), the witnessed Select use case is approved with the candidate's bounded renderability/intersection semantics and unsupported-geometry policy below. The package build, export audit and packed consumer compile passed in the Phase 1 campaign.

Acceptance covers pending and partial visibility, CSS hidden states, detachment, ancestry changes, unavailable APIs, callback failure and terminal disposal. Preserve the regression asserting that transformed clipping is unsupported and do not add a geometry algorithm in this phase. Select closes on `not-visible` or `detached`, retains no automatic reopen, and owns release of position/document registrations.

The API makes no guarantee about occlusion, hit testing or opacity. Native intersection behavior under transformed clipping is explicitly unsupported; the observed WebKit subpixel discrepancy is a limitation, not grounds to expand this API.
