# Unified Verification Gates

## Gate sequence

| Gate | Evidence |
| --- | --- |
| G01 | Formatting, lint, TypeScript and Angular contracts |
| G02 | Dependency, ownership and public API governance |
| G03 | Production package builds |
| G04 | Unit and schematic verification |
| G05 | Chromium browser verification |
| G06 | Firefox browser verification |
| G07 | WebKit browser verification |
| G08 | Cross-library integration |
| G09 | Accessibility, RTL and responsive behavior |
| G10 | SSR and hydration |
| G11 | Packed consumer installation and public imports |
| G12 | Bundle isolation and duplication analysis |
| G13 | Resource cleanup and scalability |
| G14 | Documentation, migration and release inventory |

These identifiers define verification responsibilities.
Exact CI commands and runner configurations remain tooling work.

Relevant Firefox failures block release.
All other applicable mandatory gates must also pass.

A skipped mandatory gate requires an explicitly approved
exception and evidence that the release contract remains valid.

Record verified artifact, source commit, toolchain,
test discovery, results, limitations and requirement coverage.

Do not report a gate as passed until it has been executed.
