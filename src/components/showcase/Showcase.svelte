<script>
  // Moodboard of real-looking scenes with the user's own font: text sits inside each photo's
  // card, paper or open space, and is sized to fit that frame exactly.

  import { t } from '../../lib/i18n.svelte.js';
  import { project, hasInk } from '../../lib/project.svelte.js';

  let { family = '', ready = true, updating = false, text = $bindable(''), missing = 0, total = 0, onsvg = null } = $props();
  // Show the text only once the font is there and every tile has been fitted (two frames later).
  let shown = $state(false);
  $effect(() => {
    if (!ready) { shown = false; return; }
    let r2 = 0;
    const r1 = requestAnimationFrame(() => (r2 = requestAnimationFrame(() => (shown = true))));
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  });
  let field;

  // Frames are percentages of the image (left, top, right, bottom), measured on the photo itself.
  const T = {
    bureau: { w: 1200, h: 900, frame: [33, 21, 66.5, 80], ink: '#2b2a35', paper: true, full: true, align: 'left' },
    golven: { w: 1000, h: 1000, frame: [14, 18, 86, 82], ink: '#2e4a94' },
    zonsondergang: { w: 800, h: 1000, frame: [12, 14, 88, 86], ink: '#fffaf0', glow: true, full: true,
      bg: 'linear-gradient(165deg, #ffd58a 0%, #f9a26c 42%, #e4553f 78%, #b8344a 100%)' },
    meer: { w: 1200, h: 675, frame: [10, 34, 90, 88], ink: '#fffaf0', glow: true },
    ruitjes: { w: 750, h: 1000, frame: [16, 20, 84, 80], ink: '#4a6340' },
    bos: { w: 800, h: 1000, frame: [12, 10, 88, 56], ink: '#283845' },
    gloed: { w: 1000, h: 800, frame: [12, 16, 88, 84], ink: '#5a2414',
      bg: 'radial-gradient(120% 90% at 20% 15%, #fff1d6 0%, #ffd2a6 35%, #f6a98f 65%, #e98a8f 100%)' },
  };
  // Straight rows: one wide image, then two side by side, and so on. The type scale opens the board.
  const ROWS = [['bureau'], ['golven', 'zonsondergang'], ['meer'], ['ruitjes', 'bos'], ['gloed']]
    .map((ids) => ids.map((id) => ({ id, ...T[id] })));
  const BASE = import.meta.env.BASE_URL;

  // Letters not drawn yet fall back to the app's own calm sans, never to a decorative system script.
  const fontFamily = $derived(family ? `'${family}', 'Work Sans', sans-serif` : `'Work Sans', sans-serif`);
  const words = $derived(text.trim() || t('sampleEmpty'));
  // The typed text in runs, so letters you haven't drawn yet can be marked behind the text field.
  const runs = $derived.by(() => {
    const out = [];
    for (const ch of Array.from(text)) {
      const todo = !/\s/.test(ch) && !hasInk(project.glyphs[ch]);
      const last = out[out.length - 1];
      if (last && last.todo === todo) last.s += ch;
      else out.push({ s: ch, todo });
    }
    return out;
  });
  // The open-sky and pattern tiles get one short line; cards and paper get the whole text.
  const short = $derived((words.match(/^[^.!?\n]+[.!?]?/)?.[0] ?? words).trim());

  // Type scale, like a brand book: nominal point sizes from big to small.
  const SCALE = [
    { pt: 48, text: () => words },
    { pt: 32, text: () => words },
    { pt: 24, text: () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
    { pt: 16, text: () => 'abcdefghijklmnopqrstuvwxyz 0123456789 .,!?&@' },
    { pt: 12, text: () => words },
  ];

  /** Let the text field grow with its text, so nothing you type is hidden. */
  function grow(node) {
    const run = () => {
      node.style.height = 'auto';
      node.style.height = `${node.scrollHeight}px`;
    };
    requestAnimationFrame(run);
    document.fonts?.ready.then(run);
    window.addEventListener('resize', run);
    return { update: () => requestAnimationFrame(run), destroy: () => window.removeEventListener('resize', run) };
  }

  /** Pick the largest font size at which the text still fits its frame. Words never break:
   *  a word wider than the frame makes the text smaller instead. */
  function fit(node, _deps) {
    let raf = 0;
    const frame = node.parentElement;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const maxH = frame.clientHeight;
        const maxW = frame.clientWidth;
        if (!maxH || !maxW) return;
        let lo = 4;
        let hi = Math.max(8, maxH);
        for (let i = 0; i < 14; i++) {
          const mid = (lo + hi) / 2;
          node.style.fontSize = `${mid}px`;
          if (node.scrollHeight <= maxH && node.scrollWidth <= maxW) lo = mid;
          else hi = mid;
        }
        node.style.fontSize = `${Math.floor(lo * 10) / 10}px`;
      });
    };
    // Older Safari (iOS 12) has no ResizeObserver: refit on window resize there.
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null;
    if (ro) ro.observe(frame);
    else window.addEventListener('resize', run);
    document.fonts?.ready.then(run);
    run();
    return {
      update: run,
      destroy() {
        if (ro) ro.disconnect();
        else window.removeEventListener('resize', run);
        cancelAnimationFrame(raf);
      },
    };
  }
