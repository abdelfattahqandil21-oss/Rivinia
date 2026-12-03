import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { createToastManager } from '@rivinia/toast/headless';
import type { ToastClock } from '@rivinia/toast';

class Clock implements ToastClock {
  private time = 0;
  private next = 0;
  readonly jobs = new Map<number, { at: number; callback: () => void }>();
  now(): number {
    return this.time;
  }
  setTimeout(callback: () => void, delayMs: number): number {
    const id = ++this.next;
    this.jobs.set(id, { at: this.time + delayMs, callback });
    return id;
  }
  clearTimeout(id: number): void {
    this.jobs.delete(id);
  }
  advance(ms: number): void {
    const end = this.time + ms;
    for (;;) {
      const next = [...this.jobs]
        .filter(([, job]) => job.at <= end)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      this.time = next[1].at;
      this.jobs.delete(next[0]);
      next[1].callback();
    }
    this.time = end;
  }
}
function idOf(id: number | null): number {
  if (id === null) throw new Error('Expected accepted toast');
  return id;
}

describe('notification lifetime', () => {
  it('keeps identity and isolates manager instances', () => {
    const clock = new Clock();
    const a = createToastManager(clock);
    const b = createToastManager(clock);
    const id = idOf(a.info('first'));
    const other = idOf(a.success('second'));
    b.info('independent');
    expect(a.update(id, { message: 'updated' })).toBe(true);
    expect(a.active().map((v) => v.message)).toEqual(['updated', 'second']);
    a.dismiss(id);
    expect(a.active().map((v) => v.id)).toEqual([other]);
    expect(b.active()).toHaveLength(1);
    a.destroy();
    b.destroy();
    expect(clock.jobs.size).toBe(0);
  });
  it('queues FIFO with finite capacity and starts only visible timers', () => {
    const clock = new Clock();
    const manager = createToastManager(clock, { maxVisible: 1, maxQueue: 2, duration: 100 });
    manager.info('A');
    const b = idOf(manager.info('B'));
    const c = idOf(manager.info('C'));
    expect(manager.info('D')).toBeNull();
    expect(clock.jobs.size).toBe(1);
    clock.advance(100);
    expect(manager.active()[0]?.id).toBe(b);
    expect(manager.active()[0]?.remaining).toBe(100);
    clock.advance(100);
    expect(manager.active()[0]?.id).toBe(c);
    clock.advance(100);
    expect(manager.active()).toEqual([]);
    expect(clock.jobs.size).toBe(0);
  });
  it('supports reject and dismiss-oldest policies', () => {
    const clock = new Clock();
    const reject = createToastManager(clock, { maxVisible: 1, overflow: 'reject' });
    reject.info('first');
    expect(reject.info('second')).toBeNull();
    const replace = createToastManager(clock, { maxVisible: 1, overflow: 'dismiss-oldest' });
    const id = idOf(replace.info('first'));
    replace.info('second');
    expect(replace.dismiss(id)).toBe(false);
    expect(replace.active()[0]?.message).toBe('second');
    reject.destroy();
    replace.destroy();
  });
  it('deduplicates active and queued items without reordering', () => {
    const clock = new Clock();
    const manager = createToastManager(clock, { maxVisible: 1, duration: 100 });
    const a = idOf(manager.info({ message: 'A', dedupeKey: 'a' }));
    const b = idOf(manager.info({ message: 'B', dedupeKey: 'b' }));
    clock.advance(80);
    expect(manager.success({ message: 'new A', dedupeKey: 'a' })).toBe(a);
    expect(manager.info({ message: 'new B', dedupeKey: 'b' })).toBe(b);
    clock.advance(99);
    expect(manager.active()[0]?.id).toBe(a);
    clock.advance(1);
    expect(manager.active()[0]?.message).toBe('new B');
    manager.destroy();
  });
  it('handles overlapping hover, focus, manual and document suspension', () => {
    const clock = new Clock();
    const manager = createToastManager(clock, { duration: 100 });
    const id = idOf(manager.info('pause'));
    clock.advance(40);
    manager.pause(id, 'hover');
    manager.pause(id, 'focus');
    manager.pause(id);
    expect(manager.active()[0]?.remaining).toBe(60);
    expect(clock.jobs.size).toBe(0);
    manager.resume(id, 'hover');
    manager.resume(id, 'focus');
    manager.setSuspended(true);
    manager.resume(id);
    clock.advance(1000);
    expect(manager.active()).toHaveLength(1);
    manager.setSuspended(false);
    clock.advance(59);
    expect(manager.active()).toHaveLength(1);
    clock.advance(1);
    expect(manager.active()).toEqual([]);
  });
  it('updates loading into success and rejects invalid durations atomically', () => {
    const clock = new Clock();
    const manager = createToastManager(clock, { duration: 100 });
    const id = idOf(manager.loading('wait'));
    clock.advance(1000);
    expect(clock.jobs.size).toBe(0);
    expect(() => manager.update(id, { duration: NaN })).toThrow(RangeError);
    expect(manager.active()[0]?.kind).toBe('loading');
    manager.update(id, { kind: 'success', message: 'done' });
    expect(manager.active()[0]?.duration).toBe(100);
    clock.advance(100);
    expect(manager.active()).toEqual([]);
    expect(() => createToastManager(clock, { maxQueue: Infinity })).toThrow(RangeError);
  });
  it('releases 1000 owned timers and refuses work after teardown', () => {
    const clock = new Clock();
    const manager = createToastManager(clock, { maxVisible: 3, maxQueue: 8 });
    for (let i = 0; i < 1000; i++) {
      const id = idOf(manager.info('work'));
      manager.dismiss(id);
      expect(clock.jobs.size).toBe(0);
    }
    manager.info('active');
    manager.info('active');
    manager.info('active');
    manager.info('queued');
    manager.dismissAll();
    expect(manager.queued()).toEqual([]);
    expect(clock.jobs.size).toBe(0);
    manager.destroy();
    manager.destroy();
    expect(manager.info('late')).toBeNull();
    expect(createToastManager(null).info('SSR')).toBeNull();
  });
  it('guards synchronous reentrancy and dismisses only its own item', () => {
    const manager = createToastManager(new Clock());
    let id = 0;
    let calls = 0;
    id = idOf(
      manager.info({
        message: 'Action',
        action: {
          label: 'Go',
          onPress: () => {
            calls++;
            expect(manager.runAction(id)).toBe(false);
          },
        },
      }),
    );
    manager.info('other');
    expect(manager.runAction(id)).toBe(true);
    expect(calls).toBe(1);
    expect(manager.active()[0]?.message).toBe('other');
    manager.destroy();
  });
  it('locks async actions, pauses expiry and ignores stale settlements', async () => {
    const clock = new Clock();
    const manager = createToastManager(clock, { duration: 10 });
    let complete: (() => void) | undefined;
    const promise = new Promise<void>((resolve) => {
      complete = resolve;
    });
    const id = idOf(
      manager.info({
        message: 'old',
        dedupeKey: 'job',
        action: { label: 'Go', onPress: () => promise },
      }),
    );
    expect(manager.runAction(id)).toBe(true);
    expect(manager.runAction(id)).toBe(false);
    clock.advance(100);
    expect(manager.active()[0]?.actionPending).toBe(true);
    manager.info({ message: 'new', dedupeKey: 'job', duration: 0 });
    complete?.();
    await promise;
    expect(manager.active()[0]?.message).toBe('new');
    manager.destroy();
  });
  it('keeps failed actions visible and allows retry', async () => {
    const manager = createToastManager(new Clock());
    const failure = Promise.reject(new Error('failed'));
    const id = idOf(
      manager.error({
        message: 'failed',
        duration: 0,
        action: { label: 'Retry', onPress: () => failure },
      }),
    );
    manager.runAction(id);
    await failure.catch(() => undefined);
    expect(manager.active()[0]?.actionFailed).toBe(true);
    expect(manager.active()[0]?.actionPending).toBe(false);
    manager.update(id, { action: { label: 'Retry', onPress: () => undefined } });
    manager.runAction(id);
    expect(manager.active()).toEqual([]);
    manager.destroy();
  });
});

