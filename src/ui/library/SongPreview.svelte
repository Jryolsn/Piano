<script lang="ts">
  import { songPreview } from '../../render/preview';
  import { theme } from '../../render/theme';
  import type { Song } from '../../song/model';

  let { song }: { song: Song } = $props();
  const preview = $derived(songPreview(song.notes));
</script>

<svg viewBox="0 0 {preview.width} {preview.height}" preserveAspectRatio="none" aria-hidden="true">
  <path d={preview.paths.left} stroke={theme.hand.left.note} />
  <path d={preview.paths.right} stroke={theme.hand.right.note} />
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  path {
    fill: none;
    stroke-width: 5;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
</style>
