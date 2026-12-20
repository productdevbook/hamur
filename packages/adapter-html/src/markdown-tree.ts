import { markdownProse, markdownView, writeMarkdownView } from "hamur/adapter"
import type { MarkdownDocument, MdNode } from "hamur/markdown"
import { Link } from "./index.ts"

export interface MarkdownTreeProps {
  /** A Markdown AST node, a list of nodes, or a document, which renders its `ast`. */
  value: MdNode | MdNode[] | MarkdownDocument
  /** Components by Markdown component name (kebab case), each called with the node's props, `children` and a string argument per named slot. */
  components?: Record<string, (props: Record<string, any>) => string>
  /** Renders `html` nodes, writing what it returns as their inner HTML; without it they are left out. A Markdown page under config `markdown.html` passes the core's Trusted Types writer. */
  raw?: (html: string) => string
}

/** Renders the Markdown AST as an HTML string, an internal link through `Link`, a component node through its function in `components`. */
export function MarkdownTree({ value, components: given = {}, raw }: MarkdownTreeProps): string {
  const { value: nodes, components } = markdownProse(value, given, { html: raw !== undefined })
  const writers = Object.fromEntries(
    Object.entries(components).map(([name, component]) => [
      name,
      (props: Record<string, unknown>, children: string, slots: Record<string, string>) =>
        component({ ...props, ...slots, ...(children === "" ? {} : { children }) }),
    ]),
  )
  return writeMarkdownView(markdownView(nodes, { html: raw !== undefined, components }), {
    components: writers,
    link: (to, attrs, children) => Link({ ...attrs, to, children } as Parameters<typeof Link>[0]),
    raw: (html) => `<hamur-html style="display:contents">${raw!(html)}</hamur-html>`,
  })
}
