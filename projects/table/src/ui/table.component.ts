import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChildren,
  effect,
  inject,
  Injector,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
  TemplateRef,
} from '@angular/core';
import { resolveTableHeader } from '@rivinia/table';
import type {
  TableBehavior,
  TableColumnDefinition,
  TableColumnDefaults,
  TableCellEdit,
  TableCellContext,
  TableColumn,
  TableId,
  TableQuery,
  TableQueryHandler,
  TableResult,
  TableRowKey,
  TableCellAlignment,
} from '@rivinia/table';
import { createDiagnosticTrace, focusFirstEligible, type DiagnosticTrace } from '@rivinia/core';
import { createTable, type TableCacheOptions } from '@rivinia/table/headless';
import { RiviniaTableCellDirective } from './table-cell.directive';
import { RiviniaTableColumnDirective } from './table-column.directive';
import {
  RiviniaTableHeaderDirective,
  RiviniaTableNamedCellDirective,
} from './table-templates.directive';
import { positionColumns, type TableColumnPresentation } from './column-presentation';
import { groupTableRows, type TableRowGroup } from './row-groups';
import { createTableWindow, type TableVirtualization } from './table-window';
import {
  createTablePageTokens,
  resolveTablePageSizeOptions,
  DEFAULT_TABLE_PAGINATION_LABELS,
  type TablePageSizeContext,
  type TablePaginationLabels,
} from './table-pagination';
import { resolveHeaders, resolveSpans, tableHeaderId } from './table-layout';

interface Edit<TRow> {
  readonly id: TableId;
  readonly row: TRow;
  readonly column: TableColumn<TRow>;
  readonly draft: string;
  readonly invalid: boolean;
}

interface RowDraft<TRow> {
  readonly column: TableColumn<TRow>;
  readonly value: string;
}

interface RowEditor<TRow> {
  readonly id: TableId;
  readonly row: TRow;
  readonly drafts: readonly RowDraft<TRow>[];
  readonly invalidId?: string;
}

function draftText(value: unknown): string {
  if (value instanceof Date && Number.isFinite(value.getTime()))
    return value.toISOString().slice(0, 10);
  return typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean'
    ? String(value)
    : '';
}

export type TableAppearance = 'outline' | 'filled' | 'underline' | 'plain' | 'grid';
export type TableDensity = 'compact' | 'comfortable' | 'spacious';
export type TableHeaderAppearance = 'plain' | 'filled' | 'brand';
export type TableRowState = 'idle' | 'inserting' | 'updating' | 'deleting' | 'error';
export type TableSelectionMode = 'none' | 'single' | 'multiple';
export type TableLoadingAppearance = 'skeleton' | 'spinner' | 'none';
export interface TablePendingContext<TRow> {
  readonly $implicit: TRow;
  readonly columnId: string;
  readonly scope: 'row' | 'cell';
}

