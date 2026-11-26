import { RiviniaLoadError } from './contracts';
import type { LoaderContext } from './contracts';
export function languageSegment(language: string): string {
  if (language === '' || language === '.' || language === '..')
    throw new Error('Invalid language path segment.');
  return encodeURIComponent(language);
}
export async function fetchDictionary(
  language: string,
  path: string,
  context: LoaderContext,
  signal: AbortSignal,
  init: RequestInit = {},
): Promise<unknown> {
  let url: URL;
  try {
    url = context.baseUrl === undefined ? new URL(path) : new URL(path, context.baseUrl);
    if (
      (url.protocol !== 'http:' && url.protocol !== 'https:') ||
      url.username !== '' ||
      url.password !== ''
    )
      throw new Error('Unsupported dictionary URL.');
  } catch {
    throw new RiviniaLoadError(language, 'configuration');
  }
  let response: Response;
  try {
    const transport = context.fetch ?? globalThis.fetch;
    response = await transport(url, { ...init, signal });
  } catch {
    throw new RiviniaLoadError(language, signal.aborted ? 'aborted' : 'network');
  }
  if (!response.ok) throw new RiviniaLoadError(language, 'http', response.status);
  try {
    const payload: unknown = await response.json();
    return payload;
  } catch {
    throw new RiviniaLoadError(language, signal.aborted ? 'aborted' : 'payload');
  }
}
