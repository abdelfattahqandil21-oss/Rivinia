import { Directive, TemplateRef, inject, input } from '@angular/core';
import type { ThemeMode } from '@rivinia/theme/headless';

@Directive({ selector: 'ng-template[rvThemeIcon]', standalone: true })
export class RiviniaThemeIconTemplateDirective {
  readonly mode = input.required<ThemeMode>({ alias: 'rvThemeIcon' });
  readonly template = inject(TemplateRef<unknown>);
}
