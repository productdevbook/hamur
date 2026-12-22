<script module lang="ts">
  import { loadDeferredSlow } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { slow: read(loadDeferredSlow, undefined, { lazy: true }) }
</script>

<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>Deferred</h1>
  <Await resolve={data.value.slow}>
    {#snippet fallback()}<p>waiting</p>{/snippet}
    {#snippet children(text)}<p id="slow">{text}</p>{/snippet}
  </Await>
</main>
