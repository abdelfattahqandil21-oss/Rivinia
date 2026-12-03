import { Component, computed, signal } from '@angular/core';
import {
  tableColumn,
  type TableCellEdit,
  type TableId,
  type TableQueryContext,
} from '@rivinia/table';
import { aggregateTableRows } from '@rivinia/table/headless';
import {
  RiviniaTableCellDirective,
  RiviniaTableComponent,
  RiviniaTableToolbarDirective,
  type TableAppearance,
} from '@rivinia/table/ui';

interface Item {
  id: number;
  name: string;
  department: string;
  state: string;
  budget: number;
}

const department = { id: 'department', label: 'Organization' };
const accounting = { id: 'accounting', label: 'Accounting' };
const classification = { id: 'classification', label: 'Classification' };
const factory = tableColumn<Item>();
const name = factory.accessor('name', { header: 'Name', rowHeader: true, sortable: true });
const unit = factory.accessor('department', {
  header: 'Department',
  headerPath: [department, classification],
  rowSpan: ({ absoluteRowIndex }) => (absoluteRowIndex === 0 ? 2 : 1),
  colSpan: ({ absoluteRowIndex }) => (absoluteRowIndex === 0 ? 2 : 1),
});
const state = factory.accessor('state', {
  header: 'State',
  headerPath: [department, classification],
});
const budget = factory.accessor('budget', {
  header: 'Budget',
  headerPath: [accounting],
  sortable: true,
  filterable: true,
  editable: true,
});

