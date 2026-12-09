<script lang="ts">
  import { getContext } from "svelte"
  import type { Component, Snippet } from "svelte"
  import { DiagnosticError, ISLAND_ELEMENT, renderIsland } from "hamur/adapter"
  import type { IslandOn } from "hamur/adapter"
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
    component: Component<any>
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
  const html = island?.html
    ? (settledIsland(island.html, getContext<Promise<void>[] | undefined>(PENDING_ISLANDS_KEY)) ?? "")
    : keptServerHTML()
</script>

{#if on === "only"}
  <svelte:element this={ISLAND_ELEMENT} {...attributes}>{@render fallback?.()}</svelte:element>
{:else}
  <svelte:element this={ISLAND_ELEMENT} {...attributes}>
    <!-- svelte-ignore hydration_html_changed -->
    {@html html}
  </svelte:element>
{/if}
