# Env workspace discovery contract

Status: APPROVED — parsing, inventory, selection and configuration resolution.
Target: 2.0.0-alpha.2.
Owner: Env.
Baseline: 9d80f30af978c9757b9e1a445bc3515c8d3b1c44.

See [Env requirements](README.md),
[architecture design](architecture-design.md),
and [package contract](package-contract.md).

## Scope

This contract establishes the first workspace discovery
implementation slice: E02.4A.

Discovery inventories an Angular JSONC workspace without
executing consumer code or modifying consumer files.

Discovery does not authorize environment mutations.

Application selection, filesystem path eligibility,
effective configuration resolution, render-mode analysis,
and collision analysis require their respective contracts.

## Historical evidence

Historical baseline:

    0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

Relevant implementation:

    projects/env/schematics/analysis/workspace-discovery.ts

Preserve application identification, builder metadata,
workspace parse diagnostics, bounded project discovery,
and cross-project build inventory.

Replace the historical single-application restriction
with independent inventory and selection responsibilities.

Remove direct DevKit Core and RxJS dependencies from
the pure parsing implementation.

## Internal ownership

The initial implementation belongs to:

    projects/env/schematics/workspace/

The parser owns JSONC syntax, duplicate-key detection,
resource limits, admitted workspace structure, and
normalized inventory representation.

It does not own filesystem access, source analysis,
configuration mutations, or application selection.

The implementation uses pure functions rather than
stateful services or controllers.

## Internal symbol contracts

Proposed internal types:

- WorkspaceDocument
- WorkspaceProject
- WorkspaceTarget
- WorkspaceDiagnostic
- WorkspaceParseResult

Proposed internal operation:

    parseWorkspaceDocument(input: Uint8Array): WorkspaceParseResult

This operation is synchronous and read-only.

The supplied byte array must not be modified.

The result is a discriminated union:

- ok: true — validated document and diagnostics.
- ok: false — diagnostics without a usable document.

A successful parse does not imply mutation eligibility.

No symbols introduced by this contract are exported
through the public package entry point.

## Resource limits

Initial fixed implementation limits:

- Workspace input: 4194304 bytes.
- JSON container nesting: 64 levels.
- Project entries: 256.
- Returned diagnostics: 100 entries.

Check byte size before decoding.

Bound nesting before invoking recursive AST processing.

Use bounded traversal and deterministic diagnostic ordering.

If a resource limit is exceeded, return a blocking
diagnostic rather than a partially usable workspace.

Diagnostic truncation must be explicit and remain
within the diagnostic count limit.

These limits are Env safety policies, not Angular
framework limits or measured performance budgets.

## Text decoding and JSONC syntax

Accept valid UTF-8 workspace documents.

Support an optional UTF-8 BOM and retain original
byte evidence for downstream ownership.

Reject malformed UTF-8 rather than silently substituting
invalid byte sequences.

Support JSONC comments and trailing commas.

Reject syntax errors even if the parser produces
a recoverable object.

Reject duplicate object keys at every nesting level,
including equivalent decoded property names.

Do not evaluate JavaScript, TypeScript, expressions,
or consumer imports.

## Workspace structure

Require a top-level JSON object.

Require workspace version 1.

Require a projects object.

An empty projects object is a valid inventory.

Require each project entry to be an object with:

- projectType: application or library.
- root: string.
- sourceRoot: string when present.

An empty root string is valid workspace metadata.

Do not infer a missing sourceRoot in this slice.

Preserve the distinction between missing fields,
empty fields, and malformed fields.

Accept architect or targets as the target container.

Reject a project containing both containers.

Preserve projects without build or serve targets.

When a target container exists, require an object.

Each declared target must be an object with a
nonempty builder string.

When present:

- options must be an object.
- configurations must be an object of option objects.
- defaultConfiguration must be a nonempty string.

Preserve unknown extension fields in the original
document and do not reinterpret them.

Validate the admitted structure without pretending
to validate every installed builder option.

Do not reject an otherwise valid workspace merely
because an application uses an unsupported builder.

Builder mutation eligibility is a separate operation.

## Inventory

Inventory all declared applications and libraries.

Retain project identity, project type, root,
sourceRoot, target container identity, and target
metadata required by downstream discovery.

Retain named configurations and their declared options.

Do not perform deep or shallow configuration merging
in the parser.

Preserve source document ordering for future edits.

Use deterministic code-unit ordering where a
normalized inventory order is required.

Do not expose mutable references to parser-owned
state as a consumer customization contract.

Use maps or own-property-safe access for untrusted
JSON keys.

Never treat inherited object properties as declared
projects, configurations, or options.

## Diagnostics

Diagnostics must distinguish invalid input,
resource-limit violations, and structural ambiguity.

Use stable diagnostic codes and meaningful messages.

Suggested initial codes:

