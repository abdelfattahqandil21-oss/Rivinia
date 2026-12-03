# Datepicker implementation candidate

The candidate adds a Gregorian civil domain and five independently exported Angular controls. The historical alpha.1 implementation was inspected as reference only; no historical source is overwritten. Root and headless entries are DOM-free. A common picker binding and shell use the admitted Core positioning, visibility, native popover and document overlay contracts. There are no new external behavior dependencies.

The public codec contract separates display, input and output patterns. ISO civil strings are the default, null is empty, and consumer adapters can own the value shape. Date-only values are not instants. Explicit zone adapters use host Intl rules and reject DST ambiguities/gaps by default. Locale, direction and numbering system are separate. Date/month/year selection, finite scroll-snap time wheels, composed datetime, range draft and inline calendar share the same engine.

The candidate prepares source unit tests, packed strict TypeScript/AOT/prerender and themed/bare browser tests for three engines. Test success must be recorded after execution. Consumer approval, real mobile and assistive-technology review, extreme historical timezone cases, segmented editing, dual input ranges, full motion matrix and memory retention remain open; no READY_FOR_DEPLOY assertion is made.

See the [requirements](README.md) and [package contract](../../projects/datepicker/README.md).
