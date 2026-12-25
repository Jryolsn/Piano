<script lang="ts">
  import { flushSync, onMount, untrack } from 'svelte';
  import { MicSession } from '../../audio/mic';
  import type { Piano } from '../../audio/piano';
  import { PracticeListener } from '../../audio/practice-listener';
  import { SongPlayer } from '../../audio/song-player';
  import { FftVerifier } from '../../audio/verifier';
  import { PracticeSession, type LoopRange } from '../../engine/practice';
  import type { RollFrame } from '../../render/roll';
  import { keyRangeFor } from '../../render/keyboard';
  import { createKeepAwake } from '../../platform/keep-awake';
  import { onHidden } from '../../platform/visibility';
  import type { Song } from '../../song/model';
  import RollCanvas from './RollCanvas.svelte';
  import ModePicker from './ModePicker.svelte';
  import SettingsPanel from './SettingsPanel.svelte';
  import ProgressBar from './ProgressBar.svelte';
  import type { BackStack } from '../back-stack';
  import Icon from '../Icon.svelte';
  import { startLoop } from './loop';
  import { shortcutFor } from './shortcuts';
  import { concerns, countInFor, MIC_LOST, micProblem, SOUND_PROBLEM, type StartProblem } from './start';
  import {
    defaultSettings,
    engineModeFor,
    formatTime,
    handsFor,
    loadSongMode,
    playsSound,
    saveSongMode,
    usesMic,
    type PracticeSettings,
    type SongMode,
  } from './settings';

  interface Props {
    song: Song;
    /** Shared by all songs, so its samples load once. */
    piano: Piano;
    /** Lets the back button close the settings before it leaves the song. */
    back: BackStack;
    onExit?: () => void;
  }

  let { song, piano, back, onExit }: Props = $props();

  let settings = $state<PracticeSettings>({ ...defaultSettings, mode: loadSongMode() });
  let loop = $state<LoopRange | null>(null);
  let panelOpen = $state(false);
  let closeSettings = () => {};
  let time = $state(0);
  let playing = $state(false);
  let pressed = $state<number[]>([]);
  let countIn = $state(0);
  let micOn = $state(false);
  /** What the song is waiting for before it starts. */
  let pending = $state<'mic' | 'sound' | null>(null);
  let problem = $state<StartProblem | null>(null);
  /** Changes when a pending start is called off. */
  let startAttempt = 0;
  /** The song was playing when the user started dragging the notes, so it resumes on release. */
  let resumeAfterScrub = $state(false);
  let scrubbing = false;
  let heardKeys: readonly number[] = [];
  let heardUntil = 0;
  let hitKeys: readonly number[] = [];
  let hitUntil = 0;
  const micSession = new MicSession();
  const listener = new PracticeListener(new FftVerifier());

  const session = $derived(new PracticeSession(song));
  // Only the practiced hand is heard.
  const player = $derived(new SongPlayer(song.notes.filter((n) => handsFor(settings.hand).includes(n.hand)), piano));
  const audible = $derived(playsSound(settings.mode));

  $effect(() => {
    session.setOptions({
      ...engineModeFor(settings.mode),
      tempo: settings.tempo,
      hands: handsFor(settings.hand),
      loop,
    });
  });

  // Another mode or hand: forget what was heard and silence what still sounds.
  $effect(() => {
    void [session, settings.mode, settings.hand];
    listener.reset();
    piano.stopAll();
  });

  $effect(() => {
    const { low, high } = keyRangeFor(song.notes);
    listener.setCandidates(Array.from({ length: high - low + 1 }, (_, i) => low + i));
  });

  function frame(dt: number): RollFrame {
    const s = untrack(() => session);
    s.tick(dt);
    untrack(() => player.update(s.time, s.options.tempo, s.playing && audible));
    const source = micSession.source;
    if (source) {
      if (listener.process(source.read(), source.sampleRate, s)) flashHit(listener.played);
      if (listener.heard.length > 0) {
        heardKeys = listener.heard;
        heardUntil = performance.now() + HEARD_MARKER_MS;
      }
    }
    time = s.time;
    playing = s.playing;
    countIn = s.countIn;
    return {
      time: s.time,
      lookahead: untrack(() => settings.lookahead),
      hands: s.options.hands,
      loop: s.options.loop,
      expected: s.waiting ? s.expected() : undefined,
      pressed: untrack(() => (performance.now() < heardUntil ? [...pressed, ...heardKeys] : pressed)),
      judged: s.playing && untrack(() => usesMic(settings.mode)),
      hit: performance.now() < hitUntil ? hitKeys : undefined,
      resultOf: (n) => s.resultOf(n),
    };
  }

  /** How long a key heard by the mic stays marked. */
  const HEARD_MARKER_MS = 500;
  /** How long a correctly played key lights up at least. */
  const HIT_FLASH_MS = 400;

  function flashHit(midi: readonly number[]) {
    hitKeys = midi;
    hitUntil = performance.now() + HIT_FLASH_MS;
  }

  /** While the song runs only the notes, keys and a slim progress bar are shown. */
  const shown = $derived(playing || resumeAfterScrub);
  const atStart = $derived(time === 0);
  const ended = $derived(!playing && time >= song.duration);
  const summary = $derived(ended ? session.summary() : null);

  const shownProblem = $derived(problem && concerns(problem, settings.mode) ? problem : null);

  /** Starts the song in the chosen mode; runs from a tap, so the mic may be opened. */
  function start(mode: SongMode) {
    if (pending) return;
    settings.mode = mode;
    saveSongMode(mode);
    togglePlay();
  }

  function togglePlay() {
    if (pending) return;
    if (session.playing) pause();
    else void play();
  }

  function pause() {
    session.pause();
    playing = false;
  }

  /**
   * Starts the song once the microphone or the piano sound is ready. Must run from a user gesture,
   * and open the mic or resume the audio before any await: browsers only allow it then.
   */
  async function play() {
    if (ended) seek(loop?.from ?? 0);
    closeSettings();
    problem = null;
    const attempt = ++startAttempt;
    if (usesMic(settings.mode)) {
      if (!micOn) {
        pending = 'mic';
        const failed = await startMic();
        if (attempt !== startAttempt) return;
        pending = null;
        problem = failed;
      } else void micSession.source?.resume();
    } else {
      void piano.resume();
      if (!piano.loaded) {
        pending = 'sound';
        const failed = await piano.load().then(
          () => null,
          () => SOUND_PROBLEM,
        );
        if (attempt !== startAttempt) return;
        pending = null;
        problem = failed;
      }
    }
    if (problem) return;
    // A mode picked in the same tap must reach the session before it starts.
    flushSync();
    session.play(countInFor(settings.mode, session.time));
    playing = true;
  }

  function cancelStart() {
    if (!pending) return;
    startAttempt++;
    pending = null;
    stopMic();
  }

  function seek(to: number) {
    session.seek(Math.min(song.duration, Math.max(0, to)));
    time = session.time;
    listener.reset();
    player.reset(session.time);
  }

  /** Dragging the notes moves the song; it stays paused meanwhile and resumes if it was playing. */
  function scrub(phase: 'start' | 'move' | 'end', seconds = 0) {
    if (phase === 'start') {
      scrubbing = true;
      resumeAfterScrub = session.playing;
      pause();
    } else if (phase === 'move') {
      if (scrubbing) seek(session.time + seconds);
    } else if (scrubbing) {
      scrubbing = false;
      const resume = resumeAfterScrub && session.time < song.duration;
      resumeAfterScrub = false;
      if (resume) void play();
    }
  }

  /** Opens the microphone; resolves to what went wrong, if anything. */
  async function startMic(): Promise<StartProblem | null> {
    try {
      micOn = await micSession.start();
      if (micOn) listener.reset();
      return null;
    } catch (e) {
      return micProblem(e);
    }
  }

  function stopMic() {
    micOn = false;
    void micSession.stop();
  }

  /** Stops the song until the user starts it again, also when they are dragging the notes. */
  function halt() {
    resumeAfterScrub = false;
    pause();
    stopMic();
  }

  micSession.onLost = () => {
    halt();
    problem = MIC_LOST;
  };

  /** Another app, a call or a locked screen: nothing may play or listen until the user is back and taps. */
  function leaveApp() {
    cancelStart();
    halt();
    piano.suspend();
  }

  $effect(() => {
    if (!usesMic(settings.mode)) untrack(stopMic);
  });

  /** How long the microphone stays open while the song is paused. */
  const MIC_IDLE_MS = 60_000;

  $effect(() => {
    if (!micOn || shown) return;
    if (ended) return untrack(stopMic);
    const timer = setTimeout(stopMic, MIC_IDLE_MS);
    return () => clearTimeout(timer);
  });

  const TAP_NOTE_SECONDS = 1;

  /** Keys tapped recently count together, so chords can be tapped one key at a time with a mouse. */
  const CHORD_WINDOW_MS = 1500;
  const tappedAt = new Map<number, number>();

  function keyDown(midi: number) {
    pressed = [...pressed, midi];
    if (audible) {
      // A suspended context would save the notes up and sound them all later.
      void piano.resume();
      piano.play(midi, piano.currentTime, TAP_NOTE_SECONDS);
    }
    if (!session.playing) return;
    const now = performance.now();
    tappedAt.set(midi, now);
    const played = session
      .openSteps()
      .find((s) => s.midi.every((m) => now - (tappedAt.get(m) ?? -Infinity) <= CHORD_WINDOW_MS));
    if (played) {
      flashHit(played.midi);
      session.reportMatch(played.index);
      tappedAt.clear();
    }
  }

  function keyUp(midi: number) {
    pressed = pressed.filter((m) => m !== midi);
  }

  /** Tapping the note area toggles play and pause; at the start and the end the buttons choose what to do. */
  function tapBoard() {
    if (session.playing || (!atStart && !ended)) togglePlay();
  }

  /** Opening the settings pauses the song; it stays paused when they close. */
  function openSettings() {
    cancelStart();
    pause();
    if (panelOpen) return;
    panelOpen = true;
    closeSettings = back.open(() => (panelOpen = false));
  }

  onMount(() => {
    // Keep the screen on for the whole song screen, also while paused between tries.
    const keepAwake = createKeepAwake();
    void keepAwake.acquire();
    function onKey(e: KeyboardEvent) {
      const shortcut = shortcutFor(e);
      if (!shortcut) return;
      if (shortcut === 'toggle') togglePlay();
      else if (shortcut === 'back') seek(session.time - 5);
      else if (shortcut === 'forward') seek(session.time + 5);
      else closeSettings();
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    const stopWatching = onHidden(leaveApp);
    return () => {
      stopWatching();
      window.removeEventListener('keydown', onKey);
      void keepAwake.release();
      session.pause();
      startAttempt++;
      void micSession.stop();
      piano.suspend();
    };
  });
</script>

{#snippet problemNote()}
  {#if shownProblem}
    <div class="problem" role="alert">
      <p class="note">{shownProblem.text}</p>
      <div class="choices">
        <button class="choice" onclick={() => start(settings.mode)}>Försök igen</button>
        {#if shownProblem.source === 'mic'}
          <button class="choice" onclick={() => start('listen')}>Lyssna i stället</button>
        {/if}
      </div>
    </div>
  {/if}
{/snippet}

{#snippet pendingNote()}
  {#if pending}
    <p class="hint pending" role="status">{pending === 'mic' ? 'Startar mikrofonen…' : 'Laddar ljud…'}</p>
  {/if}
{/snippet}

<div class="screen">
  <RollCanvas
    notes={song.notes}
    {frame}
    lookahead={settings.lookahead}
    onKeyDown={keyDown}
    onKeyUp={keyUp}
    onTap={tapBoard}
    onScrub={scrub}
  />

  <div class="top">
    <ProgressBar
      {time}
      duration={song.duration}
      {loop}
      interactive={!shown}
      onSeek={seek}
      onLoopChange={(l) => (loop = l)}
    />
    {#if !shown}
      <div class="controls">
        {#if onExit}
          <button class="round" onclick={onExit} aria-label="Tillbaka"><Icon name="back" /></button>
        {/if}
        {#if !atStart && !ended}
          <button class="round go" onclick={togglePlay} aria-label="Spela"><Icon name="play" /></button>
        {/if}
        <span class="time">{formatTime(time)} / {formatTime(song.duration)}</span>
        <span class="spacer"></span>
        <button class="round" class:on={panelOpen} onclick={() => (panelOpen ? closeSettings() : openSettings())} aria-label="Inställningar">
          <Icon name="settings" />
        </button>
      </div>
    {/if}
  </div>

  {#if countIn > 0}<div class="count">{Math.ceil(countIn)}</div>{/if}

  {#if !shown}
    {#if ended}
      <div class="center">
        <p class="title">{summary && summary.hit + summary.missed > 0 && settings.mode === 'along'
            ? `${summary.hit} av ${summary.hit + summary.missed} rätt`
            : 'Klart!'}</p>
        <div class="choices">
          <button class="choice" onclick={() => start(settings.mode)}>Igen</button>
          {#if onExit}<button class="choice" onclick={onExit}>Tillbaka</button>{/if}
        </div>
      </div>
    {:else if atStart}
      <div class="center">
        <p class="title">{song.title}</p>
        {@render problemNote()}
        <ModePicker selected={settings.mode} onPick={start} />
        {@render pendingNote()}
      </div>
    {:else}
      <div class="center passive">
        <p class="title">{song.title}</p>
        {@render problemNote()}
        {#if pending}
          {@render pendingNote()}
        {:else if !shownProblem}
          <p class="hint">Tryck på brädet för att fortsätta</p>
        {/if}
      </div>
    {/if}

    {#if panelOpen}
      <div class="panel">
        <SettingsPanel
          bind:settings
          looping={!!loop}
          onToggleLoop={() => (loop = loop ? null : startLoop(time, song.duration))}
        />
      </div>
    {/if}
  {/if}
</div>

<style>
  .screen {
    position: fixed;
    inset: 0;
    background: #14171d;
    overflow: hidden;
    font-family: system-ui, sans-serif;
    color: #d8d6d1;
    user-select: none;
    -webkit-user-select: none;
  }
  .top {
    position: absolute;
    top: max(8px, env(safe-area-inset-top));
    left: max(24px, env(safe-area-inset-left));
    right: max(24px, env(safe-area-inset-right));
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 6px;
  }
  .spacer {
    flex: 1;
  }
  .round {
    flex: none;
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: rgba(42, 46, 55, 0.9);
    color: inherit;
    cursor: pointer;
  }
  .round.on {
    background: #3d5f80;
  }
  .round.go {
    padding-left: 2px;
    background: #5b9bd5;
    color: #10131a;
  }
  .title {
    margin: 0;
    max-width: 90vw;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 17px;
    color: #c9c7c2;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.8);
    pointer-events: none;
  }
  .center {
    position: absolute;
    left: 50%;
    top: 42%;
    transform: translate(-50%, -50%);
    display: grid;
    justify-items: center;
    gap: 14px;
    width: min(560px, calc(100vw - 32px));
  }
  /* Lets taps through to the board, which resumes the song. */
  .center.passive {
    pointer-events: none;
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .choice {
    min-height: 48px;
    padding: 0 20px;
    border: 1.5px solid rgba(255, 255, 255, 0.12);
    border-radius: 14px;
    background: rgba(28, 31, 38, 0.92);
    color: inherit;
    font: inherit;
    font-size: 16px;
    cursor: pointer;
  }
  .problem {
    display: grid;
    justify-items: center;
    gap: 10px;
    pointer-events: auto;
  }
  /* Appears only when the wait is long enough to notice. */
  .pending {
    animation: appear 0s 0.3s both;
  }
  @keyframes appear {
    from {
      visibility: hidden;
    }
  }
  .count {
    position: absolute;
    left: 50%;
    top: 42%;
    transform: translate(-50%, -50%);
    font-size: 120px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: rgba(255, 255, 255, 0.85);
    text-shadow: 0 2px 24px rgba(0, 0, 0, 0.8);
    pointer-events: none;
  }
  .note {
    margin: 0;
    font-size: 14px;
    color: #c9a27a;
    text-align: center;
  }
  .time {
    font-variant-numeric: tabular-nums;
    color: #9c9a95;
    font-size: 15px;
  }
  .hint {
    margin: 0;
    font-size: 14px;
    color: #8d8b86;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.8);
    pointer-events: none;
  }
  .panel {
    position: absolute;
    top: calc(max(8px, env(safe-area-inset-top)) + 100px);
    right: max(10px, env(safe-area-inset-right));
    max-height: calc(100% - 120px);
    overflow-y: auto;
    border-radius: 14px;
  }
</style>
