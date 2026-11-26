# CI and Publishing Design

Status: PROPOSED IMPLEMENTATION PROFILE

## Continuous integration

Preserve the main branch as the integration target.

Provide independent required verification for relevant
pull requests and approved integration commits.

The historical workflow and check names must be reviewed
against actual GitHub protection settings before replacement.

Untrusted contributions must not receive release credentials.

## Publishing

Retain an explicitly authorized manual release workflow.

The historical workflow path is .github/workflows/publish.yml.
The historical publishing environment is npm-production.

Verify actual GitHub and npm trust configuration before
activating or changing the publication workflow.

Core requires separate first-publication and trust review.

## Release preflight

Validate:

- Approved source commit and immutable release identifiers.
- Exact package inventory and versions.
- Internal dependency ranges.
- Required verification results.
- Registry version and dist-tag state.
- Packed artifact contents and integrity.

## Artifact identity

Build and pack once for the approved release.

Test and inspect the exact packed artifacts.

Pass those artifacts into the authorized publication stage.

Do not rebuild different bytes during publication.

## Partial failure

Publishing multiple npm packages is not an atomic transaction.

Preflight all members before publishing any member.

Record successful publications and verify registry integrity.

Resume only when an existing version matches the approved
artifact integrity and release state.

Stop on a conflicting existing version.

Do not force-replace historical versions or tags.

## Approval

Passing CI is not permission to publish.

Owner approval must cover exact versions, package members,
artifacts, tags, registry access and publication operation.
