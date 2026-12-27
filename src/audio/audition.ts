import type { Song } from '../song/model';
import type { Piano } from './piano';
import { SongPlayer } from './song-player';

/** Plays one song at a time from its start, to hear it before choosing it. */
export class Audition {
  /** Changes when what plays, or is about to, is called off. */
  private run = 0;

  constructor(
    private readonly piano: Pick<
      Piano,
      'currentTime' | 'latency' | 'load' | 'resume' | 'suspend' | 'play' | 'stopAll'
    >,
    private readonly nextFrame = () => new Promise<unknown>((resolve) => requestAnimationFrame(resolve)),
  ) {}

  /**
   * Plays the song in place of any other. Resolves to true when it ends and to false when it is
   * stopped or replaced; rejects when it can't be loaded. Must run from a user gesture: browsers start audio only then.
   */
  async play(loadSong: () => Promise<Song>, onTime: (seconds: number) => void): Promise<boolean> {
    const run = ++this.run;
    this.piano.stopAll();
    void this.piano.resume();
    let song: Song;
    try {
      [song] = await Promise.all([loadSong(), this.piano.load()]);
    } catch (e) {
      if (run !== this.run) return false;
      this.stop();
      throw e;
    }
    if (run !== this.run) return false;

    const player = new SongPlayer(song.notes, this.piano);
    const first = song.notes[0]?.time ?? 0;
    const startedAt = this.piano.currentTime;
    let time = first;
    while (time < song.duration) {
      player.update(time, 1, true);
      onTime(time);
      await this.nextFrame();
      if (run !== this.run) return false;
      time = first + this.piano.currentTime - startedAt;
    }
    this.stop();
    return true;
  }

  stop(): void {
    this.run++;
    this.piano.suspend();
  }
}
