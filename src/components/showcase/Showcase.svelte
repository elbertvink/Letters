<script>
  // Realistic previews of the user's font: a letter, a chalkboard, a card, a poster or their own photo.
  // Styling here is self-contained (own --sc-* variables), so the app's look can change independently.
  import { onMount } from 'svelte';
  import { textures } from './textures.js';

  let { family = '', text = '' } = $props();

  const SCENES = [
    { id: 'letter', label: 'Brief', color: '#1f3b8f', size: 34 },
    { id: 'chalk', label: 'Schoolbord', color: '#f3f0e6', size: 60 },
    { id: 'card', label: 'Wenskaart', color: '#5a2414', size: 70 },
    { id: 'poster', label: 'Poster', color: '#141414', size: 90 },
    { id: 'photo', label: 'Eigen foto', color: '#ffffff', size: 80 },
  ];
  const SWATCHES = ['#141414', '#1f3b8f', '#0b6e4f', '#b3261e', '#5a2414', '#c77d1a', '#f3f0e6', '#ffffff'];

  let sceneId = $state('letter');
  let color = $state(SCENES[0].color);
  let size = $state(SCENES[0].size);
  let photoUrl = $state('');
  let photoInput;
  let tex = $state({});
  onMount(() => { tex = textures(); });

  const scene = $derived(SCENES.find((s) => s.id === sceneId));
  const words = $derived(text.trim() || 'Schrijf hier je eigen tekst');
  const fontFamily = $derived(family ? `'${family}', cursive` : 'cursive');

  function choose(s) {
    sceneId = s.id;
    color = s.color;
    size = s.size;
    if (s.id === 'photo' && !photoUrl) photoInput.click();
  }

  function onPhoto(e) {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = URL.createObjectURL(file); // stays on this device, never uploaded
    sceneId = 'photo';
    e.currentTarget.value = '';
  }
</script>

<!-- Filters for ink and chalk; hidden, referenced from CSS. -->
<svg class="defs" aria-hidden="true" width="0" height="0">
  <filter id="sc-ink" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" result="t" />
    <feDisplacementMap in="SourceGraphic" in2="t" scale="1.1" result="d" />
    <feGaussianBlur in="d" stdDeviation="0.25" />
  </filter>
  <filter id="sc-chalk" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7" result="grain" />
    <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.3 1.45" result="holes" />
    <feDisplacementMap in="SourceGraphic" in2="grain" scale="2.5" result="rough" />
    <feComposite in="rough" in2="holes" operator="in" />
  </filter>
</svg>

