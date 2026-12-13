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
  import { HAMUR_E4202 } from "hamur/diagnostics/adapter-svelte/HAMUR_E4202"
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
  if (!app) throw new DiagnosticError(HAMUR_E4202, { name: "Island" })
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
  // Svelte writes the island's HTML as `<!--hash-->` (`<!---->` in production), the HTML, `<!---->`, and its element adds one more `<!---->` before it closes; the island's own nodes are the ones between.
  function release(host: HTMLElement) {
    if (released.has(host) || !host.hasAttribute("ssr")) return
    released.add(host)
    const nodes = host.childNodes
    if (nodes.length < 3) return
    const [open, close, end] = [nodes[0]!, nodes[nodes.length - 2]!, nodes[nodes.length - 1]!]
    if (isComment(open, /^[0-9a-z]*$/) && isComment(close, /^$/) && isComment(end, /^$/)) {
      open.remove()
      close.remove()
      end.remove()
    }
  }
  const isComment = (node: Node, data: RegExp) =>
    node.nodeType === Node.COMMENT_NODE && data.test((node as Comment).data)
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
