# Alpha release acceptance policy

Approved for Rivinia `2.0.0-alpha.2` preparation on 2026-12-04. This policy
sets alpha release readiness and does not declare stable production readiness.

## Alpha `READY_FOR_DEPLOY`

A package may be marked `READY_FOR_DEPLOY` when its approved alpha contract,
supported-scope defect fixes, applicable automated tests, production build,
package export/content checks, and npm dry-run pass. Reuse existing successful
evidence; rerun only gates affected by implementation or packaging changes.
The ten packages are one coordinated release and must share version
`2.0.0-alpha.2`. Publication remains separately unapproved.

## Approved alpha scope and deferrals

- Fix confirmed Core R04 and any confirmed defect affecting supported alpha
  behavior. Complete the approved public contracts required by existing
  functionality. Do not add optional features or integrations.
- Env's verified platform is Linux with Node 24.21.0 and Angular CLI 22.3.0.
  Windows support and interactive prompt acceptance are deferred. Do not claim
  Windows/macOS or end-to-end prompt verification.
- Physical-device testing and manual assistive-technology acceptance are
  deferred. Automated accessibility, keyboard/focus, semantics, contrast,
  mobile emulation, RTL, and input-method checks remain required where
  applicable; document emulation versus physical-device evidence.
- Preserve the strict Table Angular hydration retention regression and the
  specific approved `segmentHeads` exception. It does not waive other memory
  or lifecycle regressions.
- Accept the measured Table performance policy in
  [`../quality/baselines-alpha-2.md`](../quality/baselines-alpha-2.md):
  headless stage p95 ≤16.7 ms at 10k rows, pagination-only slice p95 ≤1 ms,
  disclose pagination-render measurements without inventing an absolute gate,
  use equivalent-baseline/no-unexplained-regression for full DOM with no public
  row cap, and require viewport-bounded 10k virtual rendering with scroll p95
  ≤50 ms. The proposed 50 ms first-render target is not a requirement.
- Keep optional features, optional integrations, and unverified competitor
  claims deferred.

## Stable production readiness

Stable readiness is a later, stricter status. It requires closure of stable
platform support, physical mobile and assistive-technology acceptance,
isolated consumer bundle/tree-shaking baselines, stable performance and
resource budgets, full applicable SSR/hydration and interoperability review,
and owner review of all remaining mandatory requirements. Alpha deferrals do
not become accepted stable limitations without a separate decision.

## Package state

The approved package set is the ten members in
[`inventory.md`](inventory.md). The npm dist-tag is `next`, continuing the existing alpha.1 prerelease channel
for packages already present in the registry; the release must not move
`latest`. Core has no existing registry package, so the preflight records its
initial registry state explicitly. Build, pack and publish-dry-run evidence may be prepared
locally. The owner authorized local commits on 2026-12-04. Publication, push,
and tag creation remain prohibited until separate final publication approval.
