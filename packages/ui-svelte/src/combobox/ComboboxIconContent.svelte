<script lang="ts">
  import type { Snippet } from 'svelte'

  // An icon's children, else the glyph.
  let { children }: { children?: Snippet | undefined } = $props()
</script>

{#if children}{@render children()}{:else}▼{/if}
