<script>
  // Moodboard of real-looking scenes with the user's own font: text sits inside each photo's
  // card, paper or open space, and is sized to fit that frame exactly.
  import { onDestroy } from 'svelte';

  let { family = '', text = '' } = $props();

  // Frames are percentages of the image (left, top, right, bottom), measured on the photo itself.
  const TILES = [
    { id: 'bureau', label: 'Briefpapier', w: 1200, h: 900, frame: [33, 21, 66.5, 80], ink: '#2b2a35', paper: true, full: true, align: 'left' },
    { id: 'golven', label: 'Golfjes', w: 1000, h: 1000, frame: [14, 18, 86, 82], ink: '#2e4a94' },
    { id: 'kaartje', label: 'Kaartje', w: 800, h: 1200, frame: [22, 24, 77.5, 75], ink: '#2f3b2c', paper: true, full: true },
    { id: 'zonsondergang', label: 'Zonsondergang', w: 800, h: 1000, frame: [12, 14, 88, 86], ink: '#fffaf0', glow: true, full: true,
      bg: 'linear-gradient(165deg, #ffd58a 0%, #f9a26c 42%, #e4553f 78%, #b8344a 100%)' },
    { id: 'meer', label: 'Stil meer', w: 1200, h: 675, frame: [10, 34, 90, 88], ink: '#fffaf0', glow: true },
    { id: 'ruitjes', label: 'Ruitjes', w: 750, h: 1000, frame: [16, 20, 84, 80], ink: '#4a6340' },
    { id: 'feestkaart', label: 'Feestkaart', w: 1200, h: 800, frame: [27, 29, 74.5, 71], ink: '#1f2b4d', paper: true, full: true },
    { id: 'bos', label: 'Mist', w: 800, h: 1000, frame: [12, 10, 88, 56], ink: '#283845' },
    { id: 'gloed', label: 'Gloed', w: 1000, h: 800, frame: [12, 16, 88, 84], ink: '#5a2414',
      bg: 'radial-gradient(120% 90% at 20% 15%, #fff1d6 0%, #ffd2a6 35%, #f6a98f 65%, #e98a8f 100%)' },
    { id: 'bloemen', label: 'Bloemetjes', w: 1200, h: 800, frame: [16, 20, 84, 80], ink: '#a8432c' },
  ];
  const BASE = import.meta.env.BASE_URL;

  let photoUrl = $state('');
  let photoInput;

  const fontFamily = $derived(family ? `'${family}', cursive` : 'cursive');
  const words = $derived(text.trim() || 'Schrijf hier je eigen tekst');
  // The open-sky and pattern tiles get one short line; cards and paper get the whole text.
  const short = $derived((words.match(/^[^.!?\n]+[.!?]?/)?.[0] ?? words).trim());

  function onPhoto(e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = URL.createObjectURL(file); // stays on this device, never uploaded
  }
  onDestroy(() => photoUrl && URL.revokeObjectURL(photoUrl));

  /** Pick the largest font size at which the text still fits its frame. */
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
    const ro = new ResizeObserver(run);
    ro.observe(frame);
    document.fonts?.ready.then(run);
    run();
    return {
      update: run,
      destroy() {
        ro.disconnect();
        cancelAnimationFrame(raf);
      },
    };
  }
</script>

<!-- Ink filter: a slightly uneven edge, as if printed or written on the surface. -->
<svg class="defs" aria-hidden="true" width="0" height="0">
  <filter id="mb-ink" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" result="t" />
    <feDisplacementMap in="SourceGraphic" in2="t" scale="1.1" result="d" />
    <feGaussianBlur in="d" stdDeviation="0.2" />
  </filter>
</svg>

