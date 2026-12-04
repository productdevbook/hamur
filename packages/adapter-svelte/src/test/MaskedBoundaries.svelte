<script lang="ts">
  import ErrorBoundary from "../ErrorBoundary.svelte"
  import Teapot from "./Teapot.svelte"
  import Thrower from "./Thrower.svelte"

  let { seen }: { seen: unknown[] } = $props()
</script>

<ErrorBoundary>
  {#snippet fallback({ error })}
    {seen.push(error) && ""}<p>Caught: {error instanceof Error ? error.message : String(error)}</p>
  {/snippet}
  <Thrower />
</ErrorBoundary>
<ErrorBoundary>
  {#snippet fallback({ error })}
    {seen.push(error) && ""}<p>Caught: {error instanceof Error ? error.message : String(error)}</p>
  {/snippet}
  <Teapot />
</ErrorBoundary>
