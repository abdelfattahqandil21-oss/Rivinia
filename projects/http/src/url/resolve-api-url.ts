const PATH_SEGMENT_PATTERN = /^[A-Za-z0-9._~-]+$/;
const BASE_URL_PATTERN = /^(https?:\/\/)(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::([0-9]+))?(\/.*)?$/i;

function isSafePath(path: string): boolean {
  if (path === '' || path === '/') return true;
  return (
    !path.includes('//') &&
    path
      .replace(/^\/|\/$/g, '')
      .split('/')
      .every((segment) => PATH_SEGMENT_PATTERN.test(segment) && segment !== '.' && segment !== '..')
  );
}

function isSafeHost(raw: string, normalized: string): boolean {
  if (raw.startsWith('[')) return true; // The URL parser validated the IPv6 literal.
  return (
    raw.toLowerCase() === normalized &&
    raw.length <= 253 &&
    raw.split('.').every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
  );
}

export function resolveRiviniaApiUrl(base: string, endpoint: string): string {
  const invalid = () => new Error('Invalid API base or endpoint.');
  if (
    typeof base !== 'string' ||
    typeof endpoint !== 'string' ||
    /[^!-~]/.test(base) ||
    /[^!-~]/.test(endpoint)
  )
    throw invalid();
  const match = BASE_URL_PATTERN.exec(base);
  const host = match?.[2];
  if (!host || !isSafePath(match[4] ?? '') || !isSafePath(endpoint)) throw invalid();
  let directory: URL;
  try {
    directory = new URL(base);
  } catch {
    throw invalid();
  }
  if (!isSafeHost(host, directory.hostname)) throw invalid();
  if (!directory.pathname.endsWith('/')) directory.pathname += '/';
  const resolved = new URL(endpoint.replace(/^\//, ''), directory);
  if (resolved.origin !== directory.origin || !resolved.pathname.startsWith(directory.pathname))
    throw invalid();
  return resolved.href;
}
