<script module lang="ts">
  import { read, searchParam } from "@hamur/adapter-svelte"
  import type { PageMeta } from "hamur/app"
  import { loadStreamChild } from "#server"

  export const meta = { rules: { stream: true } } satisfies PageMeta

  export const reads = {
    child: read(loadStreamChild, { hold: searchParam("hold"), release: searchParam("release") }, { lazy: true }),
  }
</script>

<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"
  import K67Child from "../components/K67Child.svelte"

  const data = useData(reads)
</script>

<main>
  <h1>K67 stream</h1>
  <Await resolve={data.value.child}>
    {#snippet fallback()}<p id="k67-pending">K67 pending</p>{/snippet}
    {#snippet children(text)}<K67Child {text} />{/snippet}
  </Await>
</main>
