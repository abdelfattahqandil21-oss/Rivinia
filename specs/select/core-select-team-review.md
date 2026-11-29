# Core and Select V2 team review

Discussion baseline for `v2/rebuild` at `e38378c`. Both source manifests declare `2.0.0-alpha.2`. The inventory describes this checkout. Figma is a design draft and the proposed decisions below are for team review.

## Core inventory

Core currently has one root entry point, depends on tslib, and has no Angular peer dependency. The table covers every current runtime export. The appendix includes the associated exported types.

| Area | Current runtime exports and responsibility | Select relationship |
| --- | --- | --- |
| Platform and DOM | `resolvePlatformContext` resolves the platform context. `composedParent` and `composedContains` traverse composed DOM relationships. | The UI, ComboBox and inline Listbox already use composed containment. |
| Geometry and visibility | `computePosition`, `connectFixedPosition`, `resolveClippingBounds` and `observeElementVisibility` provide geometry, anchored positioning, clipping bounds and anchor observation. | Floating adapter uses fixed positioning and visibility. Field width and dismissal on anchor loss are Select policies. |
| Resource lifetime | `createResourceScope`, `scheduleTimeout` and `scheduleAnimationFrame` own cleanup and scheduled work. | Floating adapter uses a scope per connection. Scheduling can support coalescing after a need is demonstrated. |
| Ownership | `createOwnershipTree` tracks explicit logical parents and subtree retirement. | Select passes parent identity to the shared overlay layer. Option identity is a separate concern. |
| Overlay | `createOverlayCoordinator`, `registerDocumentOverlay` and `raiseManualPopover` provide coordination, document registration and native popover activation. | Select already composes document registration and popover activation. Dismissal policy must also work for nested Modal and Menu. |
| Focus and scroll | `focusFirstEligible`, `acquireScrollLock` and `revealInScrollContainer` cover initial focus, locking and scrolling active content into view. | The headless listbox uses reveal. Editable Select owns where focus stays and when it moves. |
| Collections | `createCollectionRegistry`, `resolveNavigation`, `createNavigationIndex` and `resolveTypeahead` provide keyed identity, movement and timed prefix navigation with caller normalization. | Select uses the registry and list navigation. Tree uses the navigation index. Editable filtering currently has its own normalization in Select. |
| Async authority | `createLatestOperation` supersedes earlier operation authority with cooperative cancellation. | Select's data adapter uses it and owns query, cursor, loading and result state. |
| Environment and diagnostics | `observeMediaQuery` and `createDiagnosticTrace` provide media observation and trace records. | Available for responsive and diagnostic use where accepted. No current Select import was found for either. |

The [Core capability inventory](../../docs/architecture/core/capabilities.md) lists text matching, pagination and virtualization as candidates. None has a standalone public runtime export today. [Source exports](../../projects/core/src/public-api.ts) · [Select integration audit](core-capability-audit.md)

## Select inventory

Select depends on Core and tslib, with Angular Common/Core peers and optional Angular Forms peer metadata. Its root and eight secondary entry points are declared in the source manifest.

| Entry point | Current implementation |
| --- | --- |
| Root | `RiviniaSelection` owns keyed selection, registration, synchronization and mutations. `RiviniaListboxSession` owns active navigation and timed typeahead. |
| `/headless` | `RiviniaSelectController` composes selection with open state, local or external query, active option, availability and immediate or staged commit. `bindRiviniaSelectField` bridges Angular state. Listbox and option directives expose listbox semantics and active-row reveal. |
| `/ui` | `RiviniaSelectComponent` provides floating Single/Multi, option and selected-value templates, form state, Clear, optional Apply/Cancel, query/selection/open events and panel errors. Defaults include outline, floating label, single mode, immediate commit, search disabled and bottom-start placement. |
| `/list` | `RiviniaListboxComponent` renders inline options and exposes a standalone listbox control with selection, search and form-state bindings. |
| `/combobox` | `RiviniaComboboxComponent` already has an editable field and local suggestions by default. The code is a starting point to compare input focus and query handling. |
| `/tree` | `RiviniaTreeSelection` provides a headless tree with keyed nodes, separate expansion, visible row metadata and active movement into and out of branches. An exported Tree Select field component is absent. |
| `/data` | `createRiviniaSelectData` takes caller-provided fetching and tracks cursor, total, query and idle/initial/searching/more/ready/error state. |
| `/history` | `createRiviniaSelectionHistory` tracks bounded in-memory recent keys. `prioritizeRiviniaOptions` orders options with optional priorities. |
| `/overlay` | `connectRiviniaSelectPanel` composes shared registration, fixed positioning, native popover, visibility and disposal. The candidate exists while floating admission remains gated. |

