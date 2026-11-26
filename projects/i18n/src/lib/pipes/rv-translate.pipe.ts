import { Pipe } from '@angular/core';
import type { PipeTransform } from '@angular/core';
import { injectRiviniaI18n } from '../providers/provide-i18n';
import type { RegisteredI18nKey, TranslateParams } from '../models/typed-keys';
@Pipe({ name: 'rvTranslate', standalone: true, pure: false })
export class RiviniaTranslatePipe implements PipeTransform {
  private readonly i18n = injectRiviniaI18n();
  transform(key: RegisteredI18nKey, params?: TranslateParams): string;
  transform(key: RegisteredI18nKey, defaultValue: string, params?: TranslateParams): string;
  transform(
    key: RegisteredI18nKey,
    value?: string | TranslateParams,
    params?: TranslateParams,
  ): string {
    return typeof value === 'string'
      ? this.i18n.translate(key, value, params)
      : this.i18n.translate(key, value);
  }
}
