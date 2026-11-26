import { describe, expect, it } from 'vitest';
import {
  resolveLanguageDisplayName,
  resolveToggleTarget,
} from '../../projects/i18n/src/ui/language-view';

const languages = [
  { id: 'en', displayName: 'English' },
  { id: 'ar', displayName: 'العربية' },
] as const;

describe('language control projection', () => {
  it('selects the destination rather than the current language', () => {
    expect(resolveToggleTarget(languages, 'en')?.id).toBe('ar');
    expect(resolveToggleTarget(languages, 'ar')?.id).toBe('en');
  });
  it('renders no destination for zero or one language', () => {
    expect(resolveToggleTarget([], undefined)).toBeUndefined();
    expect(resolveToggleTarget([languages[0]], 'en')).toBeUndefined();
  });
  it('does not invent a current language', () => {
    expect(resolveToggleTarget(languages, undefined)).toBeUndefined();
  });
  it('rejects duplicate language identities', () => {
    expect(resolveToggleTarget([languages[0], languages[0]], 'en')).toBeUndefined();
  });
  it('preserves explicit native display text', () => {
    expect(resolveLanguageDisplayName(languages[1])).toBe('العربية');
  });
  it('uses the id when Intl cannot resolve a locale', () => {
    expect(resolveLanguageDisplayName({ id: 'invalid_locale' })).toBe('invalid_locale');
  });
});
