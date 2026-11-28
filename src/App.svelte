<script>
  import Overview from './components/Overview.svelte';
  import DrawPad from './components/DrawPad.svelte';
  import TestExport from './components/TestExport.svelte';
  import ProjectMenu from './components/ProjectMenu.svelte';
  import { ALL_CHARS } from './lib/charsets.js';

  // The open tab (and letter) lives in the address, e.g. #tekenen/B, so a refresh keeps your place.
  const SLUGS = { letters: 'letters', draw: 'tekenen', test: 'testen' };

  function fromHash() {
    const [slug, rest] = location.hash.slice(1).split('/');
    const view = Object.keys(SLUGS).find((k) => SLUGS[k] === slug) ?? 'letters';
    let char = 'A';
    try {
      const c = rest ? decodeURIComponent(rest) : '';
      if (ALL_CHARS.includes(c)) char = c;
    } catch {
      /* malformed address: keep the default letter */
    }
    return { view, char };
  }

  const start = fromHash();
  let view = $state(start.view);
  let char = $state(start.char);

  $effect(() => {
    const hash = '#' + SLUGS[view] + (view === 'draw' ? '/' + encodeURIComponent(char) : '');
    if (location.hash !== hash) history.replaceState(null, '', hash);
  });

  function onHashChange() {
    const next = fromHash();
    view = next.view;
    char = next.char;
  }

  function pick(c) {
    char = c;
    view = 'draw';
    window.scrollTo(0, 0);
  }

  const tabs = [
    { id: 'letters', label: 'Letters', icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' },
    { id: 'draw', label: 'Tekenen', icon: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3' },
    { id: 'test', label: 'Testen', icon: 'M12 4v11M7 10l5 5 5-5M5 20h14' },
  ];
</script>

<svelte:window onhashchange={onHashChange} />

<header>
  <a class="home" href="#letters" onclick={(e) => { e.preventDefault(); view = 'letters'; }} aria-label="Letters, naar het overzicht">
    <span class="logo" aria-hidden="true">Aa</span>
    <span class="brand">Letters</span>
  </a>
  <ProjectMenu />
  <a class="source" href="https://github.com/elbertvink/letters" target="_blank" rel="noopener">Broncode</a>
</header>

<main>
  {#if view === 'letters'}
    <Overview onpick={pick} />
  {:else if view === 'draw'}
    <DrawPad bind:char />
  {:else}
    <TestExport />
  {/if}
</main>

<nav aria-label="Hoofdmenu">
  <svg class="edge" viewBox="0 0 390 18" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 18V12C70 0 130 12 200 7C270 2 330 14 390 5V18Z" />
  </svg>
  <div class="tabs-row">
    {#each tabs as tab}
      <button class:active={view === tab.id} onclick={() => (view = tab.id)} aria-current={view === tab.id ? 'page' : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={tab.icon} /></svg>
        <span>{tab.label}</span>
      </button>
    {/each}
  </div>
</nav>

<style>
  header {
    display: flex; align-items: center; gap: 10px; padding: calc(12px + env(safe-area-inset-top)) 16px 8px;
    background: var(--bg); position: sticky; top: 0; z-index: 5;
  }
  .home { display: flex; align-items: center; gap: 10px; color: inherit; text-decoration: none; border-radius: 12px; }
  .home:focus-visible { outline: 3px solid var(--cobalt); outline-offset: 4px; }
  .logo {
    width: 38px; height: 38px; display: grid; place-items: center; flex: none;
    border-radius: 52% 48% 46% 54% / 46% 54% 46% 54%; background-color: var(--coral); background-image: var(--grain-soft);
    box-shadow: 3px 2px 0 var(--cobalt); color: #fff8ee; font-family: var(--font-display); font-weight: 600; font-size: 1rem;
  }
  .brand { font-family: var(--font-display); font-weight: 500; font-size: 1.4rem; letter-spacing: -0.01em; margin-right: 4px; }
  .source { margin-left: auto; color: var(--cobalt); font-size: 0.9rem; }
  main { padding-bottom: calc(84px + env(safe-area-inset-bottom)); }
  nav { position: fixed; bottom: 0; left: 0; right: 0; z-index: 5; color: var(--nav-bg); }
  .edge { display: block; width: 100%; height: 16px; margin-bottom: -1px; }
  .edge path { fill: currentColor; }
  .tabs-row {
    display: grid; grid-template-columns: repeat(3, 1fr); background-color: var(--nav-bg); background-image: var(--grain-soft);
    padding: 0 8px env(safe-area-inset-bottom);
  }
  nav button {
    background: none; border-radius: 0; min-height: 64px; display: flex; flex-direction: column; position: relative;
    align-items: center; justify-content: center; gap: 3px; color: var(--nav-ink); font-size: 0.8rem; font-weight: 500;
  }
  nav button.active { color: var(--nav-on); font-weight: 600; }
  nav button.active::after {
    content: ''; position: absolute; bottom: 6px; left: 50%; width: 30px; height: 4px; margin-left: -15px; border-radius: 2px;
    background: var(--mustard); box-shadow: 2px 1px 0 var(--coral);
  }
  nav button:active { transform: none; }
  nav svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  nav button:focus-visible { outline-color: var(--mustard); outline-offset: -4px; }
</style>
