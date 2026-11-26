export type PlatformContext =
  | { readonly kind: 'browser'; readonly document: Document; readonly window: Window }
  | { readonly kind: 'server' };

export function resolvePlatformContext(document: Document | null): PlatformContext {
  const window = document?.defaultView;
  if (document === null || window == null) return { kind: 'server' };
  return { kind: 'browser', document, window };
}
