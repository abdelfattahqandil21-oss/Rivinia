export { resolvePlatformContext } from './lib/platform/platform-context';
export type { PlatformContext } from './lib/platform/platform-context';
export { composedParent, composedContains } from './lib/platform/composed-dom';
export { createResourceScope } from './lib/resources/resource-scope';
export type { ResourceHandle, ResourceScope } from './lib/resources/resource-scope';
export { createOwnershipTree } from './lib/ownership/ownership-tree';
export type { OwnershipId, OwnershipNode, OwnershipTree } from './lib/ownership/ownership-tree';
export { resolveNavigation } from './lib/collections/resolve-navigation';
export type {
  CollectionKey,
  NavigationItem,
  NavigationDirection,
  NavigationOptions,
} from './lib/collections/resolve-navigation';