@Component({
  selector: 'rv-table',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './table.component.html',
  styleUrl: './table.component.css',
  host: {
    tabindex: '-1',
    '(focusin)': 'rememberFocus($event)',
    '(focusout)': 'releaseFocus($event)',
    '[attr.data-rv-appearance]': 'appearance()',
    '[attr.data-rv-density]': 'density()',
    '[attr.data-rv-header]': 'headerAppearance()',
    '[attr.data-rv-striped]': 'striped() ? "" : null',
    '[attr.data-rv-hoverable]': 'hoverable() ? "" : null',
    '[attr.data-rv-mutation-motion]': 'rowState() ? "" : null',
    '[attr.data-rv-sticky]': 'stickyHeader() ? "" : null',
  },
})
export class RiviniaTableComponent<TRow> {
  readonly rows = input.required<readonly TRow[]>();
  readonly columns = input<readonly TableColumnDefinition<NoInfer<TRow>>[]>();
  readonly columnDefaults = input<TableColumnDefaults<NoInfer<TRow>>>();
  readonly rowKey = input.required<TableRowKey<NoInfer<TRow>>>();
  readonly caption = input<string>();
  readonly cellAlign = input<TableCellAlignment>('start');
  readonly headerAlign = input<TableCellAlignment>();
  readonly searchLabel = input('Search');
  readonly searchPlaceholder = input('Search records…');
  readonly pageSizeOptions = input<readonly number[]>([10, 20, 50, 100]);
  readonly showPageSize = input(true, { transform: booleanAttribute });
  readonly pageSizeTemplate = input<TemplateRef<TablePageSizeContext>>();
  readonly paginationLabels = input<Partial<TablePaginationLabels>>();
  readonly tableId = input<string>();
  readonly showIndex = input(false, { transform: booleanAttribute });
  readonly searchable = input<TableBehavior<NoInfer<TRow>>>(false);
  readonly pagination = input<TableBehavior<NoInfer<TRow>>>(false);
  readonly pageSize = input(20);
  readonly locale = input('en');
  readonly load = input<TableQueryHandler<NoInfer<TRow>>>();
  readonly initialPage = input<TableResult<NoInfer<TRow>>>();
  readonly datasetKey = input<TableId>();
  readonly cache = input<boolean | TableCacheOptions>(true);
  readonly appearance = input<TableAppearance>('outline');
  readonly density = input<TableDensity>('comfortable');
  readonly headerAppearance = input<TableHeaderAppearance>('filled');
  readonly striped = input(false, { transform: booleanAttribute });
  readonly hoverable = input(false, { transform: booleanAttribute });
  readonly stickyHeader = input(false, { transform: booleanAttribute });
  readonly rowState = input<(row: NoInfer<TRow>) => TableRowState>();
  readonly pendingHidden = input<ReadonlySet<TableId>>();
  readonly loading = input(false, { transform: booleanAttribute });
  readonly dataError = input<unknown>();
  readonly loadingAppearance = input<TableLoadingAppearance>('skeleton');
  readonly rowLoadingAppearance = input<TableLoadingAppearance>('spinner');
  readonly cellLoadingAppearance = input<TableLoadingAppearance>('spinner');
  readonly cellPending = input<(row: NoInfer<TRow>, columnId: string) => boolean>();
  readonly loadingTemplate = input<TemplateRef<unknown>>();
  readonly emptyTemplate = input<TemplateRef<unknown>>();
  readonly pendingTemplate = input<TemplateRef<TablePendingContext<NoInfer<TRow>>>>();
  readonly debug = input(false, { transform: booleanAttribute });
  readonly retry = output();
  readonly selectionMode = input<TableSelectionMode>('none');
  readonly showPageSelection = input(false, { transform: booleanAttribute });
  readonly columnState = model<readonly TableColumnPresentation[]>([]);
  readonly rowDetails = input<TemplateRef<{ readonly $implicit: NoInfer<TRow> }>>();
  readonly footer = input<TemplateRef<unknown>>();
  readonly rowEditing = input(false, { transform: booleanAttribute });
  readonly virtualization = input<TableVirtualization>();
  readonly rowActions = input<
    TemplateRef<{
      readonly $implicit: NoInfer<TRow>;
      readonly rowId: TableId;
      readonly rowIndex: number;
    }>
  >();
  readonly groupBy = input<(row: NoInfer<TRow>) => TableRowGroup>();
  readonly queryChange = output<TableQuery>();
  readonly selectionChange = output<readonly TableId[]>();
  readonly cellEdit = output<TableCellEdit<TRow>>();
  readonly rowEdit = output<readonly TableCellEdit<TRow>[]>();

