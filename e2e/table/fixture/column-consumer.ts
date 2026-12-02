import { Component, signal } from '@angular/core';
import { defineColumns, tableColumn } from '@rivinia/table';
import {
  RiviniaTableComponent,
  RiviniaTableColumnDirective,
  RiviniaTableNamedCellDirective,
  RiviniaTableHeaderDirective,
} from '@rivinia/table/ui';

interface Row {
  id: number;
  name: string;
  salary: number;
  active: boolean;
}
@Component({
  selector: 'column-consumer',
  imports: [
    RiviniaTableComponent,
    RiviniaTableColumnDirective,
    RiviniaTableNamedCellDirective,
    RiviniaTableHeaderDirective,
  ],
  template: `
    <button type="button" (click)="arabic.set(!arabic())">Change column language</button>
    <button type="button" (click)="showSalary.set(!showSalary())">Toggle salary permission</button>
    <button type="button" (click)="loading.set(!loading())">Toggle table loading</button>
    <button type="button" (click)="pending.set(!pending())">Toggle cell pending</button>
    <button type="button" (click)="deleting.set(!deleting())">Toggle row deleting</button>
    <rv-table
      #config
      [rows]="rows"
      [columns]="columns"
      caption="Configuration columns"
      rowKey="id"
      [loading]="loading()"
      [cellPending]="isPending"
      [rowState]="rowState"
      debug
    >
      <ng-template rvCell="active" let-value="value">{{
        value ? 'Active' : 'Inactive'
      }}</ng-template>
      <ng-template rvHeader="name" let-label>{{ label }}!</ng-template>
    </rv-table>
    <output aria-label="Table status">{{ config.state.status() }}</output>
    <output aria-label="Table visible count">{{ config.state.visibleRowCount() }}</output>
    <rv-table [rows]="rows" caption="Projected columns" rowKey="id">
      @for (field of fields; track field) {
        <rv-column [field]="field" [header]="arabic() ? 'الاسم' : 'Name'" />
      }
      @if (showSalary()) {
        <rv-column field="salary" [header]="arabic() ? 'المرتب' : 'Salary'" sortable editable>
          <ng-template rvCell let-value="value">{{ value }} EGP</ng-template>
        </rv-column>
      }
      <rv-column field="active" header="Status" />
    </rv-table>
  `,
})
export class ColumnConsumer {
  readonly loading = signal(false);
  readonly pending = signal(false);
  readonly deleting = signal(false);
  readonly isPending = (row: Row, id: string) => this.pending() && row.id === 1 && id === 'salary';
  readonly rowState = (row: Row): 'deleting' | 'idle' =>
    this.deleting() && row.id === 2 ? 'deleting' : 'idle';
  readonly arabic = signal(false);
  readonly showSalary = signal(true);
  readonly rows: readonly Row[] = [
    { id: 1, name: 'Cairo', salary: 2000, active: true },
    { id: 2, name: 'Giza', salary: 100, active: false },
  ];
  readonly fields = ['name'] as const;
  private readonly column = tableColumn<Row>();
  readonly columns = defineColumns<Row>([
    'name',
    this.column.accessor('salary', {
      sortable: true,
      header: () => (this.arabic() ? 'المرتب' : 'Salary'),
      formatter: (value) => `${value.toFixed(0)} EGP`,
    }),
    'active',
  ]);
}
