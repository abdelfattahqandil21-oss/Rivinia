import { createLanguageModel } from '../../projects/i18n/src/lib/models/language';
const model = createLanguageModel({
  languages: [
    { id: 'en', dir: 'ltr' },
    { id: 'ar', dir: 'rtl' },
  ],
  defaultLanguage: 'en',
});
const valid: 'ar' | 'en' = model.defaultLanguage;
export { valid };
// @ts-expect-error The default must name a configured language ID.
createLanguageModel({ languages: [{ id: 'en', dir: 'ltr' }], defaultLanguage: 'fr' });
