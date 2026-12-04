import { markdownPageCode } from "hamur/adapter/build"
import type { MarkdownSource } from "hamur/adapter"

function module(source: MarkdownSource): { contents: string; extension: string } {
  const { imports, value, props, head } = markdownPageCode(source)
  const contents = `<script>
  ${imports}import { MarkdownRenderer, useHead } from "@hamur/adapter-svelte";

  const value = ${value};${head ? `\n  useHead(${head});` : ""}
</script>

<MarkdownRenderer {...${props}} />
`
  return { contents, extension: ".svelte" }
}

export const markdownComponent = { module }
