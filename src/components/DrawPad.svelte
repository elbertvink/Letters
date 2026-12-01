<script>
  import { ALL_CHARS } from '../lib/charsets.js';
  import { BASELINE, X_HEIGHT, CAP_HEIGHT, EM, glyphSvg } from '../lib/font.js';
  import { project, strokesOf, addStroke, undoStroke, clearGlyph, save, penStyle } from '../lib/project.svelte.js';
  import GlyphShape from './GlyphShape.svelte';
  import { t } from '../lib/i18n.svelte.js';

  let { char = $bindable() } = $props();

  let svg;
  let confirmDlg;
  let current = $state(null); // stroke being drawn right now
  let activePointer = null;
  let penSeen = false; // once a stylus is used, ignore touches (palm rejection)
  let showGuide = $state(true);
  let sizing = $state(false); // true while the pen size is being changed: shows the pen dot in the canvas
  let sizingTimer;

  const MIN_SIZE = 20;
  const MAX_SIZE = 140;
  const sizeFrac = $derived((project.size - MIN_SIZE) / (MAX_SIZE - MIN_SIZE));
  const sizeFill = $derived(`${sizeFrac * 100}%`);
  const sizeLabel = $derived(Math.round(Number(project.size)));

  function sizeInput() {
    clearTimeout(sizingTimer);
    sizing = true;
  }

  function sizeDone() {
    save();
    clearTimeout(sizingTimer);
    sizingTimer = setTimeout(() => (sizing = false), 1200);
  }

  const index = $derived(ALL_CHARS.indexOf(char));
  const strokes = $derived(project.glyphs[char]?.strokes ?? []);
  const ink = $derived(project.glyphs[char]?.ink ?? []);
  const livePath = $derived(current ? glyphSvg([current], penStyle()) : '');
  const taper = $derived(project.taper !== false);
  const straightPct = $derived(Math.round((Number(project.straighten) || 0) * 100));

  function toggleTaper() {
    project.taper = !taper;
    save();
  }

  function toPoint(e) {
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * EM;
    const y = ((e.clientY - r.top) / r.height) * EM;
    const p = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(p * 100) / 100];
  }

  function down(e) {
    if (e.pointerType === 'pen') penSeen = true;
    if (e.pointerType === 'touch' && penSeen) return;
    if (activePointer !== null) return;
    activePointer = e.pointerId;
    svg.setPointerCapture(e.pointerId);
    current = { size: project.size, pen: e.pointerType === 'pen', points: [toPoint(e)] };
    e.preventDefault();
  }

  function move(e) {
    if (e.pointerId !== activePointer || !current) return;
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events.length ? events : [e]) current.points.push(toPoint(ev));
  }

  function up(e) {
    if (e.pointerId !== activePointer) return;
    activePointer = null;
    if (current) addStroke(char, $state.snapshot(current));
    current = null;
  }

  // iOS 12 and older have no pointer events: draw with touch events there instead.
  const hasPointer = typeof window !== 'undefined' && 'PointerEvent' in window;
  const asPointer = (t) => ({
    pointerId: t.identifier,
    clientX: t.clientX,
    clientY: t.clientY,
    pointerType: t.touchType === 'stylus' ? 'pen' : 'touch',
    pressure: t.force || 0,
  });

  function touchDown(e) {
    if (hasPointer) return;
    const t = e.changedTouches[0];
    if (t.touchType === 'stylus') penSeen = true;
    if (t.touchType !== 'stylus' && penSeen) return;
    if (activePointer !== null) return;
    const p = asPointer(t);
    activePointer = p.pointerId;
    current = { size: project.size, pen: p.pointerType === 'pen', points: [toPoint(p)] };
    e.preventDefault();
  }

  function touchMove(e) {
    if (hasPointer || !current) return;
    for (const t of e.changedTouches) if (t.identifier === activePointer) current.points.push(toPoint(asPointer(t)));
    e.preventDefault();
  }

  function touchUp(e) {
    if (hasPointer) return;
    for (const t of e.changedTouches) if (t.identifier === activePointer) up({ pointerId: t.identifier });
  }

  // Svelte makes touch listeners passive; drawing must be able to stop the page from scrolling.
  $effect(() => {
    if (!svg) return;
    // With pointer events, touch-action: none should be enough, but some phone browsers still scroll the
    // page while you draw. Holding the touch here keeps the page still; pointer events keep firing.
    if (hasPointer) {
      const hold = (e) => { if (e.cancelable) e.preventDefault(); };
      const opts = { passive: false };
      svg.addEventListener('touchstart', hold, opts);
      svg.addEventListener('touchmove', hold, opts);
      return () => {
        svg.removeEventListener('touchstart', hold, opts);
        svg.removeEventListener('touchmove', hold, opts);
      };
    }
    const opts = { passive: false };
    svg.addEventListener('touchstart', touchDown, opts);
    svg.addEventListener('touchmove', touchMove, opts);
    svg.addEventListener('touchend', touchUp);
    svg.addEventListener('touchcancel', touchUp);
    return () => {
      svg.removeEventListener('touchstart', touchDown, opts);
      svg.removeEventListener('touchmove', touchMove, opts);
      svg.removeEventListener('touchend', touchUp);
      svg.removeEventListener('touchcancel', touchUp);
    };
  });

  // Older Safari (iOS 12-15) lacks container units and aspect-ratio, and stumbles over min()/max() with
  // var() and env() inside. There the pad and the square canvas are measured and sized here instead.
  const legacy = typeof CSS !== 'undefined' && !(CSS.supports('width', '1cqw') && CSS.supports('aspect-ratio', '1 / 1'));
  let pad = $state();
  let wrap = $state();
  let side = $state(0);
  const SIDE_BY_SIDE = '(orientation: landscape) and (min-width: 900px), (orientation: landscape) and (max-height: 500px)';
  const PHONE_LANDSCAPE = '(orientation: landscape) and (max-height: 500px)';

  function fit() {
    if (!legacy || !pad || !wrap) return;
    const main = pad.closest('main');
    const below = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
    const top = pad.getBoundingClientRect().top + window.pageYOffset;
    const phoneLandscape = matchMedia(PHONE_LANDSCAPE).matches;
    const h = Math.floor(window.innerHeight - top - below);
    pad.style.height = Math.max(phoneLandscape ? 200 : 480, h) + 'px';
    const cs = getComputedStyle(pad);
    const inner = pad.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (matchMedia(SIDE_BY_SIDE).matches) {
      // Canvas left, controls column on the right: as tall as the pad, as wide as the room next to the controls.
      const room = window.innerWidth - (phoneLandscape ? 340 : 376);
      wrap.style.width = Math.max(160, Math.min(room, inner)) + 'px';
    } else {
      wrap.style.width = '';
    }
    side = Math.max(160, Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight)));
  }

  $effect(() => {
    if (!legacy || !pad) return;
    fit();
    // iOS reports the new size a moment after rotating: measure again once it has settled.
    let timer;
    const later = () => { fit(); clearTimeout(timer); timer = setTimeout(fit, 300); };
    window.addEventListener('resize', later);
    window.addEventListener('orientationchange', later);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', later);
      window.removeEventListener('orientationchange', later);
    };
  });

  /** Confirm before clearing; falls back to the browser's own confirm where <dialog> is missing. */
  function askClear() {
    if (confirmDlg.showModal) confirmDlg.showModal();
    else if (window.confirm(t('clearTitle', { char }))) clearGlyph(char);
  }

  function go(delta) {
    const next = ALL_CHARS[(index + delta + ALL_CHARS.length) % ALL_CHARS.length];
    char = next;
  }

  function onkey(e) {
    if (confirmDlg?.open) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undoStroke(char); }
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
  }
