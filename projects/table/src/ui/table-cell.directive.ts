import { Directive, TemplateRef, inject, input } from '@angular/core';
import type { TableCellContext, TableColumn } from '@rivinia/table';

@Directive({ selector: 'ng-template[rvTableCell]' })
export class RiviniaTableCellDirective<TRow, TValue> {
  readonly column = input.required<TableColumn<TRow, TValue>>({ alias: 'rvTableCell' });
  readonly template = inject<TemplateRef<TableCellContext<TRow, TValue>>>(TemplateRef);
  static ngTemplateContextGuard<TRow, TValue>(
    directive: RiviniaTableCellDirective<TRow, TValue>,
    context: unknown,
  ): context is TableCellContext<TRow, TValue> {
    return (
      directive instanceof RiviniaTableCellDirective &&
      typeof context === 'object' &&
      context !== null &&
      '$implicit' in context &&
      'value' in context
    );
  }
}
