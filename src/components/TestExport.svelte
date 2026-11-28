<script>
  import { onDestroy } from 'svelte';
  import { buildFont, toOtf, toTtf, textToSvg, fileBaseName } from '../lib/font.js';
  import { i18n, t, SAMPLES } from '../lib/i18n.svelte.js';
  import { ALL_CHARS } from '../lib/charsets.js';
  import { download } from '../lib/download.js';
  import Showcase from './showcase/Showcase.svelte';
  import { project, save, drawnCount, penStyle } from '../lib/project.svelte.js';

  let text = $state(t('sample'));
  // An unchanged sample sentence follows the language switch; your own text stays.
  $effect(() => {
    i18n.lang;
    const sample = t('sample');
    if (SAMPLES.includes(text) && text !== sample) text = sample;
  });
  let previewFamily = $state('');
  let busy = $state('');
  let message = $state('');
  let face = null;
  let counter = 0;
  let timer;

  const done = $derived(drawnCount());

  // Light and Bold are the same drawings with a thinner or thicker pen; the chosen one is previewed and exported.
  let variant = $state('Regular');
  const VARIANT_IDS = ['Light', 'Regular', 'Bold'];
  const weightOf = (v) => (v === 'Light' ? Number(project.light) || 0.6 : v === 'Bold' ? Number(project.bold) || 1.5 : 1);
  const style = $derived(penStyle(weightOf(variant)));
  const pct = (x) => `${Math.round(x * 100)}%`;

  // Rebuild the preview font whenever the drawings, pen options or variant change.
  $effect(() => {
    const glyphs = JSON.stringify(project.glyphs);
    const s = { ...style };
    clearTimeout(timer);
    timer = setTimeout(() => refreshPreview(JSON.parse(glyphs), s), previewFamily ? 300 : 0);
  });
  onDestroy(() => clearTimeout(timer));

  async function refreshPreview(glyphs, s) {
    if (!drawnCount()) {
      previewFamily = '';
      return;
    }
    try {
      const buffer = toOtf(buildFont(project.name, glyphs, { style: s, variant }));
      const family = `LettersPreview${++counter}`;
      const next = new FontFace(family, buffer);
      await next.load();
      document.fonts.add(next);
      if (face) document.fonts.delete(face);
      face = next;
      previewFamily = family;
    } catch (err) {
      message = t('previewFailed') + err.message;
    }
  }

  function currentFont() {
    return buildFont(project.name, $state.snapshot(project.glyphs), { style: penStyle(weightOf(variant)), variant });
  }

  async function exportFont(kind) {
    busy = kind;
    message = '';
    try {
      const font = currentFont();
      const name = `${fileBaseName(project.name)}-${variant}`;
      if (kind === 'otf') download(toOtf(font), `${name}.otf`, 'font/otf');
      else download(await toTtf(font), `${name}.ttf`, 'font/ttf');
    } catch (err) {
      message = t('exportFailed') + err.message;
    } finally {
      busy = '';
    }
  }

  function exportSvg() {
    message = '';
    try {
      const svg = textToSvg(currentFont(), text.trim() || ' ', { size: 120, color: '#1e2430', maxWidth: 2000 });
      download(svg, `${fileBaseName(project.name)}-${variant}-${t('svgFile')}.svg`, 'image/svg+xml');
    } catch (err) {
      message = t('svgFailed') + err.message;
    }
  }
</script>

