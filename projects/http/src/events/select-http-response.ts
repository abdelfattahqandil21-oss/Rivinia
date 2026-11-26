import { HttpResponse, type HttpEvent } from '@angular/common/http';
import { untracked } from '@angular/core';
import { filter, pipe, take, tap, type OperatorFunction } from 'rxjs';

export interface HttpResponseSelectionOptions<T> {
  readonly onEvent?: (event: HttpEvent<T>) => void;
}

export function selectRiviniaHttpResponse<T>(
  options?: HttpResponseSelectionOptions<T>,
): OperatorFunction<HttpEvent<T>, HttpResponse<T>> {
  const onEvent = options?.onEvent;
  return pipe(
    tap((event) => {
      if (onEvent)
        untracked(() => {
          onEvent(event);
        });
    }),
    filter((event): event is HttpResponse<T> => event instanceof HttpResponse),
    take(1),
  );
}
