<script lang="ts">
  import type { Snippet } from 'svelte'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{#if children}{@render children()}{:else}▼{/if}
