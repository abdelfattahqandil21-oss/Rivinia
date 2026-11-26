# Env V2 architecture design (E01)

Status: proposed design for owner review; implementation and acceptance pending.
Target: 2.0.0-alpha.2.
Current baseline: 39ec1310c27d30cd4ebcdc12be0254a002095892.
Historical baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78.
Snapshot SHA-256: 97b613250dbf0b6ae2220d1c1db85d77eade3d0e89c3850a4d74e70c3f1d1177.

## Evidence and scope

The snapshot contains 91 historical and 47 current files. Historical inventory:
37 TypeScript, 32 CJS, 15 JSON, 6 Markdown, 1 MJS files. The 32 CJS files
are emitted schematic artifacts, not independent authored implementations.
There are 21 authored analysis modules, six historical schematic entries,
and three historical test files (19 literal it/test declarations by lexical
count, not an executed test total). No revert entry exists in the collection.
Do not modify the reference archive. Its AGENTS instructions protect
historical schematic source; rebuilding in the active workspace does not
authorize modifying the archive. Previous package tarball and real consumer
behavior are not established by this snapshot.

Env owns build-time Angular environment setup, inspection, reviewed mutation,
and conservative reversal. It does not own HTTP transport, runtime injection,
secrets, deployment policy, environment-specific business semantics, or
server configuration. Keep BaseEnvironment (production:boolean, version:string)
as a type-only optional consumer contract. No required apiUrl or version update
service, no runtime JavaScript API, no Core/Theme/i18n dependency.

## Historical findings

- `schematics/ng-add.ts`: scaffold uses JSON.parse, rewrites angular.json using
  JSON.stringify, falls back to the first project without checking projectType,
  creates architect/build when missing, replaces an existing matching
  fileReplacement and removes duplicates, and writes outputPath and .gitignore
  even though effective inherited output settings may exist. It interpolates
  arbitrary nonempty package.json version strings into quoted TypeScript.
  The reviewed workflow in the same file uses a different safety policy.
- `analysis/workspace-discovery.ts`: explicit single application selection,
  builder diagnostics, source root checks, JSONC diagnostics and workspace
  project limit are reusable concepts. It uses devkit workspace host and RxJS;
  the replacement design may use JSONC directly for the admitted JSON workspace.
- `analysis/environment-plan-apply.ts`: branch before mutations, verify input
  hashes, preserve source bytes on copy, verify resulting replacement arrays.
  Preserve these invariants. Do not retain unchecked assertions as a shortcut
  around strict TS or untrusted plan validation.
- `analysis/environment-plan-utils.ts`: canonical fingerprints, absent sentinel,
  stable serialization and review decisions exist. Historical localeCompare
  sorting is not a portable canonicalization guarantee. Use deterministic
  code-unit ordering and explicit format version; hash raw bytes, not decoded
  or normalized source. No old plan compatibility implied.
- `reviewed-apply.ts`: path and symlink guards, explicit decision flags,
  output collision checks and render-mode rejection. Validate the complete
  unknown plan before reading nested fields, verify safe paths before any
  input read; reject both ambiguous target containers and duplicate JSON keys.
- `validate-plan.ts`: validates review integrity, not the whole current workspace
  eligibility. Distinguish structural/digest validation from freshness; the
  new validation command checks both.
- `environment-model` has a separate proposal/preview approval workflow,
  limited type reconciliation and proof. It is not a trivial scaffold.
  Preserve as a separately mapped regression obligation; no claim of admission
  or parity until the model workflow is implemented and verified.
- Historical scaffold aliases, generated API URL examples, and fixed global
  output directories are not canonical V2 defaults. Migration docs must explain
  these changes. No automatic destructive V1 migration.

## Proposed public contract

Angular CLI is the command surface; no separate binary or browser service is
needed. Use one implementation engine for all adapters. These command names
are the proposed alpha.2 contract, not claims of implemented commands.

