import type { ResourceHandle } from '../resources/resource-scope';

export interface MediaQueryHandle extends ResourceHandle {
  readonly matches: boolean;
}

/** Caller supplies the owning window. No module-level browser access or breakpoint policy. */
export function observeMediaQuery(
  view: Window,
  query: string,
  onChange: (matches: boolean) => void,
): MediaQueryHandle {
  const media = view.matchMedia(query);
  let disposed = false;
  let matches = media.matches;
  const listener = (event: MediaQueryListEvent): void => {
    if (disposed || event.matches === matches) return;
    matches = event.matches;
    onChange(matches);
  };
  media.addEventListener('change', listener);
  return {
    get disposed() {
      return disposed;
    },
    get matches() {
      return matches;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      media.removeEventListener('change', listener);
    },
  };
}
