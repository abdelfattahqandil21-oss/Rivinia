# Release Inventory

## Proposed target members

- @rivinia/core
- @rivinia/datepicker
- @rivinia/env
- @rivinia/http
- @rivinia/i18n
- @rivinia/menu
- @rivinia/modal
- @rivinia/select
- @rivinia/table
- @rivinia/theme
- @rivinia/toast

This is a target inventory, not publication approval.

Forms admission remains pending.
Popup is not a member of the rebuilt release.

## Machine-readable release contract

The future release manifest must explicitly identify
approved membership, target versions and dependency contracts.

Release tooling must not hardcode a package count.

Discover package metadata from the workspace and compare
it with the approved release manifest.

Reject unexpected public packages and missing members.

Derive build and publication order from the approved
dependency graph.

Secondary entry points are not independent npm packages.
Private fixture applications are not release members.
