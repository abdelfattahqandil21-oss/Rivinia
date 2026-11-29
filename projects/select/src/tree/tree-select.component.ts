import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  model,
  output,
  signal,
  viewChild,
  untracked,
} from '@angular/core';
import { composedContains, revealInScrollContainer } from '@rivinia/core';
import type { CollectionKey, OwnershipId, ResourceHandle } from '@rivinia/core';
import { connectRiviniaSelectPanel } from '../overlay/floating-panel';
import { RiviniaTreeSelection } from './tree-controller';
import type { SelectTreeNode, SelectTreeRow } from './tree-controller';

@Component({
  selector: 'rv-tree-select',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tree-select.component.html',
  styleUrl: './tree-select.component.css',
})
export class RiviniaTreeSelectComponent<T> {
  readonly nodes = input.required<readonly SelectTreeNode<T>[]>();
  readonly keyOf = input.required<(value: T) => CollectionKey>();
  readonly value = model<readonly T[]>([]);
  readonly label = input.required<string>();
  readonly controlId = input.required<string>();
  readonly mode = input<'single' | 'multiple'>('single');
  readonly disabled = input(false);
  readonly parentOverlay = input<OwnershipId | null>(null);
  readonly emptyLabel = input('No matching options');
  readonly placeholder = input('Choose an option');
  readonly toggleLabel = input('Toggle options');
  readonly clearLabel = input('Clear selection');
  readonly panelError = output<unknown>();
  readonly selectionChange = output<readonly T[]>();

  protected readonly treeId = computed(() => `${this.controlId()}-tree`);
  protected readonly tree = computed(() => new RiviniaTreeSelection<T>(this.mode()));
  protected readonly opened = signal(false);
  protected readonly selectedKeys = computed(
    () =>
      new Set(
        this.tree()
          .selected()
          .map(({ key }) => key),
      ),
  );
  protected readonly text = computed(() =>
    this.tree()
      .selected()
      .map(({ label, key }) => label ?? String(key))
      .join(', '),
  );
  protected readonly activeId = computed(() => {
    const key = this.tree().activeKey();
    return this.opened() && key !== null ? this.rowId(key) : null;
  });
  private readonly origin = viewChild<ElementRef<HTMLElement>>('origin');
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private connection: ResourceHandle | undefined;
  private render: ReturnType<typeof afterNextRender> | undefined;

  constructor() {
    effect((cleanup) => {
      const control = this.tree();
      cleanup(() => {
        control.dispose();
      });
    });
    effect(() => {
      const control = this.tree();
      const nodes = this.nodes();
      const disabled = this.disabled();
      untracked(() => {
        control.replaceNodes(nodes);
        control.setDisabled(disabled);
        if (disabled) this.close();
      });
    });
    effect(() => {
      const control = this.tree();
      const keyOf = this.keyOf();
      const values = this.value();
      untracked(() => {
        control.synchronize(values.map((value) => ({ key: keyOf(value), value })));
      });
    });
    this.destroyRef.onDestroy(() => {
      this.render?.destroy();
      this.connection?.dispose();
    });
  }

  protected rowId(key: CollectionKey): string {
    return `${this.treeId()}-${typeof key}-${encodeURIComponent(key.toString())}`;
  }

  protected open(): void {
    if (this.opened() || this.disabled()) return;
    const tree = this.tree();
    tree.search('');
    tree.move('first');
    this.opened.set(true);
    this.render = afterNextRender(
      () => {
        this.render = undefined;
        const origin = this.origin()?.nativeElement;
        const panel = this.panel()?.nativeElement;
        if (!this.opened() || !origin || !panel) return;
        try {
          this.connection = connectRiviniaSelectPanel({
            origin,
            panel,
            placement: 'bottom-start',
            parentId: this.parentOverlay(),
            onClose: (reason) => {
              this.close(reason === 'escape');
            },
            onError: (error) => {
              this.panelError.emit(error);
            },
          });
        } catch (error) {
          this.close();
          this.panelError.emit(error);
        }
      },
      { injector: this.injector },
    );
  }

  protected close(restoreFocus = false): void {
    this.render?.destroy();
    this.render = undefined;
    const connection = this.connection;
    this.connection = undefined;
    this.opened.set(false);
    this.tree().search('');
    connection?.dispose();
    if (restoreFocus) this.field()?.nativeElement.focus({ preventScroll: true });
  }

  protected toggle(): void {
    if (this.opened()) this.close(true);
    else {
      this.open();
      this.field()?.nativeElement.focus({ preventScroll: true });
    }
  }

  protected focusOut(event: FocusEvent): void {
    const target = event.relatedTarget;
    const origin = this.origin()?.nativeElement;
    if (origin && target instanceof Node && composedContains(origin, target)) return;
    this.close();
  }

  protected prepareEdit(event: Event): void {
    if (!this.opened() && event.target instanceof HTMLInputElement) event.target.select();
  }

  protected search(event: Event): void {
    if (
      !(event instanceof InputEvent) ||
      event.isComposing ||
      !(event.target instanceof HTMLInputElement)
    )
      return;
    this.updateQuery(event.target.value);
  }

  protected compositionEnd(event: CompositionEvent): void {
    if (event.target instanceof HTMLInputElement) this.updateQuery(event.target.value);
  }

  private updateQuery(query: string): void {
    this.open();
    this.tree().search(query);
    this.tree().move('first');
  }

  protected picked(row: SelectTreeRow<T>): void {
    const tree = this.tree();
    if (!tree.select(row.key)) return;
    tree.activate(row.key);
    this.emitSelection();
    if (this.mode() === 'single') this.close(true);
  }

  protected clear(): void {
    if (this.tree().clear()) this.emitSelection();
    this.field()?.nativeElement.focus({ preventScroll: true });
  }

  protected keydown(event: KeyboardEvent): void {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete')
      this.prepareEdit(event);
    const tree = this.tree();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.opened()) this.open();
      else tree.move(event.key === 'ArrowDown' ? 'next' : 'previous');
    } else if (this.opened() && event.key === 'Escape') {
      event.preventDefault();
      this.close(true);
    } else if (this.opened() && event.key === 'Enter') {
      event.preventDefault();
      const row = tree.visibleRows().find(({ key }) => key === tree.activeKey());
      if (row) this.picked(row);
    } else if (
      this.opened() &&
      event.shiftKey &&
      (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
    ) {
      const input = this.field()?.nativeElement;
      const rtl = input?.ownerDocument.defaultView?.getComputedStyle(input).direction === 'rtl';
      event.preventDefault();
      if ((event.key === 'ArrowRight') !== rtl) tree.moveInto();
      else tree.moveOut();
    } else {
      return;
    }
    afterNextRender(
      () => {
        const list = this.list()?.nativeElement;
        const id = this.activeId();
        const row = id ? list?.ownerDocument.getElementById(id) : null;
        if (list?.isConnected && row && list.contains(row)) revealInScrollContainer(list, row);
      },
      { injector: this.injector },
    );
  }

  private emitSelection(): void {
    this.selectionChange.emit(
      this.tree()
        .selected()
        .map(({ value }) => value),
    );
  }
}
