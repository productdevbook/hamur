<script lang="ts">
  import { onMount, setContext } from "svelte"
  import type { Snippet } from "svelte"
  import { CLIENT_ONLY } from "./client-only.ts"

  let { children, fallback }: { children?: Snippet; fallback?: Snippet } = $props()
  let hydrated = $state(false)
  setContext(CLIENT_ONLY, {
    get fallback() {
      return fallback
    },
  })
  onMount(() => {
    hydrated = true
  })
</script>

{#if hydrated}
  {@render children?.()}
{:else}
  {@render fallback?.()}
{/if}