<div class="showcase" style:--sc-ink={color} style:--sc-size={size} style:--sc-font={fontFamily}>
  <div class="scenes" role="tablist" aria-label="Voorbeeld kiezen">
    {#each SCENES as s}
      <button role="tab" aria-selected={sceneId === s.id} class:on={sceneId === s.id} onclick={() => choose(s)}>{s.label}</button>
    {/each}
  </div>

  <div class="stage" data-scene={sceneId}>
    {#if sceneId === 'letter'}
      <div class="table" style:background-image={tex.wood}>
        <div class="sheet" style:--grain={tex.paperGrain}>
          <p class="ink date">28 november</p>
          <p class="ink">{words}</p>
          <div class="pen" aria-hidden="true"></div>
        </div>
      </div>
    {:else if sceneId === 'chalk'}
      <div class="frame">
        <div class="board" style:--blotch={tex.blotches}>
          <p class="chalk">{words}</p>
          <div class="ledge" aria-hidden="true"><span class="stick"></span><span class="stick b"></span><span class="eraser"></span></div>
        </div>
      </div>
    {:else if sceneId === 'card'}
      <div class="linen" style:--linen={tex.linen}>
        <div class="card" style:--fibres={tex.fibres} style:--blotch={tex.blotches}>
          <p class="ink centered">{words}</p>
        </div>
      </div>
    {:else if sceneId === 'poster'}
      <div class="wall" style:--plaster={tex.plaster}>
        <div class="poster" style:--grain={tex.paperGrain}>
          <span class="tape tl" aria-hidden="true"></span><span class="tape tr" aria-hidden="true"></span>
          <p class="ink centered big">{words}</p>
        </div>
      </div>
    {:else}
      <div class="photo" style:background-image={photoUrl ? `url(${photoUrl})` : undefined}>
        {#if !photoUrl}
          <button class="pick" onclick={() => photoInput.click()}>Kies een foto</button>
        {/if}
        <p class="overlay">{words}</p>
      </div>
    {/if}
  </div>

  <div class="controls">
    <label class="size">
      <span>Grootte</span>
      <input type="range" min="16" max="160" step="2" bind:value={size} aria-label="Lettergrootte" />
      <output>{size}</output>
    </label>
    <div class="colors" role="group" aria-label="Kleur">
      {#each SWATCHES as c}
        <button
          class="swatch"
          class:on={color === c}
          style:background={c}
          onclick={() => (color = c)}
          aria-label="Kleur {c}"
        ></button>
      {/each}
      <label class="custom" aria-label="Eigen kleur">
        <input type="color" bind:value={color} />
      </label>
    </div>
    {#if sceneId === 'photo'}
      <button class="change" onclick={() => photoInput.click()}>Andere foto</button>
    {/if}
  </div>
  <input bind:this={photoInput} type="file" accept="image/*" hidden onchange={onPhoto} />
</div>

<style>
  .defs { position: absolute; width: 0; height: 0; }
  .showcase {
    --sc-ui-text: #2b2825;
    --sc-ui-muted: #7a746b;
    --sc-ui-line: #ddd6c9;
    --sc-ui-chip: #f1ece3;
    --sc-ui-chip-on: #2b2825;
    display: flex; flex-direction: column; gap: 12px;
  }
  @media (prefers-color-scheme: dark) {
    .showcase { --sc-ui-text: #efe9df; --sc-ui-muted: #a59f94; --sc-ui-line: #3a3530; --sc-ui-chip: #2b2825; --sc-ui-chip-on: #efe9df; }
  }

  /* Scene picker */
  .scenes { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; margin: 0 -2px; padding: 2px; }
  .scenes button {
    flex: none; border: 1px solid var(--sc-ui-line); background: var(--sc-ui-chip); color: var(--sc-ui-text);
    border-radius: 999px; padding: 8px 14px; font: inherit; font-size: 0.9rem; min-height: 40px; cursor: pointer;
  }
  .scenes button.on { background: var(--sc-ui-chip-on); color: var(--sc-ui-chip); border-color: var(--sc-ui-chip-on); }

  /* Stage: sizes scale with its width so the preview looks the same on phone and tablet */
  .stage { container-type: inline-size; border-radius: 14px; overflow: hidden; aspect-ratio: 4 / 3.4; position: relative; }
  .stage > div { position: absolute; inset: 0; }
  p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .ink, .chalk, .overlay {
    font-family: var(--sc-font); color: var(--sc-ink); font-size: calc(var(--sc-size) * 0.1cqw); line-height: 1.25;
  }
  .ink { filter: url(#sc-ink); mix-blend-mode: multiply; opacity: 0.93; }
  .centered { text-align: center; }

  /* Letter on a wooden table */
  .table { background-size: 800px 400px; display: grid; place-items: center; box-shadow: inset 0 0 12cqw rgba(30, 14, 4, 0.55); }
  .sheet {
    /* Text size drives the ruling, so lines and handwriting always stay in step. */
    position: relative; width: 74%; height: 112%; margin-top: 10%; padding: 3em 7cqw 0 9cqw; box-sizing: border-box;
    font-size: calc(var(--sc-size) * 0.1cqw); line-height: 1.5em;
    background-color: #fbf8f1;
    background-image:
      repeating-linear-gradient(to bottom, transparent 0, transparent calc(1.5em - 1px), rgba(70, 120, 190, 0.3) calc(1.5em - 1px), rgba(70, 120, 190, 0.3) 1.5em),
      var(--grain);
    background-position: 0 calc(3em - 0.15em), 0 0;
    transform: rotate(-2.5deg);
    box-shadow: 0 1px 1px rgba(0,0,0,0.15), 0 6px 14px rgba(40,20,5,0.35), 0 22px 40px rgba(40,20,5,0.3);
  }
  .sheet .ink { font-size: 1em; line-height: 1.5em; }
  .sheet::before { /* red margin line */
    content: ''; position: absolute; top: 0; bottom: 0; left: 6.5cqw; width: 1px; background: rgba(200, 60, 60, 0.45);
  }
  .sheet::after { /* soft shading across the paper */
    content: ''; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(115deg, rgba(255,255,255,0.35), transparent 40%, rgba(0,0,0,0.06));
  }
  .sheet .date { text-align: right; opacity: 0.85; }
  .pen {
    position: absolute; right: -14cqw; bottom: 26%; width: 46cqw; height: 2.4cqw; border-radius: 1.2cqw 0.4cqw 0.4cqw 1.2cqw;
    background: linear-gradient(to bottom, #3b3f46, #15171a 55%, #2a2d33); transform: rotate(-32deg);
    box-shadow: 0.6cqw 1.6cqw 1.6cqw rgba(0,0,0,0.35);
  }
  .pen::before { content: ''; position: absolute; left: -3cqw; top: 0.5cqw; border-right: 3.2cqw solid #c9a54a; border-top: 0.7cqw solid transparent; border-bottom: 0.7cqw solid transparent; }

  /* Chalkboard */
  .frame { background: linear-gradient(135deg, #8a5a32, #6d4424 50%, #8a5a32); padding: 3.2cqw; box-sizing: border-box; }
  .board {
    position: relative; height: 100%; display: grid; place-items: center; padding: 6cqw; box-sizing: border-box;
    background-color: #24352c; background-image: var(--blotch), radial-gradient(ellipse at 30% 40%, rgba(255,255,255,0.07), transparent 60%);
    background-blend-mode: soft-light; box-shadow: inset 0 0 3cqw rgba(0,0,0,0.6);
  }
  .chalk { text-align: center; filter: url(#sc-chalk); opacity: 0.92; text-shadow: 0 0 0.6px currentColor; }
  .ledge { position: absolute; left: 0; right: 0; bottom: 0; height: 3cqw; background: linear-gradient(#7a4f2c, #5c3a1f); }
  .stick { position: absolute; bottom: 2.6cqw; left: 12%; width: 9cqw; height: 1.4cqw; border-radius: 0.7cqw; background: #f2efe6; box-shadow: 0 0.3cqw 0.4cqw rgba(0,0,0,0.4); }
  .stick.b { left: 24%; width: 6cqw; background: #f0c9c9; }
  .eraser { position: absolute; bottom: 2.6cqw; right: 12%; width: 14cqw; height: 3.6cqw; border-radius: 0.6cqw; background: linear-gradient(#5b3b25 45%, #d8d2c4 45%); box-shadow: 0 0.4cqw 0.6cqw rgba(0,0,0,0.4); }

  /* Kraft greeting card on linen */
  .linen { background-color: #e9e4da; background-image: var(--linen); display: grid; place-items: center; }
  .card {
    width: 66%; aspect-ratio: 5 / 7; display: grid; place-items: center; padding: 6cqw; box-sizing: border-box; transform: rotate(3deg);
    background-color: #c59d6d; background-image: var(--fibres), var(--blotch); background-blend-mode: multiply, soft-light;
    box-shadow: -0.4cqw 0 0 #b38a5a, 0 2cqw 4cqw rgba(60, 40, 20, 0.35), 0 0.4cqw 0.8cqw rgba(60,40,20,0.3);
  }


  /* Poster on a plaster wall */
  .wall { background-color: #cfcac2; background-image: var(--plaster); background-blend-mode: multiply; display: grid; place-items: center; }
  .poster {
    position: relative; width: 62%; height: 84%; display: grid; place-items: center; padding: 5cqw; box-sizing: border-box;
    background-color: #fdfcf8; background-image: var(--grain);
    box-shadow: 0 1.2cqw 2.4cqw rgba(0,0,0,0.25), 0 0.2cqw 0.4cqw rgba(0,0,0,0.2);
  }
  .big { line-height: 1.05; }
  .tape { position: absolute; top: -1.6cqw; width: 14cqw; height: 4cqw; background: rgba(240, 232, 205, 0.75); box-shadow: 0 0.2cqw 0.4cqw rgba(0,0,0,0.12); }
  .tape.tl { left: -4cqw; transform: rotate(-35deg); }
  .tape.tr { right: -4cqw; transform: rotate(35deg); }

  /* Own photo */
  .photo {
    display: grid; place-items: center; padding: 6cqw; box-sizing: border-box; background: #3d3a36 center / cover no-repeat;
  }
  .overlay { text-align: center; text-shadow: 0 0.2cqw 1.4cqw rgba(0,0,0,0.45); position: relative; }
  .pick { position: absolute; top: 4cqw; left: 50%; transform: translateX(-50%); padding: 10px 16px; border-radius: 999px; border: 0; background: #fff; color: #222; font: inherit; cursor: pointer; }

  /* Controls */
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; color: var(--sc-ui-muted); }
  .size { display: flex; align-items: center; gap: 10px; flex: 1 1 220px; }
  .size input { flex: 1; accent-color: var(--sc-ink); }
  .size output { min-width: 2.5em; text-align: right; font-variant-numeric: tabular-nums; }
  .colors { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .swatch { width: 32px; height: 32px; border-radius: 50%; border: 2px solid var(--sc-ui-line); padding: 0; cursor: pointer; }
  .swatch.on { outline: 3px solid var(--sc-ui-text); outline-offset: 2px; }
  .custom { position: relative; width: 32px; height: 32px; border-radius: 50%; overflow: hidden; border: 2px solid var(--sc-ui-line);
    background: conic-gradient(red, yellow, lime, cyan, blue, magenta, red); cursor: pointer; }
  .custom input { position: absolute; inset: -8px; width: 48px; height: 48px; opacity: 0; cursor: pointer; }
  .change { border: 1px solid var(--sc-ui-line); background: var(--sc-ui-chip); color: var(--sc-ui-text); border-radius: 999px; padding: 8px 14px; font: inherit; min-height: 40px; }
</style>
