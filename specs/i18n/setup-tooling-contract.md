# Setup tooling contract (I06)

Status: implementation candidate; runtime and packed consumer verification pending.

The CLI and schematic are Node-only package assets, not runtime imports.
The CLI supports init (interactive or flags), key generation, check and parity.
Key enumeration uses the same validation and root literal-before-nested lookup
as the runtime, including finite numeric and boolean leaves. Parity compares
both missing and extra parameters using the actual runtime ICU AST in all
branches. Unsupported raw constructs have no recognized arguments; parity
is not a general ICU syntax validator. Generated declarations use JSON-escaped
string literals. Generation does not overwrite a hand-written declaration.
Init preserves dictionaries; explicit force may replace a hand-written module.
Filesystem paths are caller-owned; do not run against untrusted symlinks.

The setup schematic uses TypeScript syntax analysis, not textual insertion into
arbitrary providers arrays. Supports a conventional standalone app.config.ts
with a literal providers array and standard public asset mapping. In multi-app
workspaces, require explicit project unless a valid default exists. Reject
unsupported layouts before mutation. Existing root i18n import causes a safe
no-op; custom provider wiring and nonstandard asset mappings are manual cases.
Language multiselect supports known languages and explicit comma-separated tags;
validate unique canonical locales and explicit default. Existing dictionaries
are never overwritten. TypeScript and Angular schematics are optional tooling
peers, not root runtime dependencies. No deprecated setup option aliases.

The tooling engine is a generated package asset derived from the canonical
ICU and dictionary TypeScript sources. It is checked for deterministic drift
by the I06 verification command and never imported by the Angular runtime.
The generated file is admitted only as a packaging input; do not edit it.
When either canonical source changes regenerate the asset with the same
pinned TypeScript and Prettier versions before packaging. Final CI must enforce
this invariant independently.

Prepared tests cover key lookup precedence, parity, invalid input, preservation,
init, multi-app selection, repeated setup and unsupported layouts. Schematic
execution and actual packed installation remain Test-stage obligations.
