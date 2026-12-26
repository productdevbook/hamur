<script lang="ts">
  import type { Component } from "svelte"
  import { markdownLink, type MdView, type MdViewComponent } from "hamur/adapter"
  import Link from "./Link.svelte"
  import MarkdownSlots from "./MarkdownSlots.svelte"

  // The `nodes` snippet calls itself: in hamur dev a module that imports itself can read `null` for its own exports.
  let {
    views,
    components,
    raw,
  }: { raw?: (html: string) => string; views: MdView[]; components: Record<string, Component<any>> } = $props()
  const VOID = new Set(["hr", "br", "img", "input"])
  const resolve = (view: MdViewComponent) =>
    Object.hasOwn(components, view.component) ? components[view.component] : undefined
  const slotsOf = (view: MdViewComponent): Array<[string, MdView[]]> => [
    ...(view.children.length ? [["children", view.children] as [string, MdView[]]] : []),
    ...Object.entries(view.slots),
  ]
</script>

{#snippet nodes(list: MdView[])}{#each list as view}{@const link =
      typeof view === "object" && "tag" in view ? markdownLink(view) : undefined}{@const target =
      typeof view === "object" && "component" in view
        ? resolve(view)
        : undefined}{#if typeof view === "string"}{view}{:else if "html" in view}<hamur-html style="display:contents"
        >{@html raw?.(view.html) ?? ""}</hamur-html
      >{:else if "component" in view}{#if target}<MarkdownSlots
          component={target}
          {view}
          {nodes}
          slots={slotsOf(view)}
        />{:else if view.attrs}<svelte:element this={view.component} {...view.attrs}
          >{@render nodes(view.children)}</svelte:element
        >{:else}{@render nodes(view.children)}{/if}{:else if link}<Link {...link.attrs} to={link.to}
        >{@render nodes(view.children)}</Link
      >{:else if VOID.has(view.tag)}<svelte:element this={view.tag} {...view.attrs} />{:else}<svelte:element
        this={view.tag}
        {...view.attrs}>{@render nodes(view.children)}</svelte:element
      >{/if}{/each}{/snippet}{@render nodes(views)}
