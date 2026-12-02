# Column API and state candidate

Status: CANDIDATE, pending owner and test acceptance.

This supplements the [architecture proposal](architecture-api.md) and
[data lifecycle](data-lifecycle.md); it does not replace acceptance gates in
[verification](verification.md).

- The consumer explicitly selects fields; never infer columns from rows.
- A string field, a field configuration, a computed value configuration, or
  an existing typed descriptor all resolve to the same TableColumn model.
- Plain field and computed configurations keep formatter input as `unknown`; use
  `tableColumn<TRow>().accessor(key, options)` or `.computed(id, options)` when
  formatting or parsing needs the exact value type. This avoids relying on contextual
  typing across a heterogeneous field-definition union under TypeScript 6.
- Built descriptors preserve identity. Shared defaults apply to shorthand and
  raw configurations, not already-built descriptors. Sort and filter remain
  opt-in; editing is disabled unless requested.
- Header text and formatting are presentation-only. Signal reads in header
  callbacks must not rebuild the schema or reset query state. Formatters must
  not alter raw sort, filter, edit or CSV values.
- The UI accepts a TS schema or projected rv-column declarations. Use one
  definition source, with optional header/cell templates for either. The
  runtime-ID template route has unknown row/value types; typed descriptors
  retain the existing generic template route.
- Column removal retires active editors and invalid query references. An
  affected filter tree is cleared as a whole; a remote owner must refresh
  explicitly after schema replacement. Presentation visibility is not an
  authorization mechanism.
- Local loading is consumer-owned; remote loading uses the existing query
  lifecycle. Per-row and per-cell pending indicators do not create mutation
  requests, modify source rows, or create persistent cell registries.
- The UI exposes read-only state signals and opt-in metadata-only trace using
  the existing Core trace, with bounded capacity and effect cleanup.
- No new Core API or third-party dependency is admitted.

Full AOT, packed consumers, SSR/hydration, browser, visual, accessibility,
retention and performance checks are still required. Typed custom editors and
filter controls remain separate follow-up decisions.