</script>

<div class="board" class:loading={!shown} class:updating={shown && updating} style:--mb-font={fontFamily}>
  <!-- Your text: type here and every tile below follows. Same paper style as the type scale. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="tile paper-tile write" onclick={(e) => !e.target.closest('button') && field?.focus()}>
    <span class="caption">
      <span class="title">
        <span>{t('yourText')}</span>
        {#if onsvg}
          <button type="button" class="svg-link" onclick={onsvg} disabled={!family}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18C8 8 16 8 19 18" /><rect x="3" y="17" width="4" height="4" rx="0.5" /><rect x="17" y="17" width="4" height="4" rx="0.5" /><path d="M5 18 9 6M19 18 15 6" stroke-dasharray="1.5 2" /><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /></svg>
            {t('svgLink')}
          </button>
        {/if}
      </span>
      <span class="missing" class:complete={!missing}>{missing ? t('missing', { missing, total }) : t('allDrawn', { total })}</span>
    </span>
    <span class="typing">
      <!-- Same text, same metrics, behind the field: only the marks of undrawn letters show. -->
      <span class="marks" aria-hidden="true">{#each runs as run, i (i)}{#if run.todo}<mark>{run.s}</mark>{:else}{run.s}{/if}{/each}<span class="caret"></span>{'\n'}</span>
      <textarea bind:this={field} bind:value={text} use:grow={[text, family]} rows="1" placeholder={t('sampleEmpty')} spellcheck="false" aria-label={t('sampleLabel')}></textarea>
    </span>
  </div>

  <figure class="tile paper-tile scale" aria-label={t('typeScale')}>
    <figcaption class="caption"><span>{t('typeScale')}</span></figcaption>
    {#each SCALE as step (step.pt)}
      <div class="step">
        <span class="pt">{step.pt}</span>
        <span class="sample" style:--pt={step.pt}>{step.text()}</span>
      </div>
    {/each}
  </figure>

  {#each ROWS as row}
  <div class="row">
  {#each row as tile (tile.id)}
    <figure class="tile" style:flex-grow={tile.w / tile.h}>
      <div class="photo" style:aspect-ratio="{tile.w} / {tile.h}" style:--ratio="{(tile.h / tile.w) * 100}%">
        {#if tile.bg}
          <div class="gradient" style:background={tile.bg}></div>
        {:else}
          <!-- JPEG fallback for Safari before 14 (iOS 12/13), which can't show WebP. -->
          <picture>
            <source srcset="{BASE}moodboard/{tile.id}.webp" type="image/webp" />
            <img src="{BASE}moodboard/{tile.id}.jpg" alt="" width={tile.w} height={tile.h} loading="lazy" decoding="async" />
          </picture>
        {/if}
        <div
          class="frame"
          class:paper={tile.paper}
          class:glow={tile.glow}
          style:left="{tile.frame[0]}%"
          style:top="{tile.frame[1]}%"
          style:right="{100 - tile.frame[2]}%"
          style:bottom="{100 - tile.frame[3]}%"
          style:--ink={tile.ink}
          style:text-align={tile.align ?? 'center'}
        >
          <p use:fit={[tile.full ? words : short, fontFamily]}>{tile.full ? words : short}</p>
        </div>
      </div>
    </figure>
  {/each}
  </div>
  {/each}

</div>


<style>
  /* A soft breathing while a new weight is being worked out, so the wait reads as progress. */
  .board.updating { animation: refreshing 0.9s ease-in-out 0.15s infinite alternate; }
  @keyframes refreshing { from { opacity: 1; } to { opacity: 0.55; } }
  @media (prefers-reduced-motion: reduce) { .board.updating { animation: none; opacity: 0.7; } }
  /* Straight rows of one or two images; in a row of two both get the same height. */
  .board { display: flex; flex-direction: column; }
  .row { display: flex; }
  /* Margins, not flex gap: Safari before 14.1 (iOS 12) ignores gap on flexbox. */
  .board > * + * { margin-top: 14px; }
  .row > * + * { margin-left: 12px; }
  @media (min-width: 640px) {
    .board > * + * { margin-top: 18px; }
    .row > * + * { margin-left: 16px; }
  }
  .tile { flex: 1 1 0; min-width: 0; margin: 0; }
  .photo {
    position: relative; overflow: hidden; border-radius: 14px; background: var(--line);
    box-shadow: 3px 3px 0 var(--line);
  }
  /* Older Safari (iOS 12-14) has no aspect-ratio: reserve the height with padding instead. */
  @supports not (aspect-ratio: 1 / 1) {
    .photo { height: 0; padding-bottom: var(--ratio); }
    .photo img { position: absolute; top: 0; left: 0; }
  }
  .photo picture { display: block; width: 100%; height: 100%; }
  .photo img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .gradient { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
  .gradient::after { content: ''; position: absolute; top: 0; left: 0; width: 100%; height: 100%; background-image: var(--grain); opacity: 0.35; mix-blend-mode: soft-light; }
  .frame { position: absolute; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .frame p {
    margin: 0; width: 100%; max-height: 100%; font-family: var(--mb-font); color: var(--ink); line-height: 1.2;
    white-space: pre-wrap; overflow-wrap: normal; word-break: normal; hyphens: none; font-size: 16px;
  }
  /* No SVG filter or rotation on the text: Safari rasterises those at low resolution and the text goes soft. */
  .frame.paper p { mix-blend-mode: multiply; opacity: 0.92; }
  .frame:not(.paper):not(.glow) p { mix-blend-mode: multiply; opacity: 0.9; }
  .frame.glow p { text-shadow: 0 1px 12px rgba(0, 0, 0, 0.35); }
  /* While your font loads, the text waits invisibly instead of flashing in a stand-in font. */
  .board .frame p, .board .sample, .board textarea, .board .marks { transition: opacity 0.2s ease; }
  .board.loading .frame p, .board.loading .sample, .board.loading textarea, .board.loading .marks { opacity: 0; transition: none; }
  /* Paper tiles (your text, type scale): warm paper, small uppercase caption on top. */
  .paper-tile {
    flex: none; container-type: inline-size; background-color: #f7efe1; background-image: var(--grain-soft); color: #1e2430;
    border-radius: 14px; padding: 20px 0 10px 20px; box-shadow: 3px 3px 0 var(--line); overflow: hidden; display: block;
  }
  .caption {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 4px 12px; padding-right: 20px; margin: 0 0 4px;
    font: 600 0.72rem var(--font-ui); letter-spacing: 0.08em; text-transform: uppercase; color: #8a7f6c;
  }
  .title { display: inline-flex; align-items: baseline; flex-wrap: wrap; }
  .title > * + * { margin-left: 12px; }
  .svg-link {
    display: inline-flex; align-items: center; padding: 0; min-height: 0; border-radius: 4px; background: none; box-shadow: none;
    font: 600 0.8rem var(--font-ui); letter-spacing: 0; text-transform: none; color: #2e4a94; text-decoration: underline; text-underline-offset: 3px; cursor: pointer;
  }
  .svg-link svg { width: 16px; height: 16px; margin-right: 5px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .svg-link:disabled { opacity: 0.45; cursor: default; }
  .missing { text-transform: none; letter-spacing: 0; font-size: 0.8rem; color: #a8432c; }
  .missing.complete { color: #3f7a50; }
  /* Your text stands out from the other tiles with a clear ink border: this one you can edit. */
  .write { padding-bottom: 16px; cursor: text; border: 2px solid rgba(30, 36, 48, 0.75); box-shadow: 4px 4px 0 var(--line-strong); }
  .typing {
    position: relative; display: block; width: calc(100% - 20px); margin: 8px 0 0; padding-bottom: 6px;
    border-bottom: 2px dashed rgba(30, 36, 48, 0.18);
  }
  .typing:focus-within { border-bottom-color: #e4553f; }
  .write textarea, .marks {
    display: block; width: 100%; box-sizing: border-box; margin: 0; padding: 0; border: 0; border-radius: 0;
    font-family: var(--mb-font); line-height: 1.2; letter-spacing: normal; font-size: 40px; font-size: max(34px, 9cqw);
    white-space: pre-wrap; overflow-wrap: break-word; word-wrap: break-word;
  }
  .write textarea { position: relative; resize: none; background: transparent; color: inherit; overflow: hidden; }
  .write textarea:focus { outline: none; }
  /* Undrawn letters: a soft orange wash behind them. */
  .marks { position: absolute; top: 0; left: 0; color: transparent; pointer-events: none; user-select: none; -webkit-user-select: none; }
  .marks mark { color: transparent; background: rgba(240, 140, 60, 0.28); border-radius: 3px; }
  /* A blinking caret after your own text while the field isn't focused, to show you can type here.
     Once you tap in, the real caret takes over. */
  .marks .caret {
    display: inline-block; width: 0; height: 1em; vertical-align: -0.12em; margin-left: 2px;
    border-left: 3px solid #e4553f; animation: caret-blink 1.1s steps(1) infinite;
  }
  .typing:focus-within .caret { display: none; }
  @keyframes caret-blink { 50% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .marks .caret { animation: none; } }
  .write textarea::placeholder { color: rgba(30, 36, 48, 0.3); }
  .step { display: flex; align-items: baseline; border-top: 1px solid rgba(30, 36, 48, 0.12); padding: 14px 0 12px; }
  .scale .step:first-of-type { border-top: 0; }
  .pt { flex: none; width: 34px; font: 500 0.7rem var(--font-ui); color: #8a7f6c; font-variant-numeric: tabular-nums; }
  .sample {
    flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; font-family: var(--mb-font); line-height: 1.15;
    font-size: calc(var(--pt) * 0.6px); font-size: max(9px, calc(var(--pt) * 0.125cqw));
    -webkit-mask-image: linear-gradient(90deg, #000 85%, transparent); mask-image: linear-gradient(90deg, #000 85%, transparent);
  }
</style>
