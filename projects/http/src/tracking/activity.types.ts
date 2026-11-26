import type { Signal } from '@angular/core';
export interface ActivitySource {
  readonly pendingCount: Signal<number>;
  readonly queuedCount: Signal<number>;
}
export interface RiviniaActivity extends ActivitySource {
  readonly isPending: Signal<boolean>;
}
export interface HttpTrackingOptions {
  readonly groups?: readonly string[];
}
