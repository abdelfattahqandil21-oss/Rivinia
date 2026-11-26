# Env source analysis and planning contract

Status: APPROVED — bounded initial planning implementation.
Target: 2.0.0-alpha.2.
Owner: Env.

See [architecture design](architecture-design.md),
[package contract](package-contract.md), and
[workspace discovery](workspace-discovery-contract.md).

## Source analysis

Analyze TypeScript syntax without evaluating source or imports.
Require an unambiguous exported const environment object.
Recognize explicit literal production flags.
Existing files are not rewritten.

BaseEnvironment remains an optional public type.
Existing files need not declare version.

Reject unsupported spreads, computed properties,
ambiguous declarations and incompatible production flags.

Advanced historical environment-model reconciliation
remains a separate migration obligation.

## Explicit mapping

Each selected application declares its base environment path,
base production flag and named environment mappings.

Each mapping binds an environment name, configuration,
source path and explicit production flag.

The CLI adapter owns conventional defaults and normalization.
Production may use the base environment file directly.

The initial planner supports wholly absent environment files
or compatible existing files. Mixed existing and missing
environment sources require a separately approved compatible
template or copy-source workflow.

Never infer deployment credentials or copy live endpoints.

## Planning

The planner consumes captured file snapshots.
A null snapshot means a verified absent file.
Missing snapshot evidence is an error.

Fingerprint every consulted input.
Bind normalized choices and operation hashes to a versioned
canonical plan digest.

Return generated content separately as private execution data.
Do not include source contents in the serialized plan.

New files use a minimal literal environment object.
Version comes from the application manifest, workspace
manifest, or 0.0.0, serialized safely.

Preserve existing replacement entries.
Reject conflicting replacements.

Insert JSONC members only into verified containers.
Preserve existing text outside the insertion.
Reject ambiguous trailing comments rather than move them.

Reparse candidate workspace documents and verify the
requested replacement postconditions.

No workspace, source or receipt writes occur during planning.

Filesystem discovery, snapshot capture, unknown plan validation,
freshness, reconstruction, receipt ownership and guarded
execution remain mandatory at the adapter/executor boundary.

## Initial boundaries

Explicit selected configuration mappings are required.
Unverified composite default configurations are rejected.

New configuration creation is limited to greenfield
environment scaffolding.

The first implementation does not introduce serve mappings,
advanced source reconciliation, or SSR mutation support.

These cases remain pending rather than implicitly supported.

Prepare acceptance evidence for ENV-SETUP-002, ENV-SAFE-001,
ENV-SAFE-002, ENV-SAFE-003 and ENV-SAFE-004.

No release readiness or publication is authorized.
