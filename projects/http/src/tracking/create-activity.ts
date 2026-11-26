import { computed } from '@angular/core';
import type { ActivitySource, RiviniaActivity } from './activity.types';

export function createRiviniaActivity(sources: readonly ActivitySource[]): RiviniaActivity {
  const snapshot = [...sources];
  if (new Set(snapshot).size !== snapshot.length) throw new Error('Duplicate activity source.');
  const pendingCount = computed(() =>
    snapshot.reduce((sum, source) => sum + source.pendingCount(), 0),
  );
  const queuedCount = computed(() =>
    snapshot.reduce((sum, source) => sum + source.queuedCount(), 0),
  );
  return {
    pendingCount,
    queuedCount,
    isPending: computed(() => pendingCount() + queuedCount() > 0),
  };
}
