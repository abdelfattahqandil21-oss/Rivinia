import { describe, expect, it } from 'vitest';
import { joinUrl, resolveRiviniaApiUrl } from '../../projects/http/src/public-api';

describe('joinUrl', () => {
  it('joins URL path boundaries without duplicate slashes', () => {
    expect(joinUrl('https://api.example.com/', '/users')).toBe('https://api.example.com/users');
    expect(joinUrl('https://api.example.com', 'users')).toBe('https://api.example.com/users');
    expect(joinUrl('https://api.example.com///', '///users?q=a%20b')).toBe(
      'https://api.example.com/users?q=a%20b',
    );
  });
  it('keeps absolute endpoints unchanged and returns base for empty paths', () => {
    expect(joinUrl('https://api.example.com', 'https://other.test/x')).toBe('https://other.test/x');
    expect(joinUrl('https://api.example.com/', '')).toBe('https://api.example.com');
  });
  it('documents the empty-base relative-path convention', () => {
    expect(joinUrl('', 'users?q=1')).toBe('/users?q=1');
  });
});

describe('strict API URL resolution', () => {
  it.each([
    ['https://API.test/v1', '/item~1/', 'https://api.test/v1/item~1/'],
    ['https://api.test/v1/', 'item_2', 'https://api.test/v1/item_2'],
    ['http://[::1]:8080/api', '', 'http://[::1]:8080/api/'],
    ['https://api.test', '/', 'https://api.test/'],
  ])('resolves %s and %s', (base, path, expected) => {
    expect(resolveRiviniaApiUrl(base, path)).toBe(expected);
  });
  it.each([
    '//host',
    '/../v10/x',
    './x',
    'a/../b',
    'a//b',
    'a%2fb',
    '%2e',
    'a\\b',
    'a b',
    'a\nb',
    'a?x',
    'a#x',
    'https://foreign.test',
  ])('rejects endpoint %j', (path) => {
    expect(() => resolveRiviniaApiUrl('https://api.test/v1', path)).toThrow(
      'Invalid API base or endpoint.',
    );
  });
  it.each([
    'https://user@host',
    'https://host./',
    'https://127.1',
    'https://0x7f000001',
    'https://host/a/../b',
    'https://host/a//b',
    'https://host:99999',
    '//host',
    'ftp://host',
    'https://host?x',
    'https://host/#x',
    'https://host\n',
  ])('rejects base %j without disclosing it', (base) => {
    expect(() => resolveRiviniaApiUrl(base, 'x')).toThrow(/^Invalid API base or endpoint\.$/);
  });
});