| Command | Semantics |
| --- | --- |
| `ng add @rivinia/env` | Discover/select, plan missing scaffold, apply only safe compatible operations in the same invocation. |
| `ng g @rivinia/env:inspect` | Read-only project, build/serve, source and conflict inventory; no plan or source file writes. |
| `ng g @rivinia/env:plan` | Create a new local plan artifact, with explicit selected applications and mappings; never modify consumer source/config. |
| `ng g @rivinia/env:validate-plan` | Validate schema, reviewed digest, current inputs and recomputed operations; no writes. |
| `ng g @rivinia/env:apply` | Apply a fresh reviewed plan with digest and explicit receipt destination. |
| `ng g @rivinia/env:revert` | Review and reverse one receipt with matching digest and exact postconditions. |

`propose` becomes `plan`; old proposal-file workflows map to explicit plan
inputs, not implicit aliases. Historical `environment-model` remains a
separate advanced migration obligation; do not advertise it before admission.

Project choice: `--projects=admin,portal` (or array via schematic prompt);
`--project=admin` for one application, mutually exclusive. A single existing
application can be inferred. Multiple applications require explicit choices,
never first-project fallback. No implicit all. CLI interactive multi-select
is a candidate; if dynamic prompting cannot reliably enumerate project names,
require flags and report valid names. Noninteractive default is the standard
development/staging/production set only when environments were omitted.
An explicitly empty selection is rejected, not expanded to all. Debug and
custom names opt-in. Accept lowercase ASCII slug names (letters first,
letters/digits/hyphens, bounded length), reject reserved/prototype-sensitive
names, path separators, case collisions and duplicate entries. Custom names
are configuration names, not a signal to invent deployment values.

## Environment mapping

Conventional greenfield candidate: `<sourceRoot>/environments/environment.ts`
as the common import target, plus `environment.<name>.ts` for selected
configurations; optional `environment.model.ts` only for a new scaffold.
Canonical long names: development, staging, production, debug and valid
custom names. Do not rename or duplicate legacy keys automatically. Explicit
mapping supports existing noncanonical paths and config names after review.
No invented credentials or live API URLs. A new scaffold may include typed
public placeholders and a literal version from the selected app manifest
(or workspace fallback, then 0.0.0), serialized safely. Production flag
must be explicit for new production-like targets; for a custom environment
do not infer semantics from its name. Never copy development endpoint or
values to a production target as an automatic migration. Existing source
files are never rewritten; missing files in existing projects require
explicit compatible template or copy source approval. Report unresolved
model/import shape, missing selected files, conflicting replacements and
unmapped defaults; do not infer correctness from matching filenames.

Support `architect` or `targets`, reject both for one project. Initial
mutation target is `@angular/build:application` on Angular 22.3; other
builders (including the historical devkit application builder) require
separate fixture evidence. Inspect may report unsupported builders.
SSR/SSG/prerender mutation stays fail-closed pending explicit verification.
Read effective options and ordered configuration stacks; arrays replace,
not concatenate, when later configurations define them. Preserve unrelated
replacements/options, order, comments, whitespace, and original line endings.
If a missing configuration must be added, require an explicit or documented
greenfield template policy; do not silently copy a production config for debug.
Existing serve mappings are preserved; new serve mappings may be planned
only for a recognized dev-server and explicit build target, never change
defaultConfiguration. No implicit outputPath or .gitignore modifications;
diagnose existing effective output collisions, including other apps.
Multi-app plan is all-or-nothing at the Tree level: shared files, overlapping
source roots, path/case aliases and conflicting writes block the whole plan.

## Internal architecture

- Discovery and workspace model: strict JSONC schema checks, application
  discovery, normalized paths, effective configurations, render-mode and
  collision analysis.
- Source analysis: TypeScript compiler AST without executing source/imports,
  bounded resources and explicit unsupported diagnostics. Preserve imports
  and values verbatim; syntax inspection is not full type checking. Existing
  advanced symbol/spread/type analysis must be mapped separately.
- Planner: pure read-only function over captured input snapshots and explicit
  choices; deterministic diagnostics and operations. No writes in discovery.
