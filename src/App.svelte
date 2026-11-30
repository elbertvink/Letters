<script>
  import Overview from './components/Overview.svelte';
  import DrawPad from './components/DrawPad.svelte';
  import TestExport from './components/TestExport.svelte';
  import ProjectMenu from './components/ProjectMenu.svelte';
  import { ALL_CHARS } from './lib/charsets.js';
  import { i18n, setLang, t } from './lib/i18n.svelte.js';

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
    { id: 'letters', label: 'tabLetters', icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' },
    { id: 'draw', label: 'tabDraw', icon: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3' },
    { id: 'test', label: 'tabTest', icon: 'M12 4v11M7 10l5 5 5-5M5 20h14' },
  ];
</script>

<svelte:window onhashchange={onHashChange} />

<header>
  <a class="home" href="#letters" onclick={(e) => { e.preventDefault(); view = 'letters'; }} aria-label={t('home')}>
    <img class="logo" src="{import.meta.env.BASE_URL}logo.png" alt="" width="44" height="44" />
    <span class="brand">Letters</span>
  </a>
  <ProjectMenu />
  <button
    class="icon-btn lang"
    onclick={() => setLang(i18n.lang === 'nl' ? 'en' : 'nl')}
    aria-label={t('switchLang')}
    title={t('switchLang')}
    lang={i18n.lang === 'nl' ? 'en' : 'nl'}
  >{i18n.lang === 'nl' ? 'EN' : 'NL'}</button>
  <a class="source" href="https://github.com/elbertvink/letters" target="_blank" rel="noopener">{t('source')}</a>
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

<nav aria-label={t('mainMenu')}>
  <svg class="edge" viewBox="0 0 390 18" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 18V12C70 0 130 12 200 7C270 2 330 14 390 5V18Z" />
  </svg>
  <div class="tabs-row">
    {#each tabs as tab}
      <button class:active={view === tab.id} onclick={() => (view = tab.id)} aria-current={view === tab.id ? 'page' : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={tab.icon} /></svg>
        <span>{t(tab.label)}</span>
      </button>
    {/each}
  </div>
</nav>

<style>
  header {
    display: flex; align-items: center; padding: calc(12px + env(safe-area-inset-top)) 16px 8px;
    background: var(--bg); position: sticky; top: 0; z-index: 5;
  }
  /* Margins, not flex gap: Safari before 14.1 (iOS 12) ignores gap on flexbox. */
  header > :global(*) + :global(*), .home > * + * { margin-left: 10px; }
  .home { display: flex; align-items: center; color: inherit; text-decoration: none; border-radius: 12px; }
  .home:focus-visible { outline: 3px solid var(--cobalt); outline-offset: 4px; }
  .logo { width: 44px; height: 44px; flex: none; display: block; transform: rotate(-3deg); }
  .brand { font-family: var(--font-display); font-weight: 500; font-size: 1.4rem; letter-spacing: -0.01em; margin-right: 4px; }
  .lang { width: 44px; height: 44px; font-size: 0.85rem; font-weight: 700; letter-spacing: 0.04em; }
  header .source { margin-left: auto; color: var(--cobalt); font-size: 0.9rem; }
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
  /* The line hangs under the label, so it is always at least as wide as the text (never shorter than 30px). */
  nav button span { position: relative; }
  nav button.active span::after {
    content: ''; position: absolute; top: 100%; margin-top: 3px; left: 50%; width: 30px; width: max(30px, calc(100% + 8px));
    height: 4px; border-radius: 2px; transform: translateX(-50%);
    background: var(--mustard); box-shadow: 2px 1px 0 var(--coral);
  }
  nav button:active { transform: none; }
  nav button svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  nav button:focus-visible { outline-color: var(--mustard); outline-offset: -4px; }
  /* Wider screens (tablet, desktop): the same tabs as a floating bar with playful, hand-cut edges. */
  @media (min-width: 768px) and (min-height: 501px) {
    main { padding-bottom: calc(112px + env(safe-area-inset-bottom)); }
    nav { left: 50%; right: auto; bottom: calc(18px + env(safe-area-inset-bottom)); width: 440px; margin-left: -220px; }
    .edge { display: none; }
    .tabs-row {
      padding: 0 10px; border-radius: 30px 24px 32px 22px / 26px 32px 22px 30px; transform: rotate(-0.6deg);
      box-shadow: 4px 4px 0 var(--mustard), 0 18px 48px rgba(30, 36, 48, 0.16), 0 6px 16px rgba(30, 36, 48, 0.08);
    }
    nav button { min-height: 66px; }
    nav button svg, nav button span { transform: rotate(0.6deg); }
  }
  /* Phone in landscape: every pixel of height counts. Header scrolls away, tab bar is a slim strip,
     and content keeps clear of the notch on the sides. */
  @media (orientation: landscape) and (max-height: 500px) {
    header {
      position: static; padding: calc(6px + env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) 4px max(16px, env(safe-area-inset-left));
    }
    main { padding-bottom: calc(50px + env(safe-area-inset-bottom)); padding-left: env(safe-area-inset-left); padding-right: env(safe-area-inset-right); }
    .edge { display: none; }
    nav button { min-height: 50px; flex-direction: row; gap: 8px; }
    nav button.active span::after { margin-top: 2px; }
  }
</style>
