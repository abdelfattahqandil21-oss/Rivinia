import { createEnvironmentInjector, EnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it } from 'vitest';
import {
  createRiviniaActivity,
  provideRiviniaHttpTracking,
  RiviniaHttpActivity,
} from '../../projects/http/src/tracking/public-api';

afterEach(() => {
  TestBed.resetTestingModule();
});
it('snapshots sources and derives exact running and queued counts', () => {
  const a = { pendingCount: signal(2), queuedCount: signal(3) },
    b = { pendingCount: signal(4), queuedCount: signal(0) };
  const sources = [a, b];
  const activity = createRiviniaActivity(sources);
  sources.pop();
  expect([activity.pendingCount(), activity.queuedCount(), activity.isPending()]).toEqual([
    6,
    3,
    true,
  ]);
  a.pendingCount.set(0);
  b.pendingCount.set(0);
  expect(activity.isPending()).toBe(true);
  a.queuedCount.set(0);
  expect(activity.isPending()).toBe(false);
});
it('rejects duplicate source identity', () => {
  const source = { pendingCount: signal(0), queuedCount: signal(0) };
  expect(() => createRiviniaActivity([source, source])).toThrow();
});
it.each([
  ['default'],
  ['a', 'a'],
  ['Bad'],
  ['a_b'],
  ['a'.repeat(33)],
  Array.from({ length: 32 }, (_, i) => 'g' + String(i)),
])('validates the complete configured group list (%j)', (...names) => {
  expect(() => provideRiviniaHttpTracking({ groups: names })).toThrow();
});
it('snapshots group configuration and exposes readonly per-scope counters', () => {
  const groups = ['uploads'];
  const provider = provideRiviniaHttpTracking({ groups });
  groups[0] = 'later';
  const injector = createEnvironmentInjector([provider], TestBed.inject(EnvironmentInjector));
  const activity = injector.get(RiviniaHttpActivity);
  expect(activity.group('uploads')()).toBe(0);
  expect(activity.group('default')()).toBe(0);
  expect(activity.queuedCount()).toBe(0);
  expect(() => activity.group('later')).toThrow();
  injector.destroy();
});
