<script>
  import { GROUPS, ALL_CHARS } from '../lib/charsets.js';
  import { project, drawnCount } from '../lib/project.svelte.js';
  import GlyphShape from './GlyphShape.svelte';

  let { onpick } = $props();
  const done = $derived(drawnCount());
</script>

<section class="overview">
  <div class="intro">
    <h1>Jouw handschrift als lettertype</h1>
    <p>Tik op een letter en teken hem met je vinger of pen. Alles wordt bewaard op dit apparaat.</p>
    <div class="progress" aria-label="Voortgang">
      <div class="bar"><span style:width="{(done / ALL_CHARS.length) * 100}%"></span></div>
      <small>{done} van {ALL_CHARS.length} getekend</small>
    </div>
  </div>

  {#each GROUPS as group}
    <h2>{group.label}</h2>
    <div class="grid">
      {#each group.chars as char}
        {@const strokes = project.glyphs[char]?.strokes ?? []}
        <button class="tile" class:filled={strokes.length} onclick={() => onpick(char)} aria-label="Teken {char}">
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
  .overview { padding: 16px 16px 24px; max-width: 960px; margin: 0 auto; }
  .intro h1 { font-size: 1.5rem; margin: 8px 0 4px; line-height: 1.2; }
  .intro p { margin: 0 0 12px; color: var(--muted); }
  .progress { display: flex; align-items: center; gap: 12px; }
  .bar { flex: 1; height: 8px; border-radius: 4px; background: var(--line); overflow: hidden; }
  .bar span { display: block; height: 100%; background: var(--accent); transition: width 0.3s; }
  small { color: var(--muted); white-space: nowrap; }
  h2 { font-size: 0.95rem; font-weight: 600; color: var(--muted); margin: 24px 0 8px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 8px; }
  .tile {
    position: relative; aspect-ratio: 1; border: 1px solid var(--line); border-radius: 12px;
    background: var(--surface); color: var(--ink); padding: 0; cursor: pointer; overflow: hidden;
  }
  .tile.filled { border-color: var(--accent-soft); }
  .tile:active { transform: scale(0.96); }
  .tile svg { position: absolute; inset: 6px; width: calc(100% - 12px); height: calc(100% - 12px); fill: var(--ink); }
  .label { position: absolute; top: 4px; left: 6px; font-size: 0.7rem; color: var(--muted); }
  .ghost { font-size: 1.8rem; color: var(--line-strong); }
</style>
