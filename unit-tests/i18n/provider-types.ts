import { defineRiviniaI18n } from '../../projects/i18n/src/public-api';
const definition = defineRiviniaI18n({
  languages: [
    { id: 'en', dir: 'ltr' },
    { id: 'ar', dir: 'rtl' },
  ],
  defaultLanguage: 'en',
});
export function compileContract() {
  const service = definition.inject();
  const id: 'en' | 'ar' = service.currentLanguage();
  if (id === 'ar') return service.switchLanguage(id);
  // @ts-expect-error The definition retains its configured language union.
  return service.switchLanguage('fr');
}
export const invalid = defineRiviniaI18n({
  languages: [{ id: 'en', dir: 'ltr' }],
  // @ts-expect-error A default must name a configured language identifier.
  defaultLanguage: 'fr',
});
