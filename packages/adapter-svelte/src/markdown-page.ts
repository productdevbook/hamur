import { markdownPageCode } from "hamur/adapter/build"
import type { MarkdownSource } from "hamur/adapter"

function module(source: MarkdownSource): { contents: string; extension: string } {
  const { imports, value, props, head } = markdownPageCode(source)
  const contents = `<script>
  ${imports}import { useHead } from "@hamur/adapter-svelte";
  import { MarkdownTree } from "@hamur/adapter-svelte/markdown-tree";

  const value = ${value};${head ? `\n  useHead(${head});` : ""}
</script>

<MarkdownTree {...${props}} />
`
  return { contents, extension: ".svelte" }
}

export const markdownComponent = { module }
