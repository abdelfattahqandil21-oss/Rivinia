# Pure Positioning Contract

Status: OWNER-APPROVED ALPHA.2 CONTRACT

Trace: CORE-PLAT-003, CORE-PLAT-004, CORE-PLAT-005.

All inputs are physical CSS-pixel coordinates in the same caller-selected
coordinate space. Rectangles use x, y, width and height. Sizes and spacing are
finite and non-negative; coordinates may be negative. Derived geometry must
also remain finite. Padding may not exceed half either bounds dimension.

The twelve placements use physical sides and logical start/end alignment.
RTL reverses horizontal start/end for top and bottom; vertical alignment for
left and right is unchanged. Center alignment is the unqualified side.
Default direction is LTR; gap and padding default to zero.

For each candidate, compute the main-axis position with the requested gap,
then clamp only the cross axis within padded bounds. Oversized cross-axis
content starts at the minimum bound and reports overflow. Do not resize or
move across the anchor to hide main-axis overflow. Consider the preferred
placement, its opposite while preserving alignment, caller fallbacks in order,
then remaining side candidates with the preferred alignment ordered by usable
side area. Remove duplicate candidates. Select a fitting preferred or opposite
first, then the first remaining fitting candidate. If none fit, select the
candidate with the greatest usable side area, then the lowest overflow score,
preserving order on ties. Report final coordinates, resolved placement,
per-edge overflow and fit status. Core does not resize panels; UI consumers
may cap their own dimensions to the clipping bounds and reconnect positioning
after layout changes.
No rounding, DOM measurement, clipping discovery or transform conversion.
Those responsibilities require separate browser contracts and verification.

Tests: `unit-tests/core/geometry.spec.ts` and
`unit-tests/core/geometry-hardening.spec.ts`; 61/61 Core geometry and overlay
regressions passed on 2026-12-04.
