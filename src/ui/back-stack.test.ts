import { describe, expect, it } from 'vitest';
import { BackStack } from './back-stack';

/** Browser history with one entry; `go` reports `popstate` like a browser does. */
function fakeWindow(state: unknown = null) {
  const events = new EventTarget();
  const entries = [state];
  let at = 0;
  const history = {
    get state() {
      return entries[at];
    },
    pushState: (s: unknown) => void entries.splice(++at, Infinity, s),
    replaceState: (s: unknown) => void (entries[at] = s),
    go: (by: number) => {
      const to = at + by;
      if (to < 0 || to >= entries.length) return;
      at = to;
      events.dispatchEvent(new Event('popstate'));
    },
  };
  const win = { history, addEventListener: events.addEventListener.bind(events) } as unknown as Window;
  return { win, back: () => history.go(-1), forward: () => history.go(1), position: () => at };
}

describe('BackStack', () => {
  it('closes one layer per press, topmost first', () => {
    const { win, back, position } = fakeWindow();
    const closed: string[] = [];
    const stack = new BackStack(win);
    stack.open(() => closed.push('song'));
    stack.open(() => closed.push('settings'));
    back();
    expect(closed).toEqual(['settings']);
    back();
    expect(closed).toEqual(['settings', 'song']);
    expect(position()).toBe(0);
  });

  it('closes a layer and those above it from the app, once', () => {
    const { win, position } = fakeWindow();
    const closed: string[] = [];
    const stack = new BackStack(win);
    const closeSong = stack.open(() => closed.push('song'));
    const closeSettings = stack.open(() => closed.push('settings'));
    closeSong();
    closeSong();
    closeSettings();
    expect(closed).toEqual(['settings', 'song']);
    expect(position()).toBe(0);
  });

  it('stays on the first screen when going forward', () => {
    const { win, back, forward, position } = fakeWindow();
    const stack = new BackStack(win);
    stack.open(() => {});
    back();
    forward();
    expect(position()).toBe(0);
  });

  it('starts over after a reload', () => {
    const { win, back } = fakeWindow({ depth: 2 });
    let closed = 0;
    const stack = new BackStack(win);
    stack.open(() => closed++);
    back();
    expect(closed).toBe(1);
  });
});
