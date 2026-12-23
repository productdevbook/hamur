<script lang="ts">
  import type { Snippet } from "svelte"
  import { useMatches } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()

  const matches = useMatches()
  const parent = $derived(matches.value.find((match) => match.name === "matches")?.data?.matches)
  const child = $derived(matches.value.find((match) => match.name === "matches-child")?.data?.matchesChild)
</script>

<div>
  <header>Matches layout</header>
  <p>Titles: {[parent, child].flatMap((data) => data?.title ?? []).join("|")}</p>
  <p>Parent loads: {parent?.loads ?? "none"}</p>
  <p>Child data: {JSON.stringify(child ?? null)}</p>
  {@render children?.()}
</div>
