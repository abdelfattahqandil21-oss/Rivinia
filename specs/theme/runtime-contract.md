# Optional theme runtime contract (T07)

Implementation candidate. Runtime tests and packed browser verification pending.

The CSS root remains empty JavaScript. Headless owns requested mode and resolved
mode; Toggle consumes Headless but never Motion. Motion uses the controller's
one-shot intent commit and has no import from Toggle. Angular core/common are
optional peers. No Core runtime dependency: native media observation is sufficient
for this slice. No global theme initialization is necessary for CSS consumers.

`provideRiviniaTheme()` creates one environment-injector owner, initialized at
application startup. By default it owns no element; explicitly set `target:
'document'` to write the root or pass an element in the same document. Duplicate
owners of one element within a loaded module are rejected; distinct nested elements
are independent. Initial mode precedence is configured value, valid target attribute,
then light. System resolution starts with configured fallback (light by default).
The controller never writes dir, brand, density or Bootstrap attributes. Disposal
releases ownership and listeners while preserving the last applied attribute.

Persistence defaults to none. `reconcileBrowserPreference()` is explicitly called
at an application-established hydration-safe point. It reads storage once unless
an explicit intent already exists, observes the media query only for system mode,
and registers storage changes only if configured. Storage area and key must match;
invalid values and deletion are ignored. Reads/writes denied by the environment are
nonfatal. Explicit selection persists; storage events never write back. The initial
SSR resolved system value is a fallback, not device detection. Use distinct storage
keys for independent controllers; external direct attribute writes are consumer-owned
and not observed. No automatic cross-tab synchronization before reconciliation.

`setMode` returns true for an accepted commit, including re-selection; false for
invalid or disposed input. `prepareModeChange` reserves a newer intent and returns a
one-shot commit function. A later valid intent, valid storage event or disposal
invalidates it. Used by Motion; no deferred consumer business callbacks are queued.

The native button directive requires an application-supplied accessible label and
cycles at least two unique modes. Toggle supports single and segmented controls,
managed or presentational (`managed=false`), size, shape, outline/solid, label and
optional icon templates. Managed requires a controller; without one it disables activation and emits nothing.
Managed emits after accepted synchronous mode change;
presentational emits a request without mutation. Segmented mode uses roving tabindex
and logical arrows, Home/End. Icon templates must not contain interactive controls.
The application can connect presentational modeChange to Motion explicitly; default
Toggle never imports or injects Motion. Focus/accessibility and hydration remain
browser verification obligations. Labels are localizable by the consumer.

`RiviniaThemeMotion.run(controller, mode)` returns applied, superseded, disposed or
failed. `canChangeModeIn(document)` checks live controller/document identity and
rejects a target adopted by another document. Motion rejects a foreign or disposed
controller and invalid mode with failed before reserving intent or cancelling a
valid pending operation. One pending
Rivinia operation per document; a newer operation skips the old snapshot and applies
immediately. Deferred native callbacks cannot commit after a newer direct mode intent
or disposal. Unsupported/hidden/reduced-motion contexts apply synchronously. Motion
uses native crossfade only; radial/click-origin animation is deferred, not silently
advertised. Native promise failures are observed; no temporary root properties are
written. Unrelated application/i18n transitions are not coordinated; opt-in global
motion.css affects native root snapshots and must not be imported if unsuitable.

Prepared cases cover ownership, direction, supersession, server fallback, stored
preference and unsupported motion. Real media/storage events, Angular DI, toggle
keyboard/forced colors, delayed native callbacks and all browser/SSR cases remain
obligations of T08/T09 and the unified Test campaign.
