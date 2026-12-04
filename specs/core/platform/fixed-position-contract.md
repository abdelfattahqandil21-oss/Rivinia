# Fixed DOM Positioning: C04d-1

Status: IMPLEMENTATION CANDIDATE; C10A DIRECTION VERIFICATION PASSED; BROADER POSITIONING VERIFICATION REMAINS SCOPED

Trace: CORE-PLAT-003, CORE-PLAT-005, CORE-PLAT-006, CORE-RES-001,
CORE-RES-004, CORE-RES-005, CORE-RES-006, CORE-OVL-007 (partial coverage).

## Scope

Connect an already rendered, distinct anchor and fixed-position HTMLElement
in the same live document. The caller owns presentation, visibility, layout,
portal decisions and dismissal. The panel must use stable border-box sizing,
zero margins, no transforms, zoom or competing inset rules, and a viewport
fixed containing block. No transitions or animations may override its insets.
The connector conservatively rejects known containing-block changes, including
transforms, filters, containment and will-change, instead of guessing coordinate
conversion. This is not complete CSS feature or clipping detection.

Use layout viewport CSS pixel coordinates from getBoundingClientRect.
Default bounds use visual viewport offsets and dimensions when present,
otherwise the document client viewport. An explicit getBounds callback may
supply caller-calculated clipping bounds in the same coordinate space.
`clipToOriginAncestors: true` intersects viewport bounds with axis-aligned
clipping ancestors of the origin. Transformed clipping and transformed-block
conversion remain unsupported. The pure geometry contract owns
preferred/opposite/fallback/usable-area placement, gap and overflow. The
positioning connection does not resize the panel; an interactive component may
cap dimensions against resolved clipping bounds before updating position.
Direction defaults to the anchor computed direction. No implicit resizing.

## Lifetime

One live positioning connection per panel; independent of overlay registration.
Initial update is synchronous. The connector owns the four physical inset
longhands and restores the original values and priorities on disposal. Caller
must not change these properties or equivalent shorthand/logical insets while
connected. Explicitly dispose with the domain owner. `position` is the latest
result; `update` refreshes synchronously; `requestUpdate` coalesces into a frame.
One ResizeObserver per connection observes anchor, panel and their composed
ancestors. An additional MutationObserver is owned by automatic-direction
connections only. Observers, scroll/resize listeners and scheduled work belong
to a ResourceScope. No global observer pool is admitted. Geometry is rechecked on each update. Reparenting or
detachment discovered on update terminates the connection; immediate detection
without a notification is not promised. Automatic direction observes dir
attribute changes on the origin and its composed element ancestors during
an active connection. Notifications use
the existing coalesced frame scheduler. Explicit direction does not install
this observer. Disposal disconnects the observer and cancels pending work.
Call requestUpdate for layout shifts and CSS direction changes that do not
produce a supported notification. Reconnect after
ancestry changes. A synchronous failure cleans up and throws; asynchronous
failure cleans up and reports through onError. Error handlers own recovery.

## Verification and limitations

Prepared jsdom tests exercise coordination and cleanup with mocked geometry.
Actual viewport positioning, transformed ancestors, scrolling, RTL, zoom,
mobile visual viewport and native top-layer behavior need real-browser tests.
Fixed panels with unsupported contexts require a later explicit strategy;
absolute positioning, clipping discovery, layout-shift observation and
consumer integration are not completed by this slice. CORE-PLAT-005 remains
partially implemented. Runtime verification evidence is recorded below; it does not establish complete positioning coverage.

### C10A direction verification

Verification date: 2026-11-27.

Baseline: `b88d3f14efd72c09dcecd97561e0cd1a551f88fc`
with the C10A working-tree implementation.

Results:

- Core library build: passed.
- TypeScript and ESLint: passed.
- Fixed-position unit tests: 11/11 passed.
- Full Core unit regression: 106/106 passed across 14 test files.
- Workspace static verification: passed.
- Real-browser direction verification: 24/24 passed, no skips.
- Git diff check: passed.

Browser environment:

- Playwright 1.65.1.
- Chromium 159.0.8154.6.
- Firefox 159.0.
- WebKit 27.2.
- Linux Mint with Playwright Ubuntu 24.04 fallback binaries.

Each browser passed all eight scenarios:

| Scenario | Scheduled frames | Disposal |
| --- | ---: | --- |
| Origin direction mutation | 1 | Passed |
| Ancestor direction inheritance | 1 | Passed |
| Nested direction override | 2 | Passed |
| Open Shadow DOM host | 1 | Passed |
| Slotted origin | 1 | Passed |
| Explicit direction | 0 | Passed |
| Manual CSS direction update | 1 | Passed |
| Native ResizeObserver integration | 2 | Passed |

The browser probe verified actual computed direction, viewport panel
geometry, owned inset restoration and absence of additional scheduled
frames after disposal.

The first seven scenarios isolated mutation-driven scheduling from
ResizeObserver notifications. The final scenario retained the native
ResizeObserver.

The browser probe executed source modules through temporary TypeScript
transpilation. It did not verify the packaged consumer entry point and
is not a persistent browser regression suite.

This evidence does not establish automatic detection of arbitrary CSS
changes, closed-shadow slot ancestry, text-driven `dir="auto"` changes,
immediate ancestry changes, mobile viewport behavior or complete
positioning correctness across all supported coordinate contexts.

Persistent browser regression coverage belongs to the later browser
test infrastructure and must retain these scenarios.

Additional document-direction browser verification:

- `document.documentElement.dir`: passed in all three browsers.
- `document.body.dir`: passed in all three browsers.
- Both LTR-to-RTL and RTL-to-LTR transitions verified.
- Exactly one scheduled frame per direction transition.
- Geometry, disposal and owned inset restoration verified.
- Additional browser cases: 6/6 passed.
- Combined C10A browser cases: 30/30 passed.

C10A verification passed within this scope. Overall Core readiness and
unified deployment authorization remain separate decisions.