- ENV_WORKSPACE_ENCODING_INVALID
- ENV_WORKSPACE_RESOURCE_LIMIT
- ENV_WORKSPACE_JSONC_INVALID
- ENV_WORKSPACE_DUPLICATE_KEY
- ENV_WORKSPACE_STRUCTURE_INVALID
- ENV_WORKSPACE_TARGET_CONTAINER_AMBIGUOUS
- ENV_WORKSPACE_DIAGNOSTICS_TRUNCATED

Diagnostics may include source offsets and
one-based line and column positions.

Do not include raw source snippets, environment
values, credentials, or absolute host paths.

Do not use arbitrary consumer property values as
diagnostic message templates.

Malformed input must not cause an unhandled parser
exception at the document boundary.

Unexpected implementation defects must not be
silently swallowed.

## Compilation boundaries

Use a dedicated CommonJS package boundary for
installation-time TypeScript.

Use the approved NodeNext compilation strategy.

Preserve strict compiler options and ESLint coverage.

Generated JavaScript must remain outside authored
source directories.

Do not advertise an Angular schematic collection
until executable commands exist.

The existing type-only package artifact must remain
unchanged in its public contract.

## Acceptance preparation

Prepare cases covering:

- Valid single-application workspace.
- Valid multi-application workspace.
- Library-only workspace.
- Empty project inventory.
- Comments and trailing commas.
- UTF-8 BOM and malformed UTF-8.
- Malformed JSONC.
- Duplicate top-level and nested object keys.
- Equivalent escaped duplicate keys.
- Invalid workspace version.
- Invalid project structures.
- Missing and empty source roots.
- Empty project root.
- Architect and targets containers.
- Both target containers present.
- Malformed options and configurations.
- Missing build and serve targets.
- Unsupported builders retained in inventory.
- Prototype-sensitive and inherited property cases.
- Resource-limit boundaries.
- Deterministic diagnostic ordering.
- Diagnostic privacy.
- Unchanged input bytes.
- Absence of filesystem mutations.
- Unchanged public package artifact.

Map acceptance cases to ENV-SETUP-001,
ENV-SAFE-001, ENV-SAFE-003, and ENV-PERF-001.

Prepare behavioral tests during Build.
Execute the approved unified verification campaign
during Test.

No new public APIs or release authorization are
established by this document.

## Selection and configuration resolution

Application selection is independent from document parsing.

    selectApplications(document, selection)

Omitted selection infers exactly one application.
Explicit selection preserves the supplied order.

Reject empty, duplicate, unknown, or library selections.
Never select the first project implicitly.

CLI string normalization and mutual exclusion between
project and projects remain adapter responsibilities.

    resolveTargetConfiguration(target, configurationNames)

An omitted stack uses the declared defaultConfiguration.
An explicit empty stack returns base options only.
Configuration names are resolved exactly as declared.

Apply named configurations from left to right using
shallow replacement of top-level option values.

Reject unknown or empty configuration names.
Repeated configuration names retain their ordered meaning.

Do not infer builder defaults or command-line overrides.

The parser returns the first blocking diagnostic in
deterministic traversal order. It does not aggregate
or silently truncate additional diagnostics.

Retain original decoded text, including any UTF-8 BOM,
and a SHA-256 fingerprint of the supplied raw bytes.
These are private planning inputs, not report content.

Filesystem containment, symlink validation, render-mode
eligibility and collision analysis remain separate.

## Path and mutation eligibility

Canonical paths use workspace-relative forward-slash
segments. Reject absolute paths, drive paths, UNC paths,
dot segments, traversal, control characters, reserved
Windows names, ambiguous trailing characters and
noncanonical Unicode forms.

An empty project root is permitted as metadata.
An empty source root or output destination does not
establish mutation eligibility.

Filesystem inspection is separate from lexical validation.
Existing case aliases and ambiguous case matches block
access. Reads may follow verified in-workspace symlinks.
Writes must not traverse symbolic links or existing
multiply linked files.

Missing write destinations are permitted only when
their existing ancestors pass inspection.

Filesystem checks assume a trusted workspace without
concurrent external changes.

## Build eligibility and conflicts

Admit @angular/build:application for initial mutations.

Reject selected configurations containing server, SSR,
prerender, app-shell or output-mode activation until
dedicated support is verified.

Inventory default and named configuration variants.
Resolve declared outputPath strings and object base paths.

Conservatively compare output base directories across
applications, including ancestor and case-folded aliases.
Do not change outputPath.

Unresolved output evidence blocks mutation eligibility.

Require explicit nonempty source roots for application
conflict analysis. Reject overlapping source roots
involving a selected application.

This discovery slice does not yet validate individual
environment file mappings or plan write destinations.
Those obligations remain with planning and execution.

The composed discovery operation is read-only and
returns either eligible selected applications and
their workspace inventory or a blocking diagnostic.

No public runtime symbols are introduced.
