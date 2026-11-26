import {
  HttpEventType,
  HttpHeaderResponse,
  HttpResponse,
  type HttpEvent,
} from '@angular/common/http';
import {
  EMPTY,
  Observable,
  Subject,
  firstValueFrom,
  of,
  takeUntil,
  throwError,
  toArray,
} from 'rxjs';
import { expect, it, vi } from 'vitest';
import { selectRiviniaHttpResponse } from '../../projects/http/src/events/public-api';

it('observes each native event once and closes the producer at the first final response', async () => {
  const response = new HttpResponse({ body: 1 });
  const events: HttpEvent<number>[] = [
    { type: HttpEventType.Sent },
    new HttpHeaderResponse(),
    { type: HttpEventType.DownloadProgress, loaded: 2 },
    response,
    new HttpResponse({ body: 2 }),
  ];
  const onEvent = vi.fn();
  let subscriptions = 0,
    produced = 0;
  const source = new Observable<HttpEvent<number>>((subscriber) => {
    subscriptions++;
    for (const event of events) {
      if (subscriber.closed) break;
      produced++;
      subscriber.next(event);
    }
  });
  const values = await firstValueFrom(
    source.pipe(selectRiviniaHttpResponse({ onEvent }), toArray()),
  );
  expect(values).toHaveLength(1);
  expect(values[0]).toBe(response);
  expect([subscriptions, produced]).toEqual([1, 4]);
  for (const [i, event] of events.slice(0, 4).entries())
    expect(onEvent.mock.calls[i]?.[0]).toBe(event);
});
it('keeps progress-only and empty sources empty', async () => {
  const progress: HttpEvent<number> = { type: HttpEventType.UploadProgress, loaded: 7 };
  for (const source of [EMPTY, of(progress)])
    expect(await firstValueFrom(source.pipe(selectRiviniaHttpResponse(), toArray()))).toEqual([]);
});
it('preserves the callback exception', async () => {
  const error = new Error();
  await expect(
    firstValueFrom(
      of(new HttpResponse()).pipe(
        selectRiviniaHttpResponse({
          onEvent: () => {
            throw error;
          },
        }),
      ),
    ),
  ).rejects.toBe(error);
});
it('preserves native source errors', async () => {
  const error = new Error();
  await expect(
    firstValueFrom(throwError(() => error).pipe(selectRiviniaHttpResponse())),
  ).rejects.toBe(error);
});
it('suppresses publication when the callback cancels on the response', async () => {
  const stop = new Subject<void>();
  const responses = await firstValueFrom(
    of(new HttpResponse()).pipe(
      selectRiviniaHttpResponse({
        onEvent: () => {
          stop.next();
        },
      }),
      takeUntil(stop),
      toArray(),
    ),
  );
  expect(responses).toEqual([]);
});
