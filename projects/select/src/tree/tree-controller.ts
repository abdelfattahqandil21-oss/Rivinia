import { computed, signal } from '@angular/core';
import { createNavigationIndex } from '@rivinia/core';
import type { CollectionKey, NavigationDirection } from '@rivinia/core';
import { RiviniaSelection } from '@rivinia/select';
import type { RiviniaSelectOption, RiviniaSelectionValue } from '@rivinia/select';
import { normalizeSearchText, prepareLocalSearch } from '../lib/local-search';

export interface SelectTreeNode<T> extends RiviniaSelectOption<CollectionKey, T> {
  readonly children?: readonly SelectTreeNode<T>[];
}
export interface SelectTreeRow<T> extends RiviniaSelectOption<CollectionKey, T> {
  readonly parentKey: CollectionKey | null;
  readonly level: number;
  readonly position: number;
  readonly siblingCount: number;
  readonly expandable: boolean;
  readonly expanded: boolean;
}
interface TreeEntry<T> extends Omit<SelectTreeRow<T>, 'expanded'> {
  readonly childKeys: readonly CollectionKey[];
}

/** Optional non-cascading tree selection. No DOM, fetching or automatic expansion. */
export class RiviniaTreeSelection<T> {
  private readonly selection: RiviniaSelection<CollectionKey, T>;
  private readonly entries = signal<readonly TreeEntry<T>[]>([]);
  private readonly expandedKeys = signal<ReadonlySet<CollectionKey>>(new Set());
  private readonly queryState = signal('');
  readonly query = this.queryState.asReadonly();
  private readonly localSearch = computed(() => prepareLocalSearch(this.entries()));
  private readonly filteredKeys = computed(() => {
    if (normalizeSearchText(this.query().trim()) === '') return null;
    const included = new Set<CollectionKey>();
    for (const match of this.localSearch()(this.query())) {
      let entry: TreeEntry<T> | undefined = match;
      while (entry && !included.has(entry.key)) {
        included.add(entry.key);
        entry = entry.parentKey === null ? undefined : this.index().get(entry.parentKey);
      }
    }
    return included;
  });
  private readonly active = signal<CollectionKey | null>(null);
  readonly selected = computed(() => this.selection.snapshot().selected);
  readonly activeKey = this.active.asReadonly();
  private readonly index = computed(
    () => new Map(this.entries().map((entry) => [entry.key, entry])),
  );
  readonly visibleRows = computed<readonly SelectTreeRow<T>[]>(() => {
    const expanded = this.expandedKeys();
    const filtering = this.filteredKeys();
    const visible = new Set<CollectionKey>();
    const rows: SelectTreeRow<T>[] = [];
    for (const entry of this.entries()) {
      if (filtering !== null) {
        if (!filtering.has(entry.key)) continue;
      } else if (
        entry.parentKey !== null &&
        (!visible.has(entry.parentKey) || !expanded.has(entry.parentKey))
      )
        continue;
      visible.add(entry.key);
      rows.push({
        key: entry.key,
        label: entry.label,
        value: entry.value,
        disabled: entry.disabled ?? false,
        parentKey: entry.parentKey,
        level: entry.level,
        position: entry.position,
        siblingCount: entry.siblingCount,
        expandable: entry.expandable,
        expanded:
          entry.expandable &&
          (filtering === null
            ? expanded.has(entry.key)
            : entry.childKeys.some((key) => filtering.has(key))),
      });
    }
    return rows;
  });
  private readonly navigation = computed(() =>
    createNavigationIndex(
      this.visibleRows().map((row) => ({ key: row.key, eligible: !row.disabled })),
    ),
  );
  private readonly visible = computed(() => new Set(this.visibleRows().map(({ key }) => key)));
  constructor(mode: 'single' | 'multiple') {
    this.selection = new RiviniaSelection(mode, 'supplied');
  }
  replaceNodes(nodes: readonly SelectTreeNode<T>[]): void {
    const result: TreeEntry<T>[] = [];
    const seen = new Set<CollectionKey>();
    const stack = nodes
      .map((node, position) => ({
        node,
        parentKey: null as CollectionKey | null,
        level: 1,
        position: position + 1,
        siblingCount: nodes.length,
      }))
      .reverse();
    while (stack.length) {
      const item = stack.pop();
      if (item === undefined) break;
      const { node, parentKey, level, position, siblingCount } = item;
      if (seen.has(node.key)) throw new Error('Duplicate or cyclic tree identity.');
      seen.add(node.key);
      const children = node.children ?? [];
      result.push({
        key: node.key,
        label: node.label,
        value: node.value,
        disabled: node.disabled ?? false,
        parentKey,
        level,
        position,
        siblingCount,
        expandable: children.length > 0,
        childKeys: children.map(({ key }) => key),
      });
      for (let index = children.length - 1; index >= 0; index--) {
        const child = children[index];
        if (child !== undefined)
          stack.push({
            node: child,
            parentKey: node.key,
            level: level + 1,
            position: index + 1,
            siblingCount: children.length,
          });
      }
    }
    this.selection.replaceOptions(result);
    this.entries.set(result);
    this.expandedKeys.update(
      (keys) => new Set([...keys].filter((key) => this.index().get(key)?.expandable)),
    );
    this.reconcile();
  }
  search(query: string): void {
    this.queryState.set(query);
    this.reconcile();
  }
  synchronize(values: readonly RiviniaSelectionValue<CollectionKey, T>[]): void {
    this.selection.synchronize(values);
  }
  setDisabled(disabled: boolean): void {
    this.selection.setDisabled(disabled);
    if (disabled) this.active.set(null);
  }
  select(key: CollectionKey): boolean {
    return this.visible().has(key) && this.selection.commit(key);
  }
  clear(): boolean {
    return this.selection.clear();
  }
  setExpanded(key: CollectionKey, expanded: boolean): void {
    if (
      this.selection.snapshot().disabled ||
      !this.visible().has(key) ||
      !this.index().get(key)?.expandable
    )
      return;
    const next = new Set(this.expandedKeys());
    if (expanded) next.add(key);
    else next.delete(key);
    this.expandedKeys.set(next);
    this.reconcile();
  }
  activate(key: CollectionKey): void {
    if (
      !this.selection.snapshot().disabled &&
      this.visible().has(key) &&
      !this.index().get(key)?.disabled
    )
      this.active.set(key);
  }
  move(direction: NavigationDirection): void {
    if (!this.selection.snapshot().disabled)
      this.active.set(this.navigation().resolve(this.active(), direction, false));
  }
  moveInto(): void {
    const key = this.active();
    if (key === null) return;
    const entry = this.index().get(key);
    if (!entry?.expandable) return;
    if (this.filteredKeys() === null && !this.expandedKeys().has(key)) {
      this.setExpanded(key, true);
      return;
    }
    const child = entry.childKeys.find(
      (childKey) => this.visible().has(childKey) && !this.index().get(childKey)?.disabled,
    );
    if (child !== undefined) this.activate(child);
  }
  moveOut(): void {
    const key = this.active();
    if (key === null) return;
    if (this.filteredKeys() === null && this.expandedKeys().has(key)) {
      this.setExpanded(key, false);
      return;
    }
    const parent = this.index().get(key)?.parentKey;
    if (parent !== null && parent !== undefined) this.activate(parent);
  }
  private reconcile(): void {
    let key = this.active();
    if (key === null) return;
    while (key !== null && (!this.visible().has(key) || this.index().get(key)?.disabled))
      key = this.index().get(key)?.parentKey ?? null;
    this.active.set(key ?? this.navigation().resolve(null, 'first', false));
  }
  dispose(): void {
    this.selection.dispose();
    this.entries.set([]);
    this.expandedKeys.set(new Set());
    this.active.set(null);
  }
}
