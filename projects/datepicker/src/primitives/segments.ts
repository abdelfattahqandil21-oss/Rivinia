/** Fixed-width numeric date/time segments; quoted literals are preserved. */
export interface InputSegment {
  readonly token: string;
  readonly start: number;
  readonly end: number;
}
export interface SegmentLayout {
  readonly mask: string;
  readonly segments: readonly InputSegment[];
}
export function segmentLayout(pattern: string): SegmentLayout | null {
  if (!pattern || pattern.length > 330) return null;
  const segments: InputSegment[] = [];
  let mask = '';
  for (let i = 0; i < pattern.length;) {
    if (pattern[i] === "'") {
      const end = pattern.indexOf("'", i + 1);
      if (end < 0) return null;
      mask += pattern.slice(i + 1, end);
      i = end + 1;
      continue;
    }
    const token = /^(yyyy|MM|dd|HH|hh|mm|ss)/.exec(pattern.slice(i))?.[0];
    if (token) {
      const start = mask.length;
      mask += token;
      segments.push({ token, start, end: mask.length });
      i += token.length;
      continue;
    }
    const char = pattern.charAt(i++);
    // Variable-width localized day periods use the unrestricted text editor.
    if (/[A-Za-z0-9]/.test(char)) return null;
    mask += char;
  }
  return segments.length ? { mask, segments } : null;
}
export function matchesLayout(text: string, layout: SegmentLayout): boolean {
  if (text.length !== layout.mask.length) return false;
  let offset = 0;
  for (const part of layout.segments) {
    if (text.slice(offset, part.start) !== layout.mask.slice(offset, part.start)) return false;
    if (
      !/^[0-9٠-٩۰-۹_]+$/.test(text.slice(part.start, part.end)) &&
      text.slice(part.start, part.end) !== part.token
    )
      return false;
    offset = part.end;
  }
  return text.slice(offset) === layout.mask.slice(offset);
}
export function replaceSegment(text: string, part: InputSegment, value: string): string {
  return text.slice(0, part.start) + value + text.slice(part.end);
}
export function segmentBounds(token: string): readonly [number, number] {
  switch (token) {
    case 'yyyy':
      return [1, 9999];
    case 'MM':
      return [1, 12];
    case 'dd':
      return [1, 31];
    case 'HH':
      return [0, 23];
    case 'hh':
      return [1, 12];
    default:
      return [0, 59];
  }
}