[Select source manifest](../../projects/select/package.json) · [Candidate status](implementation-candidate.md)

## Figma comparison

| Design area | Current checkout | Implication |
| --- | --- | --- |
| Foundations and anatomy | Floating Select renders a button trigger and places an optional search input in the panel header. ComboBox already renders an editable main field. | Put Select search in the main field. Keep the panel for results, statuses and any approved actions. Reuse interaction mechanisms after comparing focus requirements. |
| Label and appearance | UI exports `placeholder / floating` and `outline / filled / underline / plain`. Figma shows external, floating and stacked crossed with outlined and filled. | Approve independent axes and the fate of underline/plain, placeholder-only labels and defaults. |
| Sizes and states | The current UI exposes state bindings including disabled, invalid, required and pending. The Figma small/medium/large matrix has no corresponding public size input. | Approve sizing and separate hover, focus and disabled from error and warning. |
| Single Select | The controller already keeps query and selection separately. Its rendered edit surface is inside the panel. | Verify open → type → commit → reopen unfiltered → edit → erase query → dedicated Clear. Maintain an open panel during Clear and preserve valid falsy selection values. |
| Multi Select | Multiple selection and selected-value templates exist. There is no public wrap/width-aware summary axis or checkbox/checkmark axis in the UI. | Keep search editable beside removable chips. Measure summary against real available width. Verify per-chip removal, clear-all, toggle and repeated commits independently. |
| Tree Select | The existing headless tree covers navigation and expansion. | Add hierarchical matching that preserves ancestors and define the component, keyboard pattern, mixed state and selection policy. |
| ComboBox | Editable suggestions already have a component. | Decide strict or free-text, eligibility, commit/cancel and restoration of the committed label. |
| Validation and feedback | Signal Forms value-control shapes and loading/empty/no-results labels exist. The remote adapter can represent errors. | Prove adapter integration and design hint, required, warning, counter and accessible descriptions. Give remote failure separate presentation from form validation. |
| Theme, direction and content | Existing templates allow consumer-defined content. Candidate overlay/geometry is direction-aware. | Map semantic light/dark values to Theme, verify logical RTL placement and test icons, avatars, flags and secondary text. Figma shows Arabic strings on the direction board despite its English-only review-copy note. |
| Reusable primitives | Figma shows local icons and default, hover, selected and disabled rows. Existing packages expose collection behavior and template slots. | Reuse field and option presentation within Select first. Evaluate Datepicker and Forms before admitting a shared field interface. |
| Playground and review | Angular consumer fixtures already exercise listbox, forms, remote data, diagnostics and visuals. | Extend the real Angular consumer with the Hub's Single, Multi Checkbox, Multi Summary, Tree, ComboBox and Preselected/Clear cases. Expose visible value, query and open state for review. |

