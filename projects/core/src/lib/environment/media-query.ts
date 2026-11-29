import type { ResourceHandle } from '../resources/resource-scope';

export interface MediaQueryHandle extends ResourceHandle {
  readonly matches: boolean;
}

interface MediaQueryState {
  disposed: boolean;
  matches: boolean;
}

// Keep the retired handle outside the subscription's lexical environment.
function createMediaQueryHandle(
  state: MediaQueryState,
  release: (() => void) | undefined,
): MediaQueryHandle {
  return {
    get disposed() {
      return state.disposed;
    },
    get matches() {
      return state.matches;
    },
    dispose() {
      if (state.disposed) return;
      state.disposed = true;
      const cleanup = release;
      release = undefined;
      cleanup?.();
    },
  };
}

/** Caller supplies the owning window. No module-level browser access or breakpoint policy. */
export function observeMediaQuery(
  view: Window,
  query: string,
  onChange: (matches: boolean) => void,
): MediaQueryHandle {
  const media = view.matchMedia(query);
  const state: MediaQueryState = { disposed: false, matches: media.matches };
  let notify: ((matches: boolean) => void) | undefined = onChange;
  const listener = (event: MediaQueryListEvent): void => {
    if (state.disposed || event.matches === state.matches) return;
    state.matches = event.matches;
    notify?.(state.matches);
  };
  media.addEventListener('change', listener);
  return createMediaQueryHandle(state, () => {
    notify = undefined;
    media.removeEventListener('change', listener);
  });
}
