<script lang="ts">
  import type { Snippet } from "svelte"
  import { useData, useMatches, useRouteData } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()

  const matches = useMatches()
  const parent = useRouteData("matches" as never) as { readonly value: { loads: number } | undefined }
  const child = useRouteData("matches-child" as never) as { readonly value: unknown }
  const data = useData()
</script>

<div>
  <header>Matches layout</header>
  <p>Titles: {matches.value.map((match) => match.data?.title).join("|")}</p>
  <p>Parent loads: {parent.value?.loads ?? "none"}</p>
  <p>Child data: {JSON.stringify(child.value ?? null)}</p>
  <p>Layout data: {JSON.stringify(data.value)}</p>
  {@render children?.()}
</div>
