# @rivinia/toast

Angular 22 notifications with bounded queues, a headless manager and an optional native-popover viewport. Target: 2.0.0-alpha.2. No CDK, external UI packages, required Theme or required i18n runtime.

## Usage

```ts
import { Component, inject } from '@angular/core';
import { RiviniaToast } from '@rivinia/toast';
import { RiviniaToastViewportComponent } from '@rivinia/toast/ui';

@Component({
  imports: [RiviniaToastViewportComponent],
  template: `<button type="button" (click)="save()">Save</button>
    <rv-toast-viewport position="bottom-end" />`,
})
export class App {
  private readonly toast = inject(RiviniaToast);

  save(): void {
    this.toast.success({ title: 'Saved', message: 'Your changes are ready.' });
  }
}
```

Optional application provider: `provideRiviniaToast({ maxVisible: 4, maxQueue: 32, overflow: 'queue', duration: 5000 })`. Put one viewport per manager in a stable application shell. A custom headless manager created with `createToastManager(clock, config)` may be supplied with `[manager]`; its owner must destroy it. The root service is scoped to its Angular injector and destroys itself on injector destruction. The service ignores server-side shows (returns null) rather than transferring transient notifications into hydration.

## Lifecycle

- Kinds: success, error, warning, info, loading. The default duration is 5000 ms except loading, which is persistent. Explicit duration 0 is persistent; invalid/nonfinite delays and capacities throw. Per-kind defaults override the general duration.
- Default visible capacity 4 and FIFO queue capacity 32. Queue overflow rejects the newest notification with `null`. Other policies: `reject` and `dismiss-oldest` (including persistent items). Queue timers start on promotion, not enqueue.
- Every accepted notification has a monotonic manager-local ID. Equal nonblank `dedupeKey` replaces all content and restarts duration in place, including queued entries. It does not move the item. Dedupe keys cannot be changed with `update`.
- `show`, `success`, `error`, `warning`, `info`, `loading` return `number | null`. Kind shortcuts accept either a message (string or signal) or options without kind. `update`, `dismiss`, `pause`, `resume`, `runAction` return whether the requested operation was accepted. `dismissAll` clears the queue as well. `destroy` is terminal and idempotent.
- `update(id, { kind: 'success', message: 'Done' })` changes loading to a timed success using its default. Changing kind or specifying a duration restarts the timer; changing text alone does not. `title: null` and `action: null` remove those fields.
- Independent hover, focus and manual pause reasons are additive. Document visibility and in-flight actions also hold timers. The `remaining` snapshot changes at timing transitions, not every frame. CSS progress uses the snapshot and a timer version; reduced motion disables the animation, not expiry.
- An action may return void or a Promise of void. Reentrant/concurrent invocations for the same action are rejected. Success dismisses unless `dismissAfterPress: false`; failure leaves an error indicator and allows retry. Replacing or removing an action detaches its completion callback; an in-flight consumer request itself is not cancelled. Consumers own business logging and cancellation.

```ts
const id = toast.loading('Saving...');
if (id !== null) {
  toast.update(id, { kind: 'success', message: 'Saved', duration: 3000 });
}
```

## UI and accessibility

Positions: `top-start`, `top-center`, `top-end`, `bottom-start`, `bottom-center`, `bottom-end`. Logical start/end follow document direction. Default: bottom-end. `richColors` is optional. Per-item `closeButton` and `progress` default to true. Inputs `regionLabel`, `dismissLabel`, `actionErrorLabel` are customizable for localization. Messages, titles and action labels accept reactive signals. `template` accepts a `TemplateRef<ToastTemplateContext>` with `$implicit`, `dismiss` and `runAction`; `iconTemplate` accepts a snapshot as `$implicit`. Custom markup owns its button labels and interactions. The viewport keeps persistent polite and assertive announcement regions and does not request autofocus or handle Escape. Screen-reader behavior still requires manual verification, including repeated identical messages.

The manual popover is raised on visible identity changes and native dialog opening, without registering an Escape handler. A viewport outside a modal may be visually on top but its controls remain subject to native inertness. To make interactive notifications available within a modal, the future Modal integration must arrange an eligible viewport inside the active dialog; no bypass of native inertness is implemented. No guarantee is made for arbitrary third-party overlays or closed shadow roots.

Styling uses package tokens `--rv-toast-width`, `--rv-toast-text`, `--rv-toast-muted`, `--rv-toast-surface`, `--rv-toast-border`, `--rv-toast-radius`, `--rv-toast-shadow`, `--rv-toast-z-index`, then Rivinia semantic tokens then standalone fallbacks. Theme supplies dark, light and brand palettes; standalone fallback is light. No style changes are required in Core or Select.

## Verification

```sh
pnpm exec ng build core
pnpm exec ng build toast
pnpm exec vitest run --config tooling/toast-test.config.mts
node tooling/toast/check-consumer.mjs
pnpm exec playwright test --config e2e/toast/playwright.config.ts --workers=1
```

The packed preview is served from `dist/e2e/toast-consumer/out/browser` on port 4183. These are prepared checks, not a statement that all have passed. See `specs/toast/implementation.md` for review disposition.
