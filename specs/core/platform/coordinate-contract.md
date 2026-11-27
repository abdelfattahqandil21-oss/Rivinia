# Coordinate Conversion and Clipping: C04d-2

Status: IMPLEMENTATION CANDIDATE; C10B TRANSFORM VERIFICATION PASSED; BROADER VERIFICATION PENDING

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
axis scales and translations. C10B additionally admits computed individual
two-dimensional translate and positive scale values, including non-uniform
scales and combinations with supported matrices.

Individual translation accepts one or two computed components. Individual
scaling accepts one or two finite positive numeric or percentage components.
The existing measured mapping and final geometry checks remain mandatory.

Explicit rotation, zoom, skew, perspective, zero or negative scaling,
computed three-component individual transforms and 3D matrices remain
unsupported. Restrictions apply to observable computed CSS values rather
than attempting to reconstruct authored CSS declarations.

The viewport-only positioning contract is unchanged.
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
bounds. Admission of individual transforms for calibrated positioning does
not extend the clipping contract. Individual translate and scale in origin
ancestry remain conservatively rejected by automatic clipping resolution. Clip-path, masks, border-radius, absolute/fixed escape from clipping,
paint containment and arbitrary transformed clipping are not modeled.
Disjoint bounds have zero available size; no implicit hiding or dismissal.
Consumers own their clipping policy, including panel clipping and hidden anchors.

## Verification

Prepared mocked calibration and clipping tests exercise conversion and errors.
Real browsers must verify nested translation/scale, scrolling, fractional CSS
pixels, viewport zoom, sizing, style restoration, clipping and layout cost.
Subsequent scoped runtime verification is recorded below.

### C10B coordinate verification

Verification date: 2026-11-27.

Baseline: `56bb33f0f82a7cb6ba48d15c03d0353384dc66ab`
with the C10B working-tree implementation.

Results:

- Core library build: passed.
- TypeScript and workspace static verification: passed.
- Calibration unit tests: 19/19 passed.
- Full Core unit regression: 123/123 passed across 14 files.
- Real-browser verification: 69/69 passed without skips.
- Public entry point and dependency files unchanged.
- Git diff check: passed.

Browser environment: Playwright 1.65.1, Linux Mint with Ubuntu 24.04
fallback browser binaries.

| Browser | Cases | Maximum recorded initial alignment error |
| --- | ---: | ---: |
| Chromium 159.0.8154.6 | 23/23 | 0.012497 CSS px |
| Firefox 159.0 | 23/23 | 0 CSS px |
| WebKit 27.2 | 23/23 | 0.012497 CSS px |

Each browser passed:

- Independent two-dimensional translation.
- Percentage and fractional calc translation.
- Positive uniform, non-uniform and percentage scaling.
- Supported matrix transformations.
- Combined individual and matrix transformations.
- Nested positive axis-aligned transformations.
- Live LTR/RTL transitions in a transformed context.
- Nine unsupported transformation rejection scenarios.
- Two viewport-mode rejection scenarios.
- Two automatic clipping rejection scenarios.

The browser probe checked viewport position snapshots, actual panel
geometry, owned inset values and priorities, and reconnection after
rejected initialization.

Geometry acceptance tolerance was 0.5 CSS pixels per axis.
Recorded initial alignment errors are not performance measurements
or guarantees for arbitrary coordinate contexts.

C10A direction observation was verified together with C10B calibration.

The viewport-only positioning contract remains unchanged.
Automatic transformed clipping remains unsupported.
No public signatures or runtime dependencies were introduced.

The temporary browser probe exercised source modules directly.
Persistent browser regression coverage, packed-consumer integration,
scrolling, mobile visual viewport behavior, broader clipping and
calibration layout-cost measurement remain open.

R01 Core mechanism verification passed within this scope.
This is not whole-library verification or release admission.