  private readonly projectedColumns = contentChildren(RiviniaTableColumnDirective);
  private readonly sourceColumns = computed<readonly TableColumnDefinition<TRow>[]>(() => {
    const supplied = this.columns();
    const projected = this.projectedColumns();
    if (supplied !== undefined && projected.length) {
      throw new Error('Use [columns] or rv-column definitions, not both.');
    }
    // String fields supplied by HTML are a runtime schema boundary. TS definitions remain typed.
    return (
      supplied ??
      projected.map((column) => column.definition() as unknown as TableColumnDefinition<TRow>)
    );
  });
  protected readonly table = createTable<TRow>(
    { rows: this.rows, rowKey: this.rowKey, columns: this.sourceColumns },
    this,
  );
  private readonly cells = contentChildren(RiviniaTableCellDirective);
  private readonly namedCells = contentChildren(RiviniaTableNamedCellDirective);
  private readonly namedHeaders = contentChildren(RiviniaTableHeaderDirective);
  protected readonly templates = computed(() => {
    const cells = this.cells();
    const named = this.namedCells();
    const projected = this.projectedColumns();
    const templates = new Map<object, TemplateRef<TableCellContext<unknown, unknown>>>(
      cells.map((cell) => [
        cell.column(),
        cell.template as unknown as TemplateRef<TableCellContext<unknown, unknown>>,
      ]),
    );
    const byId = new Map(
      named.filter((cell) => cell.columnId()).map((cell) => [cell.columnId(), cell.template]),
    );
    for (const column of projected) {
      const cell = column.cell();
      if (cell) byId.set(column.columnId(), cell.template);
    }
    if (byId.size) {
      for (const column of this.table.view().columns) {
        const template = byId.get(column.id);
        if (template) templates.set(column, template);
      }
    }
    return templates.size ? templates : undefined;
  });
  protected readonly headerTemplates = computed(() => {
    const templates = new Map(
      this.namedHeaders()
        .filter((header) => header.columnId())
        .map((header) => [header.columnId(), header.template]),
    );
    for (const column of this.projectedColumns()) {
      const header = column.heading();
      if (header) templates.set(column.columnId(), header.template);
    }
    return templates;
  });
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly focusedRow = signal<
    { readonly control: HTMLElement; readonly index: number } | undefined
  >(undefined);
  protected readonly editor = signal<Edit<TRow> | undefined>(undefined);
  protected readonly rowEditor = signal<RowEditor<TRow> | undefined>(undefined);
  protected readonly rowEditable = computed(() => {
    if (!this.rowEditing()) return false;
    const { columns } = this.displayView();
    return (
      columns.some((column) => column.rowEditable) &&
      !columns.some((column) => column.rowSpan !== undefined || column.colSpan !== undefined)
    );
  });
  private readonly selection = signal<ReadonlySet<TableId>>(new Set());
  protected readonly expanded = signal<ReadonlySet<TableId>>(new Set());
  protected readonly selected = this.selection.asReadonly();
  protected readonly columnPresentation = computed(() => {
    const state = this.columnState();
    if (!state.length) return undefined;
    return positionColumns(this.viewColumns(), state);
  });
  protected readonly displayView = computed(() => {
    const view = this.table.view();
    const hidden = this.pendingHidden();
    const presentation = this.columnPresentation();
    if (!hidden?.size && !presentation) return view;
    return {
      ...view,
      columns: presentation?.columns ?? view.columns,
      rows: hidden?.size ? view.rows.filter(({ id }) => !hidden.has(id)) : view.rows,
    };
  });
  protected readonly controlColumnCount = computed(
    () =>
      Number(this.showIndex()) +
      Number(this.selectionMode() !== 'none') +
      Number(!!this.rowDetails()) +
      Number(!!this.rowActions() || this.rowEditable()),
  );
  protected readonly skeletonColumns = computed(() =>
    Array.from(
      { length: this.displayView().columns.length + this.controlColumnCount() },
      (_, index) => index,
    ),
  );
  protected readonly skeletonRows = computed(() => {
    const pageSize = this.table.query().pagination?.pageSize;
    const count = pageSize === undefined ? 5 : Math.min(pageSize, 10);
    return Array.from({ length: count }, (_, index) => index);
  });
  protected readonly pageCount = computed(() => {
    const page = this.table.query().pagination;
    const total = this.displayView().total;
    return page && total !== undefined ? Math.ceil(total / page.pageSize) : undefined;
  });
  protected readonly pageTokens = computed(() => {
    const count = this.pageCount();
    return count === undefined ? [] : createTablePageTokens(this.displayView().pageIndex, count);
  });
  protected readonly pageSizeChoices = computed(() =>
    resolveTablePageSizeOptions(
      this.pageSizeOptions(),
      this.table.query().pagination?.pageSize ?? this.pageSize(),
    ),
  );
  protected readonly pageSizeTemplateContext = computed<TablePageSizeContext>(() => ({
    pageSize: this.table.query().pagination?.pageSize ?? this.pageSize(),
    options: this.pageSizeChoices(),
    setPageSize: (value) => {
      this.setPageSize(value);
    },
  }));
  protected readonly paginationText = computed(() => ({
    ...DEFAULT_TABLE_PAGINATION_LABELS,
    ...(this.paginationLabels() ?? {}),
  }));
  protected readonly pageRange = computed(() => {
    const view = this.displayView();
    return {
      start: view.rows.length ? view.start + 1 : 0,
      end: view.start + view.rows.length,
    };
  });
  protected readonly canGoNext = computed(() => {
    const page = this.table.query().pagination;
    if (!page) return false;
    const view = this.displayView();
    return view.total !== undefined
      ? view.pageIndex + 1 < Math.ceil(view.total / page.pageSize)
      : view.hasNext === true;
  });
  protected readonly canGoLast = computed(() => {
    const count = this.pageCount();
    return count !== undefined && count > 0 && this.displayView().pageIndex < count - 1;
  });
  private readonly viewColumns = computed(() => this.table.view().columns);
  protected readonly displayStatus = computed(() => {
    const status = this.table.status();
    if (status !== 'idle' || this.load()) return status;
    if (this.dataError() != null) return 'error';
    if (this.loading()) return this.displayView().rows.length ? 'refreshing' : 'loading';
    return status;
  });
  private readonly trace = signal<DiagnosticTrace | undefined>(undefined);
  readonly state = {
    status: this.displayStatus,
    loading: computed(
      () => this.displayStatus() === 'loading' || this.displayStatus() === 'refreshing',
    ),
    error: computed(
      () =>
        this.table.error() ??
        this.table.loadError() ??
        (!this.load() ? this.dataError() : undefined),
    ),
    empty: computed(
      () =>
        this.displayStatus() !== 'loading' &&
        this.displayStatus() !== 'refreshing' &&
        this.displayStatus() !== 'error' &&
        !this.displayView().rows.length,
    ),
    totalRows: computed(() => this.displayView().total),
    visibleRowCount: computed(() => this.displayView().rows.length),
    selectedIds: computed<readonly TableId[]>(() => [...this.selection()]),
    selectedCount: computed(() => this.selection().size),
    editing: computed(() => !!this.editor() || !!this.rowEditor()),
    query: this.table.query,
  } as const;

