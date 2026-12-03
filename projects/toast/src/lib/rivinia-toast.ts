import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  InjectionToken,
  PLATFORM_ID,
  Service,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';
import type { EnvironmentProviders } from '@angular/core';
import { createResourceScope } from '@rivinia/core';
import { createToastManager } from './toast-manager';
import type { ToastConfig, ToastPromiseManager } from './toast-types';

const TOAST_CONFIG = new InjectionToken<ToastConfig>('Rivinia toast configuration', {
  providedIn: 'root',
  factory: () => ({}),
});

export function provideRiviniaToast(config: ToastConfig = {}): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: TOAST_CONFIG, useValue: config }, RiviniaToast]);
}

@Service()
export class RiviniaToast implements ToastPromiseManager {
  private readonly scope = createResourceScope();
  private readonly manager = this.createManager();
  readonly active = this.manager.active;
  readonly queued = this.manager.queued;
  readonly show = this.manager.show;
  readonly success = this.manager.success;
  readonly error = this.manager.error;
  readonly warning = this.manager.warning;
  readonly info = this.manager.info;
  readonly loading = this.manager.loading;
  readonly promise = this.manager.promise;
  readonly update = this.manager.update;
  readonly dismiss = this.manager.dismiss;
  readonly dismissAll = this.manager.dismissAll;
  readonly pause = this.manager.pause;
  readonly resume = this.manager.resume;
  readonly setSuspended = this.manager.setSuspended;
  readonly runAction = this.manager.runAction;
  /** Terminal, idempotent cleanup of timers and the visibility listener. */
  readonly destroy = () => {
    this.scope.dispose();
    this.manager.destroy();
  };

  private createManager(): ToastPromiseManager {
    const doc = inject(DOCUMENT);
    const window = isPlatformBrowser(inject(PLATFORM_ID)) ? doc.defaultView : null;
    const manager = createToastManager(
      window === null
        ? null
        : {
            now: () => window.performance.now(),
            setTimeout: (callback, delay) => window.setTimeout(callback, delay),
            clearTimeout: (id) => {
              window.clearTimeout(id);
            },
          },
      inject(TOAST_CONFIG),
    );
    const scope = this.scope;
    if (window !== null) {
      const sync = () => {
        manager.setSuspended(doc.hidden);
      };
      doc.addEventListener('visibilitychange', sync);
      scope.own(() => {
        doc.removeEventListener('visibilitychange', sync);
      });
      sync();
    }
    inject(DestroyRef).onDestroy(() => {
      scope.dispose();
      manager.destroy();
    });
    return manager;
  }
}
