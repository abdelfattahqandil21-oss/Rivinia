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
export { registerDocumentOverlay, observeActiveNativeModal } from './lib/overlay/document-overlay';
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
