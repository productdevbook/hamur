import { Fragment, type FunctionComponent, type JSXOutput, jsx } from "@qwik.dev/core"
import { markdownLink, markdownProse, markdownView } from "hamur/adapter"
import type { MdView } from "hamur/adapter"
import type { MarkdownDocument, MdNode } from "hamur/markdown"
import { Link } from "./routing.tsx"

type MarkdownComponent = FunctionComponent<any> | ((props: any, key: string | null, flags: number) => JSXOutput)

export interface MarkdownTreeProps {
  /** A Markdown AST node, a list of nodes, or a document, which renders its `ast`. */
  value: MdNode | MdNode[] | MarkdownDocument
  /** Components by Markdown component name (kebab case) and prose components by `Prose<Tag>` name; each gets the node's props as written, its content as children and each named slot as a child with `q:slot="<name>"`. */
  components?: Record<string, MarkdownComponent>
  /** Renders `html` nodes, writing what it returns as their inner HTML; without it they are left out. A Markdown page under config `markdown.html` passes the core's Trusted Types writer. */
  raw?: (html: string) => string
}

const VOID = new Set(["hr", "br", "img", "input"])

type Components = Record<string, MarkdownComponent>

function render(view: MdView, raw: (html: string) => string, components: Components): JSXOutput {
  if (typeof view === "string") return view
  if ("html" in view) return jsx("hamur-html", { style: "display:contents", dangerouslySetInnerHTML: raw(view.html) })
  const children = view.children.map((child) => render(child, raw, components))
  if ("component" in view) {
    const component = Object.hasOwn(components, view.component) ? components[view.component] : undefined
    if (component) {
      const slots = Object.entries(view.slots).map(([name, views]) =>
        jsx("hamur-slot", {
          "q:slot": name,
          style: "display:contents",
          children: views.map((slot) => render(slot, raw, components)),
        }),
      )
      return jsx(component as FunctionComponent<any>, { ...view.props, children: [...children, ...slots] })
    }
    return view.attrs ? jsx(view.component, { ...view.attrs, children }) : jsx(Fragment, { children })
  }
  const link = markdownLink(view)
  if (link) return jsx(Link as unknown as FunctionComponent<any>, { ...link.attrs, to: link.to, children })
  return jsx(view.tag, VOID.has(view.tag) ? { ...view.attrs } : { ...view.attrs, children })
}

/**
 * Renders the Markdown AST as Qwik elements, an internal link as `Link`, a component node as its component in `components`.
 * Call it in a `component$`: it is a plain function, since a function in `components` or `raw` cannot be a prop Qwik serializes.
 */
export function MarkdownTree({ value, components: given = {}, raw }: MarkdownTreeProps): JSXOutput {
  const { value: nodes, components } = markdownProse(value, given, { html: raw !== undefined })
  return jsx(Fragment, {
    children: markdownView(nodes, { html: raw !== undefined, components }).map((view) =>
      render(view, raw!, components),
    ),
  })
}
