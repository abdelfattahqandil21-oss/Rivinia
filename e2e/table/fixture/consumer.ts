import { Component, signal } from '@angular/core';
import { ColumnConsumer } from './column-consumer';
import { TableEnterprise } from './enterprise';
import { TableControlled } from './controlled';
import { tableColumn } from '@rivinia/table';
import { RiviniaTableCellDirective, RiviniaTableComponent } from '@rivinia/table/ui';

interface RecordRow {
  id: number;
  name: string;
  active: boolean;
  detail: { count: number };
}

const column = tableColumn<RecordRow>();
const name = column.accessor('name', { header: 'Name', rowHeader: true });
const detail = column.accessor('detail', { header: 'Detail' });
const active = column.accessor('active', { header: 'Active' });
const replacement = column.accessor('active', {
  id: 'name',
  header: 'Replacement',
  rowHeader: true,
});
const id = column.accessor('id', { header: 'ID' });
const count = column.computed('count', { header: 'Count', accessor: (row) => row.detail.count });

@Component({
  selector: 'table-consumer',
  styles: `
    :host {
      display: block;
      font:
        0.875rem/1.5 system-ui,
        sans-serif;
      padding: 0.75rem;
    }
    rv-table {
      margin-block: 1rem 1.5rem;
    }
    :host > button,
    :host > label > select {
      font: inherit;
      color: CanvasText;
      background: Canvas;
      border: 1px solid GrayText;
      border-radius: 0.5rem;
      padding: 0.375rem 0.75rem;
      margin: 0.125rem;
      cursor: pointer;
    }
    :host > button:focus-visible,
    :host > label > select:focus-visible {
      outline: 2px solid Highlight;
      outline-offset: 2px;
    }
  `,
  imports: [
    RiviniaTableComponent,
    RiviniaTableCellDirective,
    TableEnterprise,
    ColumnConsumer,
    TableControlled,
  ],
  template: `
    <button (click)="replace()">Replace</button>
    <button (click)="reject()">Reject</button>
    <button (click)="replaceDescriptor()">Replace descriptor</button>
    <button (click)="shown.update(toggle)">Toggle</button>
    <button (click)="setSize(0)">Clear</button>
    <button (click)="setSize(100)">Render 100</button>
    <button (click)="setSize(1000)">Render 1000</button>
    <button (click)="setSize(10000)">Render 10000</button>
    @if (shown()) {
      <rv-table
        [rows]="rows()"
        [columns]="columns()"
        rowKey="id"
        caption="Records"
        [showIndex]="true"
      >
        <ng-template
          [rvTableCell]="name"
          let-row
          let-value="value"
          let-rowId="rowId"
          let-columnId="columnId"
          let-rowIndex="rowIndex"
        >
          <span [attr.data-position]="rowId + ':' + columnId + ':' + rowIndex">
            {{ value.toUpperCase() }} ({{ row.id }})
          </span>
        </ng-template>
        <ng-template [rvTableCell]="detail" let-value="value">{{ value.count }}</ng-template>
        <ng-template [rvTableCell]="count" let-value="value" let-index="columnIndex">
          {{ value.toFixed(1) }} / {{ index }}
        </ng-template>
        <ng-template [rvTableCell]="active" let-value="value">{{ truth(value) }}</ng-template>
      </rv-table>
    }
    <rv-table [rows]="empty" [columns]="columns()" [rowKey]="key" caption="Empty" />
    <table-enterprise />
    <column-consumer />
    <table-controlled />
  `,
})
export class TableConsumer {
  readonly name = name;
  readonly detail = detail;
  readonly count = count;
  readonly active = active;
  readonly empty: readonly RecordRow[] = [];
  readonly key = (row: RecordRow) => row.id;
  readonly shown = signal(true);
  readonly rows = signal<readonly RecordRow[]>([
    { id: 0, name: 'alpha', active: true, detail: { count: 2 } },
    { id: 1, name: 'beta', active: false, detail: { count: 3 } },
  ]);
  readonly columns = signal([name, detail, active, count, id]);
  readonly toggle = (shown: boolean) => !shown;

  setSize(size: number): void {
    this.rows.set(
      Array.from({ length: size }, (_, id) => ({
        id,
        name: `record ${String(id)}`,
        active: id % 2 === 0,
        detail: { count: id },
      })),
    );
  }

  truth(value: boolean): string {
    return value ? 'Yes' : 'No';
  }

  replace(): void {
    this.rows.update((rows) => rows.map((row) => ({ ...row, name: row.name + '!' })).reverse());
    this.columns.update((columns) => [...columns].reverse());
  }

  replaceDescriptor(): void {
    this.columns.update((columns) =>
      columns.map((item) => (item.id === 'name' ? replacement : item)),
    );
  }

  reject(): void {
    this.rows.update((rows) => [...rows, ...rows]);
  }
}
