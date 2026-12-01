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
import type {
  TableBehavior,
  TableCellEdit,
  TableColumn,
  TableId,
  TableQuery,
  TableQueryHandler,
  TableResult,
  TableRowKey,
} from '@rivinia/table';
import { focusFirstEligible } from '@rivinia/core';
import { createTable, type TableCacheOptions } from '@rivinia/table/headless';
import { RiviniaTableCellDirective } from './table-cell.directive';
import { positionColumns, type TableColumnPresentation } from './column-presentation';
import { groupTableRows, type TableRowGroup } from './row-groups';
import { createTableWindow, type TableVirtualization } from './table-window';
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
  readonly columns = input.required<readonly TableColumn<NoInfer<TRow>>[]>();
  readonly rowKey = input.required<TableRowKey<NoInfer<TRow>>>();
  readonly caption = input<string>();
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

  protected readonly table = createTable<TRow>(this, this);
  private readonly cells = contentChildren(RiviniaTableCellDirective);
  protected readonly templates = computed(() => {
    const cells = this.cells();
    return cells.length ? new Map(cells.map((cell) => [cell.column(), cell.template])) : undefined;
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
  private readonly viewColumns = computed(() => this.table.view().columns);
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
    afterNextRender(() => {
      if (this.load() && !this.initialPage()) this.refresh();
    });
    let dataset = this.datasetKey();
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
        if (!position || this.editColumnIndex(position, edit.column) < 0) {
          this.editor.set(undefined);
        }
      }
      const rowEdit = this.rowEditor();
      if (rowEdit) {
        const position = this.editPosition(rowEdit);
        if (
          !this.rowEditable() ||
          !position ||
          rowEdit.drafts.some(({ column }) => this.editColumnIndex(position, column) < 0)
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
    if (accepted) this.queryChange.emit(this.table.query());
    return accepted;
  }

  refresh(): boolean {
    return this.table.refresh();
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

  protected goto(pageIndex: number): void {
    const page = this.table.query().pagination;
    if (page) this.setQuery({ pagination: { ...page, pageIndex } });
  }

  private editPosition(edit: { readonly id: TableId; readonly row: TRow }) {
    const { rows } = this.groupedBody();
    const rowIndex = rows.findIndex(({ id }) => id === edit.id);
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
    const { rowIndex, columns } = position;
    const columnIndex = columns.indexOf(column);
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
    if (event.defaultPrevented || !column.prepareEdit || this.rowPresentation(row) === 'deleting')
      return;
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
      .columns.filter((column) => column.rowEditable)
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
      if (columnIndex < 0) {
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
    if (!position || columnIndex < 0) {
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
