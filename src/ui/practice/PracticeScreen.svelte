<script lang="ts">
  import { flushSync, onMount, untrack } from 'svelte';
  import { Metronome } from '../../audio/metronome';
  import { MicSession } from '../../audio/mic';
  import type { Piano } from '../../audio/piano';
  import { PracticeListener } from '../../audio/practice-listener';
  import { SongPlayer } from '../../audio/song-player';
  import { TimedPlayer } from '../../audio/timed-player';
  import { FftVerifier } from '../../audio/verifier';
  import { PracticeSession, type LoopRange } from '../../engine/practice';
  import { buildSteps } from '../../engine/steps';
  import type { LoopEdge } from '../../render/loop-lines';
  import type { RollFrame } from '../../render/roll';
  import { theme } from '../../render/theme';
  import { keyRangeFor } from '../../render/keyboard';
  import { createKeepAwake } from '../../platform/keep-awake';
  import { onHidden } from '../../platform/visibility';
  import { chordAt, leftHandChords } from '../../song/chords';
  import { barAt, handsIn, type Song } from '../../song/model';
  import RollCanvas from './RollCanvas.svelte';
  import ModePicker from './ModePicker.svelte';
  import SettingsPanel from './SettingsPanel.svelte';
  import ProgressBar from './ProgressBar.svelte';
  import type { BackStack } from '../back-stack';
  import { formatTime } from '../format';
  import Icon from '../Icon.svelte';
  import { dragLoopEdge, snapTime, startLoop } from './loop';
  import { shortcutFor } from './shortcuts';
  import { concerns, countInFor, MIC_LOST, micProblem, SOUND_PROBLEM, type StartProblem } from './start';
  import {
    defaultSettings,
    engineModeFor,
    handsFor,
    hasBeat,
    loadChordNames,
    loadMetronome,
    loadSongMode,
    playsSound,
    saveChordNames,
    saveMetronome,
    saveSongMode,
    usesMic,
    type PracticeSettings,
    type SongMode,
  } from './settings';

  interface Props {
    song: Song;
    composer?: string;
    /** Shared by all songs, so its samples load once. */
    piano: Piano;
    /** Lets the back button close the settings before it leaves the song. */
    back: BackStack;
    onExit?: () => void;
  }

  let { song, composer, piano, back, onExit }: Props = $props();

  let settings = $state<PracticeSettings>({
    ...defaultSettings,
    mode: loadSongMode(),
    chordNames: loadChordNames(),
    metronome: loadMetronome(),
  });
  let loop = $state<LoopRange | null>(null);
  /** Height of the controls at the top, which cover part of the notes while paused. */
  let topHeight = $state(0);
  let insetLeft = 0;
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

  const chords = $derived(leftHandChords(song.notes));
  /** Name of the chord the left hand plays now. */
  const chord = $derived(settings.chordNames && settings.hand !== 'right' ? chordAt(chords, time)?.name : undefined);
  const session = $derived(new PracticeSession(song));
  // Only the practiced hand is heard.
  const player = $derived(new SongPlayer(song.notes.filter((n) => handsFor(settings.hand).includes(n.hand)), piano));
  const audible = $derived(playsSound(settings.mode));
  const metronome = new Metronome();
  const clicker = $derived(
    new TimedPlayer(song.beats ?? [], metronome, (beat, when) => metronome.click(beat.bar !== undefined, when)),
  );
  const clicking = $derived(settings.metronome && hasBeat(settings.mode));

  $effect(() => saveSongMode(settings.mode));
  $effect(() => saveChordNames(settings.chordNames));
  $effect(() => saveMetronome(settings.metronome));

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
    // During the count-in the position is still ahead, so the first click can be scheduled in time.
    untrack(() => clicker.update(s.time - s.countIn * s.options.tempo, s.options.tempo, s.playing && clicking));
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
      loop: untrack(() => loop),
      loopEditTop: untrack(() => (shown ? undefined : topHeight)),
      insetLeft,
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
  /** The start cover makes way for the notes as soon as there is a loop to place on them. */
  const atStart = $derived(time === 0 && !loop);
  const ended = $derived(!playing && time >= song.duration);
  const bar = $derived(shown ? null : barAt(song, time));
  const summary = $derived(ended ? session.summary() : null);

  const shownProblem = $derived(problem && concerns(problem, settings.mode) ? problem : null);

  /** Starts the song in the chosen mode; runs from a tap, so the mic may be opened. */
  function start(mode: SongMode) {
    if (pending) return;
    settings.mode = mode;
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
    if (session.startTime !== session.time) seek(session.startTime);
    closeSettings();
    problem = null;
    const attempt = ++startAttempt;
    if (clicking) void metronome.resume();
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
    clicker.reset(session.time);
  }

  /** Changes the loop from the controls; the notes follow to its start when they are outside it. */
  function setLoop(next: LoopRange | null) {
    loop = next;
    if (next && (session.time < next.from || session.time >= next.to)) seek(next.from);
  }

  /** Loop lines are drawn to the start of notes and bars: just past a note would leave it out of the loop. */
  const snapTargets = $derived(
    [
      ...buildSteps(song.notes, ['left', 'right']).map((s) => s.time),
      ...(song.beats ?? []).filter((b) => b.bar !== undefined).map((b) => b.time),
    ].sort((a, b) => a - b),
  );

  /** Dragging a loop line on the notes. The notes stand still unless the line is held past their edge. */
  function dragLoopLine(edge: LoopEdge, to: number, reach: number, scroll: number) {
    if (!loop) return;
    if (scroll !== 0) seek(session.time + scroll);
    loop = dragLoopEdge(loop, edge, snapTime(to, snapTargets, reach), song.duration);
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
    void metronome.close();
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

  /** Reads the safe area, which only CSS knows; it changes when the phone is turned. */
  function measureInset(screen: HTMLElement) {
    const observer = new ResizeObserver(() => {
      insetLeft = parseFloat(getComputedStyle(screen).getPropertyValue('scroll-padding-left')) || 0;
    });
    observer.observe(screen);
    return { destroy: () => observer.disconnect() };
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
      void metronome.close();
    };
  });
