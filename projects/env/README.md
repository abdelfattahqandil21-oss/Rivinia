# @rivinia/env

Typed application environments and Angular workspace setup.

## Development status

Target: 2.0.0-alpha.2.

The package foundation exposes an optional type-only environment
contract.

Workspace discovery, planning, and setup schematics remain
under development.

No schematic commands are available in this implementation slice.

## Public API

    import type { BaseEnvironment } from '@rivinia/env';

    interface Environment extends BaseEnvironment {
      readonly apiUrl: string;
    }

Applications own their environment-specific values and
additional properties.

The package introduces no application runtime JavaScript API.

Angular browser environment values are public after compilation.
Do not store secrets or private credentials in environment files.

## Architecture

See the repository's [Env specifications](../../specs/env/README.md)
and [package contract](../../specs/env/package-contract.md).
