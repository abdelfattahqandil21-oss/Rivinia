import {
  HttpClient,
  HttpContext,
  HttpRequest,
  HttpResponse,
  provideHttpClient,
  withInterceptors,
  type HttpHandlerFn,
  type HttpInterceptorFn,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  createEnvironmentInjector,
  EnvironmentInjector,
  Injector,
  PLATFORM_ID,
  runInInjectionContext,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, Subject, defer, of, retry, throwError } from 'rxjs';
import { afterEach, expect, it, vi } from 'vitest';
import {
  provideRiviniaHttpTracking,
  RiviniaHttpActivity,
  riviniaHttpTrackingInterceptor,
  RIVINIA_HTTP_TRACKING_GROUP,
  RIVINIA_SKIP_HTTP_TRACKING,
} from '../../projects/http/src/tracking/public-api';

afterEach(() => {
  TestBed.resetTestingModule();
});
const request = new HttpRequest('GET', '/tickets');
function scope() {
  return createEnvironmentInjector(
    [provideRiviniaHttpTracking({ groups: ['ui'] }), { provide: PLATFORM_ID, useValue: 'server' }],
    TestBed.inject(EnvironmentInjector),
  );
}
it('counts concurrent subscriptions lazily and releases each independently', () => {
  const injector = scope();
  const activity = injector.get(RiviniaHttpActivity);
  const stream = runInInjectionContext(injector.get(Injector), () =>
    riviniaHttpTrackingInterceptor(request, () => NEVER),
  );
  expect(activity.pendingCount()).toBe(0);
  const first = stream.subscribe();
  const second = stream.subscribe();
  expect(activity.pendingCount()).toBe(2);
  first.unsubscribe();
  first.unsubscribe();
  expect(activity.pendingCount()).toBe(1);
  second.unsubscribe();
  expect(activity.group('default')()).toBe(0);
  injector.destroy();
});
it.each(['complete', 'error', 'throw'])('releases activity on native %s', (mode) => {
  const injector = scope();
  const activity = injector.get(RiviniaHttpActivity);
  const error = new Error();
  const observer = { error: vi.fn(), complete: vi.fn() };
  runInInjectionContext(injector.get(Injector), () =>
    riviniaHttpTrackingInterceptor(request, () => {
      expect(activity.pendingCount()).toBe(1);
      if (mode === 'throw') throw error;
      return mode === 'error' ? throwError(() => error) : of(new HttpResponse());
    }),
  ).subscribe(observer);
  if (mode === 'complete') expect(observer.complete).toHaveBeenCalledOnce();
  else expect(observer.error).toHaveBeenCalledWith(error);
  expect(activity.pendingCount()).toBe(0);
  injector.destroy();
});
it('bypasses skipped requests and preserves the untracked stream identity', () => {
  const injector = scope();
  const activity = injector.get(RiviniaHttpActivity);
  const req = request.clone({ context: new HttpContext().set(RIVINIA_SKIP_HTTP_TRACKING, true) });
  const stream = runInInjectionContext(injector.get(Injector), () =>
    riviniaHttpTrackingInterceptor(req, () => NEVER),
  );
  expect(stream).toBe(NEVER);
  const sub = stream.subscribe();
  expect(activity.isPending()).toBe(false);
  sub.unsubscribe();
  injector.destroy();
});
it('passes through when the injector has no tracking provider', () => {
  const stream = TestBed.runInInjectionContext(() =>
    riviniaHttpTrackingInterceptor(request, () => NEVER),
  );
  expect(stream).toBe(NEVER);
});
it('maps unknown labels to default and isolates simultaneous server request scopes', () => {
  const a = scope(),
    b = scope();
  const first = a.get(RiviniaHttpActivity),
    second = b.get(RiviniaHttpActivity);
  const start = (owner: EnvironmentInjector, group: string) =>
    runInInjectionContext(owner.get(Injector), () =>
      riviniaHttpTrackingInterceptor(
        request.clone({ context: new HttpContext().set(RIVINIA_HTTP_TRACKING_GROUP, group) }),
        () => NEVER,
      ),
    ).subscribe();
  const x = start(a, 'ui'),
    y = start(b, 'unconfigured');
  expect(first.group('ui')()).toBe(1);
  expect(first.group('default')()).toBe(0);
  expect(second.group('default')()).toBe(1);
  expect(() => second.group('unconfigured')).toThrow();
  a.destroy();
  expect(first.pendingCount()).toBe(0);
  expect(x.closed).toBe(false);
  x.unsubscribe();
  expect(first.group('ui')()).toBe(0);
  expect(second.pendingCount()).toBe(1);
  y.unsubscribe();
  b.destroy();
});
it('composes with native HttpClient interceptors and cancellation', () => {
  const seen: number[] = [];
  const probe: HttpInterceptorFn = (req, next) => {
    seen.push(TestBed.inject(RiviniaHttpActivity).pendingCount());
    return next(req);
  };
  TestBed.configureTestingModule({
    providers: [
      provideRiviniaHttpTracking(),
      provideHttpClient(withInterceptors([riviniaHttpTrackingInterceptor, probe])),
      provideHttpClientTesting(),
    ],
  });
  const client = TestBed.inject(HttpClient),
    ctrl = TestBed.inject(HttpTestingController);
  const sub = client.get('/a').subscribe();
  const req = ctrl.expectOne('/a');
  expect(seen).toEqual([1]);
  sub.unsubscribe();
  expect(req.cancelled).toBe(true);
  expect(TestBed.inject(RiviniaHttpActivity).pendingCount()).toBe(0);
  ctrl.verify();
});
it.each(['upstream', 'downstream'])(
  'accounts for %s retry at the subscription boundary',
  (placement) => {
    const injector = scope(),
      activity = injector.get(RiviniaHttpActivity);
    const first = new Subject<HttpResponse<unknown>>();
    let attempts = 0,
      handlerCalls = 0;
    const native: HttpHandlerFn = () => {
      handlerCalls++;
      const stream = defer(() => {
        attempts++;
        return attempts === 1 ? first : of(new HttpResponse());
      });
      return placement === 'downstream' ? stream.pipe(retry(1)) : stream;
    };
    const tracked = runInInjectionContext(injector.get(Injector), () =>
      riviniaHttpTrackingInterceptor(request, native),
    );
    (placement === 'upstream' ? tracked.pipe(retry(1)) : tracked).subscribe();
    expect(activity.pendingCount()).toBe(1);
    first.error(new Error());
    expect(attempts).toBe(2);
    expect(handlerCalls).toBe(placement === 'upstream' ? 2 : 1);
    expect(activity.pendingCount()).toBe(0);
    injector.destroy();
  },
);
