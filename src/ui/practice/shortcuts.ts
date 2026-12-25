export type Shortcut = 'toggle' | 'back' | 'forward' | 'close';

type KeyPress = Pick<KeyboardEvent, 'code' | 'repeat' | 'ctrlKey' | 'altKey' | 'metaKey' | 'target'>;

/** Controls that use the space bar or the arrow keys themselves. */
const CONTROLS = 'input, button, select, textarea, [role="slider"]';

/** What a key press on the song screen does, or null when it is not a shortcut. */
export function shortcutFor(e: KeyPress): Shortcut | null {
  if (e.ctrlKey || e.altKey || e.metaKey) return null;
  if (e.code === 'Escape') return 'close';
  if ((e.target as Partial<Element> | null)?.closest?.(CONTROLS)) return null;
  switch (e.code) {
    case 'Space':
      // Holding the key down must not flip between play and pause.
      return e.repeat ? null : 'toggle';
    case 'ArrowLeft':
      return 'back';
    case 'ArrowRight':
      return 'forward';
    default:
      return null;
  }
}
