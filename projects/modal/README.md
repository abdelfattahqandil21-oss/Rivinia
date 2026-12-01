# @rivinia/modal

V2 candidate (`2.0.0-alpha.2`). Install the exact packed candidate for verification, not the registry latest.

Import `RiviniaModalHostComponent` from `@rivinia/modal/ui` and place `<rv-modal-host />` once in the application shell. Inject `RiviniaModal` from `@rivinia/modal`. Open a template or component from a browser user action:

```ts
const ref = modal.openModal<string>(
  { kind: 'template', template: editor },
  { title: 'Edit project', owner: destroyRef },
);
await ref.confirm('Saved');
const result = await ref.result;
```

The typed caller reference owns `confirm(value)`, `cancel(reason?)`, `dismiss(reason?)` and `result`. Template context exposes untyped-value-free cancellation/dismissal operations as `$implicit`, and the `overlayId` signal for explicitly wiring an inner Select's `parentOverlay`. Component inputs are consumer supplied; typed component-result injection is not included in this candidate. Use a caller-held typed reference or consumer callbacks.

There is no dialog queue. Independent roots and explicit `parentId` ownership are distinct. The headless `createModalManager<C>()` rejects admission above 16 entries by default; it has no DOM or template dependency. Guard denial/throw preserves the dialog. Accepted parent close force-retires descendants by default; `prevent-parent-close` denies if descendants remain. Owner/host destruction bypasses guards. Each result resolves once; infrastructure cleanup errors may reject the close request but do not leave an unresolved result.

Native dialog focus and top layer are coordinated with Core. Escape enabled, backdrop static by default, close button enabled, medium size, no automatic footer or default business actions. Explicit backdrop opt-in uses a same-pointer outside gesture. Exit is immediate; enter animation honors reduced motion. Footer template and signal-based actions are optional. Multiple actions use a native disclosure, not a new menu system. Consumer owns permissions, persistence, cancellation and request failure handling. A pending close guard differs from a pending action. Global Toast may be visually above a native modal but cannot bypass its inertness.

SSR does not open transient managed dialogs. Opening requires a mounted browser host. No Select/Menu dependency is introduced; explicit overlay wiring is required for nested Select. Manual visual, assistive-technology and Select/Menu interoperability remain open.

## Verify

```sh
pnpm exec ng build core
pnpm exec ng build toast
pnpm exec ng build modal
pnpm exec vitest run --config tooling/modal-test.config.mts
node tooling/modal/check-consumer.mjs
pnpm exec playwright test --config e2e/modal/playwright.config.ts --workers=1
```
