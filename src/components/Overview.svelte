<script>
  import { GROUPS, ALL_CHARS } from '../lib/charsets.js';
  import { project, drawnCount, hasInk } from '../lib/project.svelte.js';
  import GlyphShape from './GlyphShape.svelte';
  import PaperSheet from './PaperSheet.svelte';
  import { t } from '../lib/i18n.svelte.js';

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
    <h1>{t('title')}</h1>
  </div>
  <div class="progress" aria-label={t('progress')}>
    <div class="bar"><span style:width="{(done / ALL_CHARS.length) * 100}%"></span></div>
    <small>{t('drawnOf', { done, total: ALL_CHARS.length })}</small>
  </div>

  <PaperSheet />

  {#each GROUPS as group}
    <h2>{t(group.id)}</h2>
    <div class="grid">
      {#each group.chars as char, i}
        {@const g = project.glyphs[char]}
        {@const filled = hasInk(g)}
        <button
          class="tile"
          class:filled
          style:--tile={filled ? INKS[i % INKS.length] : undefined}
          style:--shape={SHAPES[(i * 2) % SHAPES.length]}
          onclick={() => onpick(char)}
          aria-label={t('drawChar', { char })}
        >
          <span class="label">{char}</span>
          {#if filled}
            <svg viewBox="0 0 1000 1000" aria-hidden="true"><GlyphShape strokes={g.strokes ?? []} ink={g.ink ?? []} /></svg>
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
  .progress { display: flex; align-items: center; gap: 12px; margin-top: 18px; }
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
  .tile svg { position: absolute; top: 8px; left: 8px; width: calc(100% - 16px); height: calc(100% - 16px); fill: var(--ink); }
  .label { position: absolute; top: 4px; left: 8px; font-size: 0.68rem; color: var(--muted); }
  .ghost { font-family: var(--font-display); font-size: 1.7rem; color: var(--line-strong); }
  /* Older Safari (iOS 12-14) has no aspect-ratio: keep tiles square with padding. */
  @supports not (aspect-ratio: 1 / 1) {
    .tile { height: 0; padding-bottom: 100%; }
    .ghost { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); }
  }
  /* Tablets: more breathing room and bigger tiles. */
  @media (min-width: 768px) {
    .overview { padding: 16px 32px 32px; }
    .intro h1 { font-size: 2.4rem; }
    h2 { font-size: 1.35rem; margin-top: 32px; }
    .grid { grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 14px; }
    .ghost { font-size: 2.3rem; }
    .label { font-size: 0.78rem; }
  }
</style>
