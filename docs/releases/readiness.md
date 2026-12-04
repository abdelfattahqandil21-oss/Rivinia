# Alpha 2.0.0-alpha.2 Readiness

The current readiness matrix is governed by the approved
[alpha acceptance policy](alpha-acceptance-policy.md). `READY_FOR_DEPLOY` here
means ready for the coordinated alpha release only; it is not stable production
readiness and does not authorize publication.

| Library | Alpha readiness | Evidence and scope |
| --- | --- | --- |
| Core | `READY_FOR_DEPLOY` | 210 unit tests, 27 browser tests, 3,000 lifecycle cycles; corrected Core R04 sibling overlay arbitration and geometry contract; 61 targeted geometry/overlay regressions pass. |
| Env | `READY_FOR_DEPLOY` | 63 unit tests and final package build/check pass. Verified platform is Linux with Node 24.21.0 and Angular CLI 22.3.0; Windows and interactive prompts are explicitly deferred. |
| HTTP | `READY_FOR_DEPLOY` | Production build, unit suite, packed strict/AOT/prerender consumer, and three-engine cancellation/resource browser matrix pass. |
| i18n | `READY_FOR_DEPLOY` | Build, tooling/unit suite, packed consumer, SSR/hydration, three-engine browser matrix and scoped Axe pass. |
| Theme | `READY_FOR_DEPLOY` | Build, unit suite, packed consumer, SSR/hydration, three-engine browser matrix and scoped Axe pass. |
| Select | `READY_FOR_DEPLOY` | Build, unit and acceptance suites, 108 diagnostic browser cases; focused Forms/Listbox/remote Chromium subset 12/12 pass, including RTL, keyboard, touch emulation, semantics and axe. |
| Table | `READY_FOR_DEPLOY` | Build, 57 source and 57 packed unit tests, 70 browser passes, accepted operation/rendering budgets and bounded virtual path. The specific approved Angular `segmentHeads` hydration retention remains strictly tested and documented as deferred. |
| Toast | `READY_FOR_DEPLOY` | Build, 15 unit and 42 browser passes; focused Chromium 14/14 and 100-cycle retained-node stress show 0 retired toast nodes. |
| Modal | `READY_FOR_DEPLOY` | Build, 10 unit and 45 integration browser passes; focused Chromium 15/15 and 100-cycle retained-node stress show 0 retired dialog nodes. |
| Datepicker | `READY_FOR_DEPLOY` | 19 focused plus 376 regression unit tests, 54 browser passes, packed strict/AOT/prerender and consumer builds; current Chromium 18/18, hydration 1/1, repeated popup resource cleanup 1/1. |

## Coordinated package preflight

On 2026-12-04, `node tooling/release/publish-alpha.mjs --preflight` passed
for all ten `2.0.0-alpha.2` packages. It verified package metadata and
versions, internal and peer dependency declarations, public exports and
secondary entry points, README/license/changelog contents, packed tarball
contents, and `npm publish --dry-run` with the `next` dist-tag. Release tarballs
and their integrity records are under ignored `dist/release-alpha-2/`.

Registry inspection found `2.0.0-alpha.2` absent for all ten packages. For the
nine already published packages, `latest` remains `1.0.4` and `next` remains
`2.0.0-alpha.1`; Core has no prior registry record. The intended `next` tag
continues that existing alpha channel and does not move `latest`. No package
was published.

## Alpha deferrals and stable readiness

The alpha policy explicitly defers unverified Env Windows support and
interactive prompts, physical-device checks, and manual assistive-technology
acceptance. Mobile emulation and automated accessibility checks are recorded
as such; they are not presented as physical-device or human AT evidence. The
approved Table Angular hydration retention exception is limited to the
reproduced upstream `segmentHeads` case. Optional features and integrations
remain deferred.

Stable production readiness remains open. The ongoing quality program and
prioritized optimization backlog are defined in
[`../quality/README.md`](../quality/README.md) and
[`../quality/backlog.md`](../quality/backlog.md); including broader secondary-entry, lazy-route, tree-shaking and competitor
comparisons beyond the first measured packed consumer entry for each library.
These stable-readiness improvements do not add scope to this alpha.

## Historical checkpoints

Earlier preauthorization readiness snapshots and their then-open gates are
preserved in [Phase 1 verification](phase1-verification-2026-12-04.md). The
owner's later alpha release authorization and explicit deferrals supersede
those `TEST_PREPARED` snapshots for this alpha only. Menu and Forms are not in
the approved ten-package release inventory.
