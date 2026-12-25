/** Opens the microphone with browser voice processing disabled, which would distort piano sound. */
export async function openMic(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    },
  });
}

export interface FrameSource {
  readonly sampleRate: number;
  /** Latest `frameSize` samples from the microphone. */
  read(): Float32Array;
  close(): Promise<void>;
}

/** Exposes the most recent microphone samples for polling from a frame loop. */
export function createFrameSource(stream: MediaStream, frameSize = 8192): FrameSource {
  const stopTracks = () => {
    for (const track of stream.getTracks()) track.stop();
  };
  try {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const analyser = ctx.createAnalyser();
    analyser.fftSize = frameSize;
    analyser.smoothingTimeConstant = 0;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const frame = new Float32Array(frameSize);
    return {
      sampleRate: ctx.sampleRate,
      read() {
        analyser.getFloatTimeDomainData(frame);
        return frame;
      },
      async close() {
        stopTracks();
        await ctx.close();
      },
    };
  } catch (e) {
    stopTracks();
    throw e;
  }
}

/** Owns the microphone of a screen: at most one source is open, and none is left open after `stop`. */
export class MicSession {
  /** The open microphone, or null while off or starting. */
  source: FrameSource | null = null;
  /** Changes on every start and stop, so a microphone that opens too late is noticed. */
  private attempt = 0;

  constructor(private readonly open: () => Promise<FrameSource> = async () => createFrameSource(await openMic())) {}

  /**
   * Opens the microphone; must run from a user gesture. Resolves to false when `stop` was called
   * meanwhile, and rejects when there is no microphone to use.
   */
  async start(): Promise<boolean> {
    void this.stop();
    const attempt = this.attempt;
    const stale = () => attempt !== this.attempt;
    try {
      const source = await this.open();
      if (stale()) {
        await source.close();
        return false;
      }
      this.source = source;
      return true;
    } catch (e) {
      if (stale()) return false;
      throw e;
    }
  }

  async stop(): Promise<void> {
    this.attempt++;
    const { source } = this;
    this.source = null;
    await source?.close();
  }
}
