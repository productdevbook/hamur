<script lang="ts">
  import { ErrorBoundary } from "@hamur/adapter-svelte"
  import Thrower from "../components/Thrower.svelte"
</script>

<main>
  <h1>Boundary</h1>
  <ErrorBoundary>
    {#snippet fallback({ error })}
      <p>Caught: {error instanceof Error ? error.message : String(error)}</p>
    {/snippet}
    <Thrower />
  </ErrorBoundary>
</main>