- Executor: validate unknown plan, approval and current inputs, reconstruct
  allowed edits from choices, compare plan, stage branch, check postconditions.
- Schematic adapters: selection/prompt, logging and safe Tree IO; share planner.
- Receipt/reversal: record only actual changes, check all before reversing.
- Package tooling: authored source and deterministic generated CJS outputs
  separate; native Angular library builder, explicit assets and package check.

Keep schematic implementation strict and typed. Use existing TS and JSONC
dependencies; devkit schematics is an installation-time peer. Prefer a
JSONC reader without direct devkit core or RxJS dependency if practical.
Treat TypeScript/JSONC and any necessary devkit peers as setup-only;
resolve package dependencies explicitly, optional peers only with documented
prerequisites. No production runtime import of tooling. `ng-add.save`
should be devDependencies; a type-only import is erased. No global installs
or network requests by the schematic beyond Angular CLI's own package install.

## Plans and safety invariants

Version plan schema, tool version and deterministic digest. Fingerprint raw
bytes or explicit absent state for angular.json, consulted manifests and
all read/write inputs (including missing destinations). Bind selected app,
source and target paths, configuration stacks, normalized choices, operations
and required approvals. Canonical serialization excludes only integrity
digest itself and uses stable code-unit key order. No values, source snippets,
credentials or absolute host paths in reports. Hashes are integrity evidence,
not authorization or authenticity. Never execute source, dynamically load
consumer configs, evaluate expressions, or use plan content as commands.
Check shape, allowed keys/operation types, bounds, digest and approval,
workspace selection, input hashes and reconstructed plan before staging.
Reject malformed, stale, blocked, tampered, unsupported or out-of-scope plans.
`--force` must not bypass checks. Path policy: workspace-relative canonical
paths; reject absolute/drive/UNC/traversal/control characters, reserved
segments, case aliases and unsafe symlink ancestors. Read-only in-workspace
dependency links may be admitted only with verified realpath containment;
write targets must not traverse symlinks. No external writes. Use trusted
local workspace; cannot guarantee protection against concurrent filesystem
changes by another process. Angular Tree branching is not a filesystem
transaction; CLI commit/installation failure and concurrent modification
are separate limitations. Do not claim rollback across processes.

Plan output and receipt paths must be explicit, distinct, safe, absent and
outside consumer source targets. Apply is create-only for environment files,
targeted edits for workspace configuration, no delete/rename/overwrite of
existing environment files. Equivalent existing state is no-op, not a new
ownership claim. A newly applied reviewed plan may become stale on replay;
fresh equivalent planning must yield zero mutations. A no-op does not need
a receipt. For one-shot setup, define the receipt path before any mutation
(e.g. explicit option or deterministic absent local metadata path); do not
replace existing receipts silently.

Revert: explicit receipt and reviewed digest; verify all affected post-state
hashes and safe paths; recompute/check admissible inverse operations and
stage a private branch. Only delete files created by that application when
their exact bytes still match, only reverse owned workspace changes when
postimage matches exactly. Existing source files are never deleted.
For exact byte restoration use a local inverse edit/preimage representation
for angular.json, including its original byte hash. The receipt can contain
workspace configuration text: treat it as private, never log it or include
it in browser assets; document user responsibility to review and store it
outside version control. Never store environment file contents. Refuse
reversal if unrelated angular.json edits have occurred, rather than trying
to merge; verify restored preimage hash. No arbitrary delete/write operations
from untrusted receipt, bind each inverse to an allowed forward operation
and explicit local review. Receipt digest is not a signature. No claim
of atomic disk recovery. Revert replay should refuse or be demonstrably
no-op, never remove a subsequent owner's files.

## Build and test plan

E02: workspace discovery, source analysis and deterministic planner; package
type-only root, strict source/build boundary; preserve advanced behavior
where admitted and document unsupported cases. E03: safe Tree apply/revert,
CLI schema adapters and packaging. E04: final architecture audit, migration
and individual historical case mapping; prepare real consumer fixtures.
Run compilation and static gates per slice; behavioral tests are prepared
for the unified campaign unless explicit approval to run them earlier.
No publish, push, merge or automatic commit.

