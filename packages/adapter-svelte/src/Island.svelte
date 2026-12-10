<script lang="ts">
  import { getContext } from "svelte"
  import type { Component, Snippet } from "svelte"
  import {
    connectIslands,
    DiagnosticError,
    ISLAND_ELEMENT,
    islandAttributes,
    islandReferenceKey,
    isIslandReference,
    renderIsland,
  } from "hamur/adapter"
  import type { IslandComponent, IslandOn } from "hamur/adapter"
  import { APP_KEY, PENDING_ISLANDS_KEY } from "./context.ts"
  import type { AppState } from "./context.ts"
  import type { Source } from "./store.ts"
  import { keptServerHTML } from "./hydrating.ts"
  import { settledIsland } from "./island-html.ts"
  import IslandChildren from "./IslandChildren.svelte"

  let {
    component,
    props = {},
    on,
    fallback,
    children,
    persist,
    persistProps,
  }: {
    component: Component<any> | IslandComponent
    props?: Record<string, unknown>
    on?: IslandOn
    fallback?: Snippet
    children?: Snippet
    persist?: string
    persistProps?: boolean
  } = $props()
  const id = $props.id()
  const app = getContext<Source<AppState> | undefined>(APP_KEY)?.get().app
  if (!app) throw new DiagnosticError("HAMUR_E4202", "Island must be rendered inside a Hamur app")
  // In the browser an Island only runs inside an island that hydrates and keeps the inner element's server nodes; Svelte reads an `on` attribute there as an event handler, so the spread is empty.
  const island =
    typeof document === "undefined"
      ? renderIsland(
          app,
          id,
          component,
          props,
          on,
          children ? { component: IslandChildren, props: { slot: children } } : undefined,
          { persist, persistProps },
        )
      : undefined
  const attributes = island?.attributes ?? {}
  const foreign = typeof document !== "undefined" && isIslandReference(component)
  let element = $state<HTMLElement>()
  // The attributes of a foreign island's element are set here, not spread: Svelte reads an `on` attribute as an event handler.
  $effect(() => {
    if (!foreign || !element) return
    const written = islandAttributes(component as IslandComponent, props, on, { persist, persistProps })
    for (const [name, value] of Object.entries(written))
      if (element.getAttribute(name) !== value) element.setAttribute(name, value)
    connectIslands(app)
  })
  const html = island?.html
    ? (settledIsland(island.html, getContext<Promise<void>[] | undefined>(PENDING_ISLANDS_KEY)) ?? "")
    : keptServerHTML()
</script>

{#if foreign}
  {#key islandReferenceKey(component as IslandComponent)}
    <svelte:element this={ISLAND_ELEMENT} bind:this={element}>
      <!-- svelte-ignore hydration_html_changed -->
      {@html html}
    </svelte:element>
  {/key}
{:else if on === "only"}
  <svelte:element this={ISLAND_ELEMENT} {...attributes}>{@render fallback?.()}</svelte:element>
{:else}
  <svelte:element this={ISLAND_ELEMENT} {...attributes}>
    <!-- svelte-ignore hydration_html_changed -->
    {@html html}
  </svelte:element>
{/if}
