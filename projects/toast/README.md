# @rivinia/toast

Angular 22 notifications with bounded queues, a headless manager and an optional native-popover viewport. Target: 2.0.0-alpha.2. No CDK, external UI packages, required Theme or required i18n runtime.

## Level 1 — Basic usage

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

Import the optional default appearance in your global stylesheet before rendering the viewport:

```css
@import '@rivinia/toast/theme.css';
```

Existing consumers must add this import when migrating. Without it, structure and interaction remain but default appearance and motion are absent.

Optional application provider: `provideRiviniaToast({ maxVisible: 4, maxQueue: 32, overflow: 'queue', duration: 5000 })`. Put one viewport per manager in a stable application shell. A custom headless manager created with `createToastManager(clock, config)` may be supplied with `[manager]`; its owner must destroy it. The root service is scoped to its Angular injector and destroys itself on injector destruction. The service ignores server-side shows (returns null) rather than transferring transient notifications into hydration.

## Level 2 — Configuration and lifecycle

- Kinds: success, error, warning, info, loading, neutral. The default duration is 5000 ms except loading and actionable notifications without an explicit duration, which are persistent. Explicit duration 0 is persistent; invalid/nonfinite delays and capacities throw. Per-kind defaults override the general duration.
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

## Level 3 — UI customization and accessibility

Positions: `top-start`, `top-center`, `top-end`, `bottom-start`, `bottom-center`, `bottom-end`. Logical start/end follow document direction. Default: bottom-end. `richColors` is optional. Per-item `closeButton` and `progress` default to true. Inputs `regionLabel`, `dismissLabel`, `actionErrorLabel` are customizable for localization. Messages, titles and action labels accept reactive signals. `template` accepts a `TemplateRef<ToastTemplateContext>` with `$implicit`, `dismiss` and `runAction`; `iconTemplate` accepts a snapshot as `$implicit`. Custom markup owns its button labels and interactions. The viewport keeps persistent polite and assertive announcement regions and does not request autofocus or handle Escape. Explicit deduplicated shows replace the live-region child even for identical text; timer-only changes do not. This creates a fresh DOM announcement opportunity, not a guarantee of speech in every assistive technology. Manual verification remains required.

The manual popover is raised on visible identity changes and native dialog opening, without registering an Escape handler. A viewport outside a modal may be visually on top but its controls remain subject to native inertness. To make interactive notifications available within a modal, the future Modal integration must arrange an eligible viewport inside the active dialog; no bypass of native inertness is implemented. No guarantee is made for arbitrary third-party overlays or closed shadow roots.

### Appearance and stack

```html
<rv-toast-viewport position="bottom-end" appearance="soft" layout="stack" />
```

`default` is neutral, `soft` uses semantic tint, `solid` uses semantic foreground/background contrast, and `outline` uses semantic borders. An item-level `appearance` takes precedence over the viewport (`update(id, { appearance: null })` restores inheritance); `richColors` remains a shortcut for `soft` when no explicit appearance is supplied. The default layout is `list`. The optional `stack` collapses older visible items behind the newest one and exposes a native expand/collapse button (`expandLabel` / `collapseLabel`). Covered cards are inert and excluded from the accessibility tree; their timers still run. Mouse hover and focus within a card expand the stack; explicit toggling supports touch and keyboard. Stack mode is an appearance policy, not a separate queue or notification history.

### Promise operations

```ts
const result = await toast.promise(saveData(), {
  loading: 'Saving...',
  success: 'Saved successfully',
  error: 'Unable to save',
});
```

The helper observes an existing Promise, returns its original value or rejection, and uses a persistent loading notification until settlement. The caller must handle rejection and owns cancellation. A rejected show (queue full or SSR) still preserves the operation. Dismissal, explicit update or destruction detaches the notification observer; settlement cannot resurrect it. The factory and service implement `ToastPromiseManager`; the viewport accepts the base `ToastManager` contract for custom managers.

### Theme integration

Declare your layer preference before importing styles. The default appearance uses `rivinia-toast`, while the shared Theme uses `rivinia-theme`, `rivinia-adapter` and `rivinia-consumer-tokens`. The consumer can override normal layered appearance with unlayered CSS or reorder layers. No runtime framework detection. Structural CSS remains component-owned; geometry is customizable through documented tokens, not arbitrary overrides that break layout. CSS `!important` follows the native reversed layer precedence.

```css
@layer bootstrap, rivinia-theme, rivinia-adapter, rivinia-consumer-tokens, rivinia-toast, app;
@import '@rivinia/toast/theme.css';

rv-toast-viewport {
  --rv-toast-width: 22rem;
  --rv-toast-gap: 0.5rem;
  --rv-toast-radius: 0.75rem;
  --rv-toast-padding: 0.875rem;
  --rv-toast-enter-duration: 180ms;
  --rv-toast-exit-duration: 150ms;
  --rv-toast-progress-height: 3px;
}
```

Appearance CSS provides `--rv-toast-card-gap`, `--rv-toast-progress-color`, `--rv-toast-progress-track`, and `--rv-toast-close-hover-bg` in addition to the existing tokens. Motion is optional, respects reduced motion and does not gate manager expiry or queue promotion. The viewport keeps the popover open for retiring DOM nodes and releases it when empty. Controls of retired notifications become inert. Focus restoration is best effort to the preceding connected external control; never forces focus outside an active modal. Only one mounted browser viewport may present a manager at a time; use a separate manager inside a dialog for dialog-scoped notifications. Full Rivinia Modal interoperability is a separate acceptance gate.

