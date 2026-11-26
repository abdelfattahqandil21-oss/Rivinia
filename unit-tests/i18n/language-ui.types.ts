import type { RiviniaI18n } from '../../projects/i18n/src/public-api';
import type { RiviniaLanguageManager } from '../../projects/i18n/src/ui/public-api';

export function acceptTypedManager(
  service: RiviniaI18n<'ar' | 'en'>,
): RiviniaLanguageManager<'ar' | 'en'> {
  return service;
}

export async function rejectForeignLanguage(
  manager: RiviniaLanguageManager<'ar' | 'en'>,
): Promise<void> {
  // @ts-expect-error A language outside the declared manager union cannot be selected.
  await manager.switchLanguage('fr');
}
