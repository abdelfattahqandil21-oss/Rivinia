# @rivinia/modal

Native, composable Angular dialogs. V2 candidate (`2.0.0-alpha.2`). No queue, no CDK, no HTTP or business schema dependency. Install the exact reviewed package and matching Core candidate.

## Level 1 — Declarative modal

Import `RiviniaModalComponent` from `@rivinia/modal/ui`. `rv-modal` owns a local host; projected content is consumer-owned and may be instantiated before opening. Use `rvModalBody` for a lazy embedded view. Every dialog needs a title or accessible label.

```html
<rv-modal [(open)]="opened" title="Request details" size="7xl" maximizable>
  <app-request-details [request]="request()" />
</rv-modal>
```

Import `RiviniaModalHeaderDirective`, `RiviniaModalBodyDirective` and `RiviniaModalFooterDirective` for the corresponding `ng-template` slots. They are namespaced to avoid Table's `rvHeader` selector. A custom header replaces default controls; a custom footer replaces the optional action renderer. No default business buttons are created. Template `$implicit` is `ModalControls`; named fields are `overlayId`, `active`, `maximized`, `maximize`, `restore`. For external options use `[options]` with a `ModalOpenOptions` object. Closing through the bound `open` model requests guarded dismissal; denial restores the open model. `(closed)` emits the terminal result.

## Level 2 — Managed dialogs

Import `RiviniaModalHostComponent` from `@rivinia/modal/ui` and mount `<rv-modal-host />` once per service. Inject `RiviniaModal`.

```ts
const ref = modal.open<string>(EditorComponent, {
  title: 'Edit request',
  size: '7xl',
  maximizable: true,
  inputs: { request: selectedRequest },
  owner: destroyRef,
});
const result = await ref.result;
```

`open` accepts `TemplateRef<ModalTemplateContext>` or an Angular component. Existing `openModal({kind:'template',template}, options)` remains supported. Input names and values are the actual Angular component inputs (including aliases), not a Modal data model; Angular resolves them at runtime. Dynamic components may use `injectModal<TResult>()`; their selected TResult must agree with the caller. `context.$implicit.confirm(value)`, `cancel(reason?)`, `dismiss(reason?)` return promises of whether the request was accepted. `result` distinguishes confirmed, cancelled, dismissed and owner-destroyed. No implicit Enter confirmation. `initialFocus` is a CSS selector inside the dialog; native initial focus is used otherwise.

`parentId` omitted infers a managed parent from the focused origin; `parentId: null` opens an independent root. Explicit IDs remain available for delayed operations. Guards run in sequence; rejection/throw denies. Parent close force-retires descendants by default, or use `prevent-parent-close`. A guard may open a child. After accepted retirement starts, no new descendants may be admitted. A local declarative service is independent logically from the application service; native focus and top layer remain document-coordinated. Inactive `hide` is service-local, and retains the view.

## Level 3 — Composition, loading and layout

```html
<rv-modal [(open)]="opened" title="Manage registration" size="7xl" maximizable>
  <ng-template rvModalHeader let-restore="restore" let-maximize="maximize">
    <app-request-header (expand)="maximize()" (restore)="restore()" />
  </ng-template>
  <ng-template rvModalBody><app-registration-form /></ng-template>
  <ng-template rvModalFooter let-modal>
    @for (operation of permissions(); track operation.operationId) {
      @if (operation.allowed) {
        <button type="button" (click)="execute(operation)">{{ operation.operationName }}</button>
      }
    }
    <button type="button" (click)="cancel(modal)">Cancel</button>
  </ng-template>
</rv-modal>
```

For managed dialogs use `header`, `headerContent` (keeps default controls), `footer`, `loadingTemplate` and `overlay` templates. Set `showHeader: false` or `showClose: false` independently; provide an accessible name. No forced action descriptor. Optional `actions` signal supports `visible`, `disabled`, explicit `placement: 'footer' | 'menu'` and appearance. Unplaced single action is direct; multiple unplaced actions use native disclosure for compatibility. Consumer-owned More menus can use their own Menu component. No automatic action closure. For native form submission, associate the footer submit button to the consumer's form using its unique ID and `form` attribute.

`openLazy(() => import('./editor').then(m => m.EditorComponent), options)` opens a shell immediately and loads the component asynchronously. Default skeleton; choose `loading: 'spinner'` or supply a `loadingTemplate`. A failed import displays a configurable error; close and retry is consumer-owned. No late result can reopen a closed dialog. Normal `loading: Signal<ModalLoading>` shows a skeleton or spinner while preserving existing mounted content (hidden while loading). Loading is not a close guard; consumers control business disabling/validation separately.