<div class="board" style:--mb-font={fontFamily}>
  {#each TILES as t (t.id)}
    <figure class="tile">
      <div class="photo" style:aspect-ratio="{t.w} / {t.h}">
        {#if t.bg}
          <div class="gradient" style:background={t.bg}></div>
        {:else}
          <img src="{BASE}moodboard/{t.id}.webp" alt="" width={t.w} height={t.h} loading="lazy" decoding="async" />
        {/if}
        <div
          class="frame"
          class:paper={t.paper}
          class:glow={t.glow}
          style:left="{t.frame[0]}%"
          style:top="{t.frame[1]}%"
          style:right="{100 - t.frame[2]}%"
          style:bottom="{100 - t.frame[3]}%"
          style:--ink={t.ink}
          style:text-align={t.align ?? 'center'}
        >
          <p use:fit={[t.full ? words : short, fontFamily]}>{t.full ? words : short}</p>
        </div>
      </div>
      <figcaption>{t.label}</figcaption>
    </figure>
  {/each}

  <figure class="tile">
    <div class="photo own" class:empty={!photoUrl} style:aspect-ratio="4 / 5">
      {#if photoUrl}
        <img src={photoUrl} alt="" />
        <div class="frame glow" style:inset="12%" style:--ink="#ffffff" style:text-align="center">
          <p use:fit={[short, fontFamily, photoUrl]}>{short}</p>
        </div>
      {/if}
      <button class="pick" onclick={() => photoInput.click()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3v12H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg>
        {photoUrl ? 'Andere foto' : 'Kies een foto'}
      </button>
    </div>
    <figcaption>Eigen foto</figcaption>
  </figure>
  <input bind:this={photoInput} type="file" accept="image/*" hidden onchange={onPhoto} />
</div>

<p class="credits">
  Foto's van de feestkaart en het kaartje:
  <a href="https://www.pexels.com/photo/6826280/" target="_blank" rel="noopener">Daniel Enamorado</a> en
  <a href="https://www.pexels.com/photo/7957637/" target="_blank" rel="noopener">Eva Bronzini</a>
  via Pexels (<a href="https://www.pexels.com/license/" target="_blank" rel="noopener">Pexels-licentie</a>). Overige beelden: project Letters.
</p>

<style>
  .defs { position: absolute; width: 0; height: 0; }
  .board { columns: 2; column-gap: 12px; }
  @media (min-width: 640px) {
    .board { columns: 3; column-gap: 14px; }
  }
  .tile { break-inside: avoid; margin: 0 0 14px; }
  .tile:nth-child(3n + 1) .photo { transform: rotate(-0.6deg); }
  .tile:nth-child(3n + 2) .photo { transform: rotate(0.5deg); }
  .photo {
    position: relative; overflow: hidden; border-radius: 14px; background: var(--line);
    box-shadow: 3px 3px 0 var(--line);
  }
  .photo img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .gradient { position: absolute; inset: 0; }
  .gradient::after { content: ''; position: absolute; inset: 0; background-image: var(--grain); opacity: 0.35; mix-blend-mode: soft-light; }
  .frame { position: absolute; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .frame p {
    margin: 0; width: 100%; max-height: 100%; font-family: var(--mb-font); color: var(--ink); line-height: 1.2;
    white-space: pre-wrap; overflow-wrap: break-word; font-size: 16px;
  }
  .frame.paper p { mix-blend-mode: multiply; filter: url(#mb-ink); opacity: 0.92; }
  .frame:not(.paper):not(.glow) p { mix-blend-mode: multiply; opacity: 0.9; }
  .frame.glow p { text-shadow: 0 1px 12px rgba(0, 0, 0, 0.35); }
  figcaption { font-size: 0.78rem; color: var(--muted); margin: 6px 4px 0; }
  .own.empty { background: transparent; box-shadow: inset 0 0 0 2px var(--line-strong); display: grid; place-items: center; }
  .pick {
    position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%); max-width: calc(100% - 20px); box-sizing: border-box;
    display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 6px 12px; font-size: 0.85rem; text-align: left;
  }
  .own.empty .pick { position: static; transform: none; }
  .pick svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .credits { margin: 4px 0 0; font-size: 0.75rem; color: var(--muted); line-height: 1.4; }
  .credits a { color: inherit; }
</style>
