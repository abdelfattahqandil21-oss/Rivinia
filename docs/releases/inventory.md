# Release Inventory

## Approved alpha.2 members

- @rivinia/core
- @rivinia/datepicker
- @rivinia/env
- @rivinia/http
- @rivinia/i18n
- @rivinia/modal
- @rivinia/select
- @rivinia/table
- @rivinia/theme
- @rivinia/toast

This ten-package inventory is approved for alpha.2 preparation. It is not
publication approval.

Forms and Menu are excluded from this release. Popup is not a member of the
rebuilt release.

## Machine-readable release contract

The release manifest explicitly identifies approved membership, target
versions and dependency contracts.

Release tooling must not hardcode a package count.

Discover package metadata from the workspace and compare
it with the approved release manifest.

Reject unexpected public packages and missing members.

Derive build and publication order from the approved
dependency graph.

Secondary entry points are not independent npm packages.
Private fixture applications are not release members.
