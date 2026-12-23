<script lang="ts">
  import { setContext } from "svelte"
  import type { Component as SvelteComponent } from "svelte"
  import { reportIslandError } from "hamur/adapter"
  import { APP_KEY, IDS_KEY, LEVEL_KEY, rootIds } from "./contexts.ts"
  import type { AppState } from "./contexts.ts"
  import { track } from "./store.ts"
  import type { Source } from "./store.ts"

  // The root of an island: its one entry without what nests a page's levels, whose boundaries and kept pages an island has none of.
  let { source, idPrefix = "", island }: { source: Source<AppState>; idPrefix?: string; island?: Element } = $props()
  setContext(APP_KEY, source)
  setContext(IDS_KEY, rootIds(idPrefix))
  const read = track(source)
  const entry = $derived(read().components[0]!)
  const Component = $derived(
    ((import.meta.hot
      ? (globalThis as Record<symbol, ((c: unknown) => unknown) | undefined>)[Symbol.for("hamur.svelte.hot")]?.(
          entry.component,
        )
      : undefined) ?? entry.component) as SvelteComponent<any>,
  )
  setContext(LEVEL_KEY, {
    get id() {
      return entry.id
    },
    get components() {
      return read().components
    },
    index: 0,
    route: undefined,
  })

  // No `failed` snippet: the server then renders no boundary and its errors still reach the page around the island.
  function onerror(error: unknown): void {
    const { app } = source.get()
    queueMicrotask(() => reportIslandError(app, island!, error, { render: true }))
  }
</script>

{#snippet none()}{/snippet}

<svelte:boundary {onerror}>
  <Component children={none} {...entry.props} />
</svelte:boundary>