Styling uses package tokens `--rv-toast-width`, `--rv-toast-text`, `--rv-toast-muted`, `--rv-toast-surface`, `--rv-toast-border`, `--rv-toast-radius`, `--rv-toast-shadow`, `--rv-toast-z-index`, then Rivinia semantic tokens then standalone fallbacks. Theme supplies dark, light and brand palettes; standalone fallback is light. No style changes are required in Core or Select.

## Level 4 — Headless

Use the manager with your own rendering, without importing UI or CSS. Provide a browser clock explicitly; pass `null` on the server.

```ts
import { createToastManager } from '@rivinia/toast/headless';
import type { ToastClock } from '@rivinia/toast/headless';

function createNotifications(clock: ToastClock | null) {
  const manager = createToastManager(clock, { maxVisible: 3 });
  return manager;
}
```

Render `active()` by ID, distinguish `queued()` from visible items, wire pause/resume and `runAction`, and own the appropriate live regions, focus and modal eligibility. Call `destroy()` when the owner is destroyed. The service also detaches document visibility observation on explicit destruction. Headless owns no DOM, styles, HTTP or application state.

## Verification

```sh
pnpm exec ng build core
pnpm exec ng build toast
pnpm exec vitest run --config tooling/toast-test.config.mts
node tooling/toast/check-consumer.mjs
pnpm exec playwright test --config e2e/toast/playwright.config.ts --workers=1
```

The packed preview is served from `dist/e2e/toast-consumer/out/browser` on port 4183. These are prepared checks, not a statement that all have passed. See `specs/toast/implementation.md` for review disposition.


## Presentation and composition

The default `list` renders independent cards. `layout="stack"` renders up to two actual older cards behind the front card (not decorative copies); additional visible records remain represented by the count. `order="newest-first"` anchors the latest notification at the logical viewport edge; `oldest-first` reverses visual order without changing queue policy. Mouse hover expands unless `[expandOnHover]="false"`; the native count button works with touch and keyboard. Focus within a card keeps the stack expanded. Covered cards are inert. The collapsed front determines height; expanding restores natural card heights. The viewport clips only its own horizontal animation overflow and remains vertically scrollable. Enter and exit follow logical start/end or the centered block edge. Restacking is best effort via browser-only slot motion; reduced motion and no-theme use no motion. Touch swipes toward the anchored horizontal edge (either horizontal direction for center) dismiss unless `[swipeDismiss]="false"`; interactive descendants are excluded.

`show({ kind: 'neutral', message: 'New message' })` provides a nonsemantic notification. Existing quick methods are unchanged. An action supplied at show time defaults to persistent (`duration: 0`) unless the caller specifies a duration. Kind changes use the same rule; adding/removing an action without changing kind or duration preserves the existing timer. The queue and its configured capacity remain independent of presentation.

### Partial and per-notification templates

`contentTemplate`, `actionTemplate`, `closeTemplate`, and `iconTemplate` customize one slot for a viewport; `template` replaces the entire inner card. `templatesFor` resolves a `ToastTemplates` object per snapshot. Per-item slots win over the corresponding viewport slot. Content, action and close contexts expose `$implicit`, `dismiss` and `runAction`. Keep resolver functions stable and pure; own accessible labels and controls in custom markup. Angular templates never enter the headless manager. The progress bar and lifecycle remain viewport-owned even with a full card template.

```html
<ng-template #message let-toast> <strong>{{ toast.id }}</strong> </ng-template>
<rv-toast-viewport [contentTemplate]="message" layout="stack" />
```

```css
@import '@rivinia/toast/theme.css';
rv-toast-viewport {
  --rv-toast-width: 360px;
  --rv-toast-offset: 16px;
  --rv-toast-radius: 10px;
  --rv-toast-icon-size: 18px;
  --rv-toast-title-size: 13px;
  --rv-toast-message-size: 12px;
  --rv-toast-progress-height: 2px;
  --rv-toast-stack-step: 12px;
  --rv-toast-stack-inset: 8px;
  --rv-toast-enter-duration: 350ms;
  --rv-toast-exit-duration: 300ms;
  --rv-toast-restack-duration: 220ms;
  --rv-toast-backdrop-filter: none;
}
```

Default styles are optional and layered under `rivinia-toast`. Global theme tokens remain fallbacks; ordinary consumer CSS may override appearance. Custom templates do not receive forced button styles. Real modal action interoperability, manual assistive technology and consumer visual acceptance are separate release gates.

## Native Modal integration

The application-level viewport automatically follows the active registered Rivinia native dialog. The same Angular view, manager, notification IDs, queue and operation tickets remain alive. Global notifications remain application-owned and return to the original viewport location on modal retirement. Pointer/focus pauses are released when the viewport physically moves; explicit pauses and remaining durations are retained. A viewport declared inside a dialog remains local (use a distinct manager when a second viewport is needed). The routing uses Core, not a dependency on Modal. Custom template bindings stay in their declaration context, but ancestor-dependent CSS and inherited tokens follow the new DOM location; prefer tokens on the viewport or document. This contract applies to registered native dialogs, not arbitrary unregistered third-party dialogs. Screen-reader announcements across reparenting and closed shadow-root scenarios are not covered by this contract.
