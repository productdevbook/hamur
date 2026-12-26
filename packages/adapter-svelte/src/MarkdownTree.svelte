<script lang="ts">
  import type { Component } from "svelte"
  import { markdownProse, markdownView } from "hamur/adapter"
  import type { MarkdownDocument, MdNode } from "hamur/markdown"
  import MarkdownNodes from "./MarkdownNodes.svelte"

  let {
    value,
    components = {},
    raw,
  }: {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, Component<any>>
    raw?: (html: string) => string
  } = $props()
  const prose = $derived(markdownProse(value, components, { html: raw !== undefined }))
  const views = $derived(markdownView(prose.value, { html: raw !== undefined, components: prose.components }))
</script>

<MarkdownNodes {views} {raw} components={prose.components} />
