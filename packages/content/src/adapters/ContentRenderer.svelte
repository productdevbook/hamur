<script lang="ts">
  import type { Component } from "svelte"
  import { MarkdownRenderer, usePreviewMode } from "@hamur/adapter-svelte"
  import type { MdRoot } from "hamur/markdown"
  import type { PageFields } from "../types.ts"
  import { EDIT_ATTRIBUTE } from "./edit.ts"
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
  const preview = usePreviewMode()
  const prepared = $derived(prepare({ value, components, defaults: DEFAULTS, excerpt, unwrap, edit: preview.enabled }))
</script>

{#if prepared}<svelte:element this={tag} {...prepared.edit ? { [EDIT_ATTRIBUTE]: prepared.edit } : {}}
    ><MarkdownRenderer value={prepared.root} components={prepared.components} /></svelte:element
  >{/if}
