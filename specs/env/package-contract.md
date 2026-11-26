# Env package and tooling contract

Status: APPROVED — package foundation only; implementation and acceptance pending.
Target: 2.0.0-alpha.2.
Owner: Env.
Baseline: d74db915e21dbc1d0105ab04e857e18e2b1da8f7.

See [Env requirements](README.md) and
[architecture design](architecture-design.md).

## Scope

This contract refines the package foundation and tooling
boundaries established during Env E01 and E02.2.

It does not authorize implementation of unresolved
planning, mutation, mapping, or advanced model contracts.

## Research references

- Angular environments:
  https://angular.dev/tools/cli/environments
- Angular workspace configuration:
  https://angular.dev/reference/configs/workspace-config
- Angular schematics:
  https://angular.dev/tools/cli/schematics
- TypeScript module reference:
  https://www.typescriptlang.org/docs/handbook/modules/reference.html
- Node.js package boundaries:
  https://nodejs.org/api/packages.html
- JSONC parser:
  https://github.com/microsoft/node-jsonc-parser

Installed toolchain evidence takes precedence over
assumptions derived from upstream development branches.

## Local technical evidence

Verified on November 26, 2026, using:

- Angular CLI: 22.3.0
- Angular Build: 22.3.0
- Angular DevKit Core: 22.3.0
- Angular DevKit Schematics: 22.3.0
- TypeScript: 6.0.3
- JSONC Parser: 3.3.1
- Node.js: 24.21.0
- pnpm: 12.18.0

Passed technical probes:

- Default configuration resolution.
- Ordered shallow workspace configuration merging.
- Replacement of arrays and object-valued options.
- Isolation of staged mutations in a branched DevKit Tree.
- Strict TypeScript compilation using NodeNext.
- CommonJS loading within an ESM package boundary.
- Repository safety checks.

Observed defect:

JSONC Parser 3.3.1 can reassociate an existing inline
comment with a newly inserted property while still
producing syntactically valid JSONC.

These probes establish technical feasibility only.
No Env implementation acceptance tests have been executed.

## Public package boundary

The package exposes one public entry point:

    @rivinia/env

The proposed public declaration baseline contains:

    export interface BaseEnvironment {
      readonly production: boolean;
      readonly version: string;
    }

The public entry point exports the interface using
an explicit type-only export.

No public runtime JavaScript symbols are admitted.

An empty JavaScript package-format artifact is permitted.
Consumer type-only imports must introduce no runtime
module dependency.

No secondary entry points, Angular providers,
injection tokens, runtime services, or public
schematic implementation imports are admitted.

## Package metadata and dependencies

Use the coordinated package version 2.0.0-alpha.2.

Declare sideEffects as false.

The ng-add save classification is devDependencies.

Proposed setup-time dependency contracts:

- TypeScript: peer, >=6.0.0 <6.1.0.
- Angular DevKit Schematics: peer, ~22.3.0.
- JSONC Parser: direct tooling dependency, 3.3.1.
- Node.js built-ins: native setup infrastructure.

Required setup peers must not be silently installed
by Rivinia schematics.

The exact peer compatibility range remains subject
to package and consumer verification.

No direct dependency on Angular runtime, Rivinia Core,
Theme, i18n, or RxJS is admitted.

Do not add dependencies to satisfy speculative
future functionality.

## Source and compilation boundaries

The public type-only source belongs to:

    projects/env/src/public-api.ts
    projects/env/src/lib/base-environment.ts

Installation-time TypeScript source belongs to:

    projects/env/schematics/

Use a dedicated TypeScript configuration and an
explicit CommonJS package boundary for schematics.

Use NodeNext module and module resolution settings.
Preserve the approved strict compiler and lint rules.

Generated JavaScript must not be emitted alongside
authored TypeScript.

Use explicit package assets and a reproducible build
pipeline. Do not rename generated extensions or rewrite
imports using regular expressions.

Use the existing native Angular library builder.

Do not modify existing packages or weaken repository
governance to accommodate Env.

Create directories only when actual implementation
requires them.

## Workspace configuration semantics

Resolve workspace options using the verified ordered
shallow merge behavior.

Do not concatenate file replacement arrays or recursively
merge object-valued options.

Distinguish workspace configuration resolution from
builder defaults and command-line overrides.

Greenfield environment scaffolding should follow Angular
conventions where compatible with the explicit selection.

Existing environment mappings remain authoritative.
Do not automatically rename or duplicate consumer files.

Exact base environment selection and production flags
remain subject to the mapping contract.

## JSONC editing invariants

JSONC Parser is admitted for syntax parsing,
AST inspection, and candidate edit construction.

Successful parsing alone is insufficient to authorize
a mutation.

Reject malformed JSONC and duplicate property keys.

All edits must be bounded to approved changes.

Preserve unrelated values, ordering, comments,
comment ownership, and original line-ending behavior.

Validate the resulting document and semantic changes
before returning staged mutations.

Reject a candidate edit if preservation cannot be
established.

Do not rewrite the entire workspace document as a
fallback for an unsafe targeted edit.

## Mutation boundary

Discovery and planning remain read-only with respect
to consumer source and configuration files.

Apply and revert require validated inputs and
explicitly admitted operations.

Stage changes in a private DevKit Tree branch and
verify postconditions before returning that branch.

Tree branching is not a filesystem transaction.

Angular CLI installation, package-manager changes,
filesystem commit failures, and concurrent external
changes are outside the demonstrated isolation guarantee.

Do not claim process-level or filesystem-level
atomic rollback.

## Verification obligations

Prepare tests during Build for:

- Exact public type and export baseline.
- Absence of public runtime exports.
- Strict schematic compilation.
- Deterministic generated outputs.
- CommonJS loading from the production package.
- Expected package assets and dependency metadata.
- Rejection of unsupported deep imports.
- Configuration merging semantics.
- JSONC comment preservation and duplicate keys.
- Tree branch isolation.
- Packed consumer runtime isolation.

Run the applicable unified verification campaign
before release readiness is established.

## Remaining design decisions

The following require separate contract completion
before their affected implementations:

- Exact CLI option schemas and real CLI parsing.
- Interactive and noninteractive selection semantics.
- Environment mapping schema and base-file selection.
- Production flags and custom environment semantics.
- Plan schema, canonical serialization, and fingerprints.
- Receipt schema, privacy, destination, and ownership.
- Guarded reversal and replay behavior.
- Advanced environment model capability admission.
- SSR and prerender mutation support boundaries.

Package foundation approval does not implicitly approve
these remaining contracts.

No publication or version change is authorized.
