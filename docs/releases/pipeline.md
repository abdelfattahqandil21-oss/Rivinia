# CI and publishing design

## Continuous integration

Preserve the main branch as the integration target. Provide independent
required verification for relevant pull requests and approved integration
commits. Untrusted contributions must not receive release credentials. The
repository currently has no `.github/workflows` files, so no workflow-based
publishing trust is active in source control.

## Alpha.2 package ownership and trust review

On 2026-12-04, the npmjs identity `abdelfattahqandil21` matched the sole owner
of the `rivinia` npm organization and the sole maintainer of all nine existing
`@rivinia/*` release packages. `@rivinia/core` is not present on npm, so this
would be its first publication under that owner-controlled scope. The package
ownership review is recorded in
[`alpha-2-publication-review.md`](alpha-2-publication-review.md).

The account can be identified with `npm whoami`, but the npm trusted-publisher
inspection endpoint returned HTTP 403 with the current credential for both an
existing package and Core. No local GitHub workflow exists to establish an
OIDC publisher. Do not claim that a trusted publisher is configured. Before
publication, the owner must verify npm account 2FA/publishing credentials and
choose an authorized manual npm CLI release or separately configure and review
an OIDC workflow. No registry trust setting was changed.

## Release preflight and artifact identity

Build all ten packages from a clean committed source tree, then run:

```bash
node tooling/release/publish-alpha.mjs --preflight
```

The script validates the approved package inventory and versions, internal and
peer dependencies, source and built exports, README/license/changelog files,
tarball contents, registry versions and tags, and npm publish dry-runs against
`https://registry.npmjs.org/`. It records the source commit and tree, registry
snapshot, and SHA-256 for each packed tarball under ignored
`dist/release-alpha-2/`. Publication refuses a dirty or changed source tree and
verifies the exact artifact SHA-256 and registry state again.

The publication order is defined by `tooling/release/alpha-2.json`:

1. `@rivinia/core`
2. `@rivinia/env`
3. `@rivinia/http`
4. `@rivinia/i18n`
5. `@rivinia/theme`
6. `@rivinia/select`
7. `@rivinia/table`
8. `@rivinia/toast`
9. `@rivinia/modal`
10. `@rivinia/datepicker`

Core precedes packages that depend on it. The exact unified publishing command,
for a later owner-approved release window, is:

```bash
RIVINIA_FINAL_RELEASE_APPROVED=1 node tooling/release/publish-alpha.mjs --publish
```

The script pins every npm command to the npmjs registry, publishes with
`--tag next --access public`, verifies each published version and tarball
integrity, and asserts that `latest` remains unchanged at `1.0.4` for the nine
existing packages. Core has no previous `latest` tag. This command was not run.

## Partial publication recovery

npm publication across ten packages is not atomic. If the command stops after a
package succeeds or its response is lost:

1. Stop; do not rerun `--publish` and do not manually republish an existing
   version.
2. Inspect the package versions and `next`/`latest` tags on npmjs. Compare the
   published `dist.integrity` with the corresponding SHA-512 integrity of the
   indexed local tarball. Confirm `latest` has not moved.
3. Preserve the original `dist/release-alpha-2/release-index.json` and tarballs.
   Do not rebuild or replace bytes for a partially published release.
4. After the owner confirms the registry state, resume with:

   ```bash
   RIVINIA_FINAL_RELEASE_APPROVED=1 node tooling/release/publish-alpha.mjs --resume
   ```

   `--resume` verifies every already published version against its exact local
   tarball, checks `next` and `latest`, skips only verified completed packages,
   and publishes remaining packages in manifest order. It stops on missing,
   changed, or conflicting integrity/tag state. Escalate any mismatch for
   manual owner review; never force-replace a version or move `latest`.

## Approval

Passing preflight is not permission to publish. Final approval must cover the
exact commit/tree, all ten versions and package names, artifact hashes, the
`next` dist-tag, npmjs registry, account/trust method, and publication command.
No push or tag is part of this release preparation.