Presets (rem): xs 20, sm 25, md 36, lg 56, xl 76, 2xl 84, 3xl 96, 4xl 108, 5xl 120, 6xl 132, 7xl 144. They are maximum preferred widths, clamped to available viewport. `auto` is intrinsic; `full` fills viewport. Override using CSS length `width`, `height`, `maxWidth`, `maxHeight`. `maximizable` adds maximize/restore without rebuilding the component; `fullscreenOnMobile` fills small screens. `scroll: 'body'` (default) keeps header/footer outside scrolling content; `dialog` scrolls the entire shell; `custom` makes the consumer responsible for internal scroll regions. For custom workspaces set a definite height and use flex/grid children with `min-block-size:0`. Header/footer are independently bounded for unusually long content. Wizard/stepper, file upload, permissions, HTTP, and business data are consumer responsibilities.

## Level 4 — Optional theme

```css
@import '@rivinia/modal/theme.css';
rv-modal-host {
  --rv-modal-width: 75vw;
  --rv-modal-radius: 14px;
  --rv-modal-shadow: 0 20px 60px #0003;
  --rv-modal-header-padding: 20px;
  --rv-modal-header-bg: var(--rv-color-surface-raised);
  --rv-modal-header-radius: 12px;
  --rv-modal-header-border: 0;
  --rv-modal-header-shadow: none;
  --rv-modal-body-padding: 20px;
  --rv-modal-footer-padding: 16px 20px;
  --rv-modal-footer-bg: var(--rv-color-surface);
  --rv-modal-footer-radius: 0 0 12px 12px;
  --rv-modal-footer-border: 1px solid var(--rv-color-border);
  --rv-modal-footer-shadow: 0 -4px 10px #0001;
  --rv-modal-backdrop: rgb(0 0 0 / 45%);
  --rv-modal-backdrop-blur: 4px;
  --rv-modal-skeleton-bg: #dbeafe;
  --rv-modal-skeleton-radius: 6px;
  --rv-modal-enter-duration: 180ms;
  --rv-modal-exit-duration: 140ms;
}
```

Use `rv-modal` as token scope for declarative usage. Normal cascade layers `rivinia-theme`, `rivinia-adapter`, `rivinia-consumer-tokens`, `rivinia-modal` work with consumer CSS without runtime framework detection. Structural layout remains without the optional theme; native controls retain browser defaults. Motion is opacity-only to preserve fixed popup positioning and is disabled with reduced motion. Actual header/footer markup is free-form. Theme defaults apply only to library-owned controls. CSS token overrides and consumer styles are not business contracts.

## Level 5 — Headless and overlays

`createModalManager<C>()` from `@rivinia/modal/headless` owns a bounded logical collection (16 by default), typed refs, guards and cleanup. It does not own DOM, templates or business operations. Attach cleanup and an optional bounded presentation retirement callback; force destruction bypasses guards and animation. No queued dialog lifecycle.

Core handles native dialog focus, scroll lock and Escape. A compatible interactive overlay's physical panel and origin must be inside the active dialog; Core can infer parent ownership for unscoped registered overlays. Explicit scope/parent or `inferParent: false` remains available. An externally portaled popover can be inert even if visually on top. The packed fixture exercises actual Select and Table. Scoped Toast example uses a separate consumer-owned `RiviniaToast` instance inside the modal. Global Toast remains visible but not guaranteed interactive while a native modal blocks its DOM; single-manager active-scope routing is still open. Menu/Datepicker integration, manual accessibility and full CSS framework acceptance are release gates.

## Verification

Run the supplied guarded candidate runner. It executes Core and dependent regressions, source/packaged modal tests, packed AOT and SSR, bare/themed browser fixtures across three engines, and package checks. Browser timings include Playwright overhead, not pure library runtime. No deployment approval is implicit.

**Intrinsic height contract:** Normal dialogs fit their content up to the available viewport height. `height: 'auto'` also selects intrinsic height. Use `fit-content` for the equivalent CSS token `--rv-modal-height`. Explicit heights, fullscreen and maximize remain available. In body scroll mode, only the body shrinks and scrolls when the height limit is reached.

## Application notifications

A global Rivinia Toast viewport can follow the active registered native dialog without extra providers or duplicate notifications. Its passive popover does not own Escape or block configured backdrop dismissal. Global notification lifetime is independent of dialog lifetime; a deliberately scoped local manager remains owned by its declaring component. See the Toast documentation for DOM placement, CSS inheritance and scope limitations.

## Loading and motion final contract

