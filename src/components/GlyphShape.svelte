<script>
  import { glyphSvg } from '../lib/font.js';
  import { penStyle } from '../lib/project.svelte.js';
  let { strokes = [], ink = [] } = $props();
  const d = $derived(glyphSvg(strokes, penStyle(), ink));
</script>

{#if d}<path {d} />{/if}
