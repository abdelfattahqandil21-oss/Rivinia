import { describe, expect, it, vi } from 'vitest';
import { createLanguageModel } from '../../projects/i18n/src/lib/models/language';
import {
  lookupDictionary,
  normalizeDictionary,
} from '../../projects/i18n/src/lib/messages/dictionary';
import { formatIcu } from '../../projects/i18n/src/public-api';
describe('language model', () => {
  const languages = [
    { id: 'en', dir: 'ltr' },
    { id: 'ar', dir: 'rtl', locale: 'ar-EG' },
  ] as const;
  it('resolves stored, detected and default language in order', () => {
    const model = createLanguageModel({ languages });
    expect(model.resolveStartup('en', ['ar-EG'])).toBe('en');
    expect(model.resolveStartup('missing', ['ar'])).toBe('ar');
    expect(model.resolveStartup(undefined, ['de'])).toBe('en');
    expect(model.find('ar')?.locale).toBe('ar-EG');
  });
  it('rejects duplicate or invalid language configurations', () => {
    expect(() => createLanguageModel({ languages: [languages[0], languages[0]] })).toThrow();
    expect(() => createLanguageModel({ languages: [] })).toThrow();
    expect(() =>
      createLanguageModel({ languages: [{ id: 'custom', dir: 'rtl', locale: 'bad locale' }] }),
    ).toThrow();
    expect(() =>
      createLanguageModel({ languages: [languages[0], { id: 'EN', dir: 'ltr' }] }),
    ).toThrow();
  });
});
describe('dictionary normalization', () => {
  it('preserves false, zero and empty text, prioritizes literal dotted keys and snapshots input', () => {
    const source = {
      nested: { label: 'nested', flag: false, zero: 0, empty: '' },
      'nested.label': 'flat',
    };
    const dictionary = normalizeDictionary(source);
    source.nested.label = 'changed';
    expect(lookupDictionary(dictionary, 'nested.label')).toBe('flat');
    expect(lookupDictionary(dictionary, 'nested.flag')).toBe(false);
    expect(lookupDictionary(dictionary, 'nested.zero')).toBe(0);
    expect(lookupDictionary(dictionary, 'nested.empty')).toBe('');
    expect(lookupDictionary(dictionary, 'nested.toString')).toBeUndefined();
    expect(Object.isFrozen(dictionary['nested'])).toBe(true);
  });
  it('rejects unsafe keys, accessors, non-finite values, cycles and unsupported leaves', () => {
    const getter = vi.fn(() => 'not read');
    const cyclic: Record<string, unknown> = {};
    cyclic['self'] = cyclic;
    for (const input of [
      { 'a.__proto__.b': 'x' },
      { x: Infinity },
      { x: null },
      { x: [] },
      cyclic,
      Object.defineProperty({}, 'x', { enumerable: true, get: getter }),
    ]) {
      expect(() => normalizeDictionary(input)).toThrow();
    }
    expect(getter).not.toHaveBeenCalled();
  });
});
describe('bounded ICU', () => {
  it('keeps inherited and absent arguments raw, including plural/select', () => {
    const template = '{toString} {n, plural, other {# items}} {x, select, other {other}}';
    expect(formatIcu(template, {}, 'en')).toBe(template);
  });
  it('does not truncate trailing unmatched braces or over-limit input', () => {
    expect(formatIcu('left } right', {}, 'en')).toBe('left } right');
    const text = 'a'.repeat(16385);
    expect(formatIcu(text, {}, 'en')).toBe(text);
  });
  it('formats civil dates independently of requested instant timezone', () => {
    const template = '{day, date, short}';
    const params = { day: '2026-11-26' };
    expect(formatIcu(template, params, 'en-US', { timeZone: 'Pacific/Honolulu' })).toBe(
      formatIcu(template, params, 'en-US', { timeZone: 'Asia/Tokyo' }),
    );
  });
});