</script>

{#snippet problemNote()}
  {#if shownProblem}
    <div class="problem" role="alert">
      <p>{shownProblem.text}</p>
      <div class="choices">
        <button class="button primary" onclick={() => start(settings.mode)}>Försök igen</button>
        {#if shownProblem.source === 'mic'}
          <button class="button" onclick={() => start('listen')}>Lyssna i stället</button>
        {/if}
      </div>
    </div>
  {/if}
{/snippet}

{#snippet pendingNote()}
  {#if pending}
    <p class="pending" role="status">{pending === 'mic' ? 'Startar mikrofonen…' : 'Laddar ljud…'}</p>
  {/if}
{/snippet}

<div class="screen" use:measureInset>
  <RollCanvas
    {song}
    label="Noter till {song.title}"
    {frame}
    lookahead={settings.lookahead}
    onKeyDown={keyDown}
    onKeyUp={keyUp}
    onTap={tapBoard}
    onScrub={scrub}
    onLoopDrag={dragLoopLine}
  />

  {#if chord}<div class="chord" class:beside-handles={!shown && loop} style:color={theme.hand.left.active}>{chord}</div>{/if}

  {#if !shown && (atStart || ended)}
    <div class="cover">
      <div class="opening">
        {#if ended}
          <h1>Klart!</h1>
          {#if summary && summary.hit + summary.missed > 0 && settings.mode === 'along'}
            <p class="lead">Du spelade {summary.hit} av {summary.hit + summary.missed} rätt.</p>
          {/if}
          <div class="choices">
            <button class="button primary" onclick={() => start(settings.mode)}>Spela igen</button>
            {#if onExit}<button class="button" onclick={onExit}>Välj en annan låt</button>{/if}
          </div>
        {:else}
          <div class="heading">
            <h1>{song.title}</h1>
            {#if composer}<p class="lead">{composer}</p>{/if}
          </div>
          {#if shownProblem}
            {@render problemNote()}
          {:else}
            <ModePicker selected={settings.mode} onPick={start} />
          {/if}
          {@render pendingNote()}
        {/if}
      </div>
    </div>
  {/if}

  <div class="top" class:paused={!shown} bind:clientHeight={topHeight}>
    <ProgressBar
      {time}
      duration={song.duration}
      {loop}
      interactive={!shown}
      onSeek={seek}
      onLoopChange={setLoop}
    />
    {#if !shown}
      <div class="controls">
        {#if onExit}
          <button class="round-button" onclick={onExit} aria-label="Tillbaka"><Icon name="back" /></button>
        {/if}
        {#if !atStart && !ended}
          <button class="round-button primary" onclick={togglePlay} aria-label="Spela"><Icon name="play" /></button>
        {/if}
        <div class="now" class:covered={atStart || ended}>
          <span class="name">{song.title}</span>
          <span class="time">{formatTime(time)} / {formatTime(song.duration)}{#if bar}{' '}· Takt {bar.bar} av {bar.of}{/if}</span>
        </div>
        <button
          class="round-button"
          class:primary={loop}
          aria-pressed={!!loop}
          onclick={() => setLoop(loop ? null : startLoop(time, song.duration))}
          aria-label="Upprepa ett avsnitt"
          title="Upprepa ett avsnitt"
        >
          <Icon name="loop" />
        </button>
        <button class="round-button" onclick={openSettings} aria-label="Inställningar"><Icon name="settings" /></button>
      </div>
    {/if}
  </div>

  {#if countIn > 0}<div class="count">{Math.ceil(countIn)}</div>{/if}

  {#if !shown && !atStart && !ended}
    <div class="resume">
      {@render problemNote()}
      {#if pending}
        {@render pendingNote()}
      {:else if !shownProblem && !loop}
        <p>Tryck på brädet för att fortsätta</p>
      {/if}
    </div>
  {/if}

  {#if !shown && panelOpen}
    <button class="backdrop" onclick={() => closeSettings()} aria-label="Stäng inställningar" tabindex="-1"></button>
    <div class="sheet">
      <SettingsPanel
        bind:settings
        twoHands={handsIn(song).length > 1}
        hasChords={chords.length > 0}
        beats={song.beats}
        onClose={() => closeSettings()}
      />
    </div>
  {/if}
</div>

<style>
  .screen {
    position: fixed;
    inset: 0;
    /* Height of the keyboard, as in `render/roll.ts`. */
    --keyboard: min(24%, 170px);
    background: var(--room);
    overflow: hidden;
    /* Has no effect here; read by `measureInset`. */
    scroll-padding-left: env(safe-area-inset-left);
    user-select: none;
    -webkit-user-select: none;
  }
  .top {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    padding: env(safe-area-inset-top) max(24px, env(safe-area-inset-right)) 0 max(24px, env(safe-area-inset-left));
    pointer-events: none;
  }
  .top.paused {
    padding-bottom: 28px;
    background: linear-gradient(var(--room) 70%, transparent);
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 8px;
  }
  .controls button {
    pointer-events: auto;
  }
  .now {
    flex: 1;
    min-width: 0;
    display: grid;
  }
  /* The cover already shows the title in large type. */
  .now.covered {
    visibility: hidden;
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }
  .time {
    font-size: 0.9375rem;
    font-variant-numeric: tabular-nums;
    color: var(--muted);
  }
  /* Always in the lower left corner, so it is found without searching. */
  .chord {
    position: absolute;
    left: max(14px, env(safe-area-inset-left));
    bottom: calc(var(--keyboard) + 14px);
    padding: 2px 10px;
    border-radius: 8px;
    background: rgb(15 32 29 / 0.85);
    font-size: 1.375rem;
    font-weight: 700;
    pointer-events: none;
  }
  /* The Start handle of the loop is in the corner. */
  .chord.beside-handles {
    left: calc(env(safe-area-inset-left) + 74px);
  }
  /* Hides the notes but not the keys, so the first keys to play can be found. */
  .cover {
    position: absolute;
    inset: 0 0 var(--keyboard);
    display: grid;
    overflow-y: auto;
    padding: calc(env(safe-area-inset-top) + 100px) 24px 20px;
    background: rgb(15 32 29 / 0.93);
  }
  .opening {
    display: grid;
    gap: 24px;
    width: min(720px, 100%);
    margin: auto;
    animation: rise 0.35s ease-out;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
  h1 {
    margin: 0;
    font: 500 clamp(1.875rem, 5vw, 3rem) / 1.12 var(--font-title);
    letter-spacing: -0.02em;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .lead {
    margin: 6px 0 0;
    font-size: 1.125rem;
    color: var(--muted);
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .problem {
    display: grid;
    gap: 14px;
    padding: 18px 20px;
    border-radius: var(--radius);
    background: var(--raised);
    pointer-events: auto;
  }
  .problem p {
    margin: 0;
    color: var(--danger);
  }
  /* Appears only when the wait is long enough to notice. */
  .pending {
    margin: 0;
    color: var(--muted);
    animation: appear 0s 0.3s both;
  }
  @keyframes appear {
    from {
      visibility: hidden;
    }
  }
  /* Lets taps through to the board, which resumes the song. */
  .resume {
    position: absolute;
    left: 24px;
    right: 24px;
    top: calc(env(safe-area-inset-top) + 116px);
    display: grid;
    justify-items: center;
    pointer-events: none;
  }
  .resume > p {
    margin: 0;
    padding: 12px 22px;
    border-radius: 24px;
    background: var(--raised);
    color: var(--ivory);
  }
  .count {
    position: absolute;
    inset: 0 0 var(--keyboard);
    display: grid;
    place-items: center;
    font: 500 min(11rem, 40vh) / 1 var(--font-title);
    text-shadow: 0 0 40px var(--room);
    pointer-events: none;
  }
  .backdrop {
    position: absolute;
    inset: 0;
    width: 100%;
    background: rgb(6 12 11 / 0.5);
  }
  .sheet {
    position: absolute;
    top: 50%;
    right: max(16px, env(safe-area-inset-right));
    width: min(400px, calc(100% - 32px));
    max-height: calc(100% - 32px);
    transform: translateY(-50%);
    overflow-y: auto;
    border-radius: 22px;
    animation: slide 0.22s ease-out;
  }
  @keyframes slide {
    from {
      opacity: 0;
      transform: translate(24px, -50%);
    }
  }
  @media (max-height: 520px) and (min-width: 600px) {
    .sheet {
      width: min(680px, calc(100% - 32px));
    }
    /* Too low for a large title; it moves up beside the buttons. */
    .heading {
      display: none;
    }
    .now.covered {
      visibility: visible;
    }
    .opening {
      gap: 16px;
    }
  }
</style>
