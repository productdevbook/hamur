import { createComponent, createMemo, type Component } from "solid-js"
import { dynamic, type JSX } from "@solidjs/web"
import { markdownLink, markdownProse, markdownView, type MdView } from "hamur/adapter"
import type { MarkdownDocument, MdNode } from "hamur/markdown"
// Read inside render only: index.ts re-exports this module, so `Link` is not bound while it loads.
import { Link } from "./hooks/link.ts"

export interface MarkdownTreeProps {
  /** A Markdown AST node, a list of nodes, or a document, which renders its `ast`. */
  value: MdNode | MdNode[] | MarkdownDocument
  /** Components by Markdown component name (kebab case); each gets the node's props as written, `children` and a prop per named slot. */
  components?: Record<string, Component<any>>
  /** Renders `html` nodes, writing what it returns as their inner HTML; without it they are left out. A Markdown page under config `markdown.html` passes the core's Trusted Types writer. */
  raw?: (html: string) => string
}

type Components = Record<string, Component<any>>

const VOID = new Set(["hr", "br", "img", "input"])
const elements = new Map<string, Component<Record<string, unknown>>>()

function element(tag: string): Component<Record<string, unknown>> {
  let made = elements.get(tag)
  if (!made) elements.set(tag, (made = dynamic(() => tag, { static: true }) as Component<Record<string, unknown>>))
  return made
}

/** `children` stays a getter, so each child is created inside its parent, in the order hydration claims the nodes. */
function withChildren(
  props: Record<string, unknown>,
  children: (() => JSX.Element) | undefined,
): Record<string, unknown> {
  if (children) Object.defineProperty(props, "children", { get: children, enumerable: true })
  return props
}

function render(view: MdView, raw: (html: string) => string, components: Components): JSX.Element {
  if (typeof view === "string") return view
  if ("html" in view)
    return createComponent(element("hamur-html"), { style: "display:contents", innerHTML: raw(view.html) })
  const nodes = (views: MdView[]) => () => views.map((child) => render(child, raw, components))
  const children = nodes(view.children)
  if ("component" in view) {
    const component = Object.hasOwn(components, view.component) ? components[view.component] : undefined
    if (component) {
      const props: Record<string, unknown> = { ...view.props }
      for (const [name, views] of Object.entries(view.slots))
        Object.defineProperty(props, name, { get: nodes(views), enumerable: true })
      return createComponent(component, withChildren(props, view.children.length ? children : undefined))
    }
    return view.attrs ? createComponent(element(view.component), withChildren({ ...view.attrs }, children)) : children()
  }
  const link = markdownLink(view)
  if (link)
    return createComponent(
      Link as unknown as Component<Record<string, unknown>>,
      withChildren({ ...link.attrs, to: link.to }, children),
    )
  return createComponent(element(view.tag), withChildren({ ...view.attrs }, VOID.has(view.tag) ? undefined : children))
}

/** Renders the Markdown AST through `dynamic`, an internal link as `Link`, a component node as its component in `components`. */
export function MarkdownTree(props: MarkdownTreeProps): JSX.Element {
  return createMemo(() => {
    const { value, components } = markdownProse(props.value, props.components ?? {}, { html: props.raw !== undefined })
    return markdownView(value, { html: props.raw !== undefined, components }).map((view) =>
      render(view, props.raw!, components),
    )
  }) as unknown as JSX.Element
}
