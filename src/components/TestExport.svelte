<script module>
  // The last preview font outlives this page, so coming back to it shows your font right away.
  const preview = { key: '', family: '', face: null, counter: 0 };
</script>

<script>
  import { onDestroy, onMount } from 'svelte';
  import { warmInk } from '../lib/inkweight.js';
  import { buildFont, toOtf, textToSvg, fileBaseName } from '../lib/font.js';
  import { i18n, t, SAMPLES } from '../lib/i18n.svelte.js';
  import { ALL_CHARS } from '../lib/charsets.js';
  import { download } from '../lib/download.js';
  import Showcase from './showcase/Showcase.svelte';
  import { project, save, drawnCount, penStyle } from '../lib/project.svelte.js';

  // Your text is kept with the project, so it is still there when the app opens again.
  let text = $state(typeof project.text === 'string' ? project.text : t('sample'));
  // An unchanged sample sentence follows the language switch; your own text stays.
  $effect(() => {
    i18n.lang;
    const sample = t('sample');
    if (SAMPLES.includes(text) && text !== sample) text = sample;
  });
  $effect(() => {
    if (project.text === text) return;
    project.text = text;
    save();
  });
  let previewFamily = $state('');
  // Until your font is ready the sample text stays hidden, so it never jumps from a stand-in font.
  let previewReady = $state(false);
  // True while the preview shows an older version than the current settings (e.g. while sliding Bold).
  let updating = $state(false);
  let building = false;
  let pending = null;
  let busy = $state('');
  let message = $state('');
  let timer;

  const done = $derived(drawnCount());

  // Light / Regular / Bold work as tabs: every preview on the page follows the chosen weight.
  let variant = $state('Regular');
  const VARIANT_IDS = ['Light', 'Regular', 'Bold'];
  const weightOf = (v) => (v === 'Light' ? Number(project.light) || 0.6 : v === 'Bold' ? Number(project.bold) || 1.5 : 1);
  const style = $derived(penStyle(weightOf(variant)));
  const pct = (x) => `${Math.round(x * 100)}%`;

  // Rebuild the preview font whenever the drawings, pen options or variant change.
  $effect(() => {
    const glyphs = JSON.stringify(project.glyphs);
    const s = { ...style };
    const v = variant;
    const key = JSON.stringify([glyphs, s, v]);
    clearTimeout(timer);
    pending = null;
    if (!drawnCount()) {
      previewFamily = '';
      previewReady = true;
      updating = false;
      return;
    }
    if (key === preview.key && preview.family) {
      previewFamily = preview.family;
      previewReady = true;
      updating = false;
      return;
    }
    updating = true;
    // Build right away. While a build runs, only the newest settings wait for the next one, so sliding
    // shows in-between steps instead of one result after you let go.
    const job = () => refreshPreview(JSON.parse(glyphs), s, v, key);
    if (building) pending = job;
    else timer = setTimeout(job, previewFamily ? 30 : 0);
  });
  onDestroy(() => clearTimeout(timer));
  // Get letters from a photo ready for Light and Bold in quiet moments, so the first slide is quick too.
  onMount(() => warmInk(Object.values($state.snapshot(project.glyphs)).map((g) => g.ink)));

  async function refreshPreview(glyphs, s, v, key) {
    building = true;
    try {
      const buffer = toOtf(buildFont(project.name, glyphs, { style: s, variant: v }));
      const family = `LettersPreview${++preview.counter}`;
      const next = new FontFace(family, buffer);
      await next.load();
      document.fonts.add(next);
      if (preview.face) document.fonts.delete(preview.face);
      Object.assign(preview, { key, family, face: next });
      previewFamily = family;
    } catch (err) {
      message = t('previewFailed') + err.message;
    } finally {
      previewReady = true;
      building = false;
      if (pending) {
        const next = pending;
        pending = null;
        timer = setTimeout(next, 0);
      } else updating = false;
    }
  }

  /** One zip with the whole family: Light, Regular, Bold as TTF and OTF, and a variable font. */
  async function exportFamily() {
    busy = 'zip';
    message = '';
    try {
      const { buildFamilyZip } = await import('../lib/family.js');
      const s = penStyle();
      const { zip } = await buildFamilyZip(project.name, $state.snapshot(project.glyphs), {
        taper: s.taper, straighten: s.straighten, light: weightOf('Light'), bold: weightOf('Bold'),
      });
      download(zip, `${fileBaseName(project.name)}.zip`, 'application/zip');
    } catch (err) {
      message = t('exportFailed') + err.message;
    } finally {
      busy = '';
    }
  }

  function exportSvg() {
    message = '';
    try {
      const font = buildFont(project.name, $state.snapshot(project.glyphs), { style: penStyle(weightOf(variant)), variant });
      const svg = textToSvg(font, text.trim() || ' ', { size: 120, color: '#1e2430', maxWidth: 2000 });
      download(svg, `${fileBaseName(project.name)}-${variant}-${t('svgFile')}.svg`, 'image/svg+xml');
    } catch (err) {
      message = t('svgFailed') + err.message;
    }
  }
