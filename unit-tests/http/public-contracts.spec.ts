import type { HttpClient, HttpEvent, HttpResponse } from '@angular/common/http';
import { expectTypeOf, it } from 'vitest';
import type { Observable } from 'rxjs';
import {
  createRiviniaOperation,
  type OperationResult,
} from '../../projects/http/src/operation/public-api';
import { selectRiviniaHttpResponse } from '../../projects/http/src/events/public-api';
import * as root from '../../projects/http/src/public-api';

function contracts(http: HttpClient) {
  const operation = createRiviniaOperation({
    execute: (id: number) => http.get<string>('/' + String(id)),
    concurrency: 'merge',
  });
  const handle = operation.start(1);
  expectTypeOf(handle.result).toEqualTypeOf<Promise<OperationResult<string>>>();
  // @ts-expect-error Input is inferred from the supplied factory.
  operation.start('a');
  // @ts-expect-error Concurrency selection is required at construction.
  createRiviniaOperation({ execute: () => http.get('/') });
  // @ts-expect-error Switch has no configurable queue capacity.
  createRiviniaOperation({ execute: () => http.get('/'), concurrency: 'switch', maxQueued: 1 });
  // @ts-expect-error Concat has exactly one active execution.
  createRiviniaOperation({
    execute: () => http.get('/'),
    concurrency: 'concat',
    maxConcurrency: 2,
  });
  // @ts-expect-error Explicit undefined is outside the timeout contract.
  createRiviniaOperation({
    execute: () => http.get('/'),
    concurrency: 'merge',
    timeoutMs: undefined,
  });
  expectTypeOf<'set' extends keyof typeof handle.state ? true : false>().toEqualTypeOf<false>();
  // @ts-expect-error Execution identity cannot be reassigned.
  handle.id = 8;
  expectTypeOf(http.get('/', { responseType: 'text' })).toEqualTypeOf<Observable<string>>();
  expectTypeOf(http.get('/', { responseType: 'blob' })).toEqualTypeOf<Observable<Blob>>();
  expectTypeOf(http.get('/', { responseType: 'arraybuffer' })).toEqualTypeOf<
    Observable<ArrayBuffer>
  >();
  expectTypeOf(http.query<number>('/', {}, { observe: 'response' })).toEqualTypeOf<
    Observable<HttpResponse<number>>
  >();
  const events = http.get<number>('/', { observe: 'events' });
  expectTypeOf(events).toEqualTypeOf<Observable<HttpEvent<number>>>();
  expectTypeOf(events.pipe(selectRiviniaHttpResponse())).toEqualTypeOf<
    Observable<HttpResponse<number>>
  >();
}
it('compiles native transport and operation contracts', () => {
  expectTypeOf(contracts).toBeFunction();
  expectTypeOf<keyof typeof root>().toEqualTypeOf<'joinUrl' | 'resolveRiviniaApiUrl'>();
});

import { signal } from '@angular/core';
import { of } from 'rxjs';
import { connectRiviniaOperation } from '../../projects/http/src/reactive/public-api';
function bindingContracts() {
  const op = createRiviniaOperation({ concurrency: 'concat', execute: (id: number) => of(id) });
  connectRiviniaOperation(op, signal(1), { initial: true });
  connectRiviniaOperation(op, of(1));
  // @ts-expect-error Observable bindings have no initial option.
  connectRiviniaOperation(op, of(1), { initial: false });
  // @ts-expect-error The declared source type must match the operation input.
  connectRiviniaOperation(op, signal('one'));
}
it('compiles binding input and source-specific options', () => {
  expectTypeOf(bindingContracts).toBeFunction();
});
