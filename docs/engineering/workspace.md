# Workspace Design

## Target layout

    projects/<library>/
    specs/<library>/
    unit-tests/<library>/
    e2e/
    tooling/
    docs/
    .github/workflows/

Package source, manifests and public entry points
belong to projects/<library>/.

Design authority belongs to specs/<library>/.

Engineering automation belongs to tooling/.

## Package layout

A publishable package owns its source, packaging metadata,
README, CHANGELOG, license and applicable secondary entries.

Package-owned guides may live in projects/<library>/docs/.

Do not introduce a secondary entry point solely because
an internal responsibility has a dedicated folder.

Root configuration files are limited to actual
workspace and toolchain requirements.
