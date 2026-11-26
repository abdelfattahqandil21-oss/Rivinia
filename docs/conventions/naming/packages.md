# Package Naming

## CV-NAME-001: Package namespace

Published Rivinia packages use @rivinia/<domain>.

Package and secondary entry-point segments use kebab-case.

Use responsibility-based names rather than release,
implementation, or marketing names.

Preferred: @rivinia/core, @rivinia/select.
Avoid: @rivinia/core-v2, @rivinia/common-utils.

## CV-NAME-002: Entry points

An entry point identifies an independently useful
public capability or integration boundary.

Names such as ui, headless, router, and motion require
a demonstrated contract and packaging justification.

Do not create an entry point for every internal folder.

Enforcement: package metadata and export-map checks.
