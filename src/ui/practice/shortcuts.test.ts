import { describe, expect, it } from 'vitest';
import { shortcutFor } from './shortcuts';

/** An element inside `ancestor`, which is the only selector part it matches. */
const inside = (ancestor: string) =>
  ({ closest: (selector: string) => (selector.split(', ').includes(ancestor) ? {} : null) }) as unknown as EventTarget;

const press = (code: string, init: Partial<KeyboardEvent> = {}) =>
  shortcutFor({ code, repeat: false, ctrlKey: false, altKey: false, metaKey: false, target: inside('body'), ...init });

describe('shortcutFor', () => {
  it('maps keys when no control is focused', () => {
    expect(['Space', 'ArrowLeft', 'ArrowRight', 'Escape', 'KeyA'].map((code) => press(code))).toEqual([
      'toggle',
      'back',
      'forward',
      'close',
      null,
    ]);
    expect(press('Space', { target: null })).toBe('toggle');
    // The window itself has no `closest`.
    expect(press('Space', { target: new EventTarget() })).toBe('toggle');
  });

  it.each(['input', 'button', 'select', 'textarea', '[role="slider"]'])('leaves keys to a focused %s', (control) => {
    const target = inside(control);
    expect(['Space', 'ArrowLeft', 'ArrowRight'].map((code) => press(code, { target }))).toEqual([null, null, null]);
    expect(press('Escape', { target })).toBe('close');
  });

  it('ignores a held space bar but lets held arrows keep moving', () => {
    expect(press('Space', { repeat: true })).toBeNull();
    expect(press('ArrowRight', { repeat: true })).toBe('forward');
  });

  it.each(['ctrlKey', 'altKey', 'metaKey'])('ignores keys pressed with %s', (modifier) => {
    expect(press('ArrowLeft', { [modifier]: true })).toBeNull();
    expect(press('Space', { [modifier]: true })).toBeNull();
  });
});
