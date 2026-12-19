<script lang="ts">
  import type { Component } from "svelte"
  import { useApp } from "@hamur/adapter-svelte"
  import { MarkdownRenderer } from "@hamur/adapter-svelte/markdown"
  import { MarkdownTree } from "@hamur/adapter-svelte/markdown-tree"
  import { previewDraft } from "hamur/adapter"
  import type { MdRoot } from "hamur/markdown"
  import type { PageFields } from "../types.ts"
  import { EDIT_ATTRIBUTE } from "./edit.ts"
  import { prepare } from "./prose.ts"
  import { DEFAULTS } from "./svelte-prose.ts"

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
  const app = useApp()
  const prepared = $derived(
    prepare({ value, components, defaults: DEFAULTS, excerpt, unwrap, edit: previewDraft(app) }),
  )
</script>

{#if prepared}<svelte:element this={tag} {...prepared.edit ? { [EDIT_ATTRIBUTE]: prepared.edit } : {}}
    >{#if components === false}<MarkdownTree
        value={prepared.root}
        components={prepared.components}
      />{:else}<MarkdownRenderer value={prepared.root} components={prepared.components} />{/if}</svelte:element
  >{/if}
