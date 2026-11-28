<script>
  import { strokeOutline, outlineToSvg } from '../lib/font.js';
  let { strokes = [] } = $props();
  const paths = $derived(strokes.map((s) => outlineToSvg(strokeOutline(s))));
</script>

{#each paths as d}
  <path {d} />
{/each}
