# Env validation and execution contract

Status: APPROVED — initial guarded Tree execution.
Target: 2.0.0-alpha.2.
Owner: Env.

See [architecture](architecture-design.md),
[discovery](workspace-discovery-contract.md),
and [planning](planning-contract.md).

## Validation

Validate unknown plan and receipt values before using them.

Reject unexpected keys, malformed hashes, unsupported versions,
unsafe paths, excessive resources and invalid choices.

Require explicit reviewed digests.

Reconstruct the complete plan from current input evidence.
Digest validity alone does not authorize operations.

Require exact equality between the supplied and reconstructed
canonical plan.

## Snapshot capture

Inspect filesystem paths before reading their contents.
Require agreement between filesystem bytes and Tree bytes.

Require verified absence for new files.

Source and workspace mutation destinations must not traverse
symbolic links or existing multiply linked files.

Manifest reads may follow verified contained symbolic links.

Revalidate discovery eligibility against the original and
prospective workspace configurations.

This initial implementation assumes a local trusted workspace
without concurrent external filesystem changes.

## Metadata

Initial plan and receipt destinations use explicit JSON paths
under .rivinia/env/ and outside application source roots.

Metadata destinations are create-only.

Receipts contain the reviewed plan and, when necessary,
the exact original workspace configuration text.

Receipts may contain private workspace configuration.
Never log the preimage or store environment source contents.

Receipt digests provide integrity evidence, not authenticity.

## Apply

Reconstruct and validate all changes before branching.

Only create absent environment files and overwrite the
verified workspace document.

Create the receipt within the same private Tree branch.

Return no mutations or receipt for an equivalent no-op.

Verify every staged output fingerprint.

## Revert

Validate the reviewed receipt and its postconditions.

Reconstruct the original input state privately using the
workspace preimage and absent states for created files.

Recompute the original forward plan.

Reverse only operations admitted by the reconstructed plan.

Reject changed files, stale inputs, unsupported operations
or inconsistent receipt evidence.

Restore exact workspace bytes and remove only matching
environment files originally created by the plan.

Retain the receipt for review. Reject replay when the
required post-state no longer exists.

No filesystem transaction or cross-process rollback is
claimed. CLI integration remains a separate boundary.

The CLI can auto-format written paths after Tree execution. In a Prettier
workspace the operator must explicitly protect each owned mutation path
with a literal root-anchored .prettierignore rule after any negations.
Reversal requires protection of the restored workspace document. Env
rejects absent protection before mutation, never changes formatter config,
and does not accept semantic-only equivalence in place of raw-byte hashes.
Oxfmt integration remains unadmitted. This conservative compatibility
boundary is a release candidate pending packed CLI verification and owner review.

Prepare acceptance tests for ENV-SAFE-001 through
ENV-SAFE-004. Execute the unified campaign during Test.

No release readiness or publication is authorized.

## CLI and packaging

The command surface contains ng-add, inspect, plan,
validate-plan, apply and revert.

Project selection supports one project or an explicit
ordered list of projects. The options are mutually exclusive.
Fresh ng add accepts scalar project-list and environment-list flags, each
specified once and normalized to the same ordered list contract. Installed
schematics retain schema-aware array options and existing prompt behavior.

Omitted environment selection defaults to development,
staging and production. The initial conventional template
uses false for development/debug and true for staging/production.

When production is selected, environment.ts is the base
production file. Otherwise the base is non-production.

Custom environments and nonconventional existing mappings
require an explicit mapping JSON document.

Mapping documents contain the validated plan choices.
Reviewed plans bind the normalized choices, not the mapping
document as a separate execution dependency.

Metadata files use .rivinia/env/ and must not overlap
known project source, asset input or output destinations.

A successful reversal creates a create-only reversal marker
beside the original receipt to prevent subsequent replay.

The marker is retained with the receipt. Manual alteration
of local ownership evidence is outside the trust boundary.

The complete package is produced through pnpm build:env.
The native Angular builder produces the type-only root.
A separate strict compilation produces CommonJS schematics.
Explicit package assembly adds the executable collection.

Direct ng build env is an intermediate foundation artifact,
not a complete release package.

No generated JavaScript is committed.

Actual Angular CLI option parsing, consumer installation,
dry-run behavior, platform compatibility and packed runtime
isolation remain mandatory verification obligations.

## Development dependency compatibility

Angular DevKit Schematics 22.3.0 contains an incompatible
optional baseDescriptions declaration under exact optional
property checking.

The version-pinned pnpm declaration patch preserves strict
checking without changing executable dependency code.

Remove the patch after an upstream compatible release and
repeat full declaration and dependency verification.
