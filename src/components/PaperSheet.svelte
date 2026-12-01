<script>
  // Paper route: print the template, fill it in by hand, photograph it, and read the letters back in.
  // The PDF is made here and the photos are read here; nothing leaves the device.
  import { templatePdf, pageCount } from '../lib/sheet.js';
  import { toGray, readSheet, straightPage } from '../lib/scan.js';
  import { download } from '../lib/download.js';
  import { t } from '../lib/i18n.svelte.js';
  import { project, hasInk, setScanned } from '../lib/project.svelte.js';
  import GlyphShape from './GlyphShape.svelte';

  const MAX_SIDE = 2400; // photo pixels on the longest side; plenty for 36 boxes, and fast on a phone

  let fileInput;
  let busy = $state('');
  let pages = $state([]); // one entry per photo: { name, thumb, page, count, error }
  let found = $state([]); // { char, ink, skip }
  let message = $state('');

  const chosen = $derived(found.filter((l) => !l.skip));

  function downloadPdf() {
    const pdf = templatePdf({
      title: t('sheetTitle'),
      page: t('sheetPage'),
      howto: t('sheetHowto'),
      howto2: t('sheetHowto2'),
      name: project.name,
    });
    download(pdf, `${t('paperFile')}.pdf`, 'application/pdf');
  }

  async function loadImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error(file.name));
        img.src = url;
      });
      const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return toGray(ctx.getImageData(0, 0, canvas.width, canvas.height));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function thumbnail(img, H) {
    const small = straightPage(img, H, 240);
    const canvas = document.createElement('canvas');
    canvas.width = small.width;
    canvas.height = small.height;
    const ctx = canvas.getContext('2d');
    const rgba = ctx.createImageData(small.width, small.height);
    small.data.forEach((v, i) => {
      rgba.data[i * 4] = rgba.data[i * 4 + 1] = rgba.data[i * 4 + 2] = v;
      rgba.data[i * 4 + 3] = 255;
    });
    ctx.putImageData(rgba, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.8);
  }

  async function readPhotos(e) {
    const files = [...(e.currentTarget.files || [])];
    e.currentTarget.value = '';
    if (!files.length) return;
    message = '';
    pages = [];
    const letters = new Map();
    for (const [i, file] of files.entries()) {
      busy = t('paperReading', { n: i + 1, total: files.length });
      await new Promise((r) => setTimeout(r, 30)); // let the status show before the heavy work
      try {
        const img = await loadImage(file);
        const res = readSheet(img);
        if (res.error) {
          pages.push({ name: file.name, error: t(res.error === 'markers' ? 'paperNoMarkers' : 'paperNoCode') });
          continue;
        }
        const ink = res.letters.filter((l) => l.ink.length);
        for (const l of ink) letters.set(l.char, l);
        pages.push({ name: file.name, thumb: thumbnail(img, res.H), page: res.page + 1, count: ink.length });
      } catch (err) {
        pages.push({ name: file.name, error: t('paperLoadFailed') + err.message });
      }
    }
    busy = '';
    found = [...letters.values()].map((l) => ({ ...l, skip: false }));
    if (!found.length && pages.every((p) => !p.error)) message = t('paperNone');
  }

  function add() {
    const n = chosen.length;
    setScanned(chosen.map(({ char, ink }) => ({ char, ink })));
    found = [];
    pages = [];
    message = t('paperAdded', { n });
  }

  function cancel() {
    found = [];
    pages = [];
  }
</script>

