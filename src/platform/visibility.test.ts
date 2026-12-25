import { expect, it, vi } from 'vitest';
import { onHidden } from './visibility';

it('reports each time the page is hidden, until stopped', () => {
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const show = (state: string) => {
    doc.visibilityState = state;
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  const hidden = vi.fn();
  const stop = onHidden(hidden, doc as unknown as Document);
  show('hidden');
  expect(hidden).toHaveBeenCalledTimes(1);
  show('visible');
  expect(hidden).toHaveBeenCalledTimes(1);
  show('hidden');
  expect(hidden).toHaveBeenCalledTimes(2);
  stop();
  show('hidden');
  expect(hidden).toHaveBeenCalledTimes(2);
});
