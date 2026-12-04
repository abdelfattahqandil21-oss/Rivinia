# Quality engineering backlog

Priority means user impact and release relevance. This is improvement work
after the bounded alpha.2 scope; optional items are not alpha blockers.

## P1 — establish comparable regression baselines

- [ ] Expand the representative packed consumer baselines to root/headless/UI and
  secondary entry variants; record initial/lazy JS and CSS in raw, gzip, and
  Brotli bytes, and prove unused entry removal.
- [ ] Repeat Table's packed consumer attribution with root, headless, UI,
  pagination, virtualization, and theme imports under the common fixture.
- [ ] Add explicit source-revision, browser/toolchain, sample-count, median,
  p95, MAD, and raw-sample metadata to benchmark output.
- [ ] Add a stable baseline comparator that flags only equivalent-workload
  regressions outside the approved noise guard.
- [ ] Record a separate consumer contribution for Env's CLI/schematic tools;
  keep its measured zero-runtime browser import as a distinct result.

## P2 — systematic quality coverage

- [ ] Run the automated WCAG 2.2 AA checks on every public interactive
  presentation and supported theme/direction. Keep manual AT findings separate.
- [ ] Add lifecycle/resource budgets for repeated open-close, replace,
  navigate-away, injector-destroy, and SSR request-destroy cycles.
- [ ] Extend cross-library consumer coverage for Select, Datepicker, Modal,
  Toast, Table, Theme, and i18n composition without adding runtime dependencies.
- [ ] Add exact supported peer-version matrix and schematics/platform matrix
  to CI. Keep unverified OS/platform claims out of package documentation.
- [ ] Add maintenance metrics for public API/declaration diffs, dependency
  churn, and regression-fix lead time; use them for review, not as a proxy for
  code quality.

## P3 — fair ecosystem comparisons

- [ ] Select named Angular competitors and matched workflows for Select,
  Table, Datepicker, Toast, and Theme.
- [ ] Pin package versions, feature parity, test data, styles, viewport,
  browser and toolchain; publish raw results and setup costs.
- [ ] Make no performance, accessibility, bundle, or DX superiority claim
  unless the comparison is reproducible and equivalent.

## Deferred acceptance and exceptions

- [ ] Complete physical iOS Safari/VoiceOver, Android Chrome/TalkBack, and
  desktop NVDA walkthroughs before stable support claims.
- [ ] Revisit the strict Table Angular hydration-retention regression when the
  upstream `segmentHeads` behavior changes; retain native HTML reproduction.
- [ ] Verify Windows and Env interactive-prompt behavior before broad Env
  platform/UX support is claimed.
