import { Directive, inject, input, TemplateRef } from '@angular/core';
import type { TableCellContext } from '@rivinia/table';

/** A runtime-ID slot intentionally does not pretend to infer its parent's row type. */
@Directive({ selector: 'ng-template[rvCell]' })
export class RiviniaTableNamedCellDirective {
  readonly columnId = input('', { alias: 'rvCell' });
  readonly template = inject<TemplateRef<TableCellContext<unknown, unknown>>>(TemplateRef);
  static ngTemplateContextGuard(
    directive: RiviniaTableNamedCellDirective,
    context: unknown,
  ): context is TableCellContext<unknown, unknown> {
    return (
      directive instanceof RiviniaTableNamedCellDirective &&
      typeof context === 'object' &&
      context !== null &&
      '$implicit' in context &&
      'value' in context
    );
  }
}

export interface TableHeaderContext {
  readonly $implicit: string;
  readonly columnId: string;
}

@Directive({ selector: 'ng-template[rvHeader]' })
export class RiviniaTableHeaderDirective {
  readonly columnId = input('', { alias: 'rvHeader' });
  readonly template = inject<TemplateRef<TableHeaderContext>>(TemplateRef);
  static ngTemplateContextGuard(
    directive: RiviniaTableHeaderDirective,
    context: unknown,
  ): context is TableHeaderContext {
    return (
      directive instanceof RiviniaTableHeaderDirective &&
      typeof context === 'object' &&
      context !== null &&
      '$implicit' in context &&
      'columnId' in context
    );
  }
}

/** Context-free slot for consumer-owned filters, search controls and actions. */
@Directive({ selector: 'ng-template[rvToolbar]' })
export class RiviniaTableToolbarDirective {
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}
