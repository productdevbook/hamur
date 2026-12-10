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
  const released = new WeakSet<HTMLElement>()
  // Not `bind:this`: inside this `{#key}` it makes the hydration of an island nested in an island mismatch.
  const track = (node: Element) => void (element = node as HTMLElement)
  // The attributes of a foreign island's element are set here, not spread: Svelte reads an `on` attribute as an event handler.
  $effect(() => {
    if (!foreign || !element) return
    release(element)
    const written = islandAttributes(component as IslandComponent, props, on, { persist, persistProps })
    for (const [name, value] of Object.entries(written))
      if (element.getAttribute(name) !== value) element.setAttribute(name, value)
    connectIslands(app)
  })
  // Svelte's markers around the server's island HTML would count as mismatches when the island's own library hydrates it.
  function release(host: HTMLElement) {
    if (released.has(host) || !host.hasAttribute("ssr")) return
    released.add(host)
    for (const node of new Set([host.firstChild, host.lastChild?.previousSibling, host.lastChild]))
      if (node?.nodeType === Node.COMMENT_NODE) node.remove()
  }
  const html = island?.html
    ? (settledIsland(island.html, getContext<Promise<void>[] | undefined>(PENDING_ISLANDS_KEY)) ?? "")
    : keptServerHTML()
</script>

{#if on === "only"}
  <svelte:element this={ISLAND_ELEMENT} bind:this={element} {...attributes}>{@render fallback?.()}</svelte:element>
{:else}
  {#key foreign ? islandReferenceKey(component as IslandComponent) : ""}
    <svelte:element this={ISLAND_ELEMENT} {@attach track} {...attributes}>
      <!-- svelte-ignore hydration_html_changed -->
      {@html html}
    </svelte:element>
  {/key}
{/if}
