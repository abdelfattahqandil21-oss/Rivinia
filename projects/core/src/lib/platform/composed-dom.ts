function isSlottable(node: Node): node is Element | Text {
  return node.nodeType === 1 || node.nodeType === 3;
}

function isShadowRoot(node: Node): node is ShadowRoot {
  return node.nodeType === 11 && 'host' in node;
}

export function composedParent(node: Node): Node | null {
  if (isSlottable(node) && node.assignedSlot !== null) return node.assignedSlot;
  if (node.parentNode !== null) return node.parentNode;
  return isShadowRoot(node) ? node.host : null;
}

export function composedContains(ancestor: Node, descendant: Node): boolean {
  let current: Node | null = descendant;
  while (current !== null) {
    if (current === ancestor) return true;
    current = composedParent(current);
  }
  return false;
}
