import { Component, computed, signal } from '@angular/core';
import {
  tableColumn,
  type TableExternalPage,
  type TablePagination,
  type TableSort,
} from '@rivinia/table';
import { RiviniaTableComponent, RiviniaTableToolbarDirective } from '@rivinia/table/ui';

interface RecordRow {
  id: number;
  name: string;
}
const source = Array.from({ length: 6 }, (_, index) => ({
  id: index + 1,
  name: `Record ${String(index + 1)}`,
}));
const columns = [
  tableColumn<RecordRow>().accessor('name', { header: 'Name', rowHeader: true, sortable: true }),
];

@Component({
  selector: 'table-controlled',
  imports: [RiviniaTableComponent, RiviniaTableToolbarDirective],
  template: `
    <button type="button" (click)="loading.set(true)">Start controlled loading</button>
    <button type="button" (click)="accept()">Accept controlled page</button>
    <button type="button" (click)="animate.update(toggle)">Toggle page motion</button>
    <button type="button" (click)="refreshMode.update(toggle)">Toggle refresh placeholders</button>
    <rv-table
      [rows]="rows()"
      [columns]="columns"
      [externalPage]="accepted()"
      [loading]="loading()"
      [pageAnimation]="animate()"
      [refreshAppearance]="refreshMode() ? 'skeleton' : 'retain'"
      [skeletonRowCount]="3"
      [showIndex]="true"
      [striped]="true"
      [hoverable]="true"
      (pageChange)="request($event)"
      (sortChange)="sort($event)"
      rowKey="id"
      caption="Controlled records"
    >
      <ng-template rvToolbar>
        <button type="button" class="consumer-owned">Consumer action</button>
      </ng-template>
    </rv-table>
    <button type="button" (click)="showInitial.update(toggle)">Toggle initial loading</button>
    @if (showInitial()) {
      <rv-table
        [rows]="empty"
        [columns]="columns"
        rowKey="id"
        caption="Initial placeholders"
        [loading]="true"
        [pagination]="true"
        [pageSize]="20"
        [showIndex]="true"
      />
    }
    <output aria-label="Controlled requests">{{ requests() }}</output>
    <output aria-label="Controlled requested page">{{ pending().pageIndex }}</output>
  `,
})
export class TableControlled {
  protected readonly columns = columns;
  protected readonly accepted = signal<TableExternalPage>({
    pageIndex: 0,
    pageSize: 2,
    total: source.length,
  });
  protected readonly pending = signal<TablePagination>({ pageIndex: 0, pageSize: 2 });
  protected readonly requestedSort = signal<readonly TableSort[]>([]);
  protected readonly loading = signal(false);
  protected readonly animate = signal(true);
  protected readonly refreshMode = signal(false);
  protected readonly requests = signal(0);
  protected readonly showInitial = signal(false);
  protected readonly empty: readonly RecordRow[] = [];
  protected readonly toggle = (value: boolean) => !value;
  protected readonly rows = computed(() => {
    const page = this.accepted();
    const ordered = page.sorting?.[0]?.direction === 'desc' ? [...source].reverse() : source;
    return ordered.slice(page.pageIndex * page.pageSize, (page.pageIndex + 1) * page.pageSize);
  });

  protected request(page: TablePagination): void {
    this.pending.set(page);
    this.requests.update((count) => count + 1);
    this.loading.set(true);
  }

  protected sort(sorting: readonly TableSort[]): void {
    this.requestedSort.set(sorting);
    this.request({ pageIndex: 0, pageSize: this.accepted().pageSize });
  }

  protected accept(): void {
    this.accepted.set({ ...this.pending(), total: source.length, sorting: this.requestedSort() });
    this.loading.set(false);
  }
}
