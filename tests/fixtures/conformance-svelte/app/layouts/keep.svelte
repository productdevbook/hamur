<script lang="ts">
  import type { Snippet } from "svelte"
  import { ErrorBoundary } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()
</script>

<div>
  <header>Keep layout</header>
  <ErrorBoundary>
    {#snippet fallback({ error })}
      <p>Layout caught: {error instanceof Error ? error.message : String(error)}</p>
    {/snippet}
    {@render children?.()}
  </ErrorBoundary>
</div>
