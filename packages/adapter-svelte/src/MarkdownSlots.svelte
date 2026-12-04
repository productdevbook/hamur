<script lang="ts">
  import type { Component, Snippet } from "svelte"
  import type { MdView, MdViewComponent } from "hamur/adapter"
  import MarkdownNodes from "./MarkdownNodes.svelte"
  import MarkdownSlots from "./MarkdownSlots.svelte"

  // One level per slot: a snippet takes no arguments when the component renders it, so each level closes over its own slot.
  let {
    component: Target,
    view,
    components,
    slots,
    index = 0,
    snippets = {},
  }: {
    component: Component<any>
    view: MdViewComponent
    components: Record<string, Component<any>>
    slots: Array<[string, MdView[]]>
    index?: number
    snippets?: Record<string, Snippet>
  } = $props()
  const entry = $derived(slots[index])
</script>

{#snippet slot()}<MarkdownNodes views={entry![1]} {components} />{/snippet}{#if entry}<MarkdownSlots
    component={Target}
    {view}
    {components}
    {slots}
    index={index + 1}
    snippets={{ ...snippets, [entry[0]]: slot }}
  />{:else}<Target {...view.props} {...snippets} />{/if}