<section class="test">
  <Showcase family={previewFamily} bind:text missing={ALL_CHARS.length - done} total={ALL_CHARS.length} />

  <div class="card">
    <h2>{t('download')}</h2>
    <label class="name">
      {t('fontName')}
      <input class="field" bind:value={project.name} oninput={save} maxlength="40" />
    </label>
    <fieldset class="variants">
      <legend>{t('variants')}</legend>
      <div class="seg" role="group" aria-label={t('variants')}>
        {#each VARIANT_IDS as id (id)}
          <button class:on={variant === id} aria-pressed={variant === id} onclick={() => (variant = id)}>{id}</button>
        {/each}
      </div>
      <label class="weight">
        <span class="lbl">Light</span>
        <input type="range" min="0.3" max="0.95" step="0.05" bind:value={project.light}
          oninput={() => (variant = 'Light')} onchange={save}
          style:--fill="{((project.light - 0.3) / 0.65) * 100}%" aria-valuetext={pct(project.light)} />
        <span class="pct">{pct(project.light)}</span>
      </label>
      <label class="weight">
        <span class="lbl">Bold</span>
        <input type="range" min="1.1" max="2.5" step="0.05" bind:value={project.bold}
          oninput={() => (variant = 'Bold')} onchange={save}
          style:--fill="{((project.bold - 1.1) / 1.4) * 100}%" aria-valuetext={pct(project.bold)} />
        <span class="pct">{pct(project.bold)}</span>
      </label>
      <p class="hint">{t('variantHint')}</p>
    </fieldset>
    <div class="row">
      <button class="primary" onclick={() => exportFont('ttf')} disabled={!done || busy}>
        {busy === 'ttf' ? t('busy') : `${variant} TTF`}
      </button>
      <button onclick={() => exportFont('otf')} disabled={!done || busy}>
        {busy === 'otf' ? t('busy') : `${variant} OTF`}
      </button>
    </div>
    <button class="svg-btn" onclick={exportSvg} disabled={!done}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
      {t('downloadSvg')}
    </button>
  </div>

  {#if message}<p class="message" role="status">{message}</p>{/if}

  <p class="credits">
    {t('credits')}
    <a href="https://www.pexels.com/photo/7957637/" target="_blank" rel="noopener">Eva Bronzini</a>
    {t('via')} (<a href="https://www.pexels.com/license/" target="_blank" rel="noopener">{t('license')}</a>). {t('otherImages')}
  </p>
</section>

<style>
  .test { padding: 12px 16px 28px; max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; }
  /* Margins, not flex gap: Safari before 14.1 (iOS 12) ignores gap on flexbox. */
  .test > :global(*) + :global(*) { margin-top: 22px; }
  @media (min-width: 768px) { .test { max-width: 960px; padding: 20px 32px 36px; } .test > :global(*) + :global(*) { margin-top: 28px; } }
  .name { display: flex; flex-direction: column; gap: 8px; font-weight: 600; margin: 0 0 16px; }
  .name .field { font-weight: 400; }
  h2 { font-size: 1.3rem; margin: 0 0 12px; }
  .svg-btn {
    margin-top: 12px; width: 100%; min-height: 46px; padding: 0 16px; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    font-size: 0.95rem; background: transparent; background-image: none; box-shadow: inset 0 0 0 2px var(--line-strong);
  }
  .svg-btn svg { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .row { display: flex; flex-wrap: wrap; gap: 12px; }
  .row button { min-height: 50px; padding: 0 20px; flex: 1 1 auto; }
  .variants { border: 0; padding: 0; margin: 0 0 18px; min-width: 0; }
  .variants legend { padding: 0; margin: 0 0 8px; font-weight: 600; }
  .seg { display: flex; padding: 4px; border-radius: 999px; background: var(--line); margin-bottom: 10px; }
  .seg button {
    flex: 1; min-height: 40px; padding: 0 10px; border-radius: 999px; font-size: 0.95rem; font-weight: 600;
    background: transparent; background-image: none; box-shadow: none; color: var(--muted);
  }
  .seg button.on { background: var(--paper); color: var(--ink); box-shadow: 2px 2px 0 var(--line-strong); }
  .seg button:nth-child(1) { font-weight: 300; }
  .seg button:nth-child(3) { font-weight: 800; }
  .weight { display: flex; align-items: center; font-size: 0.9rem; font-weight: 600; }
  .weight > * + * { margin-left: 10px; }
  .weight .lbl { flex: none; width: 3.4em; }
  .weight input { flex: 1; min-width: 0; height: 40px; }
  .weight .pct { flex: none; width: 3.4em; text-align: right; font-variant-numeric: tabular-nums; font-weight: 500; color: var(--muted); }
  .hint { margin: 6px 0 0; font-size: 0.8rem; color: var(--muted); line-height: 1.4; }
  .message { color: var(--danger); font-weight: 600; margin: 0; }
  .credits { margin-bottom: 0; font-size: 0.75rem; color: var(--muted); line-height: 1.4; }
  .credits a { color: inherit; }
</style>