Use `loading: false | 'backdrop' | 'skeleton' | 'spinner' | 'overlay' | 'custom'`, or a `Signal<ModalLoading>` for managed dialogs. Declarative `[loading]` accepts the current value. `backdrop` opens the same native dialog with a transparent card and centered status; the ordinary shell is hidden, not destroyed. The optional close button remains available. `skeleton` and `spinner` replace the visible body, `overlay` covers and makes the existing body inert, and `custom` uses `loadingTemplate` (skeleton fallback). All modes preserve mounted state; header/footer remain consumer-owned except in backdrop mode. Loading does not imply a guard or automatic business action disabling. `openLazy` uses an internal import state; a static loading mode ends at import settlement, while a consumer signal can keep the data-loading presentation active after a successful import. Failure reveals the error and does not remain stuck behind a loader. Late results remain fenced.

```ts
readonly loading = signal<ModalLoading>('backdrop');
// modal.open(EditorComponent, { title: 'Registration', loading: this.loading });
// After consumer data arrives: this.loading.set(false);
```

`inactive: 'keep' | 'hide' | 'dim'` applies to modals within the same manager, using opacity transitions and native inertness without destroying content. `keep` is default. Independent managers keep their existing presentation policy. Core/Toast routing and ownership are unchanged.

`motion: 'css' | 'view-transition' | 'none'` is supported in managed and declarative usage. CSS is the default. `view-transition` attempts an element-scoped View Transition on maximize/restore only when the browser exposes that API, the dialog is active, no descendant popover is open, and theme motion is enabled; otherwise CSS handles the resize (immediate by default, with opt-in size interpolation through the resize duration token; intrinsic size interpolation depends on the browser). Document-wide View Transitions are deliberately not started by Modal. Loading, nesting, opening and closing use CSS. No guarantee is made about scoped View Transition availability or its rendered snapshots on native top-layer elements. Consumer transforms on the dialog itself can break fixed overlay geometry; prefer opacity or a custom non-overlay child. Closing waits for the CSS animation named by `--rv-modal-exit-name`, bounded to 2 seconds; cancellation, missing animation, owner destruction and reduced motion cannot hold retirement indefinitely. `none` disables library motion. No global keyframe names are required from the consumer.

```css
@import '@rivinia/modal/theme.css';
.report-modal {
  --rv-modal-enter-name: report-enter;
  --rv-modal-enter-duration: 280ms;
  --rv-modal-enter-easing: ease-out;
  --rv-modal-enter-delay: 0ms;
  --rv-modal-exit-name: report-exit;
  --rv-modal-exit-duration: 200ms;
  --rv-modal-exit-easing: ease-in;
  --rv-modal-exit-delay: 0ms;
  --rv-modal-backdrop-name: rv-modal-backdrop-in;
  --rv-modal-backdrop-exit-name: rv-modal-backdrop-out;
  --rv-modal-backdrop-duration: 180ms;
  --rv-modal-backdrop-easing: ease-out;
  --rv-modal-inactive-opacity: .45;
  --rv-modal-inactive-duration: 200ms;
  --rv-modal-inactive-easing: ease-out;
  --rv-modal-restore-duration: 200ms;
  --rv-modal-restore-easing: ease-out;
  --rv-modal-resize-duration: 0ms;
  --rv-modal-resize-easing: ease-out;
  --rv-modal-loading-name: rv-modal-enter;
  --rv-modal-loading-duration: 180ms;
  --rv-modal-loading-easing: ease-out;
  --rv-modal-loading-backdrop: rgb(0 0 0 / 65%);
  --rv-modal-loading-blur: 3px;
  --rv-modal-loading-color: white;
  --rv-modal-loading-content-opacity: .42;
  --rv-modal-spinner-size: 24px;
  --rv-modal-preload-spinner-size: 48px;
  --rv-modal-spinner-color: #2563eb;
  --rv-modal-spinner-name: rv-modal-spin;
  --rv-modal-spinner-duration: 800ms;
  --rv-modal-skeleton-name: rv-modal-pulse;
  --rv-modal-skeleton-duration: 1500ms;
}
@keyframes report-enter { from { opacity: 0; } to { opacity: 1; } }
@keyframes report-exit { from { opacity: 1; } to { opacity: 0; } }
```

Pass `panelClass: 'report-modal'` (or declarative `panelClass="report-modal"`). Scoped View Transition customization is browser-defined; CSS motion remains independent of the manager. The native interaction scope and scroll lock are retained until accepted retirement finishes. Loading flag changes do not scan the business dataset or rebuild its view; rendered Angular work remains consumer-owned. CSS motion uses no per-field observers or polling. One bounded exit wait and at most one scoped resize transition are owned per panel.