  /** Metadata only; no rows, search terms, errors or cell values are retained. */
  snapshot() {
    return {
      status: this.state.status(),
      totalRows: this.state.totalRows(),
      visibleRowCount: this.state.visibleRowCount(),
      selectedCount: this.state.selectedCount(),
      editing: this.state.editing(),
      columnCount: this.displayView().columns.length,
    };
  }

  traceSnapshot() {
    return this.trace()?.snapshot();
  }

  private record(event: 'requested' | 'resolved' | 'failed' | 'updated' | 'blocked'): void {
    this.trace()?.record({ area: 'operations', event, timestamp: Date.now() });
  }

  protected retryLoad(): void {
    if (!this.refresh()) this.retry.emit();
  }
  private readonly displayedColumns = computed(() => this.displayView().columns);
  protected readonly simpleColumns = computed(() => {
    const templates = this.templates();
    return this.displayedColumns().map((column) => ({ column, template: templates?.get(column) }));
  });
  private readonly rowHeaderColumns = computed(() =>
    this.displayedColumns().flatMap((column, index) =>
      column.rowHeader ? [{ column, index }] : [],
    ),
  );
  protected readonly headerLayout = computed(() =>
    resolveHeaders(this.displayedColumns(), this.tableId()),
  );
  private readonly scrollViewport = viewChild<ElementRef<HTMLElement>>('scrollViewport');
  private readonly scrollPosition = signal(0);
  protected readonly virtualConfig = computed(() => {
    const config = this.virtualization();
    if (!config) return undefined;
    const { columns } = this.displayView();
    if (
      this.rowState() ||
      this.cellPending() ||
      this.rowDetails() ||
      this.rowActions() ||
      this.footer() ||
      this.columnState().some((column) => column.pinned !== undefined) ||
      this.rowEditing() ||
      this.groupBy() ||
      this.selectionMode() !== 'none' ||
      this.tableId() ||
      this.table.query().pagination ||
      this.cells().length ||
      this.namedCells().length ||
      this.projectedColumns().some((column) => !!column.cell()) ||
      columns.some(
        (column) =>
          column.rowSpan !== undefined ||
          column.colSpan !== undefined ||
          column.headerPath?.length ||
          column.prepareEdit,
      )
    ) {
      return undefined;
    }
    return config;
  });
  protected readonly virtualWindow = computed(() => {
    const config = this.virtualConfig();
    return (
      config && createTableWindow(config, this.displayView().rows.length, this.scrollPosition())
    );
  });
  protected readonly renderedCount = computed(() => this.displayView().rows.length);
  protected readonly simpleBody = computed(() => {
    if (
      this.tableId() ||
      this.selectionMode() !== 'none' ||
      this.rowDetails() ||
      this.rowActions() ||
      this.rowState() ||
      this.cellPending() ||
      this.groupBy() ||
      this.virtualConfig() ||
      this.rowEditing() ||
      this.columnState().length
    )
      return false;
    return this.displayedColumns().every(
      (column) =>
        column.rowSpan === undefined &&
        column.colSpan === undefined &&
        !column.prepareEdit &&
        !column.align,
    );
  });
  protected readonly groupedBody = computed(() => {
    const { rows } = this.displayView();
    const virtual = this.virtualWindow();
    if (virtual) {
      const sliced = rows.slice(virtual.start, virtual.end);
      return {
        groups: [{ id: '', rows: sliced, offset: virtual.start }],
        rows: sliced,
        boundaries: undefined,
      };
    }
    const group = this.table.query().pagination ? undefined : this.groupBy();
    return groupTableRows(rows, group, group ? this.tableId() : undefined);
  });
  // Only projections that can change data order need an index lookup.
  private readonly absolutePositions = computed(() => {
    if (!this.pendingHidden()?.size && (!this.groupBy() || this.table.query().pagination)) {
      return undefined;
    }
    const { rows, start } = this.table.view();
    return new Map(rows.map(({ id }, index) => [id, start + index]));
  });

