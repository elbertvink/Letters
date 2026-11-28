<script>
  import { ALL_CHARS } from '../lib/charsets.js';
  import { BASELINE, X_HEIGHT, CAP_HEIGHT, EM, strokeOutline, outlineToSvg } from '../lib/font.js';
  import { project, strokesOf, addStroke, undoStroke, clearGlyph, save } from '../lib/project.svelte.js';
  import GlyphShape from './GlyphShape.svelte';

  let { char = $bindable() } = $props();

  let svg;
  let current = $state(null); // stroke being drawn right now
  let activePointer = null;
  let penSeen = false; // once a stylus is used, ignore touches (palm rejection)
  let showGuide = $state(true);

  const index = $derived(ALL_CHARS.indexOf(char));
  const strokes = $derived(project.glyphs[char]?.strokes ?? []);
  const livePath = $derived(current ? outlineToSvg(strokeOutline(current)) : '');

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

  function go(delta) {
    const next = ALL_CHARS[(index + delta + ALL_CHARS.length) % ALL_CHARS.length];
    char = next;
  }

  function onkey(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undoStroke(char); }
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
  }
</script>

<svelte:window onkeydown={onkey} />

<section class="pad">
  <div class="top">
    <button class="nav" onclick={() => go(-1)} aria-label="Vorige letter">‹</button>
    <div class="title">
      <strong>{char}</strong>
      <small>{index + 1} / {ALL_CHARS.length}</small>
    </div>
    <button class="nav" onclick={() => go(1)} aria-label="Volgende letter">›</button>
  </div>

  <div class="canvas-wrap">
    <svg
      bind:this={svg}
      class="canvas"
      viewBox="0 0 1000 1000"
      role="img"
      aria-label="Tekenvak voor {char}"
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={up}
    >
      <g class="guides">
        <line x1="0" x2="1000" y1={BASELINE - CAP_HEIGHT} y2={BASELINE - CAP_HEIGHT} class="soft" />
        <line x1="0" x2="1000" y1={BASELINE - X_HEIGHT} y2={BASELINE - X_HEIGHT} class="dash" />
        <line x1="0" x2="1000" y1={BASELINE} y2={BASELINE} class="base" />
        <text x="12" y={BASELINE - CAP_HEIGHT - 10}>hoofdletter</text>
        <text x="12" y={BASELINE - X_HEIGHT - 10}>x-hoogte</text>
        <text x="12" y={BASELINE - 10}>basislijn</text>
      </g>
      {#if showGuide && !strokes.length && !current}
        <text class="ghost" x="500" y={BASELINE} text-anchor="middle">{char}</text>
      {/if}
      <g class="ink">
        <GlyphShape {strokes} />
        {#if livePath}<path d={livePath} />{/if}
      </g>
    </svg>
  </div>

  <div class="tools">
    <button onclick={() => undoStroke(char)} disabled={!strokes.length}>Ongedaan</button>
    <button onclick={() => clearGlyph(char)} disabled={!strokes.length}>Wissen</button>
    <button class="primary" onclick={() => go(1)}>Volgende ›</button>
  </div>

  <div class="settings">
    <label>
      Pendikte
      <input type="range" min="20" max="140" step="5" bind:value={project.size} onchange={save} />
      <span class="dot" style:width="{project.size / 5}px" style:height="{project.size / 5}px"></span>
    </label>
    <label class="check">
      <input type="checkbox" bind:checked={showGuide} /> Voorbeeldletter tonen
    </label>
  </div>
</section>

<style>
  .pad { padding: 12px 16px 24px; max-width: 640px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .title { text-align: center; display: flex; flex-direction: column; }
  .title strong { font-size: 1.6rem; line-height: 1; }
  .title small { color: var(--muted); }
  .nav { width: 48px; height: 48px; border-radius: 24px; font-size: 1.8rem; line-height: 1; }
  .canvas-wrap { width: 100%; max-width: min(100%, calc(100dvh - 300px)); min-width: 260px; margin: 0 auto; }
  .canvas {
    display: block; width: 100%; aspect-ratio: 1; background: var(--paper); border-radius: 16px;
    border: 1px solid var(--line); touch-action: none; user-select: none; -webkit-user-select: none; cursor: crosshair;
  }
  .guides line { stroke-width: 3; }
  .guides .base { stroke: var(--accent); opacity: 0.6; }
  .guides .dash { stroke: var(--line-strong); stroke-dasharray: 16 12; }
  .guides .soft { stroke: var(--line-strong); opacity: 0.6; }
  .guides text { fill: var(--muted); font-size: 26px; opacity: 0.7; }
  .ghost { font-size: 900px; fill: var(--line); font-family: var(--font-ui); pointer-events: none; }
  .ink { fill: var(--ink); }
  .tools { display: grid; grid-template-columns: 1fr 1fr 1.3fr; gap: 8px; }
  .tools button { min-height: 48px; border-radius: 12px; white-space: nowrap; padding: 0 8px; }
  .settings { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: center; color: var(--muted); }
  .settings label { display: flex; align-items: center; gap: 8px; }
  .settings input[type='range'] { width: 140px; accent-color: var(--accent); }
  .dot { display: inline-block; border-radius: 50%; background: var(--ink); }
  .check input { width: 20px; height: 20px; accent-color: var(--accent); }
</style>
