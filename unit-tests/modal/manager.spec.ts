import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { createModalManager } from '@rivinia/modal/headless';
import type { ModalRef } from '@rivinia/modal';

describe('modal ownership and typed settlement', () => {
  it('settles confirm, cancel, dismiss and force once', async () => {
    const manager = createModalManager<string>();
    const a = manager.open<number>('first');
    const b = manager.open<string>('second');
    const c = manager.open<undefined>('third');
    const d = manager.open<undefined>('fourth');
    expect(await a.confirm(42)).toBe(true);
    expect(await a.confirm(99)).toBe(false);
    expect(await b.cancel('button')).toBe(true);
    expect(await c.dismiss('escape')).toBe(true);
    expect(manager.force(d.id)).toBe(true);
    expect(await a.result).toEqual({ status: 'confirmed', value: 42 });
    expect(await b.result).toEqual({ status: 'cancelled', reason: 'button' });
    expect(await c.result).toEqual({ status: 'dismissed', reason: 'escape' });
    expect(await d.result).toEqual({ status: 'owner-destroyed' });
    expect(manager.entries()).toEqual([]);
  });
  it('keeps unrelated roots when retiring descendants', async () => {
    const manager = createModalManager<string>();
    const a = manager.open<undefined>('root');
    const b = manager.open<undefined>('independent');
    const c = manager.open<undefined>('child', { parentId: a.id });
    const d = manager.open<undefined>('grandchild', { parentId: c.id });
    const cleaned: string[] = [];
    manager.attach(a.id, () => {
      cleaned.push('root');
    });
    manager.attach(c.id, () => {
      cleaned.push('child');
    });
    manager.attach(d.id, () => {
      cleaned.push('grandchild');
    });
    expect(await a.dismiss()).toBe(true);
    expect(await c.result).toEqual({ status: 'owner-destroyed' });
    expect(await d.result).toEqual({ status: 'owner-destroyed' });
    expect(cleaned).toEqual(['grandchild', 'child', 'root']);
    expect(manager.entries().map((entry) => entry.id)).toEqual([b.id]);
    manager.destroy();
  });
  it('denies rejected guards without losing ownership', async () => {
    const manager = createModalManager<string>();
    const a = manager.open<undefined>('first', { guards: [() => false] });
    const b = manager.open<undefined>('second', {
      guards: [() => Promise.reject(new Error('denied'))],
    });
    expect(await a.dismiss()).toBe(false);
    expect(await b.cancel()).toBe(false);
    expect(a.pending()).toBe(false);
    expect(manager.entries()).toHaveLength(2);
    manager.destroy();
  });
  it('awaits a nested confirmation without admission deadlock', async () => {
    const manager = createModalManager<string>();
    const children: ModalRef<boolean>[] = [];
    const parent = manager.open<undefined>('parent', {
      guards: [
        async ({ id }) => {
          const ref = manager.open<boolean>('confirm', { parentId: id });
          children.push(ref);
          const result = await ref.result;
          return result.status === 'confirmed' && result.value;
        },
      ],
    });
    const closing = parent.dismiss('escape');
    expect(parent.pending()).toBe(true);
    expect(await parent.dismiss()).toBe(false);
    const child = children[0];
    if (child === undefined) throw new Error('Missing child');
    expect(await child.confirm(true)).toBe(true);
    expect(await closing).toBe(true);
    expect(await parent.result).toEqual({ status: 'dismissed', reason: 'escape' });
  });
  it('fences asynchronous guards after forced teardown', async () => {
    let allow: (value: boolean) => void = () => {
      throw new Error('Missing resolver');
    };
    const gate = new Promise<boolean>((resolve) => {
      allow = resolve;
    });
    const manager = createModalManager<string>();
    const a = manager.open<number>('first', { guards: [() => gate] });
    const request = a.confirm(1);
    expect(manager.force(a.id)).toBe(true);
    expect(await request).toBe(false);
    allow(true);
    expect(await a.result).toEqual({ status: 'owner-destroyed' });
  });
  it('rejects capacity and unknown parents rather than queuing', async () => {
    const manager = createModalManager<string>(1);
    const a = manager.open<undefined>('first');
    expect(() => manager.open('second')).toThrow();
    await a.dismiss();
    expect(() => manager.open('second', { parentId: a.id })).toThrow();
    manager.destroy();
    expect(() => manager.open('third')).toThrow();
  });
  it('can prevent parent close while descendants remain', async () => {
    const manager = createModalManager<string>();
    const parent = manager.open<undefined>('parent', { descendantPolicy: 'prevent-parent-close' });
    const child = manager.open<undefined>('child', { parentId: parent.id });
    expect(await parent.dismiss()).toBe(false);
    await child.dismiss();
    expect(await parent.dismiss()).toBe(true);
  });
  it('releases 1000 attachments and settles forced handles', async () => {
    const manager = createModalManager<number>();
    let cleanups = 0;
    for (let i = 0; i < 1000; i++) {
      const ref = manager.open<undefined>(i);
      manager.attach(ref.id, () => {
        cleanups++;
      });
      manager.force(ref.id);
      expect(await ref.result).toEqual({ status: 'owner-destroyed' });
    }
    expect(cleanups).toBe(1000);
    expect(manager.entries()).toEqual([]);
    manager.destroy();
  });
});

describe('presentation retirement', () => {
  it('keeps a guarded reference pending until the optional exit finishes', async () => {
    const manager = createModalManager<string>();
    const ref = manager.open<number>('editor');
    let finish: () => void = () => {
      throw new Error('missing resolver');
    };
    const animation = new Promise<void>((resolve) => {
      finish = resolve;
    });
    let cleaned = 0;
    manager.attach(
      ref.id,
      () => {
        cleaned++;
      },
      () => animation,
    );
    const close = ref.confirm(42);
    expect(ref.pending()).toBe(true);
    expect(manager.entries()).toHaveLength(1);
    expect(await ref.dismiss()).toBe(false);
    expect(() => manager.open('child', { parentId: ref.id })).toThrow();
    finish();
    expect(await close).toBe(true);
    expect(cleaned).toBe(1);
    expect(await ref.result).toEqual({ status: 'confirmed', value: 42 });
  });
  it('force teardown settles once even if an exit never finishes', async () => {
    const manager = createModalManager<string>();
    const ref = manager.open('editor');
    const animation = new Promise<void>(() => {
      /* intentionally pending */
    });
    manager.attach(
      ref.id,
      () => {
        /* owned cleanup */
      },
      () => animation,
    );
    const close = ref.dismiss();
    expect(manager.force(ref.id)).toBe(true);
    expect(await close).toBe(false);
    expect(await ref.result).toEqual({ status: 'owner-destroyed' });
    expect(manager.entries()).toEqual([]);
  });
});
