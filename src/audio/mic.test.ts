import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFrameSource, MicSession, type FrameSource } from './mic';

/** Microphones that open when told to, and remember whether they are still open. */
function fakeMics() {
  const live = new Set<FrameSource>();
  const opening: { open: () => void; fail: () => void }[] = [];
  const open = () =>
    new Promise<FrameSource>((resolve, reject) => {
      const source: FrameSource = {
        sampleRate: 48000,
        read: () => new Float32Array(0),
        close: async () => void live.delete(source),
      };
      opening.push({ open: () => (live.add(source), resolve(source)), fail: () => reject(new Error('denied')) });
    });
  return { live, opening, open };
}

describe('MicSession', () => {
  it('exposes the microphone once it is open', async () => {
    const mics = fakeMics();
    const session = new MicSession(mics.open);
    const started = session.start();
    expect(session.source).toBeNull();
    mics.opening[0]!.open();
    expect(await started).toBe(true);
    expect(session.source).not.toBeNull();
    await session.stop();
    expect(session.source).toBeNull();
    expect(mics.live.size).toBe(0);
  });

  it('closes a microphone that opens after stop', async () => {
    const mics = fakeMics();
    const session = new MicSession(mics.open);
    const started = session.start();
    await session.stop();
    mics.opening[0]!.open();
    expect(await started).toBe(false);
    expect(session.source).toBeNull();
    expect(mics.live.size).toBe(0);
  });

  it('keeps one microphone when restarted quickly, whichever opens first', async () => {
    const mics = fakeMics();
    const session = new MicSession(mics.open);
    const first = session.start();
    const second = session.start();
    mics.opening[1]!.open();
    mics.opening[0]!.open();
    expect(await Promise.all([first, second])).toEqual([false, true]);
    expect([...mics.live]).toEqual([session.source]);
  });

  it('rejects when the microphone is denied, unless it was stopped', async () => {
    const mics = fakeMics();
    const session = new MicSession(mics.open);
    const denied = session.start();
    mics.opening[0]!.fail();
    await expect(denied).rejects.toThrow('denied');

    const stopped = session.start();
    await session.stop();
    mics.opening[1]!.fail();
    expect(await stopped).toBe(false);
  });
});

describe('createFrameSource', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('stops the microphone when audio cannot be set up', () => {
    vi.stubGlobal('AudioContext', function () {
      throw new Error('no audio');
    });
    const stop = vi.fn();
    const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
    expect(() => createFrameSource(stream)).toThrow('no audio');
    expect(stop).toHaveBeenCalledOnce();
  });
});
