import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  buildMonth,
  compareDate,
  createDraft,
  dateEpoch,
  dateKey,
  dateUtcAdapter,
  epochDate,
  formatCivil,
  instantAdapter,
  localeNumber,
  normalizeDigits,
  offsetMilliseconds,
  parseCivil,
  rangeAllowed,
  rangeDays,
  resolveWallTime,
  stepValues,
  timeAllowed,
  wallTime,
  weekStart,
  weekdayLabels,
} from '@rivinia/datepicker';
const date = (year: number, month: number, day: number) => ({ year, month, day });
const time = (hour: number, minute: number, second = 0) => ({ hour, minute, second });
describe('civil domain', () => {
  it('rejects rollover, supports century leap years and years 1–99', () => {
    expect(parseCivil('date', '1900-02-29')).toBeNull();
    expect(parseCivil('date', '2000-02-29')).toEqual(date(2000, 2, 29));
    expect(parseCivil('date', '2026-02-31')).toBeNull();
    expect(epochDate(dateEpoch(date(42, 1, 1)))).toEqual(date(42, 1, 1));
  });
  it('adds across month and year boundaries and clamps month ends', () => {
    expect(addDays(date(2024, 2, 28), 1)).toEqual(date(2024, 2, 29));
    expect(addMonths(date(2024, 1, 31), 1)).toEqual(date(2024, 2, 29));
    expect(addMonths(date(2026, 12, 31), 1)).toEqual(date(2027, 1, 31));
    expect(() => addDays(date(1, 1, 1), -1)).toThrow();
  });
  it('round-trips 5000 deterministic Gregorian values', () => {
    for (let i = 0; i < 5000; i++) {
      const d = date(1 + (i % 9999), 1 + (i % 12), 1 + (i % 28));
      expect(parseCivil('date', dateKey(d))).toEqual(d);
      expect(compareDate(d, epochDate(dateEpoch(d)))).toBe(0);
    }
  });
  it('separates display and output and parses Arabic digits', () => {
    expect(parseCivil('date', '٠٣/١٢/٢٠٢٦', 'dd/MM/yyyy')).toEqual(date(2026, 12, 3));
    expect(normalizeDigits('۱۲۳')).toBe('123');
    expect(formatCivil('date', date(2026, 12, 3), 'yyyyMMdd')).toBe('20261203');
    expect(parseCivil('date', '03/12', 'dd/MM/yyyy')).toBeNull();
    expect(() => parseCivil('date', '2026', 'yyyy')).toThrow();
  });
  it('supports month and year without fictitious days', () => {
    expect(parseCivil('month', '2026-12')).toEqual({ year: 2026, month: 12 });
    expect(parseCivil('year', '2026')).toEqual({ year: 2026 });
  });
  it('round-trips 12-hour, 24-hour and local datetime', () => {
    expect(parseCivil('time', '12:00 AM', 'hh:mm a')).toEqual(time(0, 0));
    expect(parseCivil('time', '12:00 PM', 'hh:mm a')).toEqual(time(12, 0));
    expect(parseCivil('time', '24:00:00')).toBeNull();
    expect(parseCivil('time', '00:05 AM', 'hh:mm a')).toBeNull();
    expect(formatCivil('datetime', { date: date(2026, 12, 3), time: time(22, 5) })).toBe(
      '2026-12-03T22:05:00',
    );
    expect(() => formatCivil('time', time(24, 0), 'hh:mm a')).toThrow();
  });
  it('keeps digit system independent of locale and week start', () => {
    expect(localeNumber(123, 'ar-EG', 'latn')).toBe('123');
    expect(localeNumber(123, 'en', 'arab')).toBe('١٢٣');
    expect(weekStart('ar-EG')).toBe(6);
    expect(weekdayLabels('en-US', 0)[0]).toBe('Sun');
  });
  it('builds bounded unique grids with stable row geometry', () => {
    const cells = buildMonth(2026, 12, 6, { disabled: (d) => d.day === 3 });
    expect(cells).toHaveLength(42);
    expect(new Set(cells.map((c) => c.key)).size).toBe(42);
    expect(cells.find((c) => c.key === '2026-12-03')?.disabled).toBe(true);
    expect(buildMonth(1, 1, 0)[0]?.index).toBeGreaterThan(0);
  });
  it('validates range spans, reverse order, open ends and interior policy', () => {
    const range = { start: date(2026, 12, 1), end: date(2026, 12, 3) };
    expect(rangeDays(range.start, range.end)).toBe(3);
    expect(rangeAllowed(range, {}, 3, 3)).toBe(true);
    expect(rangeAllowed({ start: range.end, end: range.start })).toBe(false);
    expect(rangeAllowed({ start: range.start, end: null }, {}, 1, 10, true)).toBe(true);
    expect(rangeAllowed(range, { disabled: (d) => d.day === 2 })).toBe(false);
    expect(rangeAllowed(range, { disabled: (d) => d.day === 2 }, 1, 10, false, true)).toBe(true);
  });
  it('validates absolute step and min/max without enumerating combinations', () => {
    expect(stepValues(59, 15)).toEqual([0, 15, 30, 45]);
    expect(timeAllowed(time(10, 30), { minuteStep: 15, min: time(9, 0) })).toBe(true);
    expect(timeAllowed(time(10, 31), { minuteStep: 15 })).toBe(false);
    expect(() => stepValues(59, 0)).toThrow();
  });
  it('cancels drafts and commits null separately', () => {
    const d = createDraft('old');
    d.edit('new');
    d.cancel();
    expect(d.draft).toBe('old');
    d.edit(null);
    expect(d.apply()).toBeNull();
    expect(d.committed).toBeNull();
  });
});
describe('timezone and adapters', () => {
  it('rejects invalid zones and preserves civil dates in UTC adapters', () => {
    expect(() => wallTime('Invalid/Zone', 0)).toThrow();
    const adapter = dateUtcAdapter();
    expect(adapter.serialize(date(2026, 12, 3)).toISOString()).toBe('2026-12-03T00:00:00.000Z');
  });
  it('resolves Cairo, Kathmandu and UTC at a fixed instant', () => {
    const instant = Date.UTC(2026, 0, 1, 12);
    expect(wallTime('Africa/Cairo', instant).time).toEqual(time(14, 0));
    expect(offsetMilliseconds('Asia/Kathmandu', instant + 456)).toBe(20700000);
    expect(wallTime('UTC', instant).time).toEqual(time(12, 0));
  });
  it('rejects DST gaps and overlaps unless policy is explicit', () => {
    const gap = { date: date(2024, 3, 10), time: time(2, 30) };
    const overlap = { date: date(2024, 11, 3), time: time(1, 30) };
    expect(() => resolveWallTime(gap, 'America/New_York')).toThrow();
    expect(resolveWallTime(gap, 'America/New_York', 'later').wall.time).toEqual(time(3, 30));
    expect(() => resolveWallTime(overlap, 'America/New_York')).toThrow();
    const a = resolveWallTime(overlap, 'America/New_York', 'earlier'),
      b = resolveWallTime(overlap, 'America/New_York', 'later');
    expect(b.instant - a.instant).toBe(3600000);
  });
  it('supports half-hour DST and skipped civil dates', () => {
    const gap = { date: date(2024, 10, 6), time: time(2, 15) };
    expect(resolveWallTime(gap, 'Australia/Lord_Howe', 'later').wall.time).toEqual(time(2, 45));
    expect(() =>
      resolveWallTime({ date: date(2011, 12, 30), time: time(12, 0) }, 'Pacific/Apia'),
    ).toThrow();
  });
  it('round-trips explicit instant adapter', () => {
    const a = instantAdapter('Asia/Kathmandu');
    const instant = Date.UTC(2026, 0, 1, 0);
    const parsed = a.parse(instant);
    expect(parsed).not.toBeNull();
    if (parsed) expect(a.serialize(parsed)).toBe(instant);
  });
});
