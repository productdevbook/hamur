import { Fragment, createElement, type ComponentType, type ReactNode } from "react"
import { markdownLink, markdownProse, markdownView, styleObject, type MdView } from "hamur/adapter"
import type { MarkdownDocument, MdNode } from "hamur/markdown"
import { Link } from "./hooks/link.ts"

export interface MarkdownTreeProps {
  /** A Markdown AST node, a list of nodes, or a document, which renders its `ast`. */
  value: MdNode | MdNode[] | MarkdownDocument
  /** Components by Markdown component name (kebab case); each gets the node's props as written, `children` and a prop per named slot. */
  components?: Record<string, ComponentType<any>>
  /** Renders `html` nodes, writing what it returns as their inner HTML; without it they are left out. A Markdown page under config `markdown.html` passes the core's Trusted Types writer. */
  raw?: (html: string) => string
}

type Components = Record<string, ComponentType<any>>

const propsOf = (attrs: Record<string, string | true>): Record<string, unknown> => {
  const { class: className, style, tabindex, ...rest } = attrs
  return {
    ...rest,
    ...(className === undefined ? {} : { className }),
    ...(tabindex === undefined ? {} : { tabIndex: tabindex }),
    ...(typeof style === "string" ? { style: styleObject(style) } : {}),
  }
}

function render(view: MdView, raw: (html: string) => string, components: Components): ReactNode {
  if (typeof view === "string") return view
  if ("html" in view)
    return createElement("hamur-html", {
      style: { display: "contents" },
      dangerouslySetInnerHTML: { __html: raw(view.html) },
    })
  const children = view.children.map((child) => render(child, raw, components))
  if ("component" in view) {
    const component = Object.hasOwn(components, view.component) ? components[view.component] : undefined
    if (component) {
      const slots = Object.fromEntries(
        Object.entries(view.slots).map(([name, views]) => [
          name,
          createElement(Fragment, null, ...views.map((slot) => render(slot, raw, components))),
        ]),
      )
      return createElement(component, { ...view.props, ...slots }, ...children)
    }
    return view.attrs
      ? createElement(view.component, propsOf(view.attrs), ...children)
      : createElement(Fragment, null, ...children)
  }
  const link = markdownLink(view)
  if (link)
    return createElement(
      Link as (props: Record<string, unknown>) => ReactNode,
      { ...propsOf(link.attrs), to: link.to },
      ...children,
    )
  return createElement(view.tag, propsOf(view.attrs), ...children)
}

/** Renders the Markdown AST as React elements, an internal link as `Link`, a component node as its component in `components`. */
export function MarkdownTree({ value, components: given = {}, raw }: MarkdownTreeProps): ReactNode {
  const { value: nodes, components } = markdownProse(value, given, {
    rename: { class: "className", tabindex: "tabIndex" },
    html: raw !== undefined,
    style: styleObject,
  })
  return createElement(
    Fragment,
    null,
    ...markdownView(nodes, { html: raw !== undefined, components }).map((view) => render(view, raw!, components)),
  )
}
