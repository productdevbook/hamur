import { Fragment, camelize, defineComponent, h, type Component, type PropType, type VNodeChild } from "vue"
import { markdownLink, markdownProse, markdownView, type MdView, type MdViewElement } from "hamur/adapter"
import type { MarkdownDocument, MdNode, MdProps } from "hamur/markdown"
import Link from "./components/Link.vue"

export interface MarkdownTreeProps {
  /** A Markdown AST node, a list of nodes, or a document, which renders its `ast`. */
  value: MdNode | MdNode[] | MarkdownDocument
  /** Components by Markdown component name (kebab case); each gets the node's props, its default slot and a slot per named slot. */
  components?: Record<string, Component>
  /** Renders `html` nodes, writing what it returns as their inner HTML; without it they are left out. A Markdown page under config `markdown.html` passes the core's Trusted Types writer. */
  raw?: (html: string) => string
}

type Components = Record<string, Component>

/**
 * The props a component declares as written; the others fall through to its root element, so they pass the attribute checks first.
 * A prose component's `style` was checked by `markdownProse`, which gives it only where `html` nodes are written.
 */
function propsFor(component: Component, props: MdProps, prose: boolean): Record<string, unknown> {
  const options = (component as unknown as { props?: unknown }).props
  const declared = new Set(
    Array.isArray(options)
      ? (options as string[])
      : typeof options === "object" && options !== null
        ? Object.keys(options)
        : [],
  )
  const entries = Object.entries(props)
  const [element] = markdownView([
    "span",
    Object.fromEntries(entries.filter(([name]) => !declared.has(camelize(name)))),
  ]) as MdViewElement[]
  return {
    ...element!.attrs,
    ...(prose && typeof props.style === "string" ? { style: props.style } : {}),
    ...Object.fromEntries(entries.filter(([name]) => declared.has(camelize(name)))),
  }
}

function render(view: MdView, raw: (html: string) => string, components: Components): VNodeChild {
  if (typeof view === "string") return view
  if ("html" in view) return h("hamur-html", { style: "display:contents", innerHTML: raw(view.html) })
  const children = () => view.children.map((child) => render(child, raw, components))
  if ("component" in view) {
    const component = Object.hasOwn(components, view.component) ? components[view.component] : undefined
    if (component) {
      const slots = Object.fromEntries(
        Object.entries(view.slots).map(([name, views]) => [
          name,
          () => views.map((slot) => render(slot, raw, components)),
        ]),
      )
      return h(
        component,
        propsFor(component, view.props, view.component.startsWith("prose:")),
        view.children.length ? { ...slots, default: children } : slots,
      )
    }
    return view.attrs ? h(view.component, view.attrs, children()) : h(Fragment, children())
  }
  const link = markdownLink(view)
  if (link) return h(Link, { ...link.attrs, to: link.to }, { default: children })
  return h(view.tag, view.attrs, children())
}

/** Renders the Markdown AST as Vue vnodes, an internal link as `Link`, a component node as its component in `components`. */
export const MarkdownTree = defineComponent({
  name: "MarkdownTree",
  props: {
    value: { type: [String, Array, Object] as PropType<MarkdownTreeProps["value"]>, required: true },
    components: { type: Object as PropType<Components>, default: undefined },
    raw: { type: Function as PropType<(html: string) => string>, default: undefined },
  },
  setup(props) {
    return () => {
      const { value, components } = markdownProse(props.value, props.components ?? {}, {
        html: props.raw !== undefined,
      })
      return h(
        Fragment,
        markdownView(value, { html: props.raw !== undefined, components }).map((view) =>
          render(view, props.raw!, components),
        ),
      )
    }
  },
})
