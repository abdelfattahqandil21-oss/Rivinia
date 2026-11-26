import { computed, DestroyRef, inject, Injectable, signal, type Signal } from '@angular/core';
import type { RiviniaActivity } from './activity.types';
import { RIVINIA_HTTP_TRACKING_OPTIONS } from './http-tracking.tokens';

const beginByActivity = new WeakMap<RiviniaHttpActivity, (group: string) => () => void>();

export function beginHttpActivity(activity: RiviniaHttpActivity, group: string): () => void {
  return beginByActivity.get(activity)?.(group) ?? (() => undefined);
}

@Injectable()
export class RiviniaHttpActivity implements RiviniaActivity {
  readonly #groups = new Map<string, Signal<number>>();
  readonly pendingCount: Signal<number>;
  readonly queuedCount = computed(() => 0);
  readonly isPending = computed(() => this.pendingCount() > 0);

  constructor() {
    const groups = inject(RIVINIA_HTTP_TRACKING_OPTIONS);
    const fallback = signal(0);
    const counts = new Map(groups.map((name) => [name, name === 'default' ? fallback : signal(0)]));
    for (const [name, count] of counts) this.#groups.set(name, count.asReadonly());
    this.pendingCount = computed(() => {
      let total = 0;
      for (const count of counts.values()) total += count();
      return total;
    });
    let disposed = false;
    beginByActivity.set(this, (group) => {
      const count = counts.get(group) ?? fallback;
      count.update((value) => value + 1);
      let active = true;
      return () => {
        if (active && !disposed) count.update((value) => value - 1);
        active = false;
      };
    });
    inject(DestroyRef).onDestroy(() => {
      disposed = true;
      beginByActivity.delete(this);
      for (const count of counts.values()) count.set(0);
      counts.clear();
    });
  }

  group(name: string): Signal<number> {
    const group = this.#groups.get(name);
    if (!group) throw new Error('Unknown HTTP tracking group.');
    return group;
  }
}