<section class="card paper" aria-labelledby="paper-title">
  <svg class="sheet-icon" viewBox="0 0 48 60" aria-hidden="true">
    <path class="page" d="M6 3h28l11 11v41a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
    <rect x="9" y="8" width="5" height="5" /><rect x="35" y="47" width="5" height="5" /><rect x="9" y="47" width="5" height="5" />
    <path class="pen" d="M15 34c3-9 6-9 6 0s4 8 7-1 4-6 6 1" />
  </svg>
  <div class="text">
    <h2 id="paper-title">{t('paperTitle')}</h2>
    <p>{t('paperIntro')}</p>
    <div class="actions">
      <button class="primary" onclick={downloadPdf}>{t('paperPdf')}</button>
      <button onclick={() => fileInput.click()} disabled={!!busy}>{t('paperPhoto')}</button>
    </div>
  </div>
  <input bind:this={fileInput} type="file" accept="image/*" multiple hidden onchange={readPhotos} />

  {#if busy}<p class="status" role="status">{busy}</p>{/if}
  {#if message}<p class="status" role="status">{message}</p>{/if}

  {#if pages.length}
    <ul class="photos">
      {#each pages as p}
        <li class:failed={p.error}>
          {#if p.thumb}<img src={p.thumb} alt="" width="60" height="85" />{/if}
          <span>{p.error ?? t('paperFound', { page: p.page, pages: pageCount(), count: p.count })}</span>
        </li>
      {/each}
    </ul>
  {/if}

  {#if found.length}
    <p class="hint">{t('paperPick')}</p>
    <div class="grid">
      {#each found as l}
        <button
          class="tile"
          class:skip={l.skip}
          aria-pressed={!l.skip}
          aria-label={t('paperSkip', { char: l.char })}
          onclick={() => (l.skip = !l.skip)}
        >
          <span class="label">{l.char}</span>
          {#if hasInk(project.glyphs[l.char])}<span class="replaces" title={t('paperReplaces')}></span>{/if}
          <svg viewBox="0 0 1000 1000" aria-hidden="true"><GlyphShape ink={l.ink} /></svg>
        </button>
      {/each}
    </div>
    <div class="actions">
      <button class="primary" onclick={add} disabled={!chosen.length}>{t('paperAdd', { n: chosen.length })}</button>
      <button onclick={cancel}>{t('cancel')}</button>
    </div>
  {/if}
</section>

<style>
  .paper { margin-top: 22px; display: flex; flex-wrap: wrap; align-items: flex-start; }
  .sheet-icon { width: 46px; flex: none; margin: 4px 16px 0 0; transform: rotate(-4deg); }
  .sheet-icon .page { fill: var(--paper); stroke: var(--line-strong); stroke-width: 2; }
  .sheet-icon rect { fill: var(--ink); }
  .sheet-icon .pen { fill: none; stroke: var(--coral); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .text { flex: 1; min-width: 200px; }
  h2 { margin: 0 0 6px; font-size: 1.2rem; }
  p { margin: 0; line-height: 1.45; }
  .actions { display: flex; flex-wrap: wrap; margin-top: 14px; }
  /* Margins, not flex gap: Safari before 14.1 ignores gap on flexbox. */
  .actions button { min-height: 46px; padding: 0 18px; margin: 0 10px 8px 0; }
  .status, .hint, .photos { flex-basis: 100%; }
  .status { margin-top: 12px; font-weight: 600; }
  .hint { margin-top: 14px; color: var(--muted); font-size: 0.9rem; }
  .photos { list-style: none; padding: 0; margin: 14px 0 0; }
  .photos li { display: flex; align-items: center; margin-top: 8px; font-weight: 500; }
  .photos li.failed { color: var(--danger); }
  .photos img { width: 60px; height: auto; margin-right: 12px; border-radius: 4px; box-shadow: 2px 2px 0 var(--line-strong); }
  .grid { flex-basis: 100%; display: grid; grid-template-columns: repeat(auto-fill, minmax(58px, 1fr)); gap: 8px; margin-top: 10px; }
  .tile {
    position: relative; aspect-ratio: 1; padding: 0; border-radius: 16px; overflow: hidden;
    background-color: var(--paper); background-image: none; box-shadow: inset 0 0 0 2px var(--mint);
  }
  .tile.skip { opacity: 0.35; box-shadow: inset 0 0 0 2px var(--line); }
  .tile svg { position: absolute; top: 6px; left: 6px; width: calc(100% - 12px); height: calc(100% - 12px); fill: var(--ink); }
  .label { position: absolute; top: 3px; left: 7px; font-size: 0.68rem; color: var(--muted); font-weight: 500; }
  .replaces { position: absolute; top: 7px; right: 7px; width: 8px; height: 8px; border-radius: 50%; background: var(--coral); }
  @supports not (aspect-ratio: 1 / 1) {
    .tile { height: 0; padding-bottom: 100%; }
  }
  .actions + .grid, .grid + .actions { flex-basis: 100%; }
</style>
