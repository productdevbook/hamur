<script lang="ts">
  import ErrorBoundary from "../ErrorBoundary.svelte"
  import Thrower from "./Thrower.svelte"
</script>

<ErrorBoundary>
  {#snippet fallback({ error })}
    <p>Caught: {error instanceof Error ? error.message : String(error)}</p>
  {/snippet}
  <Thrower />
</ErrorBoundary>
