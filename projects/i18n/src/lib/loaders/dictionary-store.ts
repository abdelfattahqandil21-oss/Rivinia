import { normalizeDictionary } from '../messages/dictionary';
import type { Dictionary } from '../messages/dictionary';
import { RiviniaLoadError } from './contracts';
import type { LoaderContext, LoaderDescriptor, TranslationLoader } from './contracts';
export type DictionaryLoadResult =
  | { readonly status: 'loaded'; readonly dictionary: Dictionary }
  | { readonly status: 'failed'; readonly error: RiviniaLoadError }
  | { readonly status: 'superseded' | 'disposed' };
interface Pending {
  readonly controller: AbortController;
  readonly promise: Promise<DictionaryLoadResult>;
  readonly settle: (result: DictionaryLoadResult) => void;
}
interface Slot {
  dictionary: Dictionary | undefined;
  loaded: boolean;
  pending: Pending | undefined;
}
export interface DictionaryStore<L extends string> {
  read(language: L): Dictionary | undefined;
  isLoaded(language: L): boolean;
  load(language: L): Promise<DictionaryLoadResult>;
  reload(language: L): Promise<DictionaryLoadResult>;
  dispose(): void;
}
/** One store per owner; one active generation per configured language. */
export function createDictionaryStore<L extends string>(
  languages: readonly L[],
  descriptor: LoaderDescriptor<L>,
  context: LoaderContext,
  seeds?: Readonly<Partial<Record<L, unknown>>>,
  restored?: ReadonlyMap<L, Dictionary>,
): DictionaryStore<L> {
  const slots = new Map<L, Slot>();
  for (const language of languages) {
    if (slots.has(language)) throw new Error('Duplicate dictionary language.');
    const dictionary =
      restored?.get(language) ??
      (seeds !== undefined && Object.hasOwn(seeds, language)
        ? normalizeDictionary(seeds[language])
        : undefined);
    slots.set(language, {
      dictionary,
      loaded: restored?.has(language) === true,
      pending: undefined,
    });
  }
  let disposed = false;
  let resolved: Promise<TranslationLoader<L>> | undefined;
  function resolve(): Promise<TranslationLoader<L>> {
    if (resolved !== undefined) return resolved;
    const attempt = Promise.resolve()
      .then(() => descriptor.resolve(context))
      .catch((error: unknown) => {
        if (resolved === attempt) resolved = undefined;
        throw error;
      });
    resolved = attempt;
    return attempt;
  }
  function start(language: L, reload: boolean): Promise<DictionaryLoadResult> {
    if (disposed) return Promise.resolve({ status: 'disposed' });
    const slot = slots.get(language);
    if (slot === undefined)
      return Promise.resolve({
        status: 'failed',
        error: new RiviniaLoadError(language, 'configuration'),
      });
    const previous = slot.pending;
    if (!reload && previous !== undefined) return previous.promise;
    if (!reload && slot.loaded && slot.dictionary !== undefined)
      return Promise.resolve({ status: 'loaded', dictionary: slot.dictionary });
    const controller = new AbortController();
    let complete: ((result: DictionaryLoadResult) => void) | undefined;
    const promise = new Promise<DictionaryLoadResult>((resolvePromise) => {
      complete = resolvePromise;
    });
    const settle = (result: DictionaryLoadResult): void => {
      complete?.(result);
      complete = undefined;
    };
    const pending = { controller, promise, settle };
    slot.pending = pending;
    // Publish before abort: a synchronous abort listener may start another reload.
    if (previous !== undefined) {
      previous.settle({ status: 'superseded' });
      previous.controller.abort();
    }
    const current = (): boolean => !disposed && slot.pending === pending;
    const execute = async (): Promise<void> => {
      if (!current()) return;
      let result: DictionaryLoadResult;
      try {
        const loader = await resolve();
        if (!current()) return;
        const input = await loader.load(language, context, controller.signal);
        if (!current()) return;
        try {
          result = { status: 'loaded', dictionary: normalizeDictionary(input) };
        } catch {
          result = { status: 'failed', error: new RiviniaLoadError(language, 'payload') };
        }
      } catch (error: unknown) {
        result = {
          status: 'failed',
          error:
            error instanceof RiviniaLoadError
              ? new RiviniaLoadError(language, error.reason, error.status)
              : new RiviniaLoadError(language, 'custom'),
        };
      }
      if (!current()) return;
      slot.pending = undefined;
      if (result.status === 'loaded') {
        slot.dictionary = result.dictionary;
        slot.loaded = true;
      }
      settle(result);
    };
    // All loader failures are converted to results inside execute.
    execute().catch(() => {
      if (!current()) return;
      slot.pending = undefined;
      settle({ status: 'failed', error: new RiviniaLoadError(language, 'custom') });
    });
    return promise;
  }
  return {
    read: (language) => slots.get(language)?.dictionary,
    isLoaded: (language) => slots.get(language)?.loaded === true,
    load: (language) => start(language, false),
    reload: (language) => start(language, true),
    dispose() {
      if (disposed) return;
      disposed = true;
      const pending = Array.from(slots.values(), (slot) => {
        const entry = slot.pending;
        slot.pending = undefined;
        slot.dictionary = undefined;
        return entry;
      });
      slots.clear();
      resolved = undefined;
      for (const entry of pending) {
        if (entry === undefined) continue;
        entry.settle({ status: 'disposed' });
        entry.controller.abort();
      }
    },
  };
}
