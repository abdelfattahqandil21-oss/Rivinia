import { Component, DOCUMENT, inject, REQUEST } from '@angular/core';
import { tableColumn } from '@rivinia/table';
import { RiviniaTableComponent } from '@rivinia/table/ui';

interface RecordRow {
  readonly id: number;
  readonly organization: string;
}
const columns = [tableColumn<RecordRow>().accessor('organization', { header: 'Organization' })];

@Component({
  selector: 'table-consumer',
  imports: [RiviniaTableComponent],
  template: `<rv-table [rows]="rows" [columns]="columns" rowKey="id" caption="Request report" />`,
})
export class DynamicTableConsumer {
  protected readonly columns = columns;
  protected readonly rows: readonly RecordRow[] = [
    {
      id: 1,
      organization: new URL(this.url()).searchParams.get('organization') ?? 'default',
    },
  ];

  private url(): string {
    return inject(REQUEST, { optional: true })?.url ?? inject(DOCUMENT).location.href;
  }
}
