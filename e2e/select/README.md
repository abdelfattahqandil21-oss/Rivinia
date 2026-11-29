# Select browser verification

This is an Angular consumer application. It imports the built `dist/core` and
`dist/select` package entry points; it does not import Select source files. This is a
built-dist fixture, not yet a packed-tarball installation test.

## Commands

- `pnpm run e2e:select` — initial inline Listbox, Angular Forms and remote-data browser suite.
- `pnpm run e2e:select:diagnostic` — current floating Select and editable Combobox diagnostics.
- `pnpm run e2e:select:visual` — Chromium screenshots for desktop, narrow RTL and floating states.

## Evidence

- `test-results/select-acceptance.txt` — inline Listbox, Forms and remote-data report.
- `test-results/select-diagnostic.txt` — floating Select and Combobox report.
- `test-results/select-visual.txt` — visual capture run report.
- `test-results/select/` — per-run screenshots, traces, videos and attachments.
- `playwright-report/` — separate HTML report for each run.

Floating Select and Combobox tests are diagnostic only. The Select overlay specification
still has unresolved R02/R04/R05/R06 gates; their passing results must not be used as
release acceptance. The browser fixtures do not verify screen-reader speech.


The `/select-review` route exercises measured chip summaries, fixed-height
virtual rows, tree filtering and selection, and remote panel feedback. To
verify prerendered markup and client hydration:

```sh
pnpm run build:select
pnpm exec ng build select-consumer-e2e --configuration hydration
pnpm exec playwright test --config=e2e/select/playwright.hydration.config.ts
```


The `/overlay-review` fixture exercises native dialog and nested Select
Escape order, menu-like sibling popovers, mouse drag and release, touchscreen
taps, and repeated hide/reopen behavior. Run it on all configured engines with:

```sh
pnpm exec playwright test --config=e2e/select/playwright.diagnostic.config.ts overlay-review
```
