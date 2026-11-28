<script>
  import { glyphSvg } from '../lib/font.js';
  let { strokes = [] } = $props();
  const d = $derived(glyphSvg(strokes));
</script>

{#if d}<path {d} />{/if}
