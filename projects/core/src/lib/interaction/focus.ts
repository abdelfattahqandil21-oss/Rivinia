import { composedContains, composedParent } from '../platform/composed-dom';

function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

function eligible(target: HTMLElement): boolean {
  const view = target.ownerDocument.defaultView;
  if (!target.isConnected || view === null || target.matches(':disabled')) return false;
  let node: Node | null = target;
  while (node !== null) {
    if (isElement(node)) {
      const style = view.getComputedStyle(node);
      if (
        node.hasAttribute('inert') ||
        node.hasAttribute('hidden') ||
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.visibility === 'collapse' ||
        style.contentVisibility === 'hidden'
      )
        return false;
    }
    node = composedParent(node);
  }
  return true;
}

/** Attempt the caller's ordered focus candidates without intentional scrolling. */
export function focusFirstEligible(
  candidates: readonly HTMLElement[],
  boundary?: Element,
): HTMLElement | null {
  for (const target of candidates) {
    if ((boundary !== undefined && !composedContains(boundary, target)) || !eligible(target))
      continue;
    target.focus({ preventScroll: true });
    // Resolve activeElement through accessible shadow roots; native inertness can refuse focus.
    let active = target.ownerDocument.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    if (active === target || (active !== null && composedContains(target, active))) return target;
  }
  return null;
}
