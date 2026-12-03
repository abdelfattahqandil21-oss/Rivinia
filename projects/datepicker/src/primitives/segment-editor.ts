import { normalizeDigits } from '@rivinia/datepicker';
import { matchesLayout, replaceSegment, segmentBounds } from './segments';
import type { SegmentLayout } from './segments';
/** DOM selection is confined to the real input; no synthetic focusable fields. */
export class SegmentEditor {
  private index = 0;
  private buffer = '';
  reset(): void {
    this.index = 0;
    this.buffer = '';
  }
  private locate(el: HTMLInputElement, layout: SegmentLayout): number {
    const at = el.selectionStart ?? 0;
    const index = layout.segments.findIndex((p) => at < p.end);
    return index < 0 ? layout.segments.length - 1 : index;
  }
  select(el: HTMLInputElement, layout: SegmentLayout, index: number): void {
    const part = layout.segments[index];
    if (!part) return;
    if (index !== this.index) this.buffer = '';
    this.index = index;
    el.setSelectionRange(part.start, part.end);
  }
  activate(el: HTMLInputElement, layout: SegmentLayout): void {
    this.buffer = '';
    if (matchesLayout(el.value, layout)) this.select(el, layout, this.locate(el, layout));
    else if (!el.value) {
      el.value = layout.mask;
      this.select(el, layout, 0);
    }
  }
  handle(
    el: HTMLInputElement,
    layout: SegmentLayout,
    key: string,
    shift: boolean,
    localize: (text: string) => string,
    emit: (text: string) => void,
    autoAdvance: boolean,
  ): boolean {
    const digit = normalizeDigits(key);
    const numeric = /^\d$/.test(digit);
    if (!matchesLayout(el.value, layout)) return false;
    if (
      el.selectionStart === 0 &&
      el.selectionEnd === el.value.length &&
      layout.segments.length > 1 &&
      (numeric || key === 'Backspace' || key === 'Delete')
    )
      return false;
    const index = this.locate(el, layout),
      part = layout.segments[index];
    if (!part) return false;
    if (index !== this.index) this.buffer = '';
    this.index = index;
    const [min, max] = segmentBounds(part.token),
      width = part.end - part.start;
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Tab') {
      const target = index + (key === 'ArrowLeft' || (key === 'Tab' && shift) ? -1 : 1);
      this.buffer = '';
      if (key === 'Tab' && (target < 0 || target >= layout.segments.length)) return false;
      this.select(el, layout, Math.max(0, Math.min(layout.segments.length - 1, target)));
      return true;
    }
    let next: string;
    let advance = false;
    if (numeric) {
      this.buffer = (this.buffer.length >= width ? '' : this.buffer) + digit;
      if (width === 2 && this.buffer.length === 1 && Number(this.buffer) * 10 > max)
        this.buffer = this.buffer.padStart(2, '0');
      advance = this.buffer.length === width;
      next = localize(this.buffer.padEnd(width, '_'));
    } else if (key === 'Backspace' || key === 'Delete') {
      this.buffer = '';
      next = part.token;
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      this.buffer = '';
      const raw = normalizeDigits(el.value.slice(part.start, part.end));
      const n = /^\d+$/.test(raw) ? Number(raw) : NaN;
      const value = Number.isFinite(n)
        ? Math.min(max, Math.max(min, n + (key === 'ArrowUp' ? 1 : -1)))
        : min;
      next = localize(String(value).padStart(width, '0'));
    } else return false;
    const value = replaceSegment(el.value, part, next);
    el.value = value;
    emit(value);
    if (advance) this.buffer = '';
    this.select(
      el,
      layout,
      advance && autoAdvance ? Math.min(index + 1, layout.segments.length - 1) : index,
    );
    return true;
  }
}