</script>

<svelte:window onkeydown={onkey} />

<section class="pad" class:legacy bind:this={pad}>
  <div class="top">
    <button class="icon-btn nav" onclick={() => go(-1)} aria-label={t('prevLetter')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
    </button>
    <div class="title">
      <strong>{char}</strong>
      <small>{index + 1} / {ALL_CHARS.length}</small>
    </div>
    <button class="icon-btn nav" onclick={() => go(1)} aria-label={t('nextLetter')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
    </button>
  </div>

  <div class="canvas-wrap" bind:this={wrap}>
    <div class="sheet" style:width={legacy && side ? side + 'px' : null}>
    <svg
      bind:this={svg}
      class="canvas"
      viewBox="0 0 1000 1000"
      role="img"
      aria-label={t('canvasFor', { char })}
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={up}
    >
      <g class="guides">
        <line x1="0" x2="1000" y1={BASELINE - CAP_HEIGHT} y2={BASELINE - CAP_HEIGHT} class="soft" />
        <line x1="0" x2="1000" y1={BASELINE - X_HEIGHT} y2={BASELINE - X_HEIGHT} class="dash" />
        <line x1="0" x2="1000" y1={BASELINE} y2={BASELINE} class="base" />
        <text x="24" y={BASELINE - CAP_HEIGHT - 12}>{t('capHeight')}</text>
        <text x="24" y={BASELINE - X_HEIGHT - 12}>{t('xHeight')}</text>
        <text x="24" y={BASELINE - 12}>{t('baseline')}</text>
      </g>
      {#if showGuide}
        <text class="ghost" x="500" y={BASELINE} text-anchor="middle">{char}</text>
      {/if}
      <g class="ink">
        <GlyphShape {strokes} {ink} />
        {#if livePath}<path d={livePath} />{/if}
      </g>
      {#if sizing}
        <g class="pen-preview" transform="translate(860 875)">
          <circle r={project.size / 2} class="dot" />
          <circle r={project.size / 2 + 14} class="ring" />
        </g>
      {/if}
    </svg>
    <button
      class="icon-btn guide-btn"
      onclick={() => (showGuide = !showGuide)}
      aria-pressed={showGuide}
      aria-label={t('showGuide')}
      title={t('showGuide')}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20L12 4l7 16M8 14h8" stroke-dasharray="3 2.4" /></svg>
    </button>
    </div>
  </div>

  <div class="tools">
    <button class="icon-btn" onclick={() => undoStroke(char)} disabled={!strokes.length} aria-label={t('undo')} title={t('undo')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
    </button>
    <button class="icon-btn" onclick={askClear} disabled={!strokes.length && !ink.length} aria-label={t('clearLetter')} title={t('clearLetter')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
    </button>
    <div class="size">
      <label for="pen-size" class="visually-hidden">{t('penSize')}</label>
      <span class="dot small" aria-hidden="true"></span>
      <div class="track">
      <input
        id="pen-size"
        type="range"
        min={MIN_SIZE}
        max={MAX_SIZE}
        step="5"
        bind:value={project.size}
        oninput={sizeInput}
        onchange={sizeDone}
        onpointerdown={sizeInput}
        onpointerup={sizeDone}
        onblur={sizeDone}
        style:--fill={sizeFill}
        aria-valuetext="{sizeLabel}"
      />
      <output for="pen-size" class="value" style:--frac={sizeFrac} aria-hidden="true">{sizeLabel}</output>
      </div>
      <span class="dot big" aria-hidden="true"></span>
    </div>
  </div>

  <!-- Pen options for all letters: thin-to-thick by speed, and pulling lines straight. -->
  <div class="opts">
    <button class="chip" onclick={toggleTaper} aria-pressed={taper} title={t('taperHint')}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {#if taper}<path d="M3 17c4 0 5-10 9-10s5 10 9 10" stroke-width="1.2" /><path d="M7 13.5c2-3 3.4-6.5 5-6.5s3 3.5 5 6.5" stroke-width="3.2" />
        {:else}<path d="M3 17c4 0 5-10 9-10s5 10 9 10" stroke-width="2.4" />{/if}
      </svg>
      <span>{t('taper')}</span>
      <span class="state">{taper ? t('on') : t('off')}</span>
    </button>
    <label class="straight">
      <span class="lbl">{t('straighten')}</span>
      <input
        type="range" min="0" max="1" step="0.05"
        bind:value={project.straighten}
        onchange={save}
        style:--fill="{straightPct}%"
        aria-valuetext={straightPct ? `${straightPct}%` : t('off')}
      />
      <span class="pct">{straightPct ? `${straightPct}%` : t('off')}</span>
    </label>
  </div>

  <dialog bind:this={confirmDlg} class="confirm card" aria-labelledby="confirm-title" onclick={(e) => e.target === confirmDlg && confirmDlg.close()}>
    <form method="dialog">
      <h2 id="confirm-title">{t('clearTitle', { char })}</h2>
      <p>{t('clearBody')}</p>
      <div class="confirm-actions">
        <button value="cancel" autofocus>{t('cancel')}</button>
        <button value="ok" class="primary" onclick={() => clearGlyph(char)}>{t('clear')}</button>
      </div>
    </form>
  </dialog>

  <button class="primary next" onclick={() => go(1)}>
    {t('nextLetter')}
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
  </button>
</section>

<style>
  /* The pad fills the screen between header and nav; the canvas takes all space that is left, as a square. */
  .pad {
    --chrome: calc(62px + 84px + env(safe-area-inset-top) + env(safe-area-inset-bottom));
    padding: 8px 16px 16px; max-width: 920px; margin: 0 auto; box-sizing: border-box;
    height: max(480px, calc(100vh - var(--chrome)));
    height: max(480px, calc(100dvh - var(--chrome)));
    display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(220px, 1fr) auto auto auto; gap: 14px;
    grid-template-areas: 'top' 'canvas' 'tools' 'opts' 'next';
  }
  /* Wider screens have a floating tab bar: a little more room below. */
  @media (min-width: 768px) and (min-height: 501px) {
    .pad { --chrome: calc(62px + 112px + env(safe-area-inset-top) + env(safe-area-inset-bottom)); }
  }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .nav { background-color: var(--mint); }
  .title { text-align: center; display: flex; flex-direction: column; }
  .title strong { font-family: var(--font-display); font-weight: 500; font-size: 2.3rem; line-height: 1; }
  .title small { color: var(--muted); }
  .top { grid-area: top; }
  .canvas-wrap { grid-area: canvas; container-type: size; display: grid; place-items: center; min-height: 0; }
  .sheet { position: relative; width: min(100cqw, 100cqh); }
  /* Ghost-letter toggle in the top-right corner of the drawing area. */
  /* Ghost-letter toggle: small and quiet in the corner. On = ink icon on paper, off = faded. */
  .guide-btn {
    position: absolute; top: 10px; right: 10px; width: 40px; height: 40px;
    background: var(--paper); background: color-mix(in srgb, var(--paper) 80%, transparent); box-shadow: inset 0 0 0 1.5px var(--line-strong); color: var(--muted);
  }
  .guide-btn svg { width: 20px; height: 20px; stroke-width: 2; }
  .guide-btn[aria-pressed='true'] { background: var(--paper); background: color-mix(in srgb, var(--paper) 80%, transparent); color: var(--cobalt); box-shadow: inset 0 0 0 1.5px var(--line-strong); }
  .guide-btn:not([aria-pressed='true']) { opacity: 0.6; }
  .confirm { border: 0; color: var(--ink); max-width: min(360px, calc(100vw - 48px)); box-sizing: border-box; padding: 0; }
  .confirm form { padding: 22px; }
  /* Safari before 15.4 doesn't know <dialog> and would show it inline: keep it hidden until opened. */
  .confirm:not([open]) { display: none; }
  .confirm::backdrop { background: rgba(30, 36, 48, 0.45); }
  .confirm h2 { margin: 0 0 8px; font-size: 1.4rem; }
  .confirm p { margin: 0 0 20px; color: var(--muted); line-height: 1.45; }
  .confirm-actions { display: flex; gap: 10px; justify-content: flex-end; }
  .confirm-actions button { min-height: 46px; padding: 0 20px; }
  .canvas {
    display: block; width: 100%; height: auto; aspect-ratio: 1; border-radius: 28px; touch-action: none; user-select: none; -webkit-user-select: none;
    cursor: crosshair; background-color: var(--paper);
    background-image: radial-gradient(var(--dots) 1.3px, transparent 1.5px); background-size: 5.2% 5.2%; background-position: center;
    box-shadow: inset 0 0 0 1.5px var(--line-strong), 5px 5px 0 var(--pink);
  }
  .guides line { stroke-width: 3; }
  .guides .base { stroke: var(--coral); }
  .guides .dash { stroke: var(--line-strong); stroke-dasharray: 16 12; }
  .guides .soft { stroke: var(--line-strong); opacity: 0.7; }
  .guides text { fill: var(--muted); font-size: 30px; font-family: var(--font-ui); }
  .ghost { font-size: 900px; fill: var(--line); opacity: 0.6; font-family: var(--font-display); font-weight: 600; pointer-events: none; }
  .ink { fill: var(--cobalt); }
  .pen-preview { pointer-events: none; }
  .pen-preview .dot { fill: var(--coral); opacity: 0.85; }
  .pen-preview .ring { fill: none; stroke: var(--ink); stroke-width: 3; stroke-dasharray: 10 10; }
  .tools { grid-area: tools; display: flex; align-items: center; gap: 8px; }
  .size { flex: 1; display: flex; align-items: center; gap: 8px; margin-left: 6px; min-width: 0; }
  .track { position: relative; flex: 1; min-width: 0; display: flex; }
  .track input { flex: 1; min-width: 0; height: 40px; }
  /* Bigger thumb on this slider, with the pen size printed on it. */
  .track input::-webkit-slider-thumb { width: 36px; height: 36px; margin-top: -14px; }
  .track input::-moz-range-thumb { width: 36px; height: 36px; }
  .value {
    position: absolute; top: 50%; left: calc(18px + (100% - 36px) * var(--frac)); transform: translate(-50%, -50%);
    pointer-events: none; color: #fff8ee; font-size: 0.8rem; font-weight: 600; font-variant-numeric: tabular-nums; line-height: 1;
  }
  .dot { display: inline-block; flex: none; border-radius: 50%; background: var(--cobalt); }
  .dot.small { width: 6px; height: 6px; }
  .dot.big { width: 16px; height: 16px; }
  .next {
    grid-area: next; min-height: 60px; width: 100%; font-size: 1.15rem; display: flex; align-items: center; justify-content: center; gap: 8px;
  }
  /* Older Safari (iOS 12-15): the script measures the free space; the canvas sits centred in it as a square. */
  .pad.legacy .canvas-wrap { display: block; position: relative; min-height: 0; }
  .pad.legacy .sheet { position: absolute; top: 50%; left: 50%; -webkit-transform: translate(-50%, -50%); transform: translate(-50%, -50%); }
  @supports not (aspect-ratio: 1 / 1) {
    .sheet::before { content: ''; display: block; padding-bottom: 100%; }
    .canvas { position: absolute; top: 0; left: 0; height: 100%; }
  }
  /* Tablet in landscape: canvas big on the left, controls in a column on the right. */
  @media (orientation: landscape) and (min-width: 900px) {
    .pad {
      max-width: 1180px; padding: 8px 24px 20px; gap: 16px 28px;
      grid-template-columns: auto 300px; grid-template-rows: auto auto auto 1fr; justify-content: center;
      grid-template-areas: 'canvas top' 'canvas tools' 'canvas opts' 'canvas next';
    }
    /* Square: as tall as the pad allows, as wide as the screen next to the controls allows. */
    /* vh first: older Safari (iOS 12) has no dvh and would otherwise drop the width altogether. */
    .canvas-wrap { width: min(calc(100vw - 300px - 76px), calc(100vh - var(--chrome) - 28px)); width: min(calc(100vw - 300px - 76px), calc(100dvh - var(--chrome) - 28px)); }
    .sheet { max-width: none; }
    .top { padding-top: 12px; }
    .tools { flex-wrap: wrap; gap: 12px; }
    .size { flex: 1 0 100%; margin: 4px 0 0; }
    .next { align-self: end; }
  }
  /* Phone in landscape: little height, so canvas left at full height and compact controls on the right. */
  @media (orientation: landscape) and (max-height: 500px) {
    .pad {
      --chrome: calc(56px + 50px + env(safe-area-inset-top) + env(safe-area-inset-bottom));
      height: calc(100vh - var(--chrome)); height: calc(100dvh - var(--chrome));
      max-width: none; padding: 4px max(16px, env(safe-area-inset-right)) 10px max(16px, env(safe-area-inset-left)); gap: 10px 20px;
      grid-template-columns: auto minmax(200px, 260px); grid-template-rows: auto auto auto 1fr; justify-content: center;
      grid-template-areas: 'canvas top' 'canvas tools' 'canvas opts' 'canvas next';
    }
    .canvas-wrap { width: min(calc(100vw - 260px - 80px), calc(100vh - var(--chrome) - 14px)); width: min(calc(100vw - 260px - 80px), calc(100dvh - var(--chrome) - 14px)); min-height: 0; }
    .sheet { max-width: none; min-width: 0; }
    .title strong { font-size: 1.7rem; }
    .top .icon-btn { width: 40px; height: 40px; }
    .tools { flex-wrap: wrap; gap: 8px; }
    .tools .icon-btn { width: 40px; height: 40px; }
    .size { flex: 1 0 100%; margin: 0; }
    .chip { min-height: 34px; font-size: 0.8rem; }
    .straight input { height: 28px; }
    .next { align-self: end; min-height: 48px; font-size: 1rem; }
  }
  /* Small phones in landscape (iPhone SE, 8): undo, clear and pen size share one row so the button stays above the tab bar. */
  @media (orientation: landscape) and (max-height: 400px) {
    .tools { flex-wrap: nowrap; }
    .size { flex: 1 1 auto; margin-left: 4px; }
  }
  /* Pen options: a quiet on/off chip and a small slider, margins instead of gap for iOS 12. */
  .opts { grid-area: opts; display: flex; flex-wrap: wrap; align-items: center; margin: -4px 0 0 -10px; }
  .opts > * { margin: 4px 0 0 10px; }
  .chip {
    display: inline-flex; align-items: center; min-height: 40px; padding: 0 14px 0 10px; border-radius: 999px; font-size: 0.85rem; font-weight: 600;
    background: transparent; background-image: none; box-shadow: inset 0 0 0 1.5px var(--line-strong); color: var(--muted);
  }
  .chip > * + * { margin-left: 6px; }
  .chip svg { width: 22px; height: 22px; flex: none; fill: none; stroke: currentColor; stroke-linecap: round; }
  .chip .state { font-weight: 500; opacity: 0.75; }
  .chip[aria-pressed='true'] { color: var(--cobalt); box-shadow: inset 0 0 0 1.5px var(--cobalt); }
  .straight { flex: 1 1 180px; display: flex; align-items: center; min-width: 0; font-size: 0.85rem; font-weight: 600; color: var(--muted); }
  .straight > * + * { margin-left: 8px; }
  .straight input { flex: 1; min-width: 60px; }
  .straight .pct { flex: none; width: 3.2em; text-align: right; font-variant-numeric: tabular-nums; font-weight: 500; }
  .next svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
</style>
