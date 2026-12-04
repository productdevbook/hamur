<script lang="ts">
  import type { Snippet } from "svelte"

  let { children, fallback }: { children?: Snippet; fallback?: Snippet } = $props()
  const isDev = (import.meta as { dev?: boolean }).dev === true
</script>

{#if isDev}
  {@render children?.()}
{:else}
  {@render fallback?.()}
{/if}
