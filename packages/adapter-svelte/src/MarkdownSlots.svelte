<script lang="ts">
  import type { Component, Snippet } from "svelte"
  import type { MdView, MdViewComponent } from "hamur/adapter"

  // One level per slot: a snippet takes no arguments when the component renders it, so each level closes over its own slot.
  let {
    component: Target,
    view,
    nodes,
    slots,
  }: {
    component: Component<any>
    view: MdViewComponent
    nodes: Snippet<[MdView[]]>
    slots: Array<[string, MdView[]]>
  } = $props()
</script>

{#snippet level(index: number, snippets: Record<string, Snippet>)}{@const entry =
    slots[index]}{#snippet slot()}{@render nodes(entry![1])}{/snippet}{#if entry}{@render level(index + 1, {
      ...snippets,
      [entry[0]]: slot,
    })}{:else}<Target {...view.props} {...snippets} />{/if}{/snippet}{@render level(0, {})}
