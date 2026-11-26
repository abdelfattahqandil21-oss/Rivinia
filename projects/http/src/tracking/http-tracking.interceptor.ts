import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { defer, finalize } from 'rxjs';
import { beginHttpActivity, RiviniaHttpActivity } from './http-activity';
import { RIVINIA_HTTP_TRACKING_GROUP, RIVINIA_SKIP_HTTP_TRACKING } from './http-tracking.tokens';

export const riviniaHttpTrackingInterceptor: HttpInterceptorFn = (request, next) => {
  const activity = inject(RiviniaHttpActivity, { optional: true });
  if (!activity || request.context.get(RIVINIA_SKIP_HTTP_TRACKING)) return next(request);
  const group = request.context.get(RIVINIA_HTTP_TRACKING_GROUP);
  return defer(() => {
    const release = beginHttpActivity(activity, group);
    return defer(() => next(request)).pipe(finalize(release));
  });
};
