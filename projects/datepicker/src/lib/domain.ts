/** Gregorian civil values, never implicit instants. Supported years: 1–9999. */
export interface CivilDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}
export interface CivilTime {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}
export interface CivilDateTime {
  readonly date: CivilDate;
  readonly time: CivilTime;
}
export interface CivilMonth {
  readonly year: number;
  readonly month: number;
}
export interface CivilYear {
  readonly year: number;
}
export interface DateRange<T> {
  readonly start: T | null;
  readonly end: T | null;
}
export type Granularity = 'day' | 'month' | 'year';
export type ValueKind = 'date' | 'time' | 'datetime' | 'month' | 'year';
export type CivilValue = CivilDate | CivilTime | CivilDateTime | CivilMonth | CivilYear;
export interface ValueAdapter<C, V> {
  parse(value: V): C | null;
  serialize(value: C): V;
}
export interface LocaleOptions {
  readonly locale?: string;
  readonly numberingSystem?: string;
  readonly direction?: 'ltr' | 'rtl';
  readonly firstDayOfWeek?: number;
}
export interface DateConstraints {
  readonly min?: CivilDate | null;
  readonly max?: CivilDate | null;
  readonly disabled?: (date: CivilDate) => boolean;
}
export interface TimeConstraints {
  readonly min?: CivilTime | null;
  readonly max?: CivilTime | null;
  readonly hourStep?: number;
  readonly minuteStep?: number;
  readonly secondStep?: number;
  readonly disabled?: (time: CivilTime) => boolean;
}
export interface CalendarCell {
  readonly date: CivilDate;
  readonly key: string;
  readonly index: number;
  readonly outside: boolean;
  readonly disabled: boolean;
}
export type Disambiguation = 'reject' | 'earlier' | 'later' | 'compatible';
export interface ZoneResolution {
  readonly kind: 'unique' | 'ambiguous' | 'nonexistent';
  readonly instant: number;
  readonly alternatives: readonly number[];
  readonly wall: CivilDateTime;
}
const DAY = 86_400_000;
const pad = (n: number, width = 2) => String(n).padStart(width, '0');
export function leapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}
export function daysInMonth(year: number, month: number): number {
  return month === 2 ? (leapYear(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
}
export function validDate(d: CivilDate): boolean {
  return (
    Number.isInteger(d.year) &&
    d.year >= 1 &&
    d.year <= 9999 &&
    Number.isInteger(d.month) &&
    d.month >= 1 &&
    d.month <= 12 &&
    Number.isInteger(d.day) &&
    d.day >= 1 &&
    d.day <= daysInMonth(d.year, d.month)
  );
}
export function validTime(t: CivilTime): boolean {
  return (
    Number.isInteger(t.hour) &&
    t.hour >= 0 &&
    t.hour < 24 &&
    Number.isInteger(t.minute) &&
    t.minute >= 0 &&
    t.minute < 60 &&
    Number.isInteger(t.second) &&
    t.second >= 0 &&
    t.second < 60
  );
}
export function dateEpoch(d: CivilDate): number {
  if (!validDate(d)) throw new RangeError('Invalid Gregorian date');
  const x = new Date(0);
  x.setUTCFullYear(d.year, d.month - 1, d.day);
  return x.getTime();
}
export function epochDate(ms: number): CivilDate {
  const x = new Date(ms);
  const d = { year: x.getUTCFullYear(), month: x.getUTCMonth() + 1, day: x.getUTCDate() };
  if (!validDate(d)) throw new RangeError('Date outside supported years');
  return d;
}
export function addDays(d: CivilDate, delta: number): CivilDate {
  if (!Number.isInteger(delta)) throw new RangeError('Integer day delta required');
  return epochDate(dateEpoch(d) + delta * DAY);
}
export function addMonths(d: CivilDate, delta: number): CivilDate {
  if (!validDate(d) || !Number.isInteger(delta)) throw new RangeError('Invalid month arithmetic');
  const n = (d.year - 1) * 12 + d.month - 1 + delta;
  const year = Math.floor(n / 12) + 1;
  const month = n - (year - 1) * 12 + 1;
  const result = { year, month, day: Math.min(d.day, daysInMonth(year, month)) };
  if (!validDate(result)) throw new RangeError('Date outside supported years');
  return result;
}
export function compareDate(a: CivilDate, b: CivilDate): number {
  return Math.sign(dateEpoch(a) - dateEpoch(b));
}
export function secondsOf(t: CivilTime): number {
  if (!validTime(t)) throw new RangeError('Invalid time');
  return t.hour * 3600 + t.minute * 60 + t.second;
}
export function dateKey(d: CivilDate): string {
  if (!validDate(d)) throw new RangeError('Invalid date');
  return `${pad(d.year, 4)}-${pad(d.month)}-${pad(d.day)}`;
}
export function timeKey(t: CivilTime): string {
  if (!validTime(t)) throw new RangeError('Invalid time');
  return `${pad(t.hour)}:${pad(t.minute)}:${pad(t.second)}`;
}
export function normalizeDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) % 16))
    .replace(/[\u200e\u200f\u061c]/g, '');
}
export const ISO_FORMATS: Readonly<Record<ValueKind, string>> = {
  date: 'yyyy-MM-dd',
  time: 'HH:mm:ss',
  datetime: "yyyy-MM-dd'T'HH:mm:ss",
  month: 'yyyy-MM',
  year: 'yyyy',
};
type Token = 'yyyy' | 'MM' | 'dd' | 'HH' | 'hh' | 'mm' | 'ss' | 'a';
const tokenPattern = /^(yyyy|MM|dd|HH|hh|mm|ss|a)/;
interface Piece {
  readonly token?: Token;
  readonly literal: string;
}
const cache = new Map<string, readonly Piece[]>();
function pieces(pattern: string): readonly Piece[] {
  const hit = cache.get(pattern);
  if (hit) return hit;
  if (!pattern || pattern.length > 160) throw new RangeError('Invalid format length');
  const result: Piece[] = [];
  let rest = pattern;
  const seen = new Set<Token>();
  while (rest) {
    if (rest.startsWith("'")) {
      const end = rest.indexOf("'", 1);
      if (end < 1) throw new RangeError('Unclosed format literal');
      result.push({ literal: rest.slice(1, end) });
      rest = rest.slice(end + 1);
      continue;
    }
    const m = tokenPattern.exec(rest);
    const token = m?.[0] as Token | undefined;
    if (token) {
      if (seen.has(token)) throw new RangeError('Duplicate format token');
      seen.add(token);
      result.push({ token, literal: '' });
      rest = rest.slice(token.length);
    } else {
      const literal = rest[0] ?? '';
      if (/[A-Za-z0-9]/.test(literal))
        throw new RangeError('Unsupported format token; quote literals');
      result.push({ literal });
      rest = rest.slice(1);
    }
  }
  if (seen.has('hh') !== seen.has('a') || (seen.has('hh') && seen.has('HH')))
    throw new RangeError('Invalid hour-cycle pattern');
  if (cache.size >= 64) {
    const key = cache.keys().next().value;
    if (key !== undefined) cache.delete(key);
  }
  cache.set(pattern, result);
  return result;
}
function checkPattern(kind: ValueKind, pattern: string): readonly Piece[] {
  const p = pieces(pattern);
  const t = new Set(p.flatMap((x) => (x.token ? [x.token] : [])));
  const expectedDate = kind !== 'time';
  const expectedTime = kind === 'time' || kind === 'datetime';
  if (
    t.has('yyyy') !== expectedDate ||
    t.has('MM') !== (expectedDate && kind !== 'year') ||
    t.has('dd') !== (kind === 'date' || kind === 'datetime') ||
    (t.has('HH') || t.has('hh')) !== expectedTime ||
    t.has('mm') !== expectedTime ||
    (!expectedTime && t.has('ss'))
  )
    throw new RangeError('Format does not match value kind');
  return p;
}
export function parseCivil(kind: 'date', text: string, pattern?: string): CivilDate | null;
export function parseCivil(kind: 'time', text: string, pattern?: string): CivilTime | null;
export function parseCivil(kind: 'datetime', text: string, pattern?: string): CivilDateTime | null;
export function parseCivil(kind: ValueKind, text: string, pattern?: string): CivilValue | null;
export function parseCivil(
  kind: ValueKind,
  text: string,
  pattern = ISO_FORMATS[kind],
): CivilValue | null {
  const p = checkPattern(kind, pattern);
  const tokens = p.flatMap((x) => (x.token ? [x.token] : []));
  const source = p
    .map((x) =>
      x.token === 'yyyy'
        ? '(\\d{4})'
        : x.token === 'a'
          ? '(AM|PM|am|pm)'
          : x.token
            ? '(\\d{2})'
            : x.literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    )
    .join('');
  const match = new RegExp(`^${source}$`).exec(normalizeDigits(text.trim()));
  if (!match) return null;
  const fields = new Map(tokens.map((t, i) => [t, match[i + 1] ?? '']));
  const year = Number(fields.get('yyyy') ?? 1),
    month = Number(fields.get('MM') ?? 1),
    day = Number(fields.get('dd') ?? 1);
  const hour12 = Number(fields.get('hh') ?? 0);
  if (fields.has('hh') && (hour12 < 1 || hour12 > 12)) return null;
  const hour = fields.has('hh')
    ? (hour12 % 12) + (fields.get('a')?.toUpperCase() === 'PM' ? 12 : 0)
    : Number(fields.get('HH') ?? 0);
  const date = { year, month, day };
  const time = {
    hour,
    minute: Number(fields.get('mm') ?? 0),
    second: Number(fields.get('ss') ?? 0),
  };
  if (!validDate(date) || !validTime(time)) return null;
  switch (kind) {
    case 'date':
      return date;
    case 'time':
      return time;
    case 'datetime':
      return { date, time };
    case 'month':
      return { year, month };
    case 'year':
      return { year };
  }
}
export function formatCivil(
  kind: ValueKind,
  value: CivilValue,
  pattern = ISO_FORMATS[kind],
): string {
  const p = checkPattern(kind, pattern);
  const d = 'date' in value ? value.date : 'year' in value ? value : null;
  const t = 'time' in value ? value.time : 'hour' in value ? value : null;
  const fields: Record<Token, string> = {
    yyyy: pad(d?.year ?? 0, 4),
    MM: pad(d && 'month' in d && typeof d.month === 'number' ? d.month : 0),
    dd: pad(d && 'day' in d && typeof d.day === 'number' ? d.day : 0),
    HH: pad(t?.hour ?? 0),
    hh: pad((t?.hour ?? 0) % 12 || 12),
    mm: pad(t?.minute ?? 0),
    ss: pad(t?.second ?? 0),
    a: (t?.hour ?? 0) >= 12 ? 'PM' : 'AM',
  };
  if (t && !validTime(t)) throw new RangeError('Invalid time');
  if (
    d &&
    'day' in d &&
    'month' in d &&
    typeof d.day === 'number' &&
    typeof d.month === 'number' &&
    !validDate({ year: d.year, month: d.month, day: d.day })
  )
    throw new RangeError('Invalid date');
  const result = p.map((x) => (x.token ? fields[x.token] : x.literal)).join('');
  if (parseCivil(kind, result, pattern) === null) throw new RangeError('Invalid civil value');
  return result;
}
export function stringAdapter(
  kind: ValueKind,
  format = ISO_FORMATS[kind],
): ValueAdapter<CivilValue, string> {
  checkPattern(kind, format);
  return {
    parse: (value) => parseCivil(kind, value, format),
    serialize: (value) => formatCivil(kind, value, format),
  };
}
const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([locale, options]);
  const hit = formatters.get(key);
  if (hit) return hit;
  const value = new Intl.DateTimeFormat(locale, options);
  if (formatters.size >= 64) {
    const oldest = formatters.keys().next().value;
    if (oldest !== undefined) formatters.delete(oldest);
  }
  formatters.set(key, value);
  return value;
}
const numberFormatters = new Map<string, Intl.NumberFormat>();
export function localeNumber(n: number, locale = 'en', numberingSystem = 'latn'): string {
  const key = JSON.stringify([locale, numberingSystem]);
  let format = numberFormatters.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false });
    if (numberFormatters.size >= 64) {
      const oldest = numberFormatters.keys().next().value;
      if (oldest !== undefined) numberFormatters.delete(oldest);
    }
    numberFormatters.set(key, format);
  }
  return format.format(n);
}
export function monthLabel(d: CivilDate, locale = 'en', numberingSystem = 'latn'): string {
  return formatter(locale, {
    calendar: 'gregory',
    timeZone: 'UTC',
    month: 'long',
    numberingSystem,
  }).format(dateEpoch(d));
}
export function dayLabel(d: CivilDate, locale = 'en', numberingSystem = 'latn'): string {
  return formatter(locale, {
    calendar: 'gregory',
    timeZone: 'UTC',
    dateStyle: 'full',
    numberingSystem,
  }).format(dateEpoch(d));
}
export function weekStart(locale: string): number {
  const l = new Intl.Locale(locale).maximize() as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number };
    weekInfo?: { firstDay: number };
  };
  const day = l.getWeekInfo?.().firstDay ?? l.weekInfo?.firstDay;
  return day === undefined ? (l.region === 'EG' ? 6 : l.region === 'US' ? 0 : 1) : day % 7;
}
export function weekdayLabels(locale: string, first: number): readonly string[] {
  if (!Number.isInteger(first) || first < 0 || first > 6)
    throw new RangeError('Week start must be 0–6');
  return Array.from({ length: 7 }, (_, i) =>
    formatter(locale, { calendar: 'gregory', timeZone: 'UTC', weekday: 'short' }).format(
      Date.UTC(2024, 0, 7 + ((first + i) % 7)),
    ),
  );
}
export function dateAllowed(date: CivilDate, c: DateConstraints): boolean {
  return (
    validDate(date) &&
    (!c.min || compareDate(date, c.min) >= 0) &&
    (!c.max || compareDate(date, c.max) <= 0) &&
    !(c.disabled?.(date) ?? false)
  );
}
export function stepValues(max: number, step: number): readonly number[] {
  if (!Number.isInteger(step) || step < 1 || step > max + 1) throw new RangeError('Invalid step');
  return Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
}
function stepMatches(n: number, max: number, step: number): boolean {
  if (!Number.isInteger(step) || step < 1 || step > max + 1) throw new RangeError('Invalid step');
  return n % step === 0;
}
export function timeAllowed(time: CivilTime, c: TimeConstraints): boolean {
  if (!validTime(time)) return false;
  const s = secondsOf(time);
  return (
    (!c.min || s >= secondsOf(c.min)) &&
    (!c.max || s <= secondsOf(c.max)) &&
    stepMatches(time.hour, 23, c.hourStep ?? 1) &&
    stepMatches(time.minute, 59, c.minuteStep ?? 1) &&
    stepMatches(time.second, 59, c.secondStep ?? 1) &&
    !(c.disabled?.(time) ?? false)
  );
}
export function buildMonth(
  year: number,
  month: number,
  first: number,
  c: DateConstraints = {},
  fixed = true,
): readonly CalendarCell[] {
  const start = { year, month, day: 1 };
  const ms = dateEpoch(start);
  if (!Number.isInteger(first) || first < 0 || first > 6)
    throw new RangeError('Invalid week start');
  const before = (new Date(ms).getUTCDay() - first + 7) % 7;
  const count = fixed ? 42 : Math.ceil((before + daysInMonth(year, month)) / 7) * 7;
  return Array.from({ length: count }, (_, i) => {
    const raw = ms + (i - before) * DAY;
    if (
      raw < dateEpoch({ year: 1, month: 1, day: 1 }) ||
      raw > dateEpoch({ year: 9999, month: 12, day: 31 })
    )
      return null;
    const date = epochDate(raw);
    return {
      date,
      key: dateKey(date),
      index: i,
      outside: date.month !== month,
      disabled: !dateAllowed(date, c),
    };
  }).filter((v): v is CalendarCell => v !== null);
}
export function rangeDays(start: CivilDate, end: CivilDate): number {
  return (dateEpoch(end) - dateEpoch(start)) / DAY + 1;
}
export function rangeAllowed(
  range: DateRange<CivilDate>,
  c: DateConstraints = {},
  minSpan = 1,
  maxSpan = 3660,
  allowOpen = false,
  allowDisabledInside = false,
): boolean {
  const { start, end } = range;
  if (
    !Number.isInteger(minSpan) ||
    !Number.isInteger(maxSpan) ||
    minSpan < 1 ||
    maxSpan < minSpan ||
    maxSpan > 36600
  )
    throw new RangeError('Invalid range span');
  if (!start || !end)
    return (
      allowOpen &&
      (start !== null || end !== null) &&
      (!start || dateAllowed(start, c)) &&
      (!end || dateAllowed(end, c))
    );
  const span = rangeDays(start, end);
  if (span < minSpan || span > maxSpan || !dateAllowed(start, c) || !dateAllowed(end, c))
    return false;
  if (c.disabled && !allowDisabledInside)
    for (let i = 1; i < span - 1; i++) if (c.disabled(addDays(start, i))) return false;
  return true;
}
export function civilEpoch(value: CivilDateTime): number {
  return dateEpoch(value.date) + secondsOf(value.time) * 1000;
}
export function wallTime(zone: string, instant: number): CivilDateTime {
  if (!Number.isFinite(instant)) throw new RangeError('Invalid instant');
  const p = formatter('en-US', {
    timeZone: zone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const n = (type: Intl.DateTimeFormatPartTypes) => Number(p.find((x) => x.type === type)?.value);
  const date = { year: n('year'), month: n('month'), day: n('day') };
  const time = { hour: n('hour') % 24, minute: n('minute'), second: n('second') };
  if (!validDate(date) || !validTime(time))
    throw new RangeError('Wall time outside supported years');
  return { date, time };
}
export function offsetMilliseconds(zone: string, instant: number): number {
  const whole = Math.floor(instant / 1000) * 1000;
  return civilEpoch(wallTime(zone, whole)) - whole;
}
/** Bounded offset probes around a wall time. ICU/tzdb is host-dependent. */
export function resolveWallTime(
  value: CivilDateTime,
  zone: string,
  policy: Disambiguation = 'reject',
): ZoneResolution {
  const guess = civilEpoch(value);
  const offsets = new Set<number>();
  for (let h = -72; h <= 72; h += 6) offsets.add(offsetMilliseconds(zone, guess + h * 3600000));
  const possible = [...offsets].map((o) => guess - o).sort((a, b) => a - b);
  const matches = possible.filter((i) => civilEpoch(wallTime(zone, i)) === guess);
  if (matches.length === 1) {
    const instant = matches[0];
    if (instant === undefined) throw new RangeError('No instant');
    return { kind: 'unique', instant, alternatives: matches, wall: value };
  }
  const kind = matches.length ? 'ambiguous' : 'nonexistent';
  if (policy === 'reject') throw new RangeError(`Wall time is ${kind} in ${zone}`);
  const candidates = matches.length ? matches : possible;
  const instant =
    policy === 'earlier' || (policy === 'compatible' && kind === 'ambiguous')
      ? candidates[0]
      : candidates.at(-1);
  if (instant === undefined) throw new RangeError('Cannot resolve wall time');
  return { kind, instant, alternatives: candidates, wall: wallTime(zone, instant) };
}
export function instantAdapter(
  zone: string,
  policy: Disambiguation = 'reject',
): ValueAdapter<CivilDateTime, number> {
  return {
    parse: (value) => wallTime(zone, value),
    serialize: (value) => resolveWallTime(value, zone, policy).instant,
  };
}
export function dateUtcAdapter(): ValueAdapter<CivilDate, Date> {
  return {
    parse: (value) => epochDate(value.getTime()),
    serialize: (value) => new Date(dateEpoch(value)),
  };
}
export function createDraft<T>(initial: T | null) {
  let committed = initial,
    draft = initial;
  return {
    get committed() {
      return committed;
    },
    get draft() {
      return draft;
    },
    edit(value: T | null) {
      draft = value;
    },
    apply() {
      committed = draft;
      return committed;
    },
    cancel() {
      draft = committed;
    },
    replace(value: T | null) {
      committed = value;
      draft = value;
    },
  };
}

/** Host Intl zone validation: no fallback to the device zone. */
export function isValidTimeZone(zone: string): boolean {
  try {
    formatter('en-US', { timeZone: zone }).format(0);
    return true;
  } catch {
    return false;
  }
}
export function listTimeZones(): readonly string[] {
  return typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
}
export function selectRangeEndpoint(
  range: DateRange<CivilDate>,
  date: CivilDate,
): DateRange<CivilDate> {
  const { start, end } = range;
  if (!start || end) return { start: date, end: null };
  return compareDate(date, start) < 0 ? { start: date, end: start } : { start, end: date };
}
