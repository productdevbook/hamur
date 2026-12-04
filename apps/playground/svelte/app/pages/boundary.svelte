<script lang="ts">
  import { ErrorBoundary, Link } from "@hamur/adapter-svelte"
  import Thrower from "../components/Thrower.svelte"
</script>

<main>
  <h1>Boundary</h1>
  <ErrorBoundary>
    {#snippet fallback({ error })}
      <p>Caught: {(error as Error).message}</p>
    {/snippet}
    <Thrower />
  </ErrorBoundary>
  <nav>
    <Link to="/">Home</Link>
  </nav>
</main>
