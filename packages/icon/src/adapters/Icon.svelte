<script lang="ts">
  import { untrack } from "svelte"
  import type { SvgNode } from "hamur/adapter"
  import { useApp, useRuntimeConfig, useHead } from "@hamur/adapter-svelte"
  import { svgAttributes, svgValue } from "../render.ts"
  import { iconHead, icons } from "../runtime/index.ts"
  import type { IconDefaults, IconCustomize, IconMode } from "../types.ts"

  type Props = {
    name: string
    size?: string | number
    mode?: IconMode
    title?: string
    customize?: IconCustomize
    class?: string
    [attribute: string]: unknown
  }

  let { name, size, mode, title, customize, class: className, ...rest }: Props = $props()
  const id = $props.id()
  const uid = id.replace(/[^\w-]/g, "_")
  const app = useApp()
  const config = useRuntimeConfig().public as { icon?: IconDefaults }
  const seen = icons.version()
  let answers = $state(0)
  $effect(() => {
    if (icons.version() !== seen) untrack(() => answers++)
    return icons.subscribe(() => answers++)
  })
  const view = $derived(
    (void answers,
    icons.view(
      app,
      {
        name,
        size,
        mode,
        title,
        customize,
        class: className,
        labelled: rest["aria-label"] != null || rest["aria-labelledby"] != null,
      },
      config.icon,
    )),
  )
  useHead(() => iconHead(view))
</script>

{#snippet draw(node: SvgNode)}{#if typeof node === "string" || Array.isArray(node)}{svgValue(
      node,
      uid,
    )}{:else}<svelte:element this={node.tag} xmlns="http://www.w3.org/2000/svg" {...svgAttributes(node, uid)}
      >{#each node.children as child}{@render draw(child)}{/each}</svelte:element
    >{/if}{/snippet}

{#if view.mode === "css"}<span {...view.attrs} {...rest}></span>{:else}<svg {...view.attrs} {...rest}
    >{#if view.title !== undefined}<title>{view.title}</title>{/if}{#each view.nodes as node}{@render draw(
        node,
      )}{/each}</svg
  >{/if}
