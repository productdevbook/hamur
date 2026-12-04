<script lang="ts">
  import { ErrorBoundary, Link } from "@hamur/adapter-svelte"
  import HeadThrower from "../components/HeadThrower.svelte"
</script>

<main>
  <h1>Head boundary</h1>
  <ErrorBoundary>
    {#snippet fallback({ error })}
      <p>Caught: {error instanceof Error ? error.message : String(error)}</p>
    {/snippet}
    <HeadThrower />
  </ErrorBoundary>
  <Link to="/about">About</Link>
</main>
