import { logClient } from "../app/client-log.ts"
import { blockedScheme } from "../shared/url.ts"
import { childrenOf as itemsOf, type MdElement, type MdNode, type MdProps, type MdRoot } from "./ast.ts"
import { isMarkdownComponent, isMarkdownNode, MARKDOWN_TAGS, markdownNodes } from "./nodes.ts"

/** What every Markdown renderer writes for one node: text, an element with checked attributes, raw HTML, or a component node. */
export type MdView = string | MdViewElement | MdViewHtml | MdViewComponent

/** An HTML element; `attrs` holds the values unescaped, URLs already checked against `app.linkProtocols` and percent-encoded, `true` for a bare attribute. */
export interface MdViewElement {
  tag: string
  attrs: Record<string, string | true>
  children: MdView[]
}

/** An `html` node: raw HTML as written, which exists only under `markdown.html: true` or from the app's highlight hook. */
export interface MdViewHtml {
  html: string
}

/**
 * A component node: `props` as written, for the component it resolves to; `attrs`, the same props checked as
 * attributes, set when its name is a custom element name, which renders as that element when no component resolves; `children`,
 * the default slot; `slots`, each named slot's nodes.
 */
export interface MdViewComponent {
  component: string
  props: MdProps
  attrs?: Record<string, string | true>
  children: MdView[]
  slots: Record<string, MdView[]>
}

