import { booleanAttribute, computed, contentChild, Directive, input } from '@angular/core';
import { resolveTableFieldHeader, type TableFieldColumn } from '@rivinia/table';
import {
  RiviniaTableNamedCellDirective,
  RiviniaTableHeaderDirective,
} from './table-templates.directive';

/** Declarative field descriptor. No row instances or DOM cells are owned here. */
@Directive({ selector: 'rv-column' })
export class RiviniaTableColumnDirective {
  readonly field = input.required<string>();
  readonly id = input<string>();
  readonly header = input<string>();
  readonly width = input<string>();
  readonly minWidth = input<string>();
  readonly maxWidth = input<string>();
  readonly headerClass = input<string>();
  readonly cellClass = input<string>();
  readonly align = input<'start' | 'center' | 'end'>();
  readonly headerAlign = input<'start' | 'center' | 'end'>();
  readonly sortable = input<boolean | undefined, unknown>(undefined, {
    transform: booleanAttribute,
  });
  readonly searchable = input<boolean | undefined, unknown>(undefined, {
    transform: booleanAttribute,
  });
  readonly filterable = input<boolean | undefined, unknown>(undefined, {
    transform: booleanAttribute,
  });
  readonly editable = input<boolean | undefined, unknown>(undefined, {
    transform: booleanAttribute,
  });
  readonly hidden = input(false, { transform: booleanAttribute });
  readonly rowHeader = input(false, { transform: booleanAttribute });
  readonly cell = contentChild(RiviniaTableNamedCellDirective, { descendants: false });
  readonly heading = contentChild(RiviniaTableHeaderDirective, { descendants: false });
  readonly columnId = computed(() => this.id() ?? this.field());
  readonly definition = computed<TableFieldColumn<Record<string, unknown>>>(() => {
    const id = this.id();
    const headerClass = this.headerClass();
    const cellClass = this.cellClass();
    const width = this.width();
    const minWidth = this.minWidth();
    const maxWidth = this.maxWidth();
    const align = this.align();
    const headerAlign = this.headerAlign();
    const sortable = this.sortable();
    const searchable = this.searchable();
    const filterable = this.filterable();
    const editable = this.editable();
    return {
      field: this.field(),
      ...(id !== undefined && { id }),
      // Read the header only during presentation; language changes do not replace the descriptor.
      header: () => this.header() ?? resolveTableFieldHeader(this.field()),
      ...(headerClass !== undefined && { headerClass }),
      ...(cellClass !== undefined && { cellClass }),
      ...(width !== undefined && { width }),
      ...(minWidth !== undefined && { minWidth }),
      ...(maxWidth !== undefined && { maxWidth }),
      ...(align !== undefined && { align }),
      ...(headerAlign !== undefined && { headerAlign }),
      ...(sortable !== undefined && { sortable }),
      ...(searchable !== undefined && { searchable }),
      ...(filterable !== undefined && { filterable }),
      ...(editable !== undefined && { editable }),
      hidden: this.hidden(),
      rowHeader: this.rowHeader(),
    };
  });
}