| Requirement | Acceptance evidence to prepare |
| --- | --- |
| ENV-SETUP-001 | Single app, multiple explicit apps, library-only, unknown project, overlapping roots, targets/architect ambiguity. |
| ENV-SETUP-002 | Omitted vs empty, interactive/noninteractive choices, custom and debug, invalid slugs and legacy mapping. |
| ENV-SAFE-001 | Existing bytes preserved, safe serialization, no automatic copied endpoint, JSONC comments and line endings. |
| ENV-SAFE-002 | Fresh plan after apply yields no changes; repeated setup, no duplicate replacements, no ownership of preexisting files. |
| ENV-SAFE-003 | Conflict before mutation, effective stack and output paths, duplicate keys, malformed input, symlinks and multi-app rejection. |
| ENV-SAFE-004 | Digest/schema/tamper, changed/deleted/new inputs, recompute, exact postconditions, guarded reversal. |
| ENV-PERF-001 | Packed package, CLI dry run and real install, zero runtime root, generated consumer output and dependency audit. |

## Historical migration inventory (file level)

ADAPT means preserve the relevant mechanism while meeting the new contract;
REWRITE means replace with a new implementation satisfying mapped cases;
DEFER means no claim of feature parity. Generated files are regenerated, not
copied as a second source of truth. This is not individual test migration.

- `analysis/analysis-diagnostics.ts` — ADAPT safety/analysis mechanisms.
- `analysis/analysis-model.ts` — ADAPT safety/analysis mechanisms.
- `analysis/environment-analysis.ts` — ADAPT safety/analysis mechanisms.
- `analysis/environment-model-emitter.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/environment-model-plan-v4-apply.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/environment-model-plan-v4-validator.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/environment-model-plan-v4.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/environment-model-proof.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/environment-model.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/environment-object-analysis.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/environment-plan-apply.ts` — ADAPT safety/analysis mechanisms.
- `analysis/environment-plan-model.ts` — REWRITE with mapped historical cases.
- `analysis/environment-plan-utils.ts` — REWRITE with mapped historical cases.
- `analysis/environment-plan-validator.ts` — REWRITE with mapped historical cases.
- `analysis/environment-plan.ts` — REWRITE with mapped historical cases.
- `analysis/output-paths.ts` — ADAPT safety/analysis mechanisms.
- `analysis/render-mode.ts` — ADAPT safety/analysis mechanisms.
- `analysis/type-reconciliation.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/typescript-project-program.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/typescript-type-description.ts` — DEFER / ADAPT after advanced model admission.
- `analysis/workspace-discovery.ts` — REWRITE with mapped historical cases.


Historical `ng-add.ts`, `reviewed-apply.ts`, `mutation-proposal.ts`,
`inspect-workspace.ts`, `inspect.ts`, `propose.ts`, `apply.ts`, `validate-plan.ts`
and `tree-workspace-host.ts`: REWRITE as common engine and adapters; preserve
explicit review, diagnostics, source copy and branch checks. `environment-model.ts`
and `environment-model-proposal.ts`: DEFER advanced workflow admission; map
preview digest, supported shapes, and no overwrite. Collection and all six
schemas: REWRITE; generated CJS: regenerate. Old build-schematics script and
ng-package.json: REWRITE for native builder and deterministic outputs.
Historical three test files: ADAPT contract checks and REWRITE scaffold
assumptions, retain safe-read versus unsafe-write symlink cases. Historical
docs: ADAPT; remove stale version and misleading rerun/update guidance.

Remaining open: exact implementation options/schema, advanced model
admission (not silently dropped), real Angular 22.3 CLI prompt/installation,
portable path behavior on Windows and Linux, packed consumer, recovery,
individual test mapping, SSR/SSG support boundary. None verified by E01.
