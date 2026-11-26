# @rivinia/env

Typed application environments and safe Angular workspace setup.

Target: 2.0.0-alpha.2.

## Development status

The package provides a type-only public contract and a local
Angular schematic toolchain.

Release acceptance remains pending.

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
