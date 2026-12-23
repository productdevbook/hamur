<script module lang="ts">
  import type { PageMeta } from "hamur/app"
  import { read } from "@hamur/adapter-svelte"
  import { loadDeferredSlow } from "#server"

  export const reads = { slow: read(loadDeferredSlow, undefined, { lazy: true }) }

  export const meta = { rules: { stream: true } } satisfies PageMeta
</script>

<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"

  const loaded = useData(reads)
  let first = $state(0)
  let late = $state(0)
</script>

<main>
  <h1>Early taps late</h1>
  <button id="first" type="button" onclick={() => first++}>First</button>
  <Await resolve={loaded.value.slow}>
    {#snippet fallback()}<p id="waiting">Waiting</p>{/snippet}
    {#snippet children()}<button id="late" type="button" onclick={() => late++}>Late</button>{/snippet}
  </Await>
  <p id="out">{`first: ${first}, late: ${late}`}</p>
</main>
