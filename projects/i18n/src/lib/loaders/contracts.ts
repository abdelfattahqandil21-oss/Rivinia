export interface LoaderContext {
  readonly platform: 'browser' | 'server';
  readonly baseUrl?: string;
  readonly fetch?: typeof fetch;
}
export interface TranslationLoader<L extends string = string> {
  load(language: L, context: LoaderContext, signal: AbortSignal): Promise<unknown>;
}
export interface LoaderDescriptor<L extends string = string> {
  resolve(context: LoaderContext): Promise<TranslationLoader<L>>;
}
export type LoadFailure = 'network' | 'http' | 'payload' | 'configuration' | 'custom' | 'aborted';
export class RiviniaLoadError extends Error {
  constructor(
    readonly language: string,
    readonly reason: LoadFailure,
    readonly status?: number,
  ) {
    super(`Dictionary load failed (${reason}).`);
    this.name = 'RiviniaLoadError';
  }
}
