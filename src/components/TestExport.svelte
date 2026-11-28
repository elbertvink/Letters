<script>
  import { onMount } from 'svelte';
  import { buildFont, toOtf, toTtf, fileBaseName } from '../lib/font.js';
  import { SAMPLE_TEXT } from '../lib/charsets.js';
  import Showcase from './showcase/Showcase.svelte';
  import { project, save, drawnCount, exportJson, importJson, resetProject } from '../lib/project.svelte.js';

  let text = $state(SAMPLE_TEXT);
  let previewFamily = $state('');
  let busy = $state('');
  let message = $state('');
  let fileInput;
  let face = null;
  let counter = 0;

  const done = $derived(drawnCount());

  async function refreshPreview() {
    if (!done) { previewFamily = ''; return; }
    try {
      const buffer = toOtf(buildFont(project.name, $state.snapshot(project.glyphs)));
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

  onMount(refreshPreview);

  function download(buffer, ext, type) {
    const url = URL.createObjectURL(new Blob([buffer], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileBaseName(project.name)}.${ext}`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function exportFont(kind) {
    busy = kind;
    message = '';
    try {
      const font = buildFont(project.name, $state.snapshot(project.glyphs));
      if (kind === 'otf') download(toOtf(font), 'otf', 'font/otf');
      else download(await toTtf(font), 'ttf', 'font/ttf');
    } catch (err) {
      message = 'Exporteren is mislukt: ' + err.message;
    } finally {
      busy = '';
    }
  }

  function saveProject() {
    download(exportJson(), 'letters.json', 'application/json');
  }

  async function openProject(e) {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    try {
      importJson(await file.text());
      message = 'Project geopend.';
      refreshPreview();
    } catch (err) {
      message = 'Dit bestand kon niet worden geopend: ' + err.message;
    }
    e.currentTarget.value = '';
  }

  function startOver() {
    if (confirm('Alle getekende letters wissen en opnieuw beginnen?')) {
      resetProject();
      refreshPreview();
    }
  }
</script>

<section class="test">
  <label class="name">
    Naam van je lettertype
    <input bind:value={project.name} oninput={save} onchange={refreshPreview} maxlength="40" />
  </label>

  <div class="card">
    <div class="card-head">
      <h2>Probeer het uit</h2>
      <button onclick={refreshPreview} disabled={!done}>Vernieuwen</button>
    </div>
    {#if done}
      <textarea
        bind:value={text}
        rows="4"
        style:font-family={previewFamily ? `'${previewFamily}', var(--font-ui)` : undefined}
        aria-label="Voorbeeldtekst"
      ></textarea>
      <p class="hint">Letters die je nog niet hebt getekend blijven leeg in je lettertype.</p>
    {:else}
      <p class="hint">Teken eerst een paar letters, dan zie je hier je eigen lettertype.</p>
    {/if}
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

  <div class="card">
    <h2>Project</h2>
    <p class="hint">Bewaar je tekeningen als bestand, om later verder te gaan op een ander apparaat.</p>
    <div class="row">
      <button onclick={saveProject} disabled={!done}>Bewaar project</button>
      <button onclick={() => fileInput.click()}>Open project</button>
      <button class="danger" onclick={startOver} disabled={!done}>Opnieuw beginnen</button>
    </div>
    <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={openProject} />
  </div>

  {#if message}<p class="message" role="status">{message}</p>{/if}
</section>

<style>
  .test { padding: 16px 16px 24px; max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
  .name { display: flex; flex-direction: column; gap: 6px; font-weight: 600; }
  .name input { font: inherit; font-weight: 400; padding: 12px; border-radius: 12px; border: 1px solid var(--line-strong); background: var(--surface); color: var(--ink); }
  .card { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px; }
  .card-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  h2 { font-size: 1.05rem; margin: 0 0 8px; }
  textarea {
    width: 100%; box-sizing: border-box; font-size: 2.2rem; line-height: 1.3; padding: 12px; border-radius: 12px;
    border: 1px solid var(--line); background: var(--paper); color: var(--ink); resize: vertical;
  }
  .hint { color: var(--muted); margin: 8px 0 12px; font-size: 0.92rem; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
  .row button { min-height: 48px; padding: 0 18px; border-radius: 12px; flex: 1 1 auto; }
  .message { color: var(--accent); margin: 0; }
</style>