  protected rowAbsoluteIndex(rowId: TableId, rowIndex: number): number {
    return this.absolutePositions()?.get(rowId) ?? this.table.view().start + rowIndex;
  }

  protected readonly cellLayout = computed(() => {
    const { columns, start } = this.displayView();
    const { rows, boundaries } = this.groupedBody();
    return resolveSpans(
      rows,
      columns,
      start,
      !!this.rowDetails(),
      boundaries,
      this.absolutePositions(),
    );
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.table.dispose();
    });
    effect((onCleanup) => {
      if (!this.debug()) {
        this.trace.set(undefined);
        return;
      }
      const trace = createDiagnosticTrace();
      this.trace.set(trace);
      onCleanup(() => {
        trace.dispose();
      });
    });
    effect(() => {
      const trace = this.trace();
      if (!trace) return;
      const status = this.displayStatus();
      this.record(
        status === 'loading' || status === 'refreshing'
          ? 'requested'
          : status === 'error'
            ? 'failed'
            : status === 'ready'
              ? 'resolved'
              : 'updated',
      );
    });
    afterNextRender(() => {
      if (this.load() && !this.initialPage()) this.refresh();
    });
    let dataset = this.datasetKey();
    let schema: readonly TableColumn<TRow>[] | undefined;
    effect(() => {
      const error = this.table.error();
      const next = error ? undefined : this.table.snapshot().columns;
      if (schema !== undefined && schema !== next) {
        untracked(() => {
          this.table.invalidateCache();
        });
      }
      schema = next;
    });
    effect(() => {
      const nextDataset = this.datasetKey();
      if (!Object.is(dataset, nextDataset)) {
        dataset = nextDataset;
        untracked(() => {
          this.editor.set(undefined);
          this.rowEditor.set(undefined);
          if (this.expanded().size) this.expanded.set(new Set());
          this.clearSelection();
        });
      }
      const edit = this.editor();
      if (edit) {
        const position = this.editPosition(edit);
        if (
          !position ||
          !this.canEditCell(edit.column, edit.row) ||
          this.editColumnIndex(position, edit.column) < 0
        ) {
          this.editor.set(undefined);
        }
      }
      const rowEdit = this.rowEditor();
      if (rowEdit) {
        const position = this.editPosition(rowEdit);
        if (
          !this.rowEditable() ||
          !position ||
          rowEdit.drafts.some(
            ({ column }) =>
              !this.canEditCell(column, rowEdit.row) || this.editColumnIndex(position, column) < 0,
          )
        ) {
          this.rowEditor.set(undefined);
        }
      }
    });
    afterRenderEffect((onCleanup) => {
      if (!this.virtualConfig()) return;
      const viewport = this.scrollViewport()?.nativeElement;
      if (!viewport) return;
      const readScroll = () => {
        this.scrollPosition.set(viewport.scrollTop);
      };
      readScroll();
      viewport.addEventListener('scroll', readScroll, { passive: true });
      onCleanup(() => {
        viewport.removeEventListener('scroll', readScroll);
      });
    });
    afterRenderEffect(() => {
      const focus = this.focusedRow();
      if (!focus) return;
      this.displayView();
      this.groupedBody();
      const host = this.host.nativeElement;
      const active = host.ownerDocument.activeElement;
      if (active && active !== host.ownerDocument.body && active !== focus.control) return;
      if (active === focus.control) return;
      if (focus.control.isConnected && focusFirstEligible([focus.control], host)) return;
      const rows = this.focusRows();
      const index = Math.min(focus.index, rows.length - 1);
      const row = rows[index];
      const candidates = row ? this.focusCandidates(row) : [];
      const pagination = host.querySelector<HTMLElement>('nav');
      const pageControls = pagination ? this.focusCandidates(pagination) : [];
      const fallback = this.focusCandidates(host).filter((item) => !item.closest('tbody'));
      this.focusedRow.set(undefined);
      focusFirstEligible([...candidates, ...pageControls, ...fallback, host], host);
    });
  }

  protected rememberFocus(event: FocusEvent): void {
    const control = event.target;
    const host = this.host.nativeElement;
    if (!(control instanceof HTMLElement) || control.closest('rv-table') !== host) return;
    const row =
      control.closest('tr[data-rv-row]') ??
      control.closest('.rv-table-row-editor')?.closest('tr')?.previousElementSibling;
    const index = row ? this.focusRows().findIndex((item) => item === row) : -1;
    this.focusedRow.set(index < 0 ? undefined : { control, index });
  }

  protected releaseFocus(event: FocusEvent): void {
    const next = event.relatedTarget;
    const host = this.host.nativeElement;
    if (
      next instanceof HTMLElement &&
      next !== host.ownerDocument.body &&
      next.closest('rv-table') !== host
    )
      this.focusedRow.set(undefined);
  }

  private focusRows(): HTMLElement[] {
    const host = this.host.nativeElement;
    return [...host.querySelectorAll<HTMLElement>('tbody tr[data-rv-row]')].filter(
      (row) => row.closest('rv-table') === host,
    );
  }

  private focusCandidates(container: HTMLElement): HTMLElement[] {
    const host = this.host.nativeElement;
    return [
      ...container.querySelectorAll<HTMLElement>(
        'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])',
      ),
    ].filter((node) => node.closest('rv-table') === host);
  }

  setQuery(patch: Partial<TableQuery>): boolean {
    const accepted = this.table.setQuery(patch);
    this.record(accepted ? 'requested' : 'blocked');
    if (accepted) this.queryChange.emit(this.table.query());
    return accepted;
  }

  refresh(): boolean {
    const accepted = this.table.refresh();
    this.record(accepted ? 'requested' : 'blocked');
    return accepted;
  }

  invalidateCache(): void {
    this.table.invalidateCache();
  }

  clearSelection(): void {
    if (!this.selection().size) return;
    this.selection.set(new Set());
    this.selectionChange.emit([]);
  }

  setColumnState(state: readonly TableColumnPresentation[]): void {
    this.columnState.set(state);
  }

  protected readonly pageSelection = computed(() => {
    let selectable = 0;
    let checked = 0;
    const selection = this.selection();
    for (const { id, row } of this.displayView().rows) {
      if (this.rowPresentation(row) === 'deleting') continue;
      selectable++;
      if (selection.has(id)) checked++;
    }
    return {
      all: selectable > 0 && selectable === checked,
      some: checked > 0 && checked !== selectable,
      selectable,
    };
  });

  protected togglePageSelection(): void {
    const next = new Set(this.selection());
    const remove = this.pageSelection().all;
    for (const { id, row } of this.displayView().rows) {
      if (this.rowPresentation(row) === 'deleting') continue;
      if (remove) next.delete(id);
      else next.add(id);
    }
    this.selection.set(next);
    this.selectionChange.emit([...next]);
  }

  protected readonly headerText = resolveTableHeader;

  protected canEditCell(column: TableColumn<TRow>, row: TRow): boolean {
    return (
      !!column.prepareEdit &&
      (column.canEdit?.(row) ?? true) &&
      !this.rowPending(row) &&
      !this.cellPending()?.(row, column.id)
    );
  }

  protected rowPending(row: TRow): boolean {
    const state = this.rowPresentation(row);
    return state === 'inserting' || state === 'updating' || state === 'deleting';
  }

  protected pendingScope(
    row: TRow,
    columnId: string,
    rowBusy: boolean,
  ): 'row' | 'cell' | undefined {
    if (rowBusy) return 'row';
    return this.cellPending()?.(row, columnId) ? 'cell' : undefined;
  }

  protected cellClass(column: TableColumn<TRow>, row: TRow): string | undefined {
    const value = column.cellClass;
    return typeof value === 'function' ? value(row) : value;
  }

  protected headerClass(column: TableColumn<TRow> | undefined): string | undefined {
    const value = column?.headerClass;
    return typeof value === 'function' ? value() : value;
  }

  protected columnWidth(column: TableColumn<TRow> | undefined): string | undefined {
    if (!column) return undefined;
    const width = this.columnPresentation()?.presentation.get(column.id)?.width;
    return width === undefined ? column.width : String(width) + 'px';
  }

  protected readonly pinnedColumns = computed(() => {
    const positions = this.columnPresentation()?.positions;
    return positions?.size && !this.cellLayout().spans.size && !this.headerLayout().depth
      ? positions
      : undefined;
  });

  protected toggleSelection(id: TableId): void {
    const current = this.selection();
    const mode = this.selectionMode();
    if (mode === 'none') return;
    const next = mode === 'single' ? new Set<TableId>() : new Set(current);
    if (current.has(id)) next.delete(id);
    else next.add(id);
    this.selection.set(next);
    this.selectionChange.emit([...next]);
  }

  protected toggleDetails(id: TableId): void {
    const next = new Set(this.expanded());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.expanded.set(next);
  }

  protected sort(columnId: string, multi: boolean): void {
    const current = this.table.query().sorting;
    const previous = current.find(({ columnId: id }) => id === columnId);
    const direction = !previous ? 'asc' : previous.direction === 'asc' ? 'desc' : undefined;
    const sorting = multi ? current.filter(({ columnId: id }) => id !== columnId) : [];
    this.setQuery({ sorting: direction ? [...sorting, { columnId, direction }] : sorting });
  }

  protected ariaSort(columnId: string): 'ascending' | 'descending' | null {
    const primary = this.table.query().sorting[0];
    return primary?.columnId === columnId
      ? primary.direction === 'asc'
        ? 'ascending'
        : 'descending'
      : null;
  }

  protected setPageSize(value: number | string): void {
    const page = this.table.query().pagination;
    const pageSize = typeof value === 'number' ? value : Number(value);
    if (!page || !Number.isSafeInteger(pageSize) || pageSize <= 0 || pageSize === page.pageSize)
      return;
    this.setQuery({ pagination: { ...page, pageIndex: 0, pageSize } });
  }

  protected goto(pageIndex: number): void {
    const page = this.table.query().pagination;
    if (!page || !Number.isFinite(pageIndex)) return;
    const requested = Math.max(0, Math.trunc(pageIndex));
    const count = this.pageCount();
    const bounded = count === undefined ? requested : Math.min(requested, Math.max(0, count - 1));
    if (bounded !== page.pageIndex) this.setQuery({ pagination: { ...page, pageIndex: bounded } });
  }

  // Lazily indexed only while editing: O(P + C) to build, O(1) average lookup.
  private readonly editRowIndices = computed(
    () => new Map(this.groupedBody().rows.map(({ id }, index) => [id, index])),
  );
  private readonly editColumnIndices = computed(
    () => new Map(this.displayedColumns().map((column, index) => [column, index])),
  );

  private editPosition(edit: { readonly id: TableId; readonly row: TRow }) {
    const { rows } = this.groupedBody();
    const rowIndex = this.editRowIndices().get(edit.id) ?? -1;
    const entry = rows[rowIndex];
    if (
      !entry ||
      !Object.is(entry.row, edit.row) ||
      this.rowPresentation(entry.row) === 'deleting'
    ) {
      return undefined;
    }
    const { columns } = this.displayView();
    return { rowIndex, columns };
  }

  private editColumnIndex(
    position: { readonly rowIndex: number; readonly columns: readonly TableColumn<TRow>[] },
    column: TableColumn<TRow>,
  ): number {
    const { rowIndex } = position;
    const columnIndex = this.editColumnIndices().get(column) ?? -1;
    if (columnIndex < 0) return -1;
    const span = this.cellLayout().spans.get(rowIndex)?.get(columnIndex);
    return span && (span.row !== rowIndex || span.column !== columnIndex) ? -1 : columnIndex;
  }

  protected beginEdit(
    id: TableId,
    row: TRow,
    column: TableColumn<TRow>,
    value: unknown,
    event: MouseEvent | KeyboardEvent,
  ): void {
    if (event.defaultPrevented || !this.canEditCell(column, row)) return;
    const cell = event.currentTarget;
    const target = event.target;
    if (!(cell instanceof HTMLElement) || !(target instanceof Element)) return;
    if (target.closest('th, td') !== cell) return;
    if (event instanceof KeyboardEvent) {
      if (event.isComposing || event.repeat || target !== cell) return;
      if (event.key !== 'Enter' && event.key !== 'F2') return;
    } else if (target !== cell) {
      const control = target.closest(
        'button, input, select, textarea, a[href], [contenteditable], [role="button"], [role="combobox"], [tabindex]',
      );
      if (control && control !== cell && cell.contains(control)) return;
    }
    const active = this.editor();
    if (active?.id === id && active.column === column) return;
    event.preventDefault();
    this.rowEditor.set(undefined);
    this.editor.set({ id, row, column, draft: draftText(value), invalid: false });
    this.focusEditorTarget(event, '.rv-table-editor');
  }

  protected beginRowEdit(id: TableId, row: TRow, event: MouseEvent): void {
    if (!this.rowEditable() || this.rowPresentation(row) === 'deleting') return;
    const drafts = this.displayView()
      .columns.filter((column) => column.rowEditable && this.canEditCell(column, row))
      .map((column) => ({ column, value: draftText(column.accessor(row)) }));
    if (!drafts.length) return;
    this.editor.set(undefined);
    this.rowEditor.set({ id, row, drafts });
    const target = event.currentTarget;
    if (!(target instanceof HTMLElement)) return;
    const parent = target.closest('tr');
    afterNextRender(
      () => {
        parent?.nextElementSibling
          ?.querySelector<HTMLInputElement>('.rv-table-row-editor input')
          ?.focus();
      },
      { injector: this.injector },
    );
  }

  protected draftRowCell(columnId: string, value: string): void {
    this.rowEditor.update(
      (edit) =>
        edit && {
          id: edit.id,
          row: edit.row,
          drafts: edit.drafts.map((draft) =>
            draft.column.id === columnId ? { ...draft, value } : draft,
          ),
        },
    );
  }

  protected finishRowEdit(event: Event, save: boolean): void {
    const edit = this.rowEditor();
    if (!edit) return;
    const target = event.currentTarget;
    const row =
      target instanceof HTMLElement ? target.closest('tr')?.previousElementSibling : undefined;
    const finish = () => {
      this.rowEditor.set(undefined);
      afterNextRender(
        () => {
          row?.querySelector<HTMLElement>('.rv-table-edit-row')?.focus();
        },
        { injector: this.injector },
      );
    };
    if (!save) {
      finish();
      return;
    }
    const position = this.editPosition(edit);
    if (!position || !this.rowEditable()) {
      finish();
      return;
    }
    const { rowIndex } = position;
    const commits: (() => TableCellEdit<TRow> | undefined)[] = [];
    for (const draft of edit.drafts) {
      const columnIndex = this.editColumnIndex(position, draft.column);
      if (columnIndex < 0 || !this.canEditCell(draft.column, edit.row)) {
        finish();
        return;
      }
      const commit = draft.column.prepareEdit?.(
        {
          row: edit.row,
          rowId: edit.id,
          columnId: draft.column.id,
          rowIndex,
          columnIndex,
          absoluteRowIndex: this.rowAbsoluteIndex(edit.id, rowIndex),
        },
        draft.value,
      );
      if (!commit) {
        this.rowEditor.set({ ...edit, invalidId: draft.column.id });
        return;
      }
      commits.push(commit);
    }
    finish();
    const changes = commits.flatMap((commit) => {
      const change = commit();
      return change ? [change] : [];
    });
    if (changes.length) this.rowEdit.emit(changes);
  }

  private focusEditorTarget(event: Event, selector?: string): void {
    const target = event.currentTarget;
    if (!(target instanceof HTMLElement)) return;
    const cell = target.closest('th, td');
    if (!(cell instanceof HTMLElement)) return;
    afterNextRender(
      () => {
        if (!cell.isConnected) return;
        const next = selector ? cell.querySelector<HTMLElement>(selector) : cell;
        if (next) focusFirstEligible([next], this.host.nativeElement);
      },
      { injector: this.injector },
    );
  }

  protected draftEdit(draft: string): void {
    this.editor.update((edit) => edit && { ...edit, draft, invalid: false });
  }

  protected finishEdit(event: KeyboardEvent): void {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.editor.set(undefined);
      this.focusEditorTarget(event);
      return;
    }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    const edit = this.editor();
    if (!edit) return;
    const position = this.editPosition(edit);
    const columnIndex = position ? this.editColumnIndex(position, edit.column) : -1;
    if (!position || columnIndex < 0 || !this.canEditCell(edit.column, edit.row)) {
      this.editor.set(undefined);
      return;
    }
    const { rowIndex } = position;
    const commit = edit.column.prepareEdit?.(
      {
        row: edit.row,
        rowId: edit.id,
        columnId: edit.column.id,
        rowIndex,
        columnIndex,
        absoluteRowIndex: this.rowAbsoluteIndex(edit.id, rowIndex),
      },
      edit.draft,
    );
    if (!commit) {
      this.editor.set({ ...edit, invalid: true });
      return;
    }
    this.editor.set(undefined);
    this.focusEditorTarget(event);
    const change = commit();
    if (change) this.cellEdit.emit(change);
  }

  protected rowPresentation(row: TRow): TableRowState {
    return this.rowState()?.(row) ?? 'idle';
  }

  protected rowHeaderId(rowId: TableId, columnId: string): string | null {
    const tableId = this.tableId();
    return tableId ? tableHeaderId(tableId, 'row', rowId, columnId) : null;
  }

  protected cellHeaders(
    rowIndex: number,
    columnIndex: number,
    height: number,
    width: number,
    exclude?: string | null,
  ): string | null {
    if (!this.tableId()) return null;
    const { columns } = this.displayView();
    const { rows, boundaries } = this.groupedBody();
    const { associations } = this.headerLayout();
    const ids = new Set<string>();
    for (let col = columnIndex; col < columnIndex + width; col++) {
      const column = columns[col];
      if (column) for (const id of associations.get(column.id) ?? []) ids.add(id);
    }
    const { spans } = this.cellLayout();
    for (let row = rowIndex; row < rowIndex + height; row++) {
      const group = boundaries?.[row];
      if (group) ids.add(group.headerId);
      for (const { index, column } of this.rowHeaderColumns()) {
        const anchor = spans.get(row)?.get(index);
        if (anchor && anchor.column !== index) continue;
        const entry = rows[anchor?.row ?? row];
        const id = entry && this.rowHeaderId(entry.id, column.id);
        if (id) ids.add(id);
      }
    }
    if (exclude) ids.delete(exclude);
    return ids.size ? [...ids].join(' ') : null;
  }
}
