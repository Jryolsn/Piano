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
        onLost: null,
        resume: async () => {},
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

  it('closes a lost microphone and reports it once', async () => {
    const mics = fakeMics();
    const session = new MicSession(mics.open);
    session.onLost = vi.fn();
    const started = session.start();
    mics.opening[0]!.open();
    await started;
    const source = session.source!;
    source.onLost!();
    source.onLost!();
    expect(session.onLost).toHaveBeenCalledOnce();
    expect(session.source).toBeNull();
    expect(mics.live.size).toBe(0);
  });

  it('ignores the loss of a microphone that is no longer used', async () => {
    const mics = fakeMics();
    const session = new MicSession(mics.open);
    session.onLost = vi.fn();
    const first = session.start();
    mics.opening[0]!.open();
    await first;
    const old = session.source!;
    const second = session.start();
    mics.opening[1]!.open();
    await second;
    old.onLost!();
    expect(session.onLost).not.toHaveBeenCalled();
    expect(session.source).not.toBeNull();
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

  /** A frame source on a fake track and a fake audio context in the given state. */
  function fakeSource(state: string) {
    const ctx = {
      state,
      sampleRate: 48000,
      createAnalyser: () => ({}),
      createMediaStreamSource: () => ({ connect: () => {} }),
      resume: vi.fn(async () => {}),
      close: async () => {},
    };
    vi.stubGlobal('AudioContext', function () {
      return ctx;
    });
    const track = Object.assign(new EventTarget(), { stop: vi.fn() });
    const source = createFrameSource({ getTracks: () => [track] } as unknown as MediaStream);
    return { ctx, track, source };
  }

  it('reports when the track ends by itself', () => {
    const { track, source } = fakeSource('running');
    source.onLost = vi.fn();
    track.dispatchEvent(new Event('ended'));
    expect(source.onLost).toHaveBeenCalledOnce();
  });

  it.each([
    ['suspended', 1],
    ['interrupted', 1],
    ['running', 0],
  ])('resumes %s audio %i times', async (state, times) => {
    const { ctx, source } = fakeSource(state);
    await source.resume();
    expect(ctx.resume).toHaveBeenCalledTimes(times);
  });
});
