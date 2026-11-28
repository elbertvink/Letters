<script>
  import { onDestroy } from 'svelte';
  import { buildFont, toOtf, toTtf, textToSvg, fileBaseName } from '../lib/font.js';
  import { SAMPLE_TEXT } from '../lib/charsets.js';
  import { download } from '../lib/download.js';
  import Showcase from './showcase/Showcase.svelte';
  import { project, save, drawnCount } from '../lib/project.svelte.js';

  let text = $state(SAMPLE_TEXT);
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
      message = 'Het voorbeeld kon niet worden gemaakt: ' + err.message;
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
      message = 'Exporteren is mislukt: ' + err.message;
    } finally {
      busy = '';
    }
  }

  function exportSvg() {
    message = '';
    try {
      const svg = textToSvg(currentFont(), text.trim() || ' ', { size: 120, color: '#1e2430', maxWidth: 2000 });
      download(svg, `${fileBaseName(project.name)}-tekst.svg`, 'image/svg+xml');
    } catch (err) {
      message = 'De SVG kon niet worden gemaakt: ' + err.message;
    }
  }
</script>

<section class="test">
  <label class="name">
    Naam van je lettertype
    <input class="field" bind:value={project.name} oninput={save} maxlength="40" />
  </label>

  <div class="card try">
    <h2>Probeer het uit</h2>
    <textarea
      bind:value={text}
      rows="4"
      spellcheck="false"
      style:font-family={previewFamily ? `'${previewFamily}', var(--font-ui)` : undefined}
      aria-label="Voorbeeldtekst"
    ></textarea>
    <div class="try-foot">
      <p class="hint">
        {#if done}
          Letters die je nog niet hebt getekend blijven leeg in je lettertype.
        {:else}
          Teken eerst een paar letters, dan verschijnt hier je eigen handschrift.
        {/if}
      </p>
      <button onclick={exportSvg} disabled={!done}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
        Download als SVG
      </button>
    </div>
  </div>

  {#if done}
    <div class="card">
      <h2>Zo ziet het eruit</h2>
      <Showcase family={previewFamily} {text} />
    </div>
  {/if}

  <div class="card">
    <h2>Downloaden</h2>
    <p class="hint">Werkt in Word, Pages, Canva, Photoshop en bijna elke andere app.</p>
    <div class="row">
      <button class="primary" onclick={() => exportFont('ttf')} disabled={!done || busy}>
        {busy === 'ttf' ? 'Bezig…' : 'Download TTF'}
      </button>
      <button onclick={() => exportFont('otf')} disabled={!done || busy}>
        {busy === 'otf' ? 'Bezig…' : 'Download OTF'}
      </button>
    </div>
  </div>

  {#if message}<p class="message" role="status">{message}</p>{/if}
</section>

<style>
  .test { padding: 12px 16px 28px; max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 22px; }
  .name { display: flex; flex-direction: column; gap: 8px; font-weight: 600; }
  .name .field { font-weight: 400; }
  h2 { font-size: 1.3rem; margin: 0 0 12px; }
  textarea {
    /* Soft pastel sage, still dark enough for white text at this size (3:1). */
    --moss: #7a9c74;
    width: 100%; box-sizing: border-box; font-size: 2.2rem; line-height: 1.3; padding: 16px 18px; border-radius: 18px; margin: 0;
    border: 0; background-color: var(--moss); background-image: var(--grain-soft); color: #fffdf6; resize: vertical;
    box-shadow: 4px 4px 0 var(--sage), inset 0 0 0 2px var(--ink); caret-color: #fffdf6; text-shadow: 0 1px 2px rgba(40, 60, 35, 0.25);
  }
  textarea::selection { background: var(--mustard); color: var(--ink); }
  textarea:focus-visible { outline-color: var(--mustard); }
  .try-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin-top: 12px; }
  .try-foot .hint { flex: 1 1 220px; margin: 0; }
  .try-foot button {
    min-height: 44px; padding: 0 16px; display: inline-flex; align-items: center; gap: 8px; font-size: 0.95rem;
  }
  .try-foot svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .hint { color: var(--muted); margin: 0 0 14px; font-size: 0.95rem; line-height: 1.4; }
  .row { display: flex; flex-wrap: wrap; gap: 12px; }
  .row button { min-height: 50px; padding: 0 20px; flex: 1 1 auto; }
  .message { color: var(--danger); font-weight: 600; margin: 0; }
</style>
