# Element Visibility contract

Status: PROPOSED. R02 admission is BLOCKED.

## Candidate behavior

A consumer starts observation for a connected element in a live document. The initial snapshot is pending, with no synchronous notification. Pending represents an unknown sample. Select must avoid treating it as either hidden or confirmed visible. The candidate reports visible only when the element has rendered client rectangles, passes available CSS renderability checks, and a native IntersectionObserver supplies positive width and height with an intersecting entry. Partial positive intersection qualifies. A duplicate state does not emit another notification.

Connected observation uses native intersection, scoped mutation and optional resize observation, and coalesced refresh. This measures renderability and native intersection. It gives no guarantee about occlusion, hit testing, opacity, or independently calibrated overlap. A browser without required APIs, a disconnected initial element or a closed shadow root fails setup. Changes outside observed invalidation channels may require explicit refresh.

Detachment or document change retires observation before the detached notification. A same-turn reattachment with unchanged ancestry can remain live. Changed ancestry retires through the error path and requires a fresh connection. Setup errors throw after rollback. Later errors retire the handle and report through the error callback. Disposal is terminal and idempotent. Refresh after disposal has no effect. Consumers own guard decisions, visibility-driven closure and reconnect policy. Select proposes no automatic reopen.

## Evidence and limitation

The supplied R02 review reports 20/20 dedicated unit cases, 143/143 full Core unit cases, successful Core build and static verification, and 36/36 scoped browser acceptance cases. These reported results were not rerun during design review. The supplement's candidate source matches the active worktree. In WebKit, a transformed-clipping case reports native intersection width 0.5 when independently measured geometric overlap is zero. The candidate may therefore report visible when calibrated overlap is zero. Transformed clipping is outside the proposed supported geometry. R02 remains blocked pending owner admission, an explicit consumer policy for unsupported geometry, and persistent browser integration evidence.

## Public API review

The active worktree explicitly exports observeElementVisibility plus state, options and handle types. This is candidate exposure. Under [CV-API-001–006](../../../docs/conventions/contracts/README.md), approve the witnessed Select use case, visibility category, lifecycle, failure behavior and supported geometry before accepting the export. Review declarations and export baselines, compile a packed consumer against the supported entry point, and check that private internals cannot be imported. Keep the candidate source and export intact during this documentation review.

Acceptance must cover pending and partial visibility, CSS hidden states, detachment, ancestry changes, unavailable APIs, callback failure, terminal disposal, and WebKit transformed-clipping limitations. Prove Select closes deterministically and releases its position and document registrations.
