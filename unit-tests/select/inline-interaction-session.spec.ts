// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { RiviniaListboxSession } from '../../projects/select/src/lib/inline-interaction-session';
import { RiviniaSelection } from '../../projects/select/src/lib/selection-engine';

const alpha = { key: 1, value: 'alpha', label: 'Alpha' };
const blocked = { key: 2, value: 'blocked', label: 'Amber', disabled: true };
const beta = { key: 3, value: 'beta', label: 'Beta' };
const apricot = { key: 4, value: 'apricot', label: 'Apricot' };

function setup(mode: 'single' | 'multiple' = 'single') {
  const engine = new RiviniaSelection<number | string, string>(mode, 'supplied');
  const session = new RiviniaListboxSession(engine, {
    timeoutMs: 500,
    normalize: (text) => text.toLowerCase(),
  });
  const owner = document.createElement('div');
  owner.addEventListener('keydown', (event) => session.handleKey(event, owner));
  engine.replaceOptions([alpha, blocked, beta, apricot]);
  return { engine, session, owner };
}

function key(owner: HTMLElement, value: string, extra: KeyboardEventInit = {}): boolean {
  const event = new KeyboardEvent('keydown', {
    key: value,
    bubbles: true,
    cancelable: true,
    ...extra,
  });
  owner.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('inline interaction session', () => {
  it('moves without wrapping or selecting and skips disabled options', () => {
    const { engine, session, owner } = setup();
    session.enter();
    expect(session.activeKey()).toBe(1);
    key(owner, 'ArrowUp');
    expect(session.activeKey()).toBe(1);
    key(owner, 'ArrowDown');
    expect(session.activeKey()).toBe(3);
    key(owner, 'End');
    expect(session.activeKey()).toBe(4);
    key(owner, 'ArrowDown');
    expect(session.activeKey()).toBe(4);
    key(owner, 'Home');
    expect(session.activeKey()).toBe(1);
    expect(engine.snapshot().selected).toEqual([]);
  });

  it('commits single selection, keeping active and committed state independent', () => {
    const { engine, session, owner } = setup();
    session.enter('last');
    key(owner, 'Enter');
    key(owner, 'Home');
    expect(engine.snapshot().selected).toEqual([apricot]);
    key(owner, ' ');
    expect(engine.snapshot().selected).toEqual([alpha]);
  });

  it('toggles multiple options with Enter and Space, retaining commit order', () => {
    const { engine, session, owner } = setup('multiple');
    engine.synchronize([beta, alpha]);
    session.enter();
    expect(session.activeKey()).toBe(3);
    key(owner, 'Enter');
    key(owner, 'End');
    key(owner, ' ');
    expect(engine.snapshot().selected).toEqual([alpha, apricot]);
    expect(session.activeKey()).toBe(4);
  });

  it('retains the active key on reorder and recovers from the previous row position', () => {
    const { engine, session, owner } = setup();
    session.enter();
    key(owner, 'ArrowDown');
    engine.replaceOptions([beta, blocked, alpha, apricot]);
    expect(session.activeKey()).toBe(3);
    engine.replaceOptions([blocked, alpha, apricot]);
    expect(session.activeKey()).toBe(1);
    engine.replaceOptions([apricot, blocked, { ...alpha, disabled: true }]);
    expect(session.activeKey()).toBe(4);
    engine.replaceOptions([blocked]);
    expect(session.activeKey()).toBeNull();
    key(owner, 'Enter');
    expect(engine.snapshot().selected).toEqual([]);
  });

  it('reflects external selection without moving an eligible active row', () => {
    const { engine, session, owner } = setup();
    session.enter();
    key(owner, 'End');
    engine.synchronize([alpha]);
    expect(session.activeKey()).toBe(4);
    expect(session.optionState('cities', 1)?.ariaSelected).toBe(true);
    expect(session.optionState('cities', 4)?.ariaSelected).toBe(false);
    session.leave();
    session.enter();
    expect(session.activeKey()).toBe(1);
  });

  it('preserves last-entry focus intent while the initial collection is empty', () => {
    const { engine, session } = setup();
    engine.replaceOptions([]);
    session.enter('last');
    expect(session.activeKey()).toBeNull();

    engine.replaceOptions([alpha, beta, blocked]);
    expect(session.activeKey()).toBe(beta.key);
    expect(engine.snapshot().selected).toEqual([]);
  });

  it('applies pending initial focus once, unless a key or closure cancels it', () => {
    const { engine, session, owner } = setup();
    engine.replaceOptions([]);
    session.enter();
    expect(session.activeKey()).toBeNull();
    engine.replaceOptions([beta]);
    expect(session.activeKey()).toBe(3);
    session.leave();

    engine.replaceOptions([]);
    session.enter();
    key(owner, 'ArrowDown');
    engine.replaceOptions([alpha]);
    expect(session.activeKey()).toBeNull();
    key(owner, 'Home');
    expect(session.activeKey()).toBe(1);
    session.leave();
    expect(session.activeKey()).toBeNull();
  });

  it('scopes keys to the focus owner and ends the session on Escape or disablement', () => {
    const { engine, session, owner } = setup();
    const child = document.createElement('button');
    owner.append(child);
    expect(key(owner, 'Enter')).toBe(false);
    session.enter();
    expect(key(child, 'End')).toBe(false);
    expect(key(owner, 'End', { isComposing: true })).toBe(false);
    expect(key(owner, 'Tab')).toBe(false);
    expect(session.activeKey()).toBe(1);
    expect(key(owner, 'Escape')).toBe(true);
    expect(session.activeKey()).toBeNull();
    session.enter();
    engine.setDisabled(true);
    engine.setDisabled(false);
    expect(key(owner, 'Enter')).toBe(false);
    expect(engine.snapshot().selected).toEqual([]);
    session.enter();
    engine.dispose();
    expect(session.activeKey()).toBeNull();
    expect(session.listboxState('cities', 'label', () => true).tabIndex).toBe(-1);
  });

  it('tracks real DOM focus and follows native Tab ownership', () => {
    const { engine, session, owner } = setup();
    const outside = document.createElement('button');
    document.body.append(owner, outside);
    owner.tabIndex = 0;
    owner.addEventListener('focus', () => {
      session.enter();
    });
    owner.addEventListener('blur', () => {
      session.leave();
    });
    try {
      owner.focus();
      expect(document.activeElement).toBe(owner);
      expect(session.activeKey()).toBe(1);
      key(owner, 'End');
      expect(document.activeElement).toBe(owner);
      expect(session.activeKey()).toBe(4);
      expect(key(owner, 'Tab')).toBe(false);
      outside.focus();
      expect(session.activeKey()).toBeNull();
      expect(engine.snapshot().selected).toEqual([]);
    } finally {
      owner.remove();
      outside.remove();
    }
  });

  it('cycles eligible prefixes through Core and honors prevented events', () => {
    const { session, owner } = setup();
    session.enter();
    expect(key(owner, 'a', { altKey: true })).toBe(false);
    owner.addEventListener(
      'keydown',
      (event) => {
        event.preventDefault();
      },
      { capture: true, once: true },
    );
    key(owner, 'End');
    expect(session.activeKey()).toBe(1);
    key(owner, 'a');
    expect(session.activeKey()).toBe(4);
    key(owner, 'a');
    expect(session.activeKey()).toBe(1);
    session.leave();
    session.enter();
    key(owner, 'p');
    expect(session.activeKey()).toBe(1);
  });

  it('projects eligible mounted active descendants and keeps instance IDs independent', () => {
    const first = setup('multiple');
    const second = setup();
    first.engine.replaceOptions([alpha, { ...beta, key: '1' }, blocked]);
    first.session.enter();
    second.session.enter();

    const option = first.session.optionState('first', 1);
    expect(option).toMatchObject({ role: 'option', ariaSelected: false, active: true });
    expect(first.session.optionState('first', '1')?.id).not.toBe(option?.id);
    expect(second.session.optionState('second', 1)?.id).not.toBe(option?.id);
    expect(first.session.optionState('first', 2)?.ariaDisabled).toBe(true);
    expect(
      first.session.listboxState('first', 'label', () => false).ariaActiveDescendant,
    ).toBeUndefined();
    expect(
      first.session.listboxState('first', 'label', (key, id) => key === 1 && id === option?.id),
    ).toEqual({
      role: 'listbox',
      ariaLabelledBy: 'label',
      tabIndex: 0,
      ariaDisabled: false,
      ariaMultiselectable: true,
      ariaActiveDescendant: option?.id,
    });

    key(first.owner, 'End');
    expect(first.session.activeKey()).toBe('1');
    expect(second.session.activeKey()).toBe(1);
    first.session.leave();
    expect(
      first.session.listboxState('first', 'label', () => true).ariaActiveDescendant,
    ).toBeUndefined();
    expect(second.session.activeKey()).toBe(1);
  });
});
