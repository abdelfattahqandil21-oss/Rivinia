import { signal } from '@angular/core';
import { createOwnershipTree, createResourceScope } from '@rivinia/core';
import type { OwnershipId, ResourceScope } from '@rivinia/core';
import type {
  ModalEntry,
  ModalManager,
  ModalOptions,
  ModalReason,
  ModalRef,
  ModalResult,
} from './modal-types';

type Intent = 'confirmed' | 'cancelled' | 'dismissed';
interface RecordEntry<C> {
  readonly view: ModalEntry<C>;
  readonly options: ModalOptions;
  readonly scope: ResourceScope;
  readonly setPending: (pending: boolean) => void;
  readonly forced: () => void;
  busy: boolean;
  retiring: boolean;
  beforeRetire?: () => Promise<void>;
}

/** Logical ownership is independent of the insertion-ordered visual snapshot. */
export function createModalManager<C>(maxOpen = 16): ModalManager<C> {
  if (!Number.isSafeInteger(maxOpen) || maxOpen < 1) throw new Error('Invalid modal capacity.');
  const tree = createOwnershipTree();
  const records = new Map<OwnershipId, RecordEntry<C>>();
  const entries = signal<readonly ModalEntry<C>[]>([]);
  let destroyed = false;
  function publish(): void {
    entries.set([...records.values()].map((entry) => entry.view));
  }
  function finish(id: OwnershipId, settle?: () => void): boolean {
    if (!records.has(id)) return false;
    const removed = tree.removeSubtree(id);
    const retired: RecordEntry<C>[] = [];
    for (const key of removed) {
      const record = records.get(key);
      if (record === undefined) continue;
      records.delete(key);
      retired.push(record);
    }
    publish();
    const errors: unknown[] = [];
    for (const record of retired) {
      try {
        record.scope.dispose();
      } catch (error) {
        errors.push(error);
      } finally {
        record.setPending(false);
        if (record.view.id === id && settle !== undefined) settle();
        else record.forced();
      }
    }
    if (errors.length) throw new AggregateError(errors, 'Modal cleanup failed.');
    return true;
  }
  async function request(
    id: OwnershipId,
    reason: ModalReason,
    intent: Intent,
    settle: () => void,
  ): Promise<boolean> {
    const record = records.get(id);
    if (record === undefined || record.busy) return false;
    record.busy = true;
    record.setPending(true);
    let retire: (value: false) => void = () => {
      throw new Error('Missing retirement resolver.');
    };
    const stopped = new Promise<false>((resolve) => {
      retire = resolve;
    });
    const retirement = record.scope.own(() => {
      retire(false);
    });
    try {
      for (const guard of record.options.guards ?? []) {
        try {
          if (
            !(await Promise.race([guard({ id, reason, intent }), stopped])) ||
            records.get(id) !== record
          )
            return false;
        } catch {
          return false;
        }
      }
      if (records.get(id) !== record) return false;
      if (
        record.options.descendantPolicy === 'prevent-parent-close' &&
        tree.childrenOf(id).length > 0
      )
        return false;
      record.retiring = true;
      // Only the current top entry may animate; parent subtree teardown stays synchronous.
      if (record.beforeRetire && entries().at(-1)?.id === id && tree.childrenOf(id).length === 0) {
        try {
          await Promise.race([record.beforeRetire(), stopped]);
        } catch {
          /* Presentation failure must not strand an accepted close. */
        }
      }
      if (records.get(id) !== record) return false;
      return finish(id, settle);
    } finally {
      retirement.dispose();
      if (records.get(id) === record) {
        record.busy = false;
        record.retiring = false;
        record.setPending(false);
      }
    }
  }
  function open<T>(content: C, options: ModalOptions = {}): ModalRef<T> {
    if (destroyed || records.size >= maxOpen || options.owner?.destroyed === true)
      throw new Error('Modal admission rejected.');
    const parentId = options.parentId ?? null;
    if (
      parentId !== null &&
      (records.get(parentId)?.retiring ||
        tree.ancestorsOf(parentId).some((node) => records.get(node.id)?.retiring))
    )
      throw new Error('Modal parent is retiring.');
    const id = tree.register(parentId);
    const scope = createResourceScope();
    const pending = signal(false);
    let resolveResult: (result: ModalResult<T>) => void = () => {
      throw new Error('Missing modal resolver.');
    };
    const promise = new Promise<ModalResult<T>>((resolve) => {
      resolveResult = resolve;
    });
    const cancel = (reason: ModalReason = 'program') =>
      request(id, reason, 'cancelled', () => {
        resolveResult({ status: 'cancelled', reason });
      });
    const dismiss = (reason: ModalReason = 'program') =>
      request(id, reason, 'dismissed', () => {
        resolveResult({ status: 'dismissed', reason });
      });
    const confirm = (value: T) =>
      request(id, 'program', 'confirmed', () => {
        resolveResult({ status: 'confirmed', value });
      });
    const controls = { id, pending: pending.asReadonly(), cancel, dismiss, confirm };
    // This heterogeneous collection erases only its internal result type. The caller ref remains T.
    const erased = { ...controls, confirm: (value: unknown) => confirm(value as T) };
    const record: RecordEntry<C> = {
      view: { id, parentId, content, controls: erased },
      options: { ...options, guards: [...(options.guards ?? [])] },
      scope,
      setPending: (value) => {
        pending.set(value);
      },
      forced: () => {
        resolveResult({ status: 'owner-destroyed' });
      },
      busy: false,
      retiring: false,
    };
    records.set(id, record);
    if (options.owner !== undefined)
      scope.own(
        options.owner.onDestroy(() => {
          finish(id);
        }),
      );
    publish();
    return {
      ...controls,
      result: promise,
    };
  }
  function clear(): void {
    const errors: unknown[] = [];
    for (const id of [...records.keys()].reverse()) {
      try {
        finish(id);
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length) throw new AggregateError(errors, 'Modal teardown failed.');
  }
  return {
    entries: entries.asReadonly(),
    open,
    attach: (id, cleanup, beforeRetire) => {
      const record = records.get(id);
      if (record === undefined) {
        cleanup();
        return false;
      }
      if (beforeRetire !== undefined) record.beforeRetire = beforeRetire;
      record.scope.own(cleanup);
      return true;
    },
    force: (id) => finish(id),
    clear,
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      clear();
    },
  };
}
