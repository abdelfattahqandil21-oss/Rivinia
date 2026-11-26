import {
  DOCUMENT,
  DestroyRef,
  PLATFORM_ID,
  inject,
  makeEnvironmentProviders,
  type EnvironmentProviders,
} from '@angular/core';
import { isThemeMode, type RiviniaThemeController, type ThemeMode } from '@rivinia/theme/headless';

export type ThemeMotionResult = 'applied' | 'superseded' | 'disposed' | 'failed';
interface PendingMotion {
  cancel(): void;
}
const pendingByDocument = new WeakMap<Document, PendingMotion>();

/** Document-wide arbitration only for Rivinia-owned theme transitions. */
export class RiviniaThemeMotion {
  private disposed = false;
  private pending: PendingMotion | undefined;
  constructor(
    private readonly document: Document,
    private readonly browser: boolean,
  ) {}

  run(controller: RiviniaThemeController, mode: ThemeMode): Promise<ThemeMotionResult> {
    if (this.disposed) return Promise.resolve('disposed');
    if (!isThemeMode(mode) || !controller.canChangeModeIn(this.document))
      return Promise.resolve('failed');
    const commit = controller.prepareModeChange(mode);
    const previous = pendingByDocument.get(this.document);
    previous?.cancel();
    const view = this.browser ? this.document.defaultView : null;
    const immediate = (): ThemeMotionResult => {
      try {
        return commit() ? 'applied' : 'superseded';
      } catch {
        return 'failed';
      }
    };
    if (
      previous ||
      !view ||
      this.document.visibilityState === 'hidden' ||
      typeof this.document.startViewTransition !== 'function' ||
      (typeof view.matchMedia === 'function' &&
        view.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return Promise.resolve(immediate());
    }
    return new Promise<ThemeMotionResult>((resolve) => {
      let transition: ViewTransition | undefined;
      let settled = false;
      let result: ThemeMotionResult = 'superseded';
      const finish = (value: ThemeMotionResult): void => {
        if (settled) return;
        settled = true;
        if (pendingByDocument.get(this.document) === entry) pendingByDocument.delete(this.document);
        if (this.pending === entry) this.pending = undefined;
        resolve(value);
      };
      const entry: PendingMotion = {
        cancel: () => {
          finish(this.disposed ? 'disposed' : 'superseded');
          transition?.skipTransition();
        },
      };
      this.pending = entry;
      pendingByDocument.set(this.document, entry);
      try {
        transition = this.document.startViewTransition(() => {
          if (!settled) result = immediate();
        });
        // All native promises have rejection handlers, including skipped snapshots.
        transition.ready.catch(() => undefined);
        transition.updateCallbackDone.catch(() => undefined);
        transition.finished.then(
          () => {
            finish(result);
          },
          () => {
            finish('failed');
          },
        );
      } catch {
        finish(immediate());
      }
    });
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.pending?.cancel();
  }
}
export function provideRiviniaThemeMotion(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: RiviniaThemeMotion,
      useFactory: () => {
        const motion = new RiviniaThemeMotion(inject(DOCUMENT), inject(PLATFORM_ID) === 'browser');
        inject(DestroyRef).onDestroy(() => {
          motion.dispose();
        });
        return motion;
      },
    },
  ]);
}
