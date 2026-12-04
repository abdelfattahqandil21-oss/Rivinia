# Alpha.2 npm ownership and trust review

Review date: 2026-12-04. This is a read-only registry review; no package,
permission, trusted-publisher, or dist-tag setting was changed.

## Ownership evidence

| Check | Observed result | Disposition |
| --- | --- | --- |
| `npm whoami --registry=https://registry.npmjs.org/` | `abdelfattahqandil21` | Active npmjs CLI identity identified. |
| `npm org ls rivinia --registry=https://registry.npmjs.org/` | `abdelfattahqandil21 - owner` | The identity is an owner of the `rivinia` npm organization. |
| `npm owner ls @rivinia/<package> --registry=https://registry.npmjs.org/` | The same identity is the sole listed maintainer for Env, HTTP, i18n, Theme, Select, Table, Toast, Modal, and Datepicker. | Existing package ownership aligns with the active identity. |
| Core registry lookup | `@rivinia/core` has no published package or tags. | Core is a first publication. The namespace owner is the active identity. |
| npm registry configuration | Local default is `https://registry.npmmirror.com`. | Release tooling explicitly pins registry reads, dry-runs, and publication to `https://registry.npmjs.org/`. |

## Trusted-publisher evidence and limit

`npm trust list @rivinia/<package> --json --registry=https://registry.npmjs.org/`
returned HTTP 403 for Core and all nine existing packages with the active CLI
credential. The repository has no `.github/workflows` files. Therefore the
current account credentials identify the owner, but this review cannot confirm
whether npm trusted-publisher relationships or account-level 2FA are enabled.
No OIDC workflow or trusted-publisher relationship is claimed or changed.

Before a later publish, the owner must verify account-level 2FA and choose the
publication method. The checked-in command supports a manual npmjs CLI release
using the owner account and any npm OTP challenge. If OIDC publishing is
required, its workflow and npm trusted-publisher relationship need a separate
owner-approved configuration and review. This is an execution gate only; it
does not reopen alpha acceptance. Publication remains unapproved and was not
attempted.
