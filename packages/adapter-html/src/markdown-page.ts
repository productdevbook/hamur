import { markdownPageCode } from "hamur/adapter/build"
import type { MarkdownSource } from "hamur/adapter"

function module(source: MarkdownSource): { contents: string; extension: string } {
  const { imports, value, props, head } = markdownPageCode(source)
  const contents = `${imports}import { MarkdownRenderer, useHead } from "@hamur/adapter-html";

const value = ${value};

export default function MarkdownPage() {
${head ? `  useHead(${head});\n` : ""}  return MarkdownRenderer(${props});
}
`
  return { contents, extension: ".js" }
}

export const markdownComponent = { module }
