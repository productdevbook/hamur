import { markdownPageCode } from "hamur/adapter/build"
import type { MarkdownSource } from "hamur/adapter"

function module(source: MarkdownSource): { contents: string; extension: string } {
  const { imports, value, props, head } = markdownPageCode(source)
  const contents = `${imports}import { createComponent } from "solid-js";
import { useHead } from "@hamur/adapter-solid";
import { MarkdownTree } from "@hamur/adapter-solid/markdown-tree";

const value = ${value};

export default function MarkdownPage() {
${head ? `  useHead(${head});\n` : ""}  return createComponent(MarkdownTree, ${props});
}
`
  return { contents, extension: ".js" }
}

export const markdownComponent = { module }
