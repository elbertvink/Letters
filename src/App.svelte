<script>
  import Overview from './components/Overview.svelte';
  import DrawPad from './components/DrawPad.svelte';
  import TestExport from './components/TestExport.svelte';

  let view = $state('letters');
  let char = $state('A');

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

<header>
  <span class="logo" aria-hidden="true">Aa</span>
  <span class="brand">Letters</span>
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
  {#each tabs as tab}
    <button class:active={view === tab.id} onclick={() => (view = tab.id)} aria-current={view === tab.id ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={tab.icon} /></svg>
      <span>{tab.label}</span>
    </button>
  {/each}
</nav>

<style>
  header {
    display: flex; align-items: center; gap: 10px; padding: calc(10px + env(safe-area-inset-top)) 16px 10px;
    border-bottom: 1px solid var(--line); background: var(--bg); position: sticky; top: 0; z-index: 5;
  }
  .logo {
    width: 32px; height: 32px; border-radius: 9px; background: var(--accent); color: var(--on-accent);
    display: grid; place-items: center; font-weight: 700; font-size: 0.95rem;
  }
  .brand { font-weight: 700; font-size: 1.1rem; }
  .source { margin-left: auto; color: var(--muted); font-size: 0.85rem; }
  main { padding-bottom: calc(76px + env(safe-area-inset-bottom)); }
  nav {
    position: fixed; bottom: 0; left: 0; right: 0; display: grid; grid-template-columns: repeat(3, 1fr);
    background: var(--surface); border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); z-index: 5;
  }
  nav button {
    border: 0; background: none; border-radius: 0; min-height: 64px; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 4px; color: var(--muted); font-size: 0.78rem;
  }
  nav button.active { color: var(--accent); }
  nav svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
