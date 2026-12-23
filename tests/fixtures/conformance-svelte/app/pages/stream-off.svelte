<script module lang="ts">
  import { loadStreamOffChild } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { child: read(loadStreamOffChild, undefined, { lazy: true }) }
</script>

<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"
  import K67Child from "../components/K67Child.svelte"

  const data = useData(reads)
</script>

<main>
  <h1>K67 stream off</h1>
  <Await resolve={data.value.child}>
    {#snippet fallback()}<p id="k67-pending">K67 pending</p>{/snippet}
    {#snippet children(text)}<K67Child {text} />{/snippet}
  </Await>
</main>
