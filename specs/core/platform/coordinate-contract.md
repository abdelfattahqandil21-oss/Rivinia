# Coordinate Conversion and Clipping: C04d-2

Status: IMPLEMENTATION CANDIDATE; RUNTIME VERIFICATION PENDING

Trace: CORE-PLAT-003, CORE-PLAT-005, CORE-PLAT-006 (partial coverage).

## Coordinate mapping

The existing viewport-only fixed positioning remains the default.
The caller may opt in to `coordinateMode: 'calibrated'` for a fixed panel
in an axis-aligned two-dimensional containing context. The connector
measures the panel at three local inset positions to estimate translation
and positive scaling per axis, then converts viewport coordinates into
local insets. It checks the final measured position and size. The public
position result remains in viewport CSS pixels. Failed mapping terminates
the connection and restores its owned styles. No implicit portal or resizing.

Calibration permits computed two-dimensional transform matrices with positive
axis scales and translations; individual transform properties, zoom, rotation,
skew, perspective, negative scaling and 3D matrices are rejected conservatively.
The panel itself must remain untransformed and have stable border-box dimensions.
Caller must not animate insets or use competing positioning declarations.
Calibration adds synchronous layout reads and writes, and is opt-in, not
recommended for every overlay. Actual browser tolerances and layout cost
require measurement. Only use in a stable measurable layout.

## Rectangular bounds policy

`resolveClippingBounds(origin, bounds)` intersects supplied viewport bounds
with the relevant client-box axes of overflow ancestors of the origin.
`clipToOriginAncestors: true` opts the fixed connector into this policy;
otherwise the existing explicit bounds or viewport behavior remains unchanged.
Root and body are handled by the original supplied viewport bounds.
The result is a rectangular policy constraint, not a full CSS visibility test.
Do not infer whether a fixed panel physically clips from the origin ancestry.
Transformed clipping ancestry and nonzero overflow-clip-margin require explicit
bounds. Clip-path, masks, border-radius, absolute/fixed escape from clipping,
paint containment and arbitrary transformed clipping are not modeled.
Disjoint bounds have zero available size; no implicit hiding or dismissal.
Consumers own their clipping policy, including panel clipping and hidden anchors.

## Verification

Prepared mocked calibration and clipping tests exercise conversion and errors.
Real browsers must verify nested translation/scale, scrolling, fractional CSS
pixels, viewport zoom, sizing, style restoration, clipping and layout cost.
No runtime tests were executed by the build script.
