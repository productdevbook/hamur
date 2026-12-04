<script lang="ts">
  import type { Component } from "svelte"
  import type { KeptUnit, RenderEntry, RenderTree, RouteValue } from "hamur/adapter"
  import type { KeepAliveBase } from "./keepalive.ts"
  import KeptPage from "./KeptPage.svelte"

  const SHOWN = "\0shown"

  let {
    kept,
    entry,
    components,
    index,
    route,
    Nest,
    base,
  }: {
    kept: KeptUnit[]
    entry?: RenderEntry
    components: RenderTree["components"]
    index: number
    route?: RouteValue
    Nest: Component<any>
    base: KeepAliveBase
  } = $props()
  const places = $derived.by(() => {
    const list: Array<{ key: string; unit?: KeptUnit }> = kept.map((unit) => ({ key: unit.key, unit }))
    if (entry) list.push({ key: entry.keepalive ?? SHOWN })
    return list
  })
</script>

{#each places as place (place.key)}
  {#if place.key === SHOWN}
    <Nest {components} {index} {route} bare />
  {:else}
    <KeptPage name={place.key} unit={place.unit} {base}>
      <Nest
        components={place.unit ? place.unit.tree.components : components}
        index={place.unit ? 0 : index}
        route={place.unit ? undefined : route}
        bare
      />
    </KeptPage>
  {/if}
{/each}