[Design file](https://www.figma.com/design/798WzZicy7vy3fgPVobo56/Rivinia-Design-System) · [Unified Review Hub](https://www.figma.com/design/798WzZicy7vy3fgPVobo56/Rivinia-Design-System?node-id=14-2124) · [Current field template](../../projects/select/src/ui/select.component.html#L64) · [Existing consumer fixtures](../../e2e/select-consumer/src/app/fixtures)

## Decisions for the team

| Decision | Proposed direction | Evidence to approve it |
| --- | --- | --- |
| Shared search | Admit Core Text matching (CORE-CAP-019) with explicit normalization and prefix/substring semantics. Keep query lifecycle, filter fields, selected value, result order, tree ancestor projection and remote fetching with the consumer that owns them. | Prove Select substring and Core typeahead prefix via the same normalization. Test Arabic tashkeel, tatweel and alef, Latin accents, explicit locale and unchanged display values. Verify that query edits reuse prepared labels. |
| Future consumers | Table owns column access, filters, ranking, sorting and pages. Menu can use typeahead. Modal primarily shares ownership, focus and dismissal. Forms owns values and validation and can host searchable controls. | Table, Menu, Modal and Forms are use cases to validate. They are not implemented under the current checkout's projects directory. Bring concrete fixtures before proposing additional abstractions. |
| Field and public interface | Keep one selection authority with distinct field presentations. Reconcile current spec wording which places search in the panel. Approve field axes, public names and defaults before Build. | Compare Select and ComboBox state transitions, then check Datepicker/Forms requirements before sharing a field interface. |
| Floating layout and dismissal | Compose existing Core primitives. Select owns field-width preference, viewport cap and placement policy. | Resolve visibility admission, sibling dismissal and stable pointer timing in R02/R04/R05. Verify native Modal nesting, RTL, pointer/focus ordering and teardown across browsers. |
| Tree and ComboBox | Share mechanisms for keys, navigation and text matching. Decide tree parent/leaf/independent/cascade selection and whether ComboBox can commit custom values. | Review mixed-state and ancestor results, event traces for Escape and commit, and accessible role/keyboard patterns. |
| Verification | Start with design approval. Build field search and Single/Multi first, then approved Tree, ComboBox and forms work. | Unit/integration, real Angular consumer, Chromium/Firefox/WebKit, SSR/hydration, accessibility, responsive visuals and performance. Profile large lists and repeated open/close before admitting indexing or virtualization. |

[Search contract](search-and-loading-contract.md) · [Overlay gates](overlay-integration.md) · [Forms integration](forms-integration.md)

This comparison uses source inspection and the prior visual inspection of the Figma canvas and Review Hub. Full prototype transitions and runtime verification were not run for this report.

## Appendix · Complete source entry-point exports

### `@rivinia/core`

[Source](../../projects/core/src/public-api.ts)

```ts
export { resolvePlatformContext } from './lib/platform/platform-context';
export type { PlatformContext } from './lib/platform/platform-context';
export { composedParent, composedContains } from './lib/platform/composed-dom';
export { createResourceScope } from './lib/resources/resource-scope';
export type { ResourceHandle, ResourceScope } from './lib/resources/resource-scope';
export { createOwnershipTree } from './lib/ownership/ownership-tree';
export type { OwnershipId, OwnershipNode, OwnershipTree } from './lib/ownership/ownership-tree';
export { resolveNavigation, createNavigationIndex } from './lib/collections/resolve-navigation';
export type {
  CollectionKey,
  NavigationItem,
  NavigationDirection,
  NavigationOptions,
  NavigationIndex,
} from './lib/collections/resolve-navigation';
export { scheduleTimeout, scheduleAnimationFrame } from './lib/resources/scheduling';
export type { TimeoutScheduler, AnimationFrameScheduler } from './lib/resources/scheduling';
export { computePosition } from './lib/platform/compute-position';
export type {
  GeometryRect,
  GeometrySize,
  PlacementSide,
  PlacementAlignment,
  Placement,
  PositionOptions,
  PositionOverflow,
  PositionResult,
} from './lib/platform/compute-position';
export { createOverlayCoordinator } from './lib/overlay/overlay-coordinator';
export type {
  OverlayKind,
  OverlayDismissalReason,
  OverlayOptions,
  OverlaySnapshot,
  OverlayCoordinator,
} from './lib/overlay/overlay-coordinator';
export { registerDocumentOverlay } from './lib/overlay/document-overlay';
export type {
  DocumentOverlayOptions,
  DocumentOverlayHandle,
  OverlayDismissalRequest,
} from './lib/overlay/document-overlay';
export { raiseManualPopover } from './lib/overlay/manual-popover';
export { connectFixedPosition } from './lib/platform/fixed-position';
export type { FixedPositionOptions, FixedPositionHandle } from './lib/platform/fixed-position';
export { resolveClippingBounds } from './lib/platform/coordinate-context';
export { focusFirstEligible } from './lib/interaction/focus';
export { acquireScrollLock, revealInScrollContainer } from './lib/interaction/scroll';
export { createCollectionRegistry } from './lib/collections/collection-registry';
export type {
  CollectionEntry,
  CollectionRegistration,
  CollectionRegistry,
} from './lib/collections/collection-registry';
export { resolveTypeahead } from './lib/collections/resolve-typeahead';
export type {
  TypeaheadItem,
  TypeaheadState,
  TypeaheadOptions,
  TypeaheadResult,
} from './lib/collections/resolve-typeahead';
export { createLatestOperation } from './lib/operations/latest-operation';
export type { OperationHandle, LatestOperation } from './lib/operations/latest-operation';
export { observeMediaQuery } from './lib/environment/media-query';
export type { MediaQueryHandle } from './lib/environment/media-query';
export { createDiagnosticTrace } from './lib/diagnostics/diagnostic-trace';
export type {
  DiagnosticArea,
  DiagnosticEvent,
  DiagnosticInput,
  DiagnosticEntry,
  DiagnosticSnapshot,
  DiagnosticTrace,
} from './lib/diagnostics/diagnostic-trace';

export { observeElementVisibility } from './lib/platform/element-visibility';
export type {
  ElementVisibilityState,
  ElementVisibilityOptions,
  ElementVisibilityHandle,
} from './lib/platform/element-visibility';
```

### `@rivinia/select`

[Source](../../projects/select/src/public-api.ts)

```ts
export { RiviniaSelection } from './lib/selection-engine';
export type {
  RiviniaSelectionValue,
  RiviniaSelectOption,
  RiviniaSelectedOption,
  RiviniaSelectionSnapshot,
  RiviniaOptionRegistration,
} from './lib/selection-engine';
export { RiviniaListboxSession } from './lib/inline-interaction-session';
export type { RiviniaTypeaheadPolicy } from './lib/inline-interaction-session';
```

### `@rivinia/select/combobox`

[Source](../../projects/select/src/combobox/public-api.ts)

```ts
export { RiviniaComboboxComponent } from './combobox.component';
```

### `@rivinia/select/data`

[Source](../../projects/select/src/data/public-api.ts)

```ts
export { createRiviniaSelectData } from './remote-options';
export type {
  SelectPage,
  SelectDataRequest,
  SelectDataStatus,
  SelectDataState,
} from './remote-options';
```

### `@rivinia/select/headless`

[Source](../../projects/select/src/headless/public-api.ts)

```ts
export { RiviniaSelectController } from './select-controller';
export type {
  SelectMode,
  SelectCommitMode,
  SelectValue,
  SelectSearchMode,
  SelectControllerOptions,
} from './select-controller';
export { bindRiviniaSelectField } from './select-field';
export type { SelectFieldBindings } from './select-field';

export { RiviniaListboxDirective, RiviniaListboxOptionDirective } from './listbox.directive';
```

### `@rivinia/select/history`

Source at the inventory baseline: `projects/select/src/history/public-api.ts`.

```ts
export { createRiviniaSelectionHistory, prioritizeRiviniaOptions } from './selection-history';
```

### `@rivinia/select/list`

[Source](../../projects/select/src/list/public-api.ts)

```ts
export { RiviniaListboxComponent } from './listbox.component';
```

### `@rivinia/select/overlay`

Source at the inventory baseline: `projects/select/src/overlay/public-api.ts`.

```ts
export { connectRiviniaSelectPanel } from './floating-panel';
export type { SelectFloatingPanelOptions, SelectCloseReason } from './floating-panel';
```

### `@rivinia/select/tree`

[Source](../../projects/select/src/tree/public-api.ts)

```ts
export { RiviniaTreeSelection } from './tree-controller';
export type { SelectTreeNode, SelectTreeRow } from './tree-controller';
```

### `@rivinia/select/ui`

[Source](../../projects/select/src/ui/public-api.ts)

```ts
export { RiviniaSelectComponent } from './select.component';
export type { SelectAppearance, SelectLabelMode } from './select.component';
```
