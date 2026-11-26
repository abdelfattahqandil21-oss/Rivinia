# Fixed DOM Positioning: C04d-1

Status: IMPLEMENTATION CANDIDATE; RUNTIME VERIFICATION PENDING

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
No automatic ancestor clipping intersection or transformed-block conversion
is claimed. The pure geometry contract owns placement, gap and overflow.
Direction defaults to the anchor computed direction. No implicit resizing.

## Lifetime

One live positioning connection per panel; independent of overlay registration.
Initial update is synchronous. The connector owns the four physical inset
longhands and restores the original values and priorities on disposal. Caller
must not change these properties or equivalent shorthand/logical insets while
connected. Explicitly dispose with the domain owner. `position` is the latest
result; `update` refreshes synchronously; `requestUpdate` coalesces into a frame.
One observer per connection observes anchor, panel and their composed ancestors;
scroll/resize listeners and scheduled work belong to a ResourceScope. No global
observer pool is admitted. Geometry is rechecked on each update. Reparenting or
detachment discovered on update terminates the connection; immediate detection
without a notification is not promised. Call requestUpdate for layout shifts,
CSS changes or direction changes not detected by resize/scroll. Reconnect after
ancestry changes. A synchronous failure cleans up and throws; asynchronous
failure cleans up and reports through onError. Error handlers own recovery.

## Verification and limitations

Prepared jsdom tests exercise coordination and cleanup with mocked geometry.
Actual viewport positioning, transformed ancestors, scrolling, RTL, zoom,
mobile visual viewport and native top-layer behavior need real-browser tests.
Fixed panels with unsupported contexts require a later explicit strategy;
absolute positioning, clipping discovery, layout-shift observation and
consumer integration are not completed by this slice. CORE-PLAT-005 remains
partially implemented. No runtime behavior tests have been executed.
