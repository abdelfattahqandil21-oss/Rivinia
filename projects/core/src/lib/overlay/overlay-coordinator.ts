import { createOwnershipTree } from '../ownership/ownership-tree';
import type { OwnershipId } from '../ownership/ownership-tree';

export type OverlayKind = 'passive' | 'interactive' | 'modal';
export type OverlayDismissalReason = 'escape' | 'outside';

export interface OverlayOptions {
  readonly parentId: OwnershipId | null;
  readonly scopeId?: symbol;
  readonly kind: OverlayKind;
  readonly dismissOnEscape: boolean;
  readonly dismissOnOutside: boolean;
}

export interface OverlaySnapshot extends OverlayOptions {
  readonly id: OwnershipId;
  readonly interactionEnabled: boolean;
}

export interface OverlayCoordinator {
  register(options: OverlayOptions): OwnershipId;
  find(id: OwnershipId): OverlaySnapshot | undefined;
  visualOrder(): readonly OwnershipId[];
  raise(id: OwnershipId): void;
  setInteractionEnabled(id: OwnershipId, enabled: boolean): void;
  resolveDismissal(
    reason: OverlayDismissalReason,
    path: readonly OwnershipId[],
  ): OwnershipId | null;
  removeSubtree(id: OwnershipId): readonly OwnershipId[];
}

interface Entry {
  readonly options: OverlayOptions;
  interactionEnabled: boolean;
}

export function createOverlayCoordinator(): OverlayCoordinator {
  const ownership = createOwnershipTree();
  const entries = new Map<OwnershipId, Entry>();
  const visual = new Set<OwnershipId>();

  function requireEntry(id: OwnershipId): Entry {
    const entry = entries.get(id);
    if (entry === undefined) throw new Error('Unknown or retired overlay identity.');
    return entry;
  }

  function within(id: OwnershipId, ancestor: OwnershipId): boolean {
    return id === ancestor || ownership.ancestorsOf(id).some((node) => node.id === ancestor);
  }

  function eligible(id: OwnershipId): boolean {
    const entry = requireEntry(id);
    if (entry.options.kind === 'passive' || !entry.interactionEnabled) return false;
    return ownership.ancestorsOf(id).every((node) => requireEntry(node.id).interactionEnabled);
  }

  function allows(id: OwnershipId, reason: OverlayDismissalReason): boolean {
    const options = requireEntry(id).options;
    return reason === 'escape' ? options.dismissOnEscape : options.dismissOnOutside;
  }

  return {
    register(options) {
      const snapshot = { ...options };
      if (snapshot.kind === 'passive' && (snapshot.dismissOnEscape || snapshot.dismissOnOutside)) {
        throw new Error('Passive overlays cannot own dismissal.');
      }
      if (
        snapshot.parentId !== null &&
        requireEntry(snapshot.parentId).options.scopeId !== snapshot.scopeId
      ) {
        throw new Error('Overlay parent belongs to another ownership scope.');
      }
      const id = ownership.register(snapshot.parentId);
      entries.set(id, { options: snapshot, interactionEnabled: true });
      visual.add(id);
      return id;
    },
    find(id) {
      const entry = entries.get(id);
      return entry === undefined
        ? undefined
        : { ...entry.options, id, interactionEnabled: entry.interactionEnabled };
    },
    visualOrder() {
      return [...visual];
    },
    raise(id) {
      requireEntry(id);
      visual.delete(id);
      visual.add(id);
    },
    setInteractionEnabled(id, enabled) {
      requireEntry(id).interactionEnabled = enabled;
    },
    resolveDismissal(reason, path) {
      // Registration order defines interaction precedence; visual promotion does not.
      const ordered = [...entries.keys()].reverse();
      const modal = ordered.find((id) => requireEntry(id).options.kind === 'modal');
      // A recognized path selects its application scope unless a document-wide modal is active.
      const known = path.find((id) => entries.has(id));
      const scope = known === undefined ? undefined : requireEntry(known).options.scopeId;
      const candidates = ordered.filter(
        (id) =>
          (modal !== undefined
            ? within(id, modal)
            : known === undefined || requireEntry(id).options.scopeId === scope) && eligible(id),
      );
      let target: OwnershipId | undefined;
      if (reason === 'escape') {
        const candidateSet = new Set(candidates);
        target = path.find((id) => candidateSet.has(id)) ?? candidates[0];
      } else {
        // Protect the actual event participants and their logical ancestors.
        // Descendants of a protected parent remain eligible: clicking inside a
        // parent must still dismiss its newest open child. Siblings of a
        // protected participant are outside its branch and can be dismissed.
        const protectedBranch = new Set<OwnershipId>();
        for (const id of path) {
          if (!entries.has(id)) continue;
          protectedBranch.add(id);
          for (const ancestor of ownership.ancestorsOf(id)) protectedBranch.add(ancestor.id);
        }

        // With no modal barrier, a recognized event only resolves within its
        // logical root. Unowned events use the latest eligible candidate.
        const root = known === undefined ? undefined : ownership.rootOf(known)?.id;
        target = candidates.find(
          (id) => !protectedBranch.has(id) && (root === undefined || within(id, root)),
        );
      }
      // Never fall through a non-dismissible participant to an underlying one.
      return target !== undefined && allows(target, reason) ? target : null;
    },
    removeSubtree(id) {
      const removed = ownership.removeSubtree(id);
      for (const node of removed) {
        entries.delete(node);
        visual.delete(node);
      }
      return removed;
    },
  };
}
