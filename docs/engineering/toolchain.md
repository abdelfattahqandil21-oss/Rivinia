# Toolchain Design

Status: PROPOSED TOOLCHAIN PROFILE

## Required capabilities

- Angular 22 workspace and library packaging.
- Strict TypeScript and Angular compilation.
- pnpm with a pinned package-manager version.
- ESLint with typed and Angular template analysis.
- Prettier and consistent editor configuration.
- Husky for local Git hooks.
- Conventional Commit validation.
- Angular-compatible unit testing.
- Playwright browser verification.
- Accessibility verification.
- Package and production-bundle inspection.

## Dependency selection

Resolve exact compatible versions before installation.

Verify framework peer dependencies and supported
Node.js, TypeScript and package-manager ranges.

Do not blindly install latest versions of all packages.

Preserve a committed lockfile and deterministic CI installs.

Dependency graph analysis may use an approved existing
tool or a tested custom analyzer.

Choose the smallest justified solution.

Do not install external component, headless or
overlay behavior libraries.
