<script>
  import { onDestroy } from 'svelte';
  import { buildFont, toOtf, toTtf, textToSvg, fileBaseName } from '../lib/font.js';
  import { i18n, t, SAMPLES } from '../lib/i18n.svelte.js';
  import { ALL_CHARS } from '../lib/charsets.js';
  import { download } from '../lib/download.js';
  import Showcase from './showcase/Showcase.svelte';
  import { project, save, drawnCount } from '../lib/project.svelte.js';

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

  // Rebuild the preview font whenever the drawings change (also after opening or resetting a project).
  $effect(() => {
    const glyphs = JSON.stringify(project.glyphs);
    clearTimeout(timer);
    timer = setTimeout(() => refreshPreview(JSON.parse(glyphs)), previewFamily ? 300 : 0);
  });
  onDestroy(() => clearTimeout(timer));

  async function refreshPreview(glyphs) {
    if (!drawnCount()) {
      previewFamily = '';
      return;
    }
    try {
      const buffer = toOtf(buildFont(project.name, glyphs));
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
    return buildFont(project.name, $state.snapshot(project.glyphs));
  }

  async function exportFont(kind) {
    busy = kind;
    message = '';
    try {
      const font = currentFont();
      const name = fileBaseName(project.name);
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
      download(svg, `${fileBaseName(project.name)}-${t('svgFile')}.svg`, 'image/svg+xml');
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
    <div class="row">
      <button class="primary" onclick={() => exportFont('ttf')} disabled={!done || busy}>
        {busy === 'ttf' ? t('busy') : 'Download TTF'}
      </button>
      <button onclick={() => exportFont('otf')} disabled={!done || busy}>
        {busy === 'otf' ? t('busy') : 'Download OTF'}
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
  .message { color: var(--danger); font-weight: 600; margin: 0; }
  .credits { margin-bottom: 0; font-size: 0.75rem; color: var(--muted); line-height: 1.4; }
  .credits a { color: inherit; }
</style>
