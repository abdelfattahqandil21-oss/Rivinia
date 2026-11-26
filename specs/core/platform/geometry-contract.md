# Pure Positioning Contract

Status: ADMITTED FOR BUILD ON OWNER EXECUTION

Trace: CORE-PLAT-003, CORE-PLAT-004, CORE-PLAT-005.

All inputs are physical CSS-pixel coordinates in the same caller-selected
coordinate space. Rectangles use x, y, width and height. Sizes and spacing are
finite and non-negative; coordinates may be negative. Derived geometry must
also remain finite. Padding may not exceed half either bounds dimension.

The twelve placements use physical sides and logical start/end alignment.
RTL reverses horizontal start/end for top and bottom; vertical alignment for
left and right is unchanged. Center alignment is the unqualified side.
Default direction is LTR; gap and padding default to zero; no implicit fallback.

For each candidate, compute the main-axis position with the requested gap,
then clamp only the cross axis within padded bounds. Oversized cross-axis
content starts at the minimum bound and reports overflow. Do not resize or
move across the anchor to hide main-axis overflow. Return the first fitting
placement in the preferred then explicit fallback order; otherwise minimize
the sum of positive overflow distances, preserving order on ties. Report
final coordinates, resolved placement, per-edge overflow and fit status.
No rounding, DOM measurement, clipping discovery or transform conversion.
Those responsibilities require separate browser contracts and verification.

Tests: `unit-tests/core/geometry.spec.ts`. Runtime verification pending.
