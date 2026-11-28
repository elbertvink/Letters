<script>
  // Save, open and start over: lives in the top bar so it is reachable from every screen.
  import { fileBaseName } from '../lib/font.js';
  import { download } from '../lib/download.js';
  import { project, drawnCount, exportJson, importJson, resetProject } from '../lib/project.svelte.js';

  let open = $state(false);
  let message = $state('');
  let fileInput;
  let root;
  let timer;

  const done = $derived(drawnCount());

  function say(text) {
    message = text;
    clearTimeout(timer);
    timer = setTimeout(() => (message = ''), 3500);
  }

  function saveProject() {
    open = false;
    download(exportJson(), `${fileBaseName(project.name)}.letters.json`, 'application/json');
  }

  function chooseFile() {
    open = false;
    fileInput.click();
  }

  async function openProject(e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    try {
      importJson(await file.text());
      say('Project geopend.');
    } catch (err) {
      say('Dit bestand kon niet worden geopend: ' + err.message);
    }
  }

  function startOver() {
    open = false;
    if (confirm('Alle getekende letters wissen en opnieuw beginnen?')) {
      resetProject();
      say('Je begint met een leeg project.');
    }
  }

  function onWindowPointer(e) {
    if (open && root && !root.contains(e.target)) open = false;
  }

  function onKey(e) {
    if (open && e.key === 'Escape') open = false;
  }
</script>

<!-- touchstart covers iOS 12, which has no pointer events. -->
<svelte:window onpointerdown={onWindowPointer} ontouchstart={onWindowPointer} onkeydown={onKey} />

<div class="menu" bind:this={root}>
  <button
    class="icon-btn trigger"
    aria-label="Project"
    title="Project"
    aria-haspopup="true"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
  </button>
  {#if open}
    <div class="panel" role="menu" aria-label="Project">
      <button role="menuitem" onclick={saveProject} disabled={!done}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
        Bewaar project
      </button>
      <button role="menuitem" onclick={chooseFile}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
        Open project
      </button>
      <button role="menuitem" class="danger-item" onclick={startOver} disabled={!done}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" /></svg>
        Opnieuw beginnen
      </button>
      <p class="hint">Een projectbestand bewaart je tekeningen, zodat je later of op een ander apparaat verder kunt.</p>
    </div>
  {/if}
  <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={openProject} />
</div>

{#if message}<p class="toast" role="status">{message}</p>{/if}

<style>
  .menu { position: relative; }
  .trigger { width: 44px; height: 44px; background-color: var(--chip); }
  .trigger[aria-expanded='true'] { background-color: var(--cobalt); color: var(--surface); }
  .panel {
    position: fixed; top: calc(62px + env(safe-area-inset-top)); left: 16px; z-index: 20; width: min(290px, calc(100vw - 32px));
    background: var(--surface); border-radius: 20px; padding: 8px; box-shadow: 0 10px 30px rgba(30, 36, 48, 0.18);
    display: flex; flex-direction: column; gap: 2px;
  }
  .panel button {
    display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 14px; border-radius: 14px;
    background: none; text-align: left; font-weight: 500;
  }
  .panel button:not(:disabled):hover { background-color: var(--chip); }
  .panel svg { width: 22px; height: 22px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .danger-item { color: var(--danger); }
  .hint { margin: 6px 14px 8px; font-size: 0.82rem; color: var(--muted); line-height: 1.35; }
  .toast {
    position: fixed; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 30; margin: 0;
    background: var(--ink); color: var(--bg); padding: 12px 18px; border-radius: 999px; font-weight: 500; max-width: calc(100vw - 48px);
    box-shadow: 3px 3px 0 var(--coral);
  }
</style>
