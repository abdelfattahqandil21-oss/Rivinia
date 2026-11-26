# Authority and Approvals

## Authority

The repository owner approves architecture,
public contracts, operational changes, and releases.

Current approved decisions take precedence over
historical documentation and inferred conventions.

Conflicting requirements must be resolved before
the affected implementation proceeds.

## Approval boundaries

Explicit owner approval is required for:

- Architecture and package boundary changes.
- Public API additions, removals, and modifications.
- Runtime and development dependency additions.
- Changes to governance and enforcement rules.
- Changes to release group membership.
- Destructive filesystem operations.
- Commits and history-changing Git operations.
- Branch creation, switching, and deletion.
- Pushes, merges, tags, and publishing.
- Changes to GitHub or npm publishing configuration.

Approval for one operation does not authorize
another operation.

## Git policy

- Use the authorized existing repository.
- Work on the approved development branch.
- Preserve historical commits and authorship.
- Use focused Conventional Commits.
- Review staged changes before committing.
- Do not automatically commit, push, or merge.
- Do not rewrite published history.
- Do not bypass configured verification hooks.
- Preserve unrelated and uncommitted work.

The main branch remains the integration target.
The rebuild branch is not a release authorization.

## Contributor recognition

Preserve historical contribution records,
authorship, licensing, and acknowledgments.

Recognition includes code, tests, documentation,
issue reports, reviews, and engineering feedback.

Contributor attribution must not be removed
because an implementation has been replaced.

See [CONTRIBUTORS.md](../../../CONTRIBUTORS.md).
