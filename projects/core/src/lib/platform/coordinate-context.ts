import { composedParent } from './composed-dom';
import type { GeometryRect } from './compute-position';

function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

export function elementAncestors(element: Element): Element[] {
  const result: Element[] = [];
  let current = composedParent(element);
  while (current !== null) {
    if (isElement(current)) result.push(current);
    current = composedParent(current);
  }
  return result;
}

function nonDefault(
  style: CSSStyleDeclaration,
  property: string,
  defaults: readonly string[],
): boolean {
  const value = style.getPropertyValue(property).trim();
  return value !== '' && !defaults.includes(value);
}

export function assertAxisAligned(view: Window, elements: readonly Element[]): void {
  for (const element of elements) {
    const style = view.getComputedStyle(element);
    if (
      ['translate', 'rotate', 'scale', 'perspective'].some((key) =>
        nonDefault(style, key, ['none']),
      ) ||
      nonDefault(style, 'zoom', ['1', 'normal', '100%'])
    ) {
      throw new Error('Unsupported individual transform, perspective or zoom.');
    }
    const transform = style.getPropertyValue('transform').trim();
    if (transform === '' || transform === 'none') continue;
    if (!transform.startsWith('matrix('))
      throw new Error('Only two-dimensional axis-aligned transforms are supported.');
    const values = transform.slice(7, -1).split(',').map(Number);
    const [a, b, c, d] = values;
    if (
      values.length !== 6 ||
      values.some((value) => !Number.isFinite(value)) ||
      a === undefined ||
      d === undefined ||
      a <= 0 ||
      d <= 0 ||
      b !== 0 ||
      c !== 0
    ) {
      throw new Error('Unsupported non-positive or non-axis-aligned transform.');
    }
  }
}

export interface InsetMapping {
  readonly x: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly width: number;
  readonly height: number;
}

/** Calibrate an explicitly opted-in fixed panel using three measured inset positions. */
export function measureInsetMapping(panel: HTMLElement): InsetMapping {
  const probe = (x: number, y: number): DOMRect => {
    panel.style.setProperty('right', 'auto');
    panel.style.setProperty('bottom', 'auto');
    panel.style.setProperty('left', `${String(x)}px`);
    panel.style.setProperty('top', `${String(y)}px`);
    return panel.getBoundingClientRect();
  };
  const step = 64;
  const base = probe(0, 0);
  const horizontal = probe(step, 0);
  const vertical = probe(0, step);
  const scaleX = (horizontal.x - base.x) / step;
  const scaleY = (vertical.y - base.y) / step;
  const close = (a: number, b: number): boolean => Math.abs(a - b) <= 0.05;
  if (
    ![base.x, base.y, base.width, base.height, scaleX, scaleY].every(Number.isFinite) ||
    scaleX <= 0 ||
    scaleY <= 0 ||
    !close(horizontal.y, base.y) ||
    !close(vertical.x, base.x) ||
    ![horizontal, vertical].every(
      (rect) => close(rect.width, base.width) && close(rect.height, base.height),
    )
  ) {
    throw new Error('Fixed inset mapping is not a stable positive axis-aligned mapping.');
  }
  return { x: base.x, y: base.y, scaleX, scaleY, width: base.width, height: base.height };
}

/** Explicit conservative rectangular bounds policy, not a CSS visibility oracle. */
export function resolveClippingBounds(origin: Element, bounds: GeometryRect): GeometryRect {
  const document = origin.ownerDocument;
  const view = document.defaultView;
  if (view === null || !origin.isConnected)
    throw new Error('Clipping requires a connected browser origin.');
  if (
    ![
      bounds.x,
      bounds.y,
      bounds.width,
      bounds.height,
      bounds.x + bounds.width,
      bounds.y + bounds.height,
    ].every(Number.isFinite) ||
    bounds.width < 0 ||
    bounds.height < 0
  )
    throw new RangeError('Invalid clipping bounds.');
  const ancestors = elementAncestors(origin);
  // Client box metrics are layout CSS pixels: reject transformed ancestry rather than mix spaces.
  assertAxisAligned(view, ancestors);
  let left = bounds.x;
  let top = bounds.y;
  let right = bounds.x + bounds.width;
  let bottom = bounds.y + bounds.height;
  for (const element of ancestors) {
    if (element === document.documentElement || element === document.body) continue;
    const style = view.getComputedStyle(element);
    const clipX = ['hidden', 'clip', 'scroll', 'auto', 'overlay'].includes(style.overflowX);
    const clipY = ['hidden', 'clip', 'scroll', 'auto', 'overlay'].includes(style.overflowY);
    if (!clipX && !clipY) continue;
    // Even a positive scale changes clientWidth units relative to the viewport.
    if (
      [element, ...elementAncestors(element)].some((ancestor) =>
        nonDefault(view.getComputedStyle(ancestor), 'transform', ['none']),
      )
    )
      throw new Error('Transformed clipping ancestor requires explicit bounds.');
    if (nonDefault(style, 'overflow-clip-margin', ['0px', '0']))
      throw new Error('Nonzero overflow clip margin requires explicit bounds.');
    const rect = element.getBoundingClientRect();
    const x = rect.x + element.clientLeft;
    const y = rect.y + element.clientTop;
    if (![x, y, element.clientWidth, element.clientHeight].every(Number.isFinite))
      throw new Error('Invalid ancestor client geometry.');
    if (clipX) {
      left = Math.max(left, x);
      right = Math.min(right, x + element.clientWidth);
    }
    if (clipY) {
      top = Math.max(top, y);
      bottom = Math.min(bottom, y + element.clientHeight);
    }
  }
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}
