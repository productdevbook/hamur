<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { getSection, getVisit } from "#server"

  export const reads = {
    post: read(getSection, { id: param("id") }),
    visit: read(getVisit),
  }
</script>

<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"
  import type { Snippet } from "svelte"

  let { children }: { children?: Snippet } = $props()

  const data = useData(reads)
  let clicks = $state(0)
</script>

<div>
  <header>Layout: {data.value.post.name}, visit {data.value.visit.run}</header>
  <p>Clicks: {clicks} in {data.value.post.name}</p>
  <button type="button" onclick={() => clicks++}>Add</button>
  <nav><Link to="/">Home</Link></nav>
  {@render children?.()}
</div>
