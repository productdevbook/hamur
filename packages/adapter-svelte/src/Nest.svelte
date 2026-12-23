<script lang="ts">
  import { setContext } from "svelte"
  import type { Component as SvelteComponent } from "svelte"
  import type { KeptUnit, RenderTree } from "hamur/adapter"
  import { keepAliveBase, keptOutlet } from "./context.ts"
  import { LEVEL_KEY } from "./contexts.ts"
  import type { RouteValue } from "hamur/adapter"
  import Nest from "./Nest.svelte"
  import Caught from "./Caught.svelte"
  import Thrown from "./Thrown.svelte"

  let {
    components,
    index = 0,
    route,
    top,
    bare = false,
  }: {
    components: RenderTree["components"]
    index?: number
    route?: RouteValue
    top?: { kept?: KeptUnit[] }
    bare?: boolean
  } = $props()
  const entry = $derived(components[index])
  const Component = $derived(
    ((import.meta.hot
      ? (globalThis as Record<symbol, ((c: unknown) => unknown) | undefined>)[Symbol.for("hamur.svelte.hot")]?.(
          entry?.component,
        )
      : undefined) ?? entry?.component) as SvelteComponent<any>,
  )
  const thrown = $derived(entry?.caught !== undefined)
  const last = $derived(index >= components.length - 1)
  const kept = $derived(bare ? undefined : (index === 0 ? top : components[index - 1])?.kept)
  const Kept = $derived(kept ? keptOutlet() : undefined)
  setContext(LEVEL_KEY, {
    get id() {
      return entry?.id
    },
    get components() {
      return components
    },
    get index() {
      return index
    },
    get route() {
      return route
    },
  })
</script>

{#snippet level()}
  <Component {...entry?.props}>
    {#if !last}
      <Nest {components} {route} index={index + 1} />
    {/if}
  </Component>
{/snippet}

{#snippet body(entry: RenderTree["components"][number])}
  {#if entry.boundary || thrown}
    <svelte:boundary>
      {#if thrown}
        <Thrown error={entry.props?.error as never} />
      {:else}
        {@render level()}
      {/if}
      {#snippet failed(error, reset)}
        <Caught {entry} {error} {reset} {thrown} />
      {/snippet}
    </svelte:boundary>
  {:else}
    {@render level()}
  {/if}
{/snippet}

{#if kept && Kept}
  <Kept {kept} {entry} {components} {index} {route} {Nest} base={keepAliveBase} />
{:else if entry}
  {#key entry.key}
    {@render body(entry)}
  {/key}
{/if}
