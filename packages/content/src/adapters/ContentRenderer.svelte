<script lang="ts">
  import type { Component } from "svelte"
  import { MarkdownRenderer } from "@hamur/adapter-svelte"
  import type { MdRoot } from "hamur/markdown"
  import type { PageFields } from "../types.ts"
  import { prepare } from "./prose.ts"
  import { DEFAULTS } from "./svelte-defaults.ts"

  let {
    value,
    components,
    tag = "div",
    excerpt,
    unwrap,
  }: {
    value: PageFields | MdRoot
    components?: Record<string, Component<any>> | false
    tag?: string
    excerpt?: boolean
    unwrap?: string
  } = $props()
  const prepared = $derived(prepare({ value, components, defaults: DEFAULTS, excerpt, unwrap }))
</script>

{#if prepared}<svelte:element this={tag}
    ><MarkdownRenderer value={prepared.root} components={prepared.components} /></svelte:element
  >{/if}