</script>

<section class="test">
  <div class="card"><div class="get">
    <label class="name">
      {t('fontName')}
      <input class="field" bind:value={project.name} oninput={save} maxlength="40" />
    </label>
    <button class="primary download" onclick={exportFamily} disabled={!done || busy}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
      <span>{busy === 'zip' ? t('busy') : t('downloadFont')}</span>
    </button>
    <p class="includes">{t('includes')}</p>
  </div></div>

  <div class="weights">
    <div class="tabs" role="tablist" aria-label={t('variants')}>
      {#each VARIANT_IDS as id (id)}
        <button role="tab" class="w-{id}" aria-selected={variant === id} onclick={() => (variant = id)}>{id}</button>
      {/each}
    </div>
    {#if variant === 'Light'}
      <label class="weight">
        <span class="lbl">{t('lightThickness')}</span>
        <input type="range" min="0.3" max="0.95" step="0.05" bind:value={project.light} onchange={save}
          style:--fill="{((project.light - 0.3) / 0.65) * 100}%" aria-valuetext={pct(project.light)} />
        <span class="pct">{pct(project.light)}</span>
      </label>
    {:else if variant === 'Bold'}
      <label class="weight">
        <span class="lbl">{t('boldThickness')}</span>
        <input type="range" min="1.1" max="2.5" step="0.05" bind:value={project.bold} onchange={save}
          style:--fill="{((project.bold - 1.1) / 1.4) * 100}%" aria-valuetext={pct(project.bold)} />
        <span class="pct">{pct(project.bold)}</span>
      </label>
    {/if}
  </div>

  <Showcase family={previewFamily} ready={previewReady} {updating} bind:text missing={ALL_CHARS.length - done} total={ALL_CHARS.length} onsvg={exportSvg} />

  {#if message}<p class="message" role="status">{message}</p>{/if}

</section>

<style>
  .test { padding: 12px 16px 28px; max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; }
  /* Margins, not flex gap: Safari before 14.1 (iOS 12) ignores gap on flexbox. */
  .test > :global(*) + :global(*) { margin-top: 22px; }
  @media (min-width: 768px) { .test { max-width: 960px; padding: 20px 32px 36px; } .test > :global(*) + :global(*) { margin-top: 28px; } }
  .get { display: flex; flex-wrap: wrap; align-items: flex-end; margin: -12px 0 0 -14px; }
  .get > * { margin: 12px 0 0 14px; }
  .name { flex: 1 1 220px; display: flex; flex-direction: column; font-weight: 600; min-width: 0; }
  .name .field { font-weight: 400; margin-top: 8px; }
  .download {
    flex: 1 1 220px; min-height: 52px; padding: 0 20px; display: inline-flex; align-items: center; justify-content: center; font-size: 1.05rem;
  }
  .download svg { width: 22px; height: 22px; margin-right: 8px; flex: none; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .download span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .includes { flex: 1 0 calc(100% - 14px); max-width: calc(100% - 14px); margin-bottom: 0; text-align: right; font-size: 0.85rem; color: var(--muted); line-height: 1.45; }
  .weights .tabs button { flex: 1 1 0; font-size: 1.05rem; }
  .weights .w-Light { font-weight: 300; }
  .weights .w-Bold { font-weight: 800; }
  .weight { display: flex; align-items: center; margin-top: 12px; font-size: 0.9rem; font-weight: 600; }
  .weight > * + * { margin-left: 12px; }
  .weight .lbl { flex: none; }
  .weight input { flex: 1; min-width: 0; height: 40px; }
  .weight .pct { flex: none; width: 3.4em; text-align: right; font-variant-numeric: tabular-nums; font-weight: 500; color: var(--muted); }
  .message { color: var(--danger); font-weight: 600; margin: 0; }
</style>
