# Rivinia — Angular libraries

**Build your Angular UI one small piece at a time.** Rivinia provides reusable behavior and optional ready-made controls for menus, forms, tables, dates, notifications, localization, and common application setup.

> **V2 release status (source snapshot `0f3c63e`, 2026-11-23):** Eleven packages have source manifest version `2.0.0-alpha.1`. `@rivinia/forms` is a twelfth experimental source project at `0.0.0` with `private: true` and is not in the synchronized release group. **This repository documentation is a V2 candidate; it does not mean V2 is published on npm.** Plain `npm install @rivinia/...` can install V1 until an approved V2 publication.

## Choose a library

| Package | What it helps you do | Workspace | Status in this source |
| --- | --- | --- | --- |
| [`@rivinia/popup`](./projects/popup/README.md) | Position and dismiss floating panels | 2.0.0-alpha.1 | V2 candidate · release gate signed off |
| [`@rivinia/theme`](./projects/theme/README.md) | Share CSS colors, spacing, and theme mode | 2.0.0-alpha.1 | V2 candidate · release gate signed off |
| [`@rivinia/env`](./projects/env/README.md) | Set up Angular environment files once | 2.0.0-alpha.1 | V2 candidate · release gate signed off |
| [`@rivinia/http`](./projects/http/README.md) | Send typed Angular HTTP requests | 2.0.0-alpha.1 | V2 candidate · release gate signed off |
| [`@rivinia/i18n`](./projects/i18n/README.md) | Translate text and manage RTL languages | 2.0.0-alpha.1 | V2 candidate · partial approval only |
| [`@rivinia/select`](./projects/select/README.md) | Search and choose one or more values | 2.0.0-alpha.1 | V2 candidate · baseline verified, sign-off pending |
| [`@rivinia/menu`](./projects/menu/README.md) | Build keyboard-friendly action menus | 2.0.0-alpha.1 | V2 candidate · sign-off pending |
| [`@rivinia/datepicker`](./projects/datepicker/README.md) | Pick dates and times | 2.0.0-alpha.1 | V2 candidate · sign-off pending |
| [`@rivinia/modal`](./projects/modal/README.md) | Open dialogs with optional typed results | 2.0.0-alpha.1 | V2 candidate · sign-off pending |
| [`@rivinia/toast`](./projects/toast/README.md) | Show notifications and actions | 2.0.0-alpha.1 | V2 candidate · sign-off pending |
| [`@rivinia/table`](./projects/table/README.md) | Display and manage data grids | 2.0.0-alpha.1 | V2 candidate · sign-off pending |
| [`@rivinia/forms`](./projects/forms/README.md) | Native-first form inputs and controls | 0.0.0 | **Private experiment, not release-ready** |
## Beginner — use your first Rivinia control

1. Create an Angular 22 application with the Angular CLI.
2. Open the README of the library you need.
3. Follow its **Before you start**, **Install**, and **Beginner** sections.
4. Copy the Angular component example. Add its provider or global CSS only if required.
5. Run your application and verify behavior with keyboard and mouse.

**Example:** Need a simple dropdown? Go to [Select → your first example](projects/select/README.md#beginner--your-first-example). Need only a color system? Start with [Theme](projects/theme/README.md).

## Intermediate — combine libraries

The packages are modular. Use only the features you need:

- The ready-made Select and Menu use `@rivinia/popup` as a runtime dependency.
- `@rivinia/theme` is a shared CSS contract. The component libraries have their own fallbacks.
- `@rivinia/i18n/ui` provides a two-language toggle. `@rivinia/i18n/select` has an optional peer relationship with Select and is pending V2 sign-off.
- `@rivinia/forms` is **not** part of the eleven-member synchronized release group yet.

## Advanced — work with headless APIs

Several libraries separate a core/headless controller from `/ui` components. The entry points are listed in their package READMEs and `src/public-api.ts` files. The main purpose of this separation is to let you supply your own markup without importing an optional ready-made component.

## Deep — development and pre-release verification

**This is a pnpm workspace.** From the repository root, install dependencies and inspect an individual package:

```bash
pnpm install
pnpm exec ng build select
pnpm exec ng test select --watch=false
pnpm run check:docs
pnpm run check:governance
```

For an unpublished V2 consumer, build the required packages, inspect the `dist/<package>` contents, create npm tarballs, and install the tarballs into a **fresh Angular 22 application**. Do not treat the source build, symlinked workspace, or currently published V1 npm version as proof that a V2 consumer install works.

## Release policy

- The `release-groups.json` source presently defines **eleven** synchronized packages under the historical ID `rivinia-1.0`. Group admission of Forms requires a separately approved change, including its private flag, version, peer ranges, packaging, and consumer tests.
- Per-library `READY_FOR_DEPLOY` is **not** permission to publish. Final synchronized release tests and explicit owner approval are still required.
- Review and approve package versions and internal dependency ranges before tagging, merging, or publishing. No version bump is performed by documentation work.
- Read [Release gates](docs/engineering/release-v2/RELEASE-2-CHECKLIST.md), [Readiness tracker](docs/engineering/LIBRARY-READINESS.md), and [Versioning policy](docs/engineering/VERSIONING.md).

## Support and contribution

[Contributing](CONTRIBUTING.md) · [Documentation map](docs/README.md) · [Security policy](SECURITY.md) · [License](LICENSE)
