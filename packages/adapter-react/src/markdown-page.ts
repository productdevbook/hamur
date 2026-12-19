import { markdownPageCode } from "hamur/adapter/build"
import type { MarkdownSource } from "hamur/adapter"

function module(source: MarkdownSource): { contents: string; extension: string } {
  const { imports, value, props, head } = markdownPageCode(source)
  const contents = `${imports}import { createElement } from "react";
import { useHead } from "@hamur/adapter-react";
import { MarkdownTree } from "@hamur/adapter-react/markdown-tree";

const value = ${value};

export default function MarkdownPage() {
${head ? `  useHead(${head});\n` : ""}  return createElement(MarkdownTree, ${props});
}
`
  return { contents, extension: ".js" }
}

export const markdownComponent = { module }
