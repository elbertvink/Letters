<script>
  import { GROUPS, ALL_CHARS } from '../lib/charsets.js';
  import { project, drawnCount } from '../lib/project.svelte.js';
  import GlyphShape from './GlyphShape.svelte';

  let { onpick } = $props();
  const done = $derived(drawnCount());

  // Pastel inks and soft blob shapes for drawn letters, cycled so neighbours differ.
  const INKS = ['var(--pink)', 'var(--mint)', 'var(--butter)', 'var(--sage)', 'var(--peach)'];
  const SHAPES = [
    '48% 52% 44% 56% / 54% 46% 54% 46%',
    '56% 44% 52% 48% / 46% 56% 44% 54%',
    '40% 60% 50% 50% / 50% 44% 56% 50%',
    '50% 50% 58% 42% / 44% 52% 48% 56%',
    '46% 54% 42% 58% / 58% 44% 56% 42%',
  ];
</script>

<section class="overview">
  <div class="intro">
    <h1>Jouw handschrift als lettertype</h1>
    <p>Tik op een letter en teken hem met je vinger of pen. Alles wordt bewaard op dit apparaat.</p>
  </div>
  <svg class="hills" viewBox="0 0 390 64" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path class="sage" d="M-10 64V40C60 20 130 28 200 38C270 50 330 26 400 32V64Z" />
    <circle class="sun" cx="318" cy="26" r="18" />
    <path class="mint" d="M40 64C40 36 64 22 92 22C120 22 140 40 140 64Z" />
  </svg>
  <div class="progress" aria-label="Voortgang">
    <div class="bar"><span style:width="{(done / ALL_CHARS.length) * 100}%"></span></div>
    <small>{done} van {ALL_CHARS.length} getekend</small>
  </div>

  {#each GROUPS as group}
    <h2>{group.label}</h2>
    <div class="grid">
      {#each group.chars as char, i}
        {@const strokes = project.glyphs[char]?.strokes ?? []}
        <button
          class="tile"
          class:filled={strokes.length}
          style:--tile={strokes.length ? INKS[i % INKS.length] : undefined}
          style:--shape={SHAPES[(i * 2) % SHAPES.length]}
          onclick={() => onpick(char)}
          aria-label="Teken {char}"
        >
          <span class="label">{char}</span>
          {#if strokes.length}
            <svg viewBox="0 0 1000 1000" aria-hidden="true"><GlyphShape {strokes} /></svg>
          {:else}
            <span class="ghost" aria-hidden="true">{char}</span>
          {/if}
        </button>
      {/each}
    </div>
  {/each}
</section>

<style>
  .overview { padding: 8px 16px 24px; max-width: 960px; margin: 0 auto; }
  .intro h1 { font-size: 1.85rem; margin: 6px 0 8px; line-height: 1.1; max-width: 22ch; }
  .intro p { margin: 0; color: var(--muted); line-height: 1.45; max-width: 46ch; }
  .hills { display: block; width: calc(100% + 32px); height: 64px; margin: 12px -16px 0; }
  .hills .sage { fill: var(--sage); }
  .hills .sun { fill: var(--pink); }
  .hills .mint { fill: var(--mint); mix-blend-mode: multiply; }
  .progress { display: flex; align-items: center; gap: 12px; margin-top: 14px; }
  .bar { flex: 1; height: 12px; border-radius: 6px; background: var(--line); overflow: hidden; }
  .bar span { display: block; height: 100%; background-color: var(--coral); background-image: var(--grain-soft); border-radius: 6px; transition: width 0.3s; }
  small { color: var(--ink); font-weight: 600; white-space: nowrap; }
  h2 { font-size: 1.15rem; margin: 24px 0 10px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); gap: 10px; }
  .tile {
    position: relative; aspect-ratio: 1; border-radius: 18px; background: transparent; box-shadow: inset 0 0 0 2px var(--line);
    color: var(--ink); padding: 0; overflow: hidden; font-weight: 400;
  }
  .tile.filled { background-color: var(--tile); background-image: var(--grain-soft); border-radius: var(--shape); box-shadow: none; }
  .tile:active { transform: scale(0.96); }
  .tile svg { position: absolute; inset: 8px; width: calc(100% - 16px); height: calc(100% - 16px); fill: var(--ink); }
  .label { position: absolute; top: 4px; left: 8px; font-size: 0.68rem; color: var(--muted); }
  .ghost { font-family: var(--font-display); font-size: 1.7rem; color: var(--line-strong); }
</style>
