import { markdownPageCode } from "hamur/adapter/build"
import type { MarkdownSource } from "hamur/adapter"

function module(source: MarkdownSource): { contents: string; extension: string } {
  const { imports, value, props, head } = markdownPageCode(source)
  const contents = `${imports}import { useHead } from "@hamur/adapter-html";
import { MarkdownTree } from "@hamur/adapter-html/markdown-tree";

const value = ${value};

export default function MarkdownPage() {
${head ? `  useHead(${head});\n` : ""}  return MarkdownTree(${props});
}
`
  return { contents, extension: ".js" }
}

export const markdownComponent = { module }
