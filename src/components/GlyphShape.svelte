<script>
  import { glyphSvg } from '../lib/font.js';
  import { penStyle } from '../lib/project.svelte.js';
  let { strokes = [] } = $props();
  const d = $derived(glyphSvg(strokes, penStyle()));
</script>

{#if d}<path {d} />{/if}
