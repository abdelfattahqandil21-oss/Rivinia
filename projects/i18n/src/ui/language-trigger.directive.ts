import { Directive, inject, TemplateRef } from '@angular/core';
import type { LanguageTriggerContext } from './language-control.types';

/** Marks an optional template inside the native toggle button. */
@Directive({ selector: 'ng-template[rvLanguageTrigger]', standalone: true })
export class RiviniaLanguageTriggerDirective {
  readonly template = inject<TemplateRef<LanguageTriggerContext>>(TemplateRef);

  static ngTemplateContextGuard(
    directive: RiviniaLanguageTriggerDirective,
    context: unknown,
  ): context is LanguageTriggerContext {
    return (
      directive instanceof RiviniaLanguageTriggerDirective &&
      typeof context === 'object' &&
      context !== null &&
      '$implicit' in context &&
      'busy' in context &&
      typeof context.busy === 'boolean' &&
      typeof context.$implicit === 'object' &&
      context.$implicit !== null &&
      'id' in context.$implicit &&
      typeof context.$implicit.id === 'string'
    );
  }
}
