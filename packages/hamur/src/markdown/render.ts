import { escapeHtml } from "../shared/escape.ts"
import type { MdNode, MdProps } from "./ast.ts"
import { markdownLink, markdownView, type MdView } from "./view.ts"

/** Renders one component node to HTML from its props, its rendered default slot and its rendered named slots. */
export type MarkdownComponentRenderer = (props: MdProps, children: string, slots: Record<string, string>) => string

export interface RenderMarkdownOptions {
  /** Component nodes by name; a name not given renders as an element when it is a custom element name, else as its children. */
  components?: Record<string, MarkdownComponentRenderer>
  /** Write `html` nodes as raw HTML; without it they are left out. */
  html?: boolean
}

/** What `writeMarkdownView` writes in place of the plain markup: a component node, an internal link, an `html` node. */
export interface WriteMarkdownOptions {
  /** Component nodes by name, as `RenderMarkdownOptions.components`. */
  components?: Record<string, MarkdownComponentRenderer>
  /** An `a` whose `href` is an app path (`markdownLink`), given its other attributes and its rendered children. */
  link?(to: string, attrs: Record<string, string | true>, children: string): string
  /** An `html` view's raw HTML; written as it is without this. */
  raw?(html: string): string
}

const VOID = new Set(["hr", "br", "img"])
const TEXT_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }

/** Renders a Markdown AST node, or a list of nodes, to an HTML string; plain ESM, so it runs on every preset and in the browser. */
export function renderMarkdownAst(node: MdNode | MdNode[], options: RenderMarkdownOptions = {}): string {
  return writeMarkdownView(
    markdownView(node, {
      html: options.html === true,
      ...(options.components ? { components: options.components } : {}),
    }),
    options.components ? { components: options.components } : {},
  )
}

/** The HTML of `markdownView` nodes: the string writer of `renderMarkdownAst` and of the html adapter's `MarkdownRenderer`. */
export function writeMarkdownView(views: MdView[], options: WriteMarkdownOptions = {}): string {
  return views.map((view) => write(view, options)).join("")
}

function write(view: MdView, options: WriteMarkdownOptions): string {
  if (typeof view === "string") return view.replace(/[&<>"]/g, (char) => TEXT_ESCAPES[char]!)
  if ("html" in view) return options.raw ? options.raw(view.html) : view.html
  const inner = writeMarkdownView(view.children, options)
  if ("component" in view) {
    const component =
      options.components && Object.hasOwn(options.components, view.component)
        ? options.components[view.component]
        : undefined
    if (component)
      return component(
        view.props,
        inner,
        Object.fromEntries(
          Object.entries(view.slots).map(([name, views]) => [name, writeMarkdownView(views, options)]),
        ),
      )
    return view.attrs ? element(view.component, view.attrs, inner) : inner
  }
  const link = options.link ? markdownLink(view) : undefined
  if (link) return options.link!(link.to, link.attrs, inner)
  return element(view.tag, view.attrs, inner)
}

function element(tag: string, attrs: Record<string, string | true>, inner: string): string {
  let open = `<${tag}`
  for (const [name, value] of Object.entries(attrs))
    open += value === true ? ` ${name}` : ` ${name}="${escapeHtml(value)}"`
  if (VOID.has(tag)) return `${open} />`
  if (tag === "input") return `${open}>`
  return `${open}>${inner}</${tag}>`
}
