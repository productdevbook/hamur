<script lang="ts">
  import { untrack } from "svelte"
  import type { ScriptStatus } from "../types.ts"
  import {
    checkFacadeTrigger,
    facadeEvents,
    facadeModel,
    facadeTree,
    styleText,
    wantsAutoplay,
    type FacadeChild,
    type FacadeProps,
    type FacadeSource,
    type FacadeState,
  } from "./svelte-facades.ts"
  import { useRegistryScript } from "./svelte-script.ts"
  import { useScriptTriggerElement } from "./svelte-triggers.ts"

  const STATES: Record<ScriptStatus, FacadeState> = {
    awaitingLoad: "idle",
    loading: "loading",
    loaded: "loaded",
    error: "error",
    removed: "idle",
  }

  let { name, source, trigger, children, loading, error }: FacadeProps & { name: string; source: FacadeSource } =
    $props()
  const checked = checkFacadeTrigger(
    name,
    untrack(() => trigger),
  )
  let root = $state<HTMLElement>()
  const model = $derived(facadeModel(source))
  const first = untrack(() => model)
  const element = useScriptTriggerElement({ trigger: facadeEvents(checked), el: () => root })
  const script = useRegistryScript(first.entry, first.input, {
    trigger: typeof checked === "string" ? element : checked,
  })
  const autoplay = script.status.current !== "loaded" && wantsAutoplay(checked)
  const state = $derived(STATES[script.status.current])
  const tree = $derived(
    facadeTree(model, state, {
      placeholder: children !== undefined,
      loading: loading !== undefined,
      error: error !== undefined,
    }),
  )

  $effect(() => {
    const slot = state === "loaded" ? root?.querySelector("[data-hamur-facade-player]") : undefined
    return slot ? untrack(() => model).mount(slot, script.load, autoplay) : undefined
  })
</script>

{#snippet render(node: FacadeChild)}
  {#if typeof node === "string"}
    {node}
  {:else if "slot" in node}
    {#if node.slot === "placeholder"}
      {@render children?.()}
    {:else if node.slot === "loading"}
      {@render loading?.()}
    {:else}
      {@render error?.()}
    {/if}
  {:else if node.tag === "img"}
    <img {...node.attrs} style={styleText(node.style)} />
  {:else}
    <svelte:element this={node.tag} {...node.attrs} style={styleText(node.style)}>
      {#each node.children ?? [] as child}
        {@render render(child)}
      {/each}
    </svelte:element>
  {/if}
{/snippet}

<div bind:this={root} {...tree.attrs} style={styleText(tree.style)}>
  {#each tree.children ?? [] as child}
    {@render render(child)}
  {/each}
</div>