describe('promise notifications and appearance', () => {
  it('preserves promise value and rejection and updates the same identity', async () => {
    const manager = createToastManager(new Clock());
    const messages = { loading: 'Wait', success: 'Done', error: 'Failed' };
    const operation = manager.promise(Promise.resolve(42), messages);
    const id = manager.active()[0]?.id;
    expect(manager.active()[0]?.kind).toBe('loading');
    await expect(operation).resolves.toBe(42);
    expect(manager.active()[0]).toMatchObject({ id, kind: 'success', message: 'Done' });
    const failure = new Error('backend');
    await expect(manager.promise(Promise.reject(failure), messages)).rejects.toBe(failure);
    expect(manager.active()[1]?.kind).toBe('error');
    manager.destroy();
  });
  it('does not resurrect dismissed or manually updated operations', async () => {
    const manager = createToastManager(new Clock());
    const messages = { loading: 'Wait', success: 'Done', error: 'Failed' };
    const first = manager.promise(Promise.resolve(1), messages);
    manager.dismiss(idOf(manager.active()[0]?.id ?? null));
    await first;
    expect(manager.active()).toHaveLength(0);
    const second = manager.promise(Promise.resolve(2), messages);
    manager.update(idOf(manager.active()[0]?.id ?? null), { message: 'Manual' });
    await second;
    expect(manager.active()[0]?.message).toBe('Manual');
    manager.destroy();
  });
  it('preserves promise behavior when capacity rejects or SSR disables notification', async () => {
    const manager = createToastManager(new Clock(), { maxVisible: 1, overflow: 'reject' });
    manager.loading('existing');
    const messages = { loading: 'Wait', success: 'Done', error: 'Failed' };
    await expect(manager.promise(Promise.resolve('value'), messages)).resolves.toBe('value');
    expect(manager.active()[0]?.message).toBe('existing');
    await expect(
      createToastManager(null).promise(Promise.reject(new Error('SSR')), messages),
    ).rejects.toThrow('SSR');
    manager.destroy();
  });
  it('distinguishes explicit repeated dedupe from timer and appearance changes', () => {
    const manager = createToastManager(new Clock());
    const id = idOf(manager.success({ message: 'Saved', dedupeKey: 'save', appearance: 'soft' }));
    const version = manager.active()[0]?.announcementVersion;
    manager.pause(id);
    manager.update(id, { appearance: 'outline' });
    expect(manager.active()[0]?.announcementVersion).toBe(version);
    expect(manager.active()[0]?.appearance).toBe('outline');
    expect(manager.success({ message: 'Saved', dedupeKey: 'save', appearance: 'solid' })).toBe(id);
    expect(manager.active()[0]?.announcementVersion).toBe((version ?? 0) + 1);
    expect(manager.active()[0]?.appearance).toBe('solid');
    manager.destroy();
  });
});

describe('presentation-independent action lifetime', () => {
  it('keeps actionable notices persistent unless an explicit timeout is supplied', () => {
    const clock = new Clock();
    const manager = createToastManager(clock, { duration: 100 });
    const action = { label: 'Undo', onPress: () => undefined };
    const persistent = idOf(manager.show({ kind: 'neutral', message: 'Removed', action }));
    const timed = idOf(manager.info({ message: 'Timed', action, duration: 100 }));
    clock.advance(200);
    expect(manager.active().map((item) => item.id)).toEqual([persistent]);
    expect(manager.dismiss(timed)).toBe(false);
    manager.destroy();
  });
});