const PRE_PROPS: ReadonlySet<string> = new Set(["language", "filename", "highlights", "meta"])
const URL_KEPT = /[A-Za-z0-9\-_.+!*(),%#@?=;:/$~&']/
const CUSTOM_ELEMENT = /^[a-z][a-z\d._]*-[a-z\d._-]*$/
const ATTRIBUTE = /^[a-z][a-z0-9-]*$/
// `children` is the content of a prose component, which the html adapter writes as HTML.
export const NOT_ATTRIBUTES: ReadonlySet<string> = new Set(["style", "key", "ref", "children"])
export const URL_ATTRIBUTES: ReadonlySet<string> = new Set([
  "href",
  "src",
  "xlink:href",
  "formaction",
  "action",
  "poster",
  "cite",
  "data",
  "ping",
  "background",
])
const INTERNAL = /^\/(?!\/)/
const encoder = new TextEncoder()

export interface MarkdownViewOptions {
  /** Keep `html` nodes as raw HTML; without it they are left out, so an AST read at run time cannot write markup. */
  html?: boolean
  /** The components the renderer resolves by name; a component node whose name it lacks logs `[markdown] no component for "<name>"` once per name, but in a production browser. */
  components?: Readonly<Record<string, unknown>>
}

const unresolved = new Set<string>()

/** Says once per name that no component renders it, until the list of files changes; never in a visitor's browser. */
export function warnUnresolved(name: string, advice = ""): void {
  if ((import.meta.dev === false && typeof document !== "undefined") || unresolved.has(name)) return
  unresolved.add(name)
  logClient("warn", `[markdown] no component for "${name}"${advice}`)
}

export const forgetUnresolved = (): void => unresolved.clear()

/** The key a prose component has in the `components` a renderer reads; a colon keeps it clear of every Markdown component name. */
export const proseKey = (tag: string): string => `prose:${tag}`
export const isProseKey = (tag: string): boolean => tag.startsWith("prose:")

/** The nodes to render for a Markdown AST node, a list of nodes or a document (its `ast`); `root` gives its children. */
export function markdownView(value: MdNode | MdNode[] | { ast: MdRoot }, options: MarkdownViewOptions = {}): MdView[] {
  return markdownNodes(value).flatMap((node) => viewOf(node, options))
}

/** The `to` and the other attributes of an `a` a renderer writes as its `Link`: an `href` that is an app path (`/…`, not `//…`). */
export function markdownLink(view: MdViewElement): { to: string; attrs: Record<string, string | true> } | undefined {
  const { href, ...attrs } = view.attrs
  return view.tag === "a" && typeof href === "string" && INTERNAL.test(href) ? { to: href, attrs } : undefined
}

const childrenOf = (node: MdElement): MdNode[] => itemsOf(node).filter(isMarkdownNode)

function viewOf(node: MdNode, options: MarkdownViewOptions): MdView[] {
  if (typeof node === "string") return [node]
  const [tag, props] = node
  const html = options.html === true
  const view = (child: MdNode) => viewOf(child, options)
  const children = (): MdView[] => childrenOf(node).flatMap(view)
  switch (tag) {
    // A slot is the direct child of a component, which reads it there; any other `template` is its content.
    case "template":
    case "root":
      return children()
    case "html":
      if (html)
        return [
          {
            html: childrenOf(node)
              .filter((child) => typeof child === "string")
              .join(""),
          },
        ]
      return typeof props.text === "string" ? [props.text] : []
    case "pre": {
      const language = typeof props.language === "string" && props.language !== "" ? props.language : undefined
      const code = childrenOf(node).flatMap((child) =>
        language && typeof child !== "string" && child[0] === "code"
          ? view(["code", { class: `language-${language}`, ...child[1] }, ...childrenOf(child)])
          : view(child),
      )
      const attrs = attributes(Object.fromEntries(Object.entries(props).filter(([name]) => !PRE_PROPS.has(name))))
      if (html && typeof props.style === "string" && props.style !== "") attrs.style = props.style
      return [{ tag, attrs, children: code }]
    }
    case "ol": {
      const { start, ...rest } = props
      return [{ tag, attrs: attributes(start === 1 ? rest : props), children: children() }]
    }
    case "li":
      if (typeof props.checked !== "boolean") break
      return [
        {
          tag,
          attrs: { class: "task-list-item" },
          children: [
            {
              tag: "input",
              attrs: {
                type: "checkbox",
                class: "task-list-item-checkbox",
                disabled: true,
                ...(props.checked ? { checked: true as const } : {}),
              },
              children: [],
            },
            ...children(),
          ],
        },
      ]
    case "math":
      return [{ tag: "x-equation", attrs: {}, children: children() }]
  }
  if (MARKDOWN_TAGS.has(tag)) return [{ tag, attrs: attributes(props), children: children() }]
  const isResolved = isMarkdownComponent(tag) || isProseKey(tag)
  if (options.components && !(isResolved && Object.hasOwn(options.components, tag))) warnUnresolved(tag)
  const content: MdView[] = []
  const slots: Record<string, MdView[]> = Object.create(null)
  for (const child of childrenOf(node)) {
    const slot =
      isMarkdownComponent(tag) && typeof child !== "string" && child[0] === "template" ? child[1].slot : undefined
    if (typeof child === "string" || typeof slot !== "string") content.push(...view(child))
    else if (slot === "default") content.push(...childrenOf(child).flatMap(view))
    else (slots[slot] ??= []).push(...childrenOf(child).flatMap(view))
  }
  if (!isResolved) return CUSTOM_ELEMENT.test(tag) ? [{ tag, attrs: attributes(props), children: content }] : content
  return [
    {
      component: tag,
      props,
      ...(CUSTOM_ELEMENT.test(tag) ? { attrs: attributes(props) } : {}),
      children: content,
      slots,
    },
  ]
}

/**
 * Props as attributes: lowercase HTML attribute names and `xlink:href` only, so no library reads one as a DOM property
 * (`innerHTML`, `prop:x`, `.x`) or as `style`, `key`, `ref` or `children`; no event handler; URL values checked and encoded as `Bun.markdown.html` writes them.
 */
function attributes(props: MdProps): Record<string, string | true> {
  const out: Record<string, string | true> = {}
  for (const [name, value] of Object.entries(props)) {
    if (
      value === false ||
      value === null ||
      !(ATTRIBUTE.test(name) || name === "xlink:href") ||
      NOT_ATTRIBUTES.has(name) ||
      name.startsWith("on")
    )
      continue
    if (value === true) {
      out[name] = true
      continue
    }
    const text =
      typeof value !== "object"
        ? String(value)
        : Array.isArray(value) && value.every((item) => typeof item === "number")
          ? value.join(",")
          : JSON.stringify(value)
    out[name] =
      name === "srcset" ? srcset(text) : URL_ATTRIBUTES.has(name) ? url(text, name.endsWith("href") ? "#" : "") : text
  }
  return out
}

/** Each candidate's URL checked and encoded as `url` does; a blocked candidate is left out. */
function srcset(value: string): string {
  const candidates: string[] = []
  for (const candidate of value.split(",")) {
    const [address = "", ...descriptors] = candidate.trim().split(/\s+/)
    if (address === "" || blockedScheme(address) !== undefined) continue
    candidates.push([url(address, ""), ...descriptors].join(" "))
  }
  return candidates.join(", ")
}

/** Percent-encodes what `Bun.markdown.html` encodes; a scheme `app.linkProtocols` does not list gives `blocked`, as `Link` gives `#`. */
function url(value: string, blocked: string): string {
  if (blockedScheme(value) !== undefined) return blocked
  let out = ""
  for (const char of value) {
    if (URL_KEPT.test(char)) out += char
    else for (const byte of encoder.encode(char)) out += `%${byte.toString(16).toUpperCase().padStart(2, "0")}`
  }
  return out
}
