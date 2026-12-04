import { parseMarkdown, renderMarkdownAst } from "hamur/markdown"

const source = [
  "---",
  "title: Install",
  "---",
  "",
  "# Install",
  "",
  "## Requirements",
  "",
  "Bun 1.4.4 or newer.",
  "",
].join("\n")

export const document = await parseMarkdown(source, { file: "install.md" })

export const html = renderMarkdownAst(document.ast)
export const { title, readingTime, toc } = document
