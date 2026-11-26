export type OwnershipId = symbol;

export interface OwnershipNode {
  readonly id: OwnershipId;
  readonly parentId: OwnershipId | null;
  readonly depth: number;
}

export interface OwnershipTree {
  register(parentId: OwnershipId | null): OwnershipId;
  has(id: OwnershipId): boolean;
  find(id: OwnershipId): OwnershipNode | undefined;
  childrenOf(id: OwnershipId): readonly OwnershipNode[];
  ancestorsOf(id: OwnershipId): readonly OwnershipNode[];
  descendantsOf(id: OwnershipId): readonly OwnershipNode[];
  rootOf(id: OwnershipId): OwnershipNode | undefined;
  removeSubtree(id: OwnershipId): readonly OwnershipId[];
}

interface OwnershipEntry {
  readonly node: OwnershipNode;
  readonly children: Set<OwnershipId>;
}

export function createOwnershipTree(): OwnershipTree {
  const entries = new Map<OwnershipId, OwnershipEntry>();

  function requireEntry(id: OwnershipId): OwnershipEntry {
    const entry = entries.get(id);
    if (entry === undefined) throw new Error('Unknown or retired ownership identity.');
    return entry;
  }

  function descendants(id: OwnershipId): OwnershipEntry[] {
    const root = entries.get(id);
    if (root === undefined) return [];
    const result: OwnershipEntry[] = [];
    const pending = [...root.children].reverse();
    while (pending.length > 0) {
      const next = pending.pop();
      if (next === undefined) break;
      const entry = requireEntry(next);
      result.push(entry);
      for (const child of [...entry.children].reverse()) pending.push(child);
    }
    return result;
  }

  return {
    register(parentId) {
      const parent = parentId === null ? undefined : requireEntry(parentId);
      const id = Symbol();
      entries.set(id, {
        node: { id, parentId, depth: parent === undefined ? 0 : parent.node.depth + 1 },
        children: new Set(),
      });
      parent?.children.add(id);
      return id;
    },
    has(id) {
      return entries.has(id);
    },
    find(id) {
      const entry = entries.get(id);
      return entry === undefined ? undefined : { ...entry.node };
    },
    childrenOf(id) {
      const entry = entries.get(id);
      return entry === undefined
        ? []
        : [...entry.children].map((child) => ({ ...requireEntry(child).node }));
    },
    ancestorsOf(id) {
      const result: OwnershipNode[] = [];
      let parentId = entries.get(id)?.node.parentId ?? null;
      while (parentId !== null) {
        const entry = requireEntry(parentId);
        result.push({ ...entry.node });
        parentId = entry.node.parentId;
      }
      return result;
    },
    descendantsOf(id) {
      return descendants(id).map((entry) => ({ ...entry.node }));
    },
    rootOf(id) {
      let entry = entries.get(id);
      if (entry === undefined) return undefined;
      while (entry.node.parentId !== null) entry = requireEntry(entry.node.parentId);
      return { ...entry.node };
    },
    removeSubtree(id) {
      const root = entries.get(id);
      if (root === undefined) return [];
      // Reverse traversal of reverse sibling order yields stable postorder.
      const reversed: OwnershipId[] = [];
      const pending = [id];
      while (pending.length > 0) {
        const next = pending.pop();
        if (next === undefined) break;
        reversed.push(next);
        for (const child of requireEntry(next).children) pending.push(child);
      }
      const result = reversed.reverse();
      if (root.node.parentId !== null) requireEntry(root.node.parentId).children.delete(id);
      for (const removed of result) entries.delete(removed);
      return result;
    },
  };
}