@Component({
  selector: 'table-enterprise',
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
    .enterprise-filter-toolbar {
      display: grid;
      gap: 0.75rem;
    }
    .enterprise-filter-row {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.75rem;
    }
    .enterprise-filter-row label {
      display: grid;
      gap: 0.25rem;
    }
    .enterprise-filter-toolbar input,
    .enterprise-filter-toolbar select {
      min-inline-size: 0;
      font: inherit;
      padding: 0.375rem 0.5rem;
    }
    .enterprise-filter-actions {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    @media (max-width: 36rem) {
      .enterprise-filter-row {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  imports: [RiviniaTableComponent, RiviniaTableCellDirective, RiviniaTableToolbarDirective],
  template: `
    <label>
      Report appearance
      <select #appearance (change)="chooseAppearance(appearance.value)">
        @for (variant of appearances; track variant) {
          <option [value]="variant" [selected]="variant === selectedAppearance()">
            {{ variant }}
          </option>
        }
      </select>
    </label>
    <rv-table
      #report
      [datasetKey]="dataset()"
      [rows]="rows()"
      [columns]="columns"
      rowKey="id"
      tableId="enterprise-report"
      caption="Enterprise report"
      [appearance]="selectedAppearance()"
      density="compact"
      [searchable]="true"
      [pagination]="true"
      [pageSize]="2"
      [footer]="summary"
      [pendingHidden]="pendingHidden()"
      selectionMode="multiple"
      [stickyHeader]="true"
      (cellEdit)="edit($event)"
      (selectionChange)="selected.set($event)"
    >
      <ng-template
        [rvTableCell]="budgetColumn"
        let-value="value"
        let-rowIndex="rowIndex"
        let-absolute="absoluteRowIndex"
      >
        <span [attr.data-row-index]="rowIndex" [attr.data-absolute-index]="absolute">{{
          value
        }}</span>
      </ng-template>
    </rv-table>
    <rv-table
      #customToolbarTable
      [rows]="toolbarRows()"
      [columns]="remoteColumns"
      rowKey="id"
      caption="Custom toolbar records"
      [searchable]="true"
    >
      <ng-template rvToolbar>
        <div class="enterprise-filter-toolbar" role="group" aria-label="Custom toolbar filters">
          <div class="enterprise-filter-row">
            <label>
              Search records
              <input
                type="text"
                aria-label="Search records"
                [value]="toolbarSearch()"
                (input)="setToolbarSearch($any($event.target).value)"
              />
            </label>
            <label>
              Record state
              <select
                aria-label="Record state"
                [value]="toolbarState()"
                (change)="setToolbarState($any($event.target).value)"
              >
                <option value="all">All</option>
                <option value="Active">Active</option>
                <option value="Open">Open</option>
              </select>
            </label>
          </div>
          <div class="enterprise-filter-row">
            <label>
              From date
              <input type="date" aria-label="From date" />
            </label>
            <label>
              Mobile number
              <input type="tel" aria-label="Mobile number" />
            </label>
          </div>
          <div class="enterprise-filter-actions">
            <button type="button" (click)="resetToolbar()">Reset filters</button>
            <output aria-label="Custom toolbar result count">{{ toolbarRows().length }}</output>
          </div>
        </div>
      </ng-template>
    </rv-table>
    <output aria-label="Custom toolbar table query">{{
      customToolbarTable.state.query().search
    }}</output>

    <button type="button" (click)="dataset.set('second')">Change dataset</button>
    <button type="button" (click)="hideSharedServices()">Hide shared services</button>
    <button type="button" (click)="replaceSharedServices()">Replace shared services</button>
    <button type="button" (click)="hideCompliance()">Hide compliance</button>
    <button type="button" (click)="restoreCompliance()">Reject deletion</button>
    <ng-template #summary>
      <tr>
        <th scope="row">Summary</th>
        <td colspan="3">Operations budget</td>
        <td>{{ budgetTotal() }}</td>
      </tr>
    </ng-template>
    <output aria-label="Last edit coordinates">{{ lastEditCoordinates() }}</output>
    <output aria-label="Selected rows">{{ selected().length }}</output>
    <rv-table
      [rows]="rows()"
      [columns]="detailsColumns"
      [datasetKey]="dataset()"
      rowKey="id"
      tableId="contract-details"
      caption="Contract details"
      [rowEditing]="true"
      (rowEdit)="editRow($event)"
      (cellEdit)="edit($event)"
      [groupBy]="groupByDepartment"
      [rowDetails]="detail"
    >
      <ng-template
        [rvTableCell]="detailsBudgetColumn"
        let-value="value"
        let-rowIndex="rowIndex"
        let-absolute="absoluteRowIndex"
      >
        <span [attr.data-row-index]="rowIndex" [attr.data-absolute-index]="absolute">{{
          value
        }}</span>
      </ng-template>
    </rv-table>
    <rv-table
      #remote
      [datasetKey]="dataset()"
      [rows]="empty"
      [columns]="remoteColumns"
      rowKey="id"
      caption="Remote records"
      [load]="loadPage"
      [initialPage]="initialPage"
      [pagination]="true"
      [pageSize]="1"
      selectionMode="multiple"
      (selectionChange)="remoteSelection.set($event)"
    />
    <rv-table
      [rows]="virtualRows()"
      [columns]="remoteColumns"
      rowKey="id"
      caption="Virtual records"
      [virtualization]="virtualization"
    />
    <button type="button" (click)="shrinkVirtualRows()">Replace virtual rows</button>
    <button type="button" (click)="remote.refresh()">Refresh remote dataset</button>
    <output aria-label="Remote selected rows">{{ remoteSelection().length }}</output>
    <ng-template #detail let-item>
      <rv-table [rows]="[item]" [columns]="detailsColumns" rowKey="id" caption="Nested record" />
    </ng-template>
  `,
})
export class TableEnterprise {
  protected readonly appearances: readonly TableAppearance[] = [
    'outline',
    'filled',
    'underline',
    'plain',
    'grid',
  ];
  protected readonly selectedAppearance = signal<TableAppearance>('grid');
  protected readonly dataset = signal('first');

  protected chooseAppearance(value: string): void {
    const next = this.appearances.find((item) => item === value);
    if (next) this.selectedAppearance.set(next);
  }

  protected readonly budgetColumn = budget;
  protected readonly columns = [name, unit, state, budget];
  protected readonly detailsBudgetColumn = factory.accessor('budget', {
    header: 'Budget',
    editable: true,
    sortable: true,
  });
  protected readonly detailsColumns = [name, this.detailsBudgetColumn];
  protected readonly rows = signal<readonly Item[]>([
    { id: 1, name: 'Shared services', department: 'Operations', state: 'Active', budget: 10 },
    { id: 2, name: 'Logistics', department: 'Operations', state: 'Active', budget: 20 },
    { id: 3, name: 'Compliance', department: 'Governance', state: 'Open', budget: 30 },
  ]);
  protected readonly empty: readonly Item[] = [];
  protected readonly remoteColumns = [name];
  protected readonly virtualization = { rowHeight: 32, viewportHeight: 192, overscan: 3 };
  protected readonly large = Array.from({ length: 10_000 }, (_, id) => ({
    id,
    name: 'Virtual ' + String(id),
    department: 'Local',
    state: 'Open',
    budget: 0,
  }));
  protected readonly virtualRows = signal(this.large);

  protected shrinkVirtualRows(): void {
    this.virtualRows.set(this.large.slice(0, 100));
  }

  protected readonly remoteSelection = signal<readonly TableId[]>([]);
  protected readonly initialPage = {
    kind: 'page' as const,
    rows: this.rows().slice(0, 1),
    total: this.rows().length,
  };
  protected readonly loadPage = (request: TableQueryContext<Item>): void => {
    const page = request.query.pagination;
    const start = page ? page.pageIndex * page.pageSize : 0;
    request.commit({
      kind: 'page',
      rows: this.rows().slice(start, start + (page?.pageSize ?? this.rows().length)),
      total: this.rows().length,
    });
  };
  private readonly toolbarSource: readonly Item[] = [
    { id: 101, name: 'Shared services', department: 'Operations', state: 'Active', budget: 10 },
    { id: 102, name: 'Logistics', department: 'Operations', state: 'Active', budget: 20 },
    { id: 103, name: 'Compliance', department: 'Governance', state: 'Open', budget: 30 },
  ];
  protected readonly toolbarSearch = signal('');
  protected readonly toolbarState = signal('all');
  protected readonly toolbarRows = computed(() => {
    const search = this.toolbarSearch().trim().toLocaleLowerCase();
    const state = this.toolbarState();
    return this.toolbarSource.filter(
      (row) =>
        (!search || row.name.toLocaleLowerCase().includes(search)) &&
        (state === 'all' || row.state === state),
    );
  });

  protected setToolbarSearch(value: string): void {
    this.toolbarSearch.set(value);
  }

  protected setToolbarState(value: string): void {
    this.toolbarState.set(value);
  }

  protected resetToolbar(): void {
    this.toolbarSearch.set('');
    this.toolbarState.set('all');
  }

  protected readonly pendingHidden = signal<ReadonlySet<TableId>>(new Set());
  protected replaceSharedServices(): void {
    this.rows.update((rows) =>
      rows.map((row) => (row.id === 1 ? { ...row, budget: row.budget + 100 } : row)),
    );
  }

  protected hideSharedServices(): void {
    this.pendingHidden.set(new Set([1]));
  }

  protected hideCompliance(): void {
    this.pendingHidden.set(new Set([3]));
  }
  protected restoreCompliance(): void {
    this.pendingHidden.set(new Set());
  }
  protected readonly groupByDepartment = (item: Item) => ({
    id: item.department,
    label: item.department,
  });
  protected readonly selected = signal<readonly TableId[]>([]);
  protected budgetTotal(): number {
    return aggregateTableRows(this.rows(), (row) => row.budget).sum;
  }
  protected editRow(changes: readonly TableCellEdit<Item>[]): void {
    for (const change of changes) this.edit(change);
  }

  protected readonly lastEditCoordinates = signal('');

  protected edit(change: TableCellEdit<Item>): void {
    this.lastEditCoordinates.set(`${String(change.rowIndex)}:${String(change.absoluteRowIndex)}`);
    const value = change.newValue;
    if (typeof value !== 'number') return;
    this.rows.update((rows) =>
      rows.map((row) => (row.id === change.rowId ? { ...row, budget: value } : row)),
    );
  }
}
