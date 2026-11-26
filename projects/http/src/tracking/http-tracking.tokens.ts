import { HttpContextToken } from '@angular/common/http';
import { InjectionToken } from '@angular/core';
export const RIVINIA_SKIP_HTTP_TRACKING = new HttpContextToken(() => false);
export const RIVINIA_HTTP_TRACKING_GROUP = new HttpContextToken(() => 'default');
export const RIVINIA_HTTP_TRACKING_OPTIONS = new InjectionToken<readonly string[]>(
  'Rivinia HTTP tracking groups',
);
