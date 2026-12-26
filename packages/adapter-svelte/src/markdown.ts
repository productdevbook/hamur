import type { Component } from "svelte"
import type { MarkdownDocument, MdNode } from "hamur/markdown"

export interface MarkdownRendererProps {
  /** A Markdown AST node, a list of nodes, or a document, which renders its `ast`. */
  value: MdNode | MdNode[] | MarkdownDocument
  /** Components by Markdown component name (kebab case), each in place of its file `app/components/content/<PascalName>.<ext>`; each gets the node's props as written, a `children` snippet and a snippet per named slot. `false` renders with no component. */
  components?: Record<string, Component<any>> | false
  /** Renders `html` nodes, writing the returned string as inner HTML; without it they are left out. */
  raw?: (html: string) => string
}

export { default as MarkdownRenderer } from "./MarkdownRenderer.svelte"
