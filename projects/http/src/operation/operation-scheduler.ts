import type { OperationConcurrency, OperationOptions } from './operation.types';

const DEFAULT_MERGE_CONCURRENCY = 4;
const DEFAULT_QUEUE_CAPACITY = 64;
const MAX_CONCURRENCY = 64;
const MAX_QUEUE_CAPACITY = 1024;
const MAX_TIMER_DELAY = 2147483647;

export interface OperationLimits {
  readonly concurrency: OperationConcurrency;
  readonly maxConcurrency: number;
  readonly maxQueued: number;
  readonly timeoutMs: number | undefined;
  readonly retainPreviousData: boolean;
}

export function validateBoundedInteger(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError('Invalid operation capacity or deadline.');
  }
  return value;
}

export function resolveOperationLimits<I, T>(options: OperationOptions<I, T>): OperationLimits {
  const { concurrency } = options;
  if (
    !['switch', 'exhaust', 'concat', 'merge'].includes(concurrency) ||
    typeof options.execute !== 'function'
  )
    throw new TypeError('Invalid operation configuration.');
  if (
    ('maxConcurrency' in options && concurrency !== 'merge') ||
    ('maxQueued' in options && concurrency !== 'merge' && concurrency !== 'concat')
  )
    throw new TypeError('Capacity does not apply to this strategy.');
  if ('retainPreviousData' in options && typeof options.retainPreviousData !== 'boolean')
    throw new TypeError('Invalid previous data option.');
  const injector: unknown = options.injector;
  if (
    'injector' in options &&
    (!injector ||
      typeof injector !== 'object' ||
      !('get' in injector) ||
      typeof injector.get !== 'function')
  )
    throw new TypeError('Invalid injector.');
  return {
    concurrency,
    maxConcurrency:
      'maxConcurrency' in options
        ? validateBoundedInteger(options.maxConcurrency, 1, MAX_CONCURRENCY)
        : concurrency === 'merge'
          ? DEFAULT_MERGE_CONCURRENCY
          : 1,
    maxQueued:
      'maxQueued' in options
        ? validateBoundedInteger(options.maxQueued, 0, MAX_QUEUE_CAPACITY)
        : concurrency === 'concat' || concurrency === 'merge'
          ? DEFAULT_QUEUE_CAPACITY
          : 0,
    timeoutMs:
      'timeoutMs' in options
        ? validateBoundedInteger(options.timeoutMs, 1, MAX_TIMER_DELAY)
        : undefined,
    retainPreviousData: options.retainPreviousData ?? false,
  };
}
