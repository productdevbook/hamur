<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { loadK59Layout } from "#server"

  export const reads = { k59Layout: read(loadK59Layout) }
</script>

<script lang="ts">
  import type { Snippet } from "svelte"
  import { useData, useMatches } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()

  const data = useData(reads)
  const layout = $derived(data.value.k59Layout)
  const matches = useMatches()
  const a = $derived(matches.value.find((match) => match.name === "k59")?.data?.k59)
  const b = $derived(matches.value.find((match) => match.name === "k59-child")?.data?.k59Child)
</script>

<div>
  <header>K59 layout</header>
  <p>K59 user: {layout.user}</p>
  <p>K59 layout runs: {layout.runs}</p>
  <p>K59 layout at: {layout.at}</p>
  <p>K59 a runs: {a?.runs ?? "none"}</p>
  <p>K59 b runs: {b?.runs ?? "none"}</p>
  {@render children?.()}
</div>
