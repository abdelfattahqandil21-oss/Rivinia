import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import type { HttpTrackingOptions } from './activity.types';
import { RiviniaHttpActivity } from './http-activity';
import { RIVINIA_HTTP_TRACKING_OPTIONS } from './http-tracking.tokens';

export function provideRiviniaHttpTracking(
  options: HttpTrackingOptions = {},
): EnvironmentProviders {
  const configuredGroups = options.groups;
  if ('groups' in options && !Array.isArray(options.groups))
    throw new TypeError('Invalid HTTP tracking groups.');
  const groups = ['default', ...(configuredGroups ?? [])];
  if (
    groups.length > 32 ||
    new Set(groups).size !== groups.length ||
    groups.some((name) => typeof name !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(name))
  )
    throw new RangeError('Invalid HTTP tracking groups.');
  return makeEnvironmentProviders([
    { provide: RIVINIA_HTTP_TRACKING_OPTIONS, useValue: Object.freeze(groups) },
    RiviniaHttpActivity,
  ]);
}
