import { describe, expect, it } from 'vitest';
import { RiviniaTreeSelection } from '../../projects/select/src/tree/tree-controller';
import type { SelectTreeNode } from '../../projects/select/src/tree/tree-controller';
import { RiviniaSelection } from '../../projects/select/src/lib/selection-engine';
import { RiviniaListboxSession } from '../../projects/select/src/lib/inline-interaction-session';
const row = (key: string, label = key) => ({ key, label, value: key });
describe('Tree selection hardening', () => {
  it('TREE-H01: searches Arabic leaves with ancestor inclusion without changing selection or saved expansion', () => {
    const tree = new RiviniaTreeSelection<string>('multiple');
    try {
      tree.replaceNodes([
        {
          ...row('root'),
          children: [{ ...row('group'), children: [row('cairo', 'القَاهِرَة'), row('other')] }],
        },
        row('unrelated'),
      ]);
      tree.setExpanded('root', true);
      tree.search('القاهرة');
      expect(tree.visibleRows().map(({ key }) => key)).toEqual(['root', 'group', 'cairo']);
      expect(tree.select('cairo')).toBe(true);
      expect(tree.select('other')).toBe(false);
      tree.search('');
      expect(tree.visibleRows().map(({ key }) => key)).toEqual(['root', 'group', 'unrelated']);
      expect(tree.selected().map(({ key }) => key)).toEqual(['cairo']);
    } finally {
      tree.dispose();
    }
  });
  it('TREE-H02: rejects duplicate identities without replacing the accepted tree', () => {
    const tree = new RiviniaTreeSelection<string>('single');
    try {
      tree.replaceNodes([row('keep')]);
      expect(tree.select('keep')).toBe(true);
      expect(() => {
        tree.replaceNodes([{ ...row('dup'), children: [row('dup')] }]);
      }).toThrow();
      expect(tree.visibleRows().map(({ key }) => key)).toEqual(['keep']);
      expect(tree.selected().map(({ key }) => key)).toEqual(['keep']);
    } finally {
      tree.dispose();
    }
  });
  it('TREE-H03: handles a deep iterative tree and ancestor search', () => {
    const tree = new RiviniaTreeSelection<string>('single');
    try {
      let node: SelectTreeNode<string> = row('leaf', 'unique needle');
      for (let i = 0; i < 5000; i++) node = { ...row(String(i)), children: [node] };
      tree.replaceNodes([node]);
      expect(tree.visibleRows()).toHaveLength(1);
      tree.search('unique needle');
      const rows = tree.visibleRows();
      expect(rows).toHaveLength(5001);
      expect(rows.at(-1)).toMatchObject({ key: 'leaf', level: 5001 });
      expect(tree.select('leaf')).toBe(true);
    } finally {
      tree.dispose();
    }
  });
  it('TREE-H04: keeps sibling metadata and skips disabled navigation targets', () => {
    const tree = new RiviniaTreeSelection<string>('multiple');
    try {
      tree.replaceNodes([
        { ...row('root'), children: [{ ...row('blocked'), disabled: true }, row('ok')] },
      ]);
      tree.move('first');
      tree.moveInto();
      tree.moveInto();
      expect(tree.activeKey()).toBe('ok');
      expect(tree.visibleRows().at(-1)).toMatchObject({
        level: 2,
        position: 2,
        siblingCount: 2,
        parentKey: 'root',
      });
      expect(tree.select('blocked')).toBe(false);
      tree.setDisabled(true);
      expect(tree.select('ok')).toBe(false);
      expect(tree.activeKey()).toBeNull();
    } finally {
      tree.dispose();
    }
  });
});
describe('Listbox interaction boundaries', () => {
  it('LIST-H01: does not consume composition, modifiers, prevented or foreign key events', () => {
    const engine = new RiviniaSelection<string, string>('single', 'supplied');
    const session = new RiviniaListboxSession(engine);
    const owner = document.createElement('div');
    const other = document.createElement('button');
    owner.append(other);
    engine.replaceOptions([row('a'), row('b')]);
    session.enter();
    try {
      const inputs: KeyboardEventInit[] = [
        { isComposing: true },
        { ctrlKey: true },
        { altKey: true },
        { metaKey: true },
        { shiftKey: true },
      ];
      for (const init of inputs) {
        const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, ...init });
        owner.dispatchEvent(event);
        expect(session.handleKey(event, owner)).toBe(false);
        expect(event.defaultPrevented).toBe(false);
      }
      const foreign = new KeyboardEvent('keydown', {
        key: 'Enter',
        cancelable: true,
        bubbles: true,
      });
      other.dispatchEvent(foreign);
      expect(session.handleKey(foreign, owner)).toBe(false);
      const prevented = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
      prevented.preventDefault();
      owner.dispatchEvent(prevented);
      expect(session.handleKey(prevented, owner)).toBe(false);
      expect(engine.snapshot().selected).toEqual([]);
    } finally {
      session.leave();
      engine.dispose();
    }
  });
  it('LIST-H02: distinct numeric and string identities never share aria option ids', () => {
    const engine = new RiviniaSelection<string | number, string>('multiple', 'supplied');
    const session = new RiviniaListboxSession(engine);
    try {
      engine.replaceOptions([
        { key: 1, value: 'number', label: 'Number' },
        { key: '1', value: 'string', label: 'String' },
      ]);
      session.enter();
      expect(session.optionId('owner', 1)).not.toBe(session.optionId('owner', '1'));
      expect(session.optionId('owner', 1)).not.toBe(session.optionId('other', 1));
      expect(
        session.listboxState('owner', 'label', () => false).ariaActiveDescendant,
      ).toBeUndefined();
      expect(session.listboxState('owner', 'label', () => true).ariaActiveDescendant).toBe(
        session.optionId('owner', 1),
      );
      engine.dispose();
      expect(session.activeKey()).toBeNull();
    } finally {
      session.leave();
      engine.dispose();
    }
  });
});
