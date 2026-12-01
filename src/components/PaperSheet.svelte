<script>
  // Paper route: print the template, fill it in by hand, photograph it, and read the letters back in.
  // The PDF is made here and the photos are read here; nothing leaves the device.
  import { templatePdf, pageCount, pageCells, codeBits, MARKERS, MARKER, CODE_SLOTS, CODE_SIZE, CELL, MARGIN, PAGE_W, PAGE_H } from '../lib/sheet.js';
  import { BASELINE, X_HEIGHT, CAP_HEIGHT, EM } from '../lib/font.js';
  import { toGray, readSheet, straightPage } from '../lib/scan.js';
  import { download } from '../lib/download.js';
  import { warmInk } from '../lib/inkweight.js';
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
      warmInk([...letters.values()].map((l) => l.ink));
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
  <!-- A small picture of the first page of the template, drawn from the same layout as the PDF. -->
  <button class="sheet-preview" onclick={downloadPdf} aria-label={t('paperPdf')} title={t('paperPdf')}>
    <svg viewBox="0 0 {PAGE_W} {PAGE_H}" aria-hidden="true">
      <rect class="page" width={PAGE_W} height={PAGE_H} />
      {#each MARKERS as [x, y]}<rect class="block" x={x - MARKER / 2} y={y - MARKER / 2} width={MARKER} height={MARKER} />{/each}
      {#each codeBits(0) as bit, i}
        {#if bit}<rect class="block" x={CODE_SLOTS[i][0] - CODE_SIZE / 2} y={CODE_SLOTS[i][1] - CODE_SIZE / 2} width={CODE_SIZE} height={CODE_SIZE} />{/if}
      {/each}
      <rect class="text-line dark" x={MARGIN + MARKER + 14} y={MARGIN + 6} width="230" height="15" rx="4" />
      <rect class="text-line" x={MARGIN + MARKER + 14} y={MARGIN + 28} width="80" height="8" rx="3" />
      <rect class="text-line" x="40" y="80" width="470" height="7" rx="3" />
      <rect class="text-line" x="40" y="93" width="420" height="7" rx="3" />
      {#each pageCells(0) as cell}
        <text class="label" x={cell.x + 1} y={cell.y - 4}>{cell.char}</text>
        <rect class="box" x={cell.x} y={cell.y} width={CELL} height={CELL} />
        {#each [BASELINE - CAP_HEIGHT, BASELINE - X_HEIGHT] as gy}
          <line class="guide" x1={cell.x} x2={cell.x + CELL} y1={cell.y + (gy * CELL) / EM} y2={cell.y + (gy * CELL) / EM} />
        {/each}
        <line class="box" x1={cell.x} x2={cell.x + CELL} y1={cell.y + (BASELINE * CELL) / EM} y2={cell.y + (BASELINE * CELL) / EM} />
      {/each}
    </svg>
  </button>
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
  .sheet-preview {
    flex: none; width: 92px; padding: 0; margin: 2px 18px 8px 0; border-radius: 3px; background: none;
    transform: rotate(-3deg); box-shadow: 3px 3px 0 var(--mustard), 0 6px 16px rgba(30, 36, 48, 0.12);
  }
  .sheet-preview:not(:disabled):active { transform: rotate(-3deg) translate(1px, 1px); }
  .sheet-preview svg { display: block; width: 100%; height: auto; border-radius: 3px; }
  /* Always looks like printed paper, also in dark mode. */
  .sheet-preview .page { fill: #fffdf8; }
  .sheet-preview .block { fill: #1e2430; }
  .sheet-preview .text-line { fill: #c9c4ba; }
  .sheet-preview .text-line.dark { fill: #1e2430; }
  .sheet-preview .label { font: 700 10px var(--font-ui); fill: #1e2430; }
  .sheet-preview .box { fill: none; stroke: #b8b8b8; stroke-width: 1; }
  .sheet-preview .guide { stroke: #d4d4d4; stroke-width: 0.8; stroke-dasharray: 3 3; }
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
