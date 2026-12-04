# @rivinia/env

Typed application environments and safe Angular workspace setup.

Target: 2.0.0-alpha.2.

## Alpha support scope

Linux with Node 24.21.0 and Angular CLI 22.3.0 is the verified platform
scope for this alpha. Windows and macOS have not been verified; this release
makes no support claim for them. The explicit flags and mapping-file workflow
are the verified setup path. Interactive prompt behavior is present in the
installed schematic but is not part of alpha acceptance and has not been
verified end to end.

This is an alpha package, not a stable production-readiness claim.

## Public API

    import type { BaseEnvironment } from '@rivinia/env';

    interface Environment extends BaseEnvironment {
      readonly apiUrl: string;
    }

Applications own their configuration and additional properties.

Angular browser environment values are public after compilation.
Do not store secrets in environment files.

## Commands

- ng add @rivinia/env
- ng generate @rivinia/env:inspect
- ng generate @rivinia/env:plan
- ng generate @rivinia/env:validate-plan
- ng generate @rivinia/env:apply
- ng generate @rivinia/env:revert

Select multiple applications explicitly using projects.
For a first installation, Angular CLI does not yet know the package schema.
Use a single scalar `--environment-list=development,production` and, when
needed, `--project-list=admin,portal` with `ng add` (or use the explicit
mapping file). Do not repeat these scalar flags. Array flags and the
multi-select prompt remain available on installed schematics; repeated
array flags are not supported on a fresh `ng add`.

### Byte-preserving formatter boundary

Angular CLI can format changed files after the schematic transaction.
Env does not rewrite formatter settings, execute formatter configuration,
relax receipt hashes, or silently overwrite an externally changed file.
In a workspace with Prettier installed, add explicit root-relative rules
for each planned mutation path to `.prettierignore` before applying or
performing one-shot setup. For example, for a conventional root application:

```text
/angular.json
/src/environments/environment.ts
/src/environments/environment.development.ts
```

Use the actual plan paths (including any additional environments), with
literal root-anchored rules after any negations. Keep the workspace rule
until all owned reversals are complete. This is a conservative prerequisite
for exact-byte apply/revert, not a global formatter disable. Env rejects
unprotected paths before writing. Oxfmt workspaces remain unsupported
for these byte-owned mutations until its integration is verified. A
receipt from an earlier already-formatted mutation still fails closed.

Reviewed operations require the corresponding SHA-256 digest.

Store plan, mapping and receipt files under .rivinia/env/.

Receipts may contain private workspace configuration.
Keep them out of source control and deployment assets.

Existing environment files are never overwritten.

Advanced environment model reconciliation, mixed-source
scaffolding and SSR mutations are not admitted in this version.

## Build

Use pnpm build:env to assemble the complete package.

Direct ng build env produces the intermediate type-only artifact.

## Architecture

See [Env specifications](../../specs/env/README.md)
and [package contract](../../specs/env/package-contract.md).
