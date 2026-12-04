<script lang="ts">
  import { createError, showError } from "hamur/app"
  import { ErrorBoundary, Link } from "@hamur/adapter-svelte"
  import Thrower from "../components/Thrower.svelte"
</script>

<main>
  <h1>Errors</h1>
  <ErrorBoundary>
    {#snippet fallback({ error })}
      <p>Caught: {error instanceof Error ? error.message : String(error)}</p>
    {/snippet}
    <Thrower />
  </ErrorBoundary>
  <button type="button" onclick={() => showError(createError({ status: 418, message: "Teapot" }))}>Show error</button>
  <nav>
    <Link to="/">Home</Link>
    <Link to={"/missing" as string}>Missing page</Link>
  </nav>
</main>
