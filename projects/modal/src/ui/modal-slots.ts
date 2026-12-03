import { Directive, TemplateRef, inject } from '@angular/core';
import type { ModalTemplateContext } from '@rivinia/modal';

@Directive({ selector: 'ng-template[rvModalHeader]' })
export class RiviniaModalHeaderDirective {
  readonly template = inject<TemplateRef<ModalTemplateContext>>(TemplateRef);
  static ngTemplateContextGuard(
    directive: RiviniaModalHeaderDirective,
    context: unknown,
  ): context is ModalTemplateContext {
    return (
      directive instanceof RiviniaModalHeaderDirective &&
      typeof context === 'object' &&
      context !== null &&
      '$implicit' in context &&
      'overlayId' in context
    );
  }
}
@Directive({ selector: 'ng-template[rvModalFooter]' })
export class RiviniaModalFooterDirective {
  readonly template = inject<TemplateRef<ModalTemplateContext>>(TemplateRef);
  static ngTemplateContextGuard(
    directive: RiviniaModalFooterDirective,
    context: unknown,
  ): context is ModalTemplateContext {
    return (
      directive instanceof RiviniaModalFooterDirective &&
      typeof context === 'object' &&
      context !== null &&
      '$implicit' in context &&
      'overlayId' in context
    );
  }
}
@Directive({ selector: 'ng-template[rvModalBody]' })
export class RiviniaModalBodyDirective {
  readonly template = inject<TemplateRef<ModalTemplateContext>>(TemplateRef);
  static ngTemplateContextGuard(
    directive: RiviniaModalBodyDirective,
    context: unknown,
  ): context is ModalTemplateContext {
    return (
      directive instanceof RiviniaModalBodyDirective &&
      typeof context === 'object' &&
      context !== null &&
      '$implicit' in context &&
      'overlayId' in context
    );
  }
}
