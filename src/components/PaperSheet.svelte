<script>
  // Paper route: print the template, fill it in by hand, photograph it, and read the letters back in.
  // The PDF is made here and the photos are read here; nothing leaves the device.
  import { templatePdf, pageCount } from '../lib/sheet.js';
  import { toGray, readSheet, straightPage } from '../lib/scan.js';
  import { download } from '../lib/download.js';
  import { t } from '../lib/i18n.svelte.js';
  import { project, setScanned, restoreGlyphs } from '../lib/project.svelte.js';

  const MAX_SIDE = 2400; // photo pixels on the longest side; plenty for 36 boxes, and fast on a phone

  let fileInput;
  let busy = $state('');
  let pages = $state([]); // one entry per photo: { name, thumb, page, count, error }
  let message = $state('');
  let before = $state(null); // the letters as they were before the last photos, for undo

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
    before = null;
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
    // Fill the letters in right away: they show up in the overview below.
    if (letters.size) {
      before = setScanned([...letters.values()]);
      message = t('paperAdded', { n: letters.size });
    } else if (pages.every((p) => !p.error)) message = t('paperNone');
  }

  function undo() {
    restoreGlyphs($state.snapshot(before));
    before = null;
    pages = [];
    message = t('paperUndone');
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
  {#if message}
    <p class="status" role="status">
      {message}
      {#if before}<button class="undo" onclick={undo}>{t('paperUndo')}</button>{/if}
    </p>
  {/if}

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
  .status, .photos { flex-basis: 100%; }
  .status { margin-top: 12px; font-weight: 600; }
  .photos { list-style: none; padding: 0; margin: 14px 0 0; }
  .photos li { display: flex; align-items: center; margin-top: 8px; font-weight: 500; }
  .photos li.failed { color: var(--danger); }
  .photos img { width: 60px; height: auto; margin-right: 12px; border-radius: 4px; box-shadow: 2px 2px 0 var(--line-strong); }
  .undo { min-height: 40px; padding: 0 14px; margin-left: 8px; background-color: transparent; background-image: none; color: var(--cobalt); box-shadow: inset 0 0 0 2px var(--cobalt); }
</style>
