<script module lang="ts">
  import { loadDeferredFail, loadDeferredFailSlow } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = {
    deferredFail: read(loadDeferredFail),
    slow: read(loadDeferredFailSlow, undefined, { lazy: true }),
  }
</script>

<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"

  const loaded = useData(reads)
  const data = {
    get value() {
      return { ...loaded.value.deferredFail, slow: loaded.value.slow }
    },
  }
</script>

<main>
  <h1>K68 deferred fail</h1>
  <Await resolve={data.value.slow}>
    {#snippet fallback()}<p id="k68-waiting">K68 waiting</p>{/snippet}
    {#snippet children(value)}<p id="k68-slow">{`K68 slow: ${value}`}</p>{/snippet}
    {#snippet error()}<p id="k68-error">K68 error</p>{/snippet}
  </Await>
</main>
