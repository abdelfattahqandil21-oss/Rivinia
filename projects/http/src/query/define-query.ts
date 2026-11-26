import type {
  QueryDefinitionOptions,
  QueryKey,
  QueryRetentionOptions,
  RiviniaQueryDefinition,
} from './query.types';

const definitions = new WeakSet();
const MAX_TIMER_DELAY = 2147483647;

export function validateQueryInteger(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max)
    throw new RangeError('Invalid query limit or duration.');
  return value;
}

export function isDefinedQuery(value: object): boolean {
  return definitions.has(value);
}

export function defineRiviniaQuery<K extends QueryKey, T>(
  options: QueryDefinitionOptions<K, T>,
): RiviniaQueryDefinition<K, T> {
  const { load } = options;
  if (typeof load !== 'function') throw new TypeError('Invalid query loader.');
  const timeoutMs =
    'timeoutMs' in options
      ? validateQueryInteger(options.timeoutMs, 1, MAX_TIMER_DELAY)
      : undefined;
  let retention: QueryRetentionOptions | undefined;
  if ('retention' in options) {
    const value: unknown = options.retention;
    if (!value || typeof value !== 'object' || !('staleTime' in value) || !('gcTime' in value))
      throw new TypeError('Invalid query retention.');
    const staleTime = validateQueryInteger(value.staleTime, 0, MAX_TIMER_DELAY);
    const gcTime = validateQueryInteger(value.gcTime, staleTime, MAX_TIMER_DELAY);
    retention = Object.freeze({ staleTime, gcTime });
  }
  const definition = Object.freeze({ load, retention, timeoutMs });
  definitions.add(definition);
  return definition;
}
