import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { childrenOf, textOf, type MdElement, type MdNode, type MdProps, type MdRoot } from "./ast.ts"
import { atOf } from "./frontmatter.ts"
import { fenceMeta, preProps } from "./walk.ts"

/** A unist node as a unified plugin sees it: mdast for remark plugins, hast for rehype plugins. */
export interface UnistNode {
  type: string
  children?: UnistNode[]
  value?: string
  data?: Record<string, unknown>
  [key: string]: unknown
}

export type MarkdownPluginKind = "remark" | "rehype"

/** One loaded entry of `markdown.remarkPlugins` or `markdown.rehypePlugins`. */
export interface MarkdownPlugin {
  specifier: string
  attacher: (this: unknown, ...settings: any[]) => unknown
  settings: unknown[]
}

/** The plugins the build loaded from the `markdown` key, and where `file.message` writes. */
export interface MarkdownPlugins {
  remark: MarkdownPlugin[]
  rehype: MarkdownPlugin[]
  warn(message: string): void
}

export interface MarkdownFileMessage {
  reason: string
  message: string
  file: string | undefined
}

/** The VFile-like `file` every transformer of one document gets. */
export interface MarkdownFile {
  path: string | undefined
  value: string
  data: Record<string, unknown>
  history: string[]
  messages: MarkdownFileMessage[]
  message(reason: string | Error): MarkdownFileMessage
  fail(reason: string | Error): never
}

class PluginStop extends Error {}

class UnknownNode extends Error {
  constructor(readonly nodeType: string) {
    super(nodeType)
  }
}

const reasonOf = (reason: unknown): string => (reason instanceof Error ? reason.message : String(reason))

export function createMarkdownFile(
  path: string | undefined,
  value: string,
  warn: (message: string) => void,
): MarkdownFile {
  const file: MarkdownFile = {
    path,
    value,
    data: {},
    history: path === undefined ? [] : [path],
    messages: [],
    message(reason) {
      const text = reasonOf(reason)
      const message = { reason: text, message: text, file: path }
      file.messages.push(message)
      warn(path === undefined ? text : `${path}: ${text}`)
      return message
    },
    fail(reason) {
      throw new PluginStop(reasonOf(reason))
    },
  }
  return file
}

/** Runs one plugin list on the mdast or hast view of `ast` and returns the Markdown AST it leaves. */
export async function runMarkdownPlugins(
  kind: MarkdownPluginKind,
  plugins: MarkdownPlugin[],
  ast: MdRoot,
  file: MarkdownFile,
): Promise<MdRoot> {
  const prefix = file.path === undefined ? "" : `${file.path}: `
  let tree = kind === "remark" ? toMdast(ast) : toHast(ast)
  let result = ast
  for (const { specifier, attacher, settings } of plugins) {
    const name = `${kind} plugin ${JSON.stringify(specifier)}`
    const processor = noProcessor(`${name} needs a unified processor, which Hamur does not provide`)
    try {
      const transformer = attacher.call(processor, ...settings)
      if (typeof transformer === "function") {
        const returned = await transform(transformer as (...args: unknown[]) => unknown, processor, tree, file)
        if (returned instanceof Error) throw returned
        if (isNode(returned)) tree = returned
      }
    } catch (error) {
      if (error instanceof PluginStop) throw new Error(`${prefix}${error.message}`)
      throw new Error(`${prefix}${name} failed: ${reasonOf(error)}`, { cause: error })
    }
    try {
      result = kind === "remark" ? fromMdast(tree) : fromHast(tree)
    } catch (error) {
      if (!(error instanceof UnknownNode)) throw error
      throw new DiagnosticError(
        "HAMUR_E1321",
        `${name} left a ${JSON.stringify(error.nodeType)} node, which the Markdown AST has no form for`,
        atOf(prefix),
      )
    }
  }
  return result
}

/** A transformer that declares a third parameter gets unified's `next(error, tree)` callback, as unified detects it. */
function transform(
  transformer: (...args: unknown[]) => unknown,
  self: object,
  tree: UnistNode,
  file: MarkdownFile,
): Promise<unknown> {
  if (transformer.length <= 2) return Promise.resolve(transformer.call(self, tree, file))
  return new Promise((resolve, reject) => {
    const returned = transformer.call(self, tree, file, (error?: unknown, next?: unknown) =>
      error ? reject(error) : resolve(next),
    )
    if (returned instanceof Promise) returned.catch(reject)
  })
}

/** The `this` of an attacher and a transformer: reading any of its properties is reading the processor Hamur has not got. */
function noProcessor(message: string): object {
  const stop = (_target: object, key: string | symbol): undefined => {
    if (typeof key === "symbol") return undefined
    throw new PluginStop(message)
  }
  return new Proxy({}, { get: stop, has: (target, key) => stop(target, key) !== undefined })
}

function isNode(value: unknown): value is UnistNode {
  return typeof value === "object" && value !== null && typeof (value as UnistNode).type === "string"
}

const HEADING = /^h([1-6])$/
const INLINE = new Set(["em", "strong", "del", "u", "code", "a", "img", "br", "math", "span"])
const PHRASING = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "th", "td", "em", "strong", "del", "u", "a", "span"])
const MDAST_TYPES: Record<string, string> = {
  p: "paragraph",
  blockquote: "blockquote",
  em: "emphasis",
  strong: "strong",
  del: "delete",
  hr: "thematicBreak",
  br: "break",
}
const MDAST_TAGS: Record<string, string> = {
  paragraph: "p",
  blockquote: "blockquote",
  emphasis: "em",
  strong: "strong",
  delete: "del",
  thematicBreak: "hr",
  break: "br",
}
const PRE_PROPS = ["language", "meta", "filename", "highlights"]

/** The mdast view of a Markdown AST; props without an mdast field ride in `data.hProperties`. */
export function toMdast(ast: MdRoot): UnistNode {
  return { type: "root", children: childrenOf(ast).map((child) => mdastNode(child, false)) }
}

function mdastNode(node: MdNode, phrasing: boolean): UnistNode {
  if (typeof node === "string") return { type: "text", value: node }
  const [tag, props] = node
  const inline = PHRASING.has(tag)
  const children = (): UnistNode[] => childrenOf(node).map((child) => mdastNode(child, inline))
  const heading = HEADING.exec(tag)
  if (heading) return withProperties({ type: "heading", depth: Number(heading[1]), children: children() }, props)
  if (Object.hasOwn(MDAST_TYPES, tag))
    return withProperties(
      { type: MDAST_TYPES[tag]!, ...(tag === "hr" || tag === "br" ? {} : { children: children() }) },
      props,
    )
  switch (tag) {
    case "u":
      return withProperties({ type: "emphasis", children: children(), data: { hName: "u" } }, props)
    case "ul":
    case "ol": {
      const { start, ...rest } = props
      return withProperties(
        {
          type: "list",
          ordered: tag === "ol",
          start: tag === "ol" && typeof start === "number" ? start : null,
          spread: false,
          children: children(),
        },
        tag === "ol" ? rest : props,
      )
    }
    case "li": {
      const { checked, ...rest } = props
      const spread = childrenOf(node).some((child) => typeof child !== "string" && child[0] === "p")
      return withProperties(
        {
          type: "listItem",
          spread,
          checked: typeof checked === "boolean" ? checked : null,
          children: paragraphs(childrenOf(node)),
        },
        rest,
      )
    }
    case "pre": {
      const code = childrenOf(node).find(
        (child): child is MdElement => typeof child !== "string" && child[0] === "code",
      )
      return withProperties(
        {
          type: "code",
          lang: typeof props.language === "string" ? props.language : null,
          meta: typeof props.meta === "string" ? props.meta : null,
          value: code ? codeText(code) : "",
        },
        omit(props, PRE_PROPS),
      )
    }
    case "table":
      return tableToMdast(node)
    case "code":
      return withProperties({ type: "inlineCode", value: codeText(node) }, props)
    case "a": {
      const { href, title, ...rest } = props
      return withProperties(
        {
          type: "link",
          url: String(href ?? ""),
          title: typeof title === "string" ? title : null,
          children: children(),
        },
        rest,
      )
    }
    case "img": {
      const { src, alt, title, ...rest } = props
      return withProperties(
        {
          type: "image",
          url: String(src ?? ""),
          alt: typeof alt === "string" ? alt : "",
          title: typeof title === "string" ? title : null,
        },
        rest,
      )
    }
    case "math":
      return withProperties({ type: "inlineMath", value: codeText(node) }, props)
    case "html":
      return { type: "html", value: codeText(node) }
    case "span":
      return { type: "textDirective", name: "span", attributes: attributesOf(props), children: children() }
    case "template":
      return { type: "containerDirective", name: "template", attributes: attributesOf(props), children: children() }
  }
  return {
    type: phrasing ? "textDirective" : "containerDirective",
    name: tag,
    attributes: attributesOf(props),
    children: children(),
    data: { hamurProps: props },
  }
}

/** mdast puts a list item's text in paragraphs; a tight item's inline runs become paragraphs here and are unwrapped back. */
function paragraphs(children: MdNode[]): UnistNode[] {
  const out: UnistNode[] = []
  let run: MdNode[] = []
  const flush = (): void => {
    if (run.length > 0) out.push({ type: "paragraph", children: run.map((child) => mdastNode(child, true)) })
    run = []
  }
  for (const child of children) {
    if (typeof child === "string" || INLINE.has(child[0])) run.push(child)
    else {
      flush()
      out.push(mdastNode(child, false))
    }
  }
  flush()
  return out
}

function tableToMdast(table: MdElement): UnistNode {
  const rows = childrenOf(table).flatMap((section) =>
    typeof section !== "string" && (section[0] === "thead" || section[0] === "tbody") ? childrenOf(section) : [section],
  )
  const first = rows.find((row): row is MdElement => typeof row !== "string")
  const align = first
    ? childrenOf(first).flatMap((cell) =>
        typeof cell === "string" ? [] : [typeof cell[1].align === "string" ? cell[1].align : null],
      )
    : []
  const children = rows.flatMap((row) =>
    typeof row === "string"
      ? []
      : [
          {
            type: "tableRow",
            children: childrenOf(row).flatMap((cell) =>
              typeof cell === "string"
                ? []
                : [
                    withProperties(
                      { type: "tableCell", children: childrenOf(cell).map((child) => mdastNode(child, true)) },
                      omit(cell[1], ["align"]),
                    ),
                  ],
            ),
          },
        ],
  )
  return withProperties({ type: "table", align, children }, table[1])
}

/** The Markdown AST of an mdast tree; any node type the Markdown tree does not have throws `UnknownNode`. */
export function fromMdast(tree: UnistNode): MdRoot {
  if (tree.type !== "root") throw new UnknownNode(tree.type)
  return ["root", {}, ...mdastChildren(tree)]
}

function mdastChildren(node: UnistNode): MdNode[] {
  const out: MdNode[] = []
  for (const child of node.children ?? []) push(out, mdastToNode(child))
  return out
}

function mdastToNode(node: UnistNode): MdNode {
  const data = node.data ?? {}
  const hName = typeof data.hName === "string" ? data.hName : undefined
  const extra = propsFromHast(data.hProperties)
  const element = (tag: string, props: MdProps, children: MdNode[]): MdElement => [
    hName ?? tag,
    { ...props, ...extra },
    ...children,
  ]
  if (Object.hasOwn(MDAST_TAGS, node.type)) return element(MDAST_TAGS[node.type]!, {}, mdastChildren(node))
  switch (node.type) {
    case "text":
      return String(node.value ?? "")
    case "heading": {
      const depth = Math.min(6, Math.max(1, Number(node.depth) || 1))
      return element(`h${depth}`, {}, mdastChildren(node))
    }
    case "list":
      return node.ordered
        ? element("ol", { start: typeof node.start === "number" ? node.start : 1 }, mdastChildren(node))
        : element("ul", {}, mdastChildren(node))
    case "listItem": {
      const children: MdNode[] = []
      for (const child of node.children ?? []) {
        if (!node.spread && child.type === "paragraph" && child.data?.hName === undefined)
          for (const inline of mdastChildren(child)) push(children, inline)
        else push(children, mdastToNode(child))
      }
      return element("li", typeof node.checked === "boolean" ? { checked: node.checked } : {}, children)
    }
    case "code": {
      const value = String(node.value ?? "")
      const meta = typeof node.meta === "string" && node.meta !== "" ? node.meta : undefined
      return element(
        "pre",
        preProps(
          typeof node.lang === "string" ? node.lang : "",
          meta === undefined ? undefined : fenceMeta(meta),
          value,
        ),
        [value ? ["code", {}, value] : ["code", {}]],
      )
    }
    case "table":
      return tableFromMdast(node, element)
    case "tableRow":
      return element("tr", {}, mdastChildren(node))
    case "tableCell":
      return element("td", {}, mdastChildren(node))
    case "inlineCode":
      return element("code", {}, textChildren(node))
    case "link":
      return element(
        "a",
        { href: String(node.url ?? ""), ...(typeof node.title === "string" ? { title: node.title } : {}) },
        mdastChildren(node),
      )
    case "image":
      return element(
        "img",
        {
          src: String(node.url ?? ""),
          alt: typeof node.alt === "string" ? node.alt : "",
          ...(typeof node.title === "string" ? { title: node.title } : {}),
        },
        [],
      )
    case "inlineMath":
      return element("math", {}, textChildren(node))
    case "html":
      return ["html", {}, ...textChildren(node)]
    case "textDirective":
    case "containerDirective": {
      const name = String(node.name ?? "")
      const original = (data.hamurProps ?? {}) as MdProps
      return element(name, attributesToProps(node.attributes, original), mdastChildren(node))
    }
  }
  throw new UnknownNode(node.type)
}

function tableFromMdast(
  node: UnistNode,
  element: (tag: string, props: MdProps, children: MdNode[]) => MdElement,
): MdElement {
  const align = Array.isArray(node.align) ? node.align : []
  const rows = (node.children ?? []).map((row, index): MdElement => {
    if (row.type !== "tableRow") throw new UnknownNode(row.type)
    const cells = (row.children ?? []).map((cell, column): MdElement => {
      if (cell.type !== "tableCell") throw new UnknownNode(cell.type)
      const own: MdProps = typeof align[column] === "string" ? { align: align[column] as string } : {}
      return [index === 0 ? "th" : "td", { ...own, ...propsFromHast(cell.data?.hProperties) }, ...mdastChildren(cell)]
    })
    return ["tr", propsFromHast(row.data?.hProperties), ...cells]
  })
  const [head, ...body] = rows
  return element("table", {}, [
    ...(head ? [["thead", {}, head] as MdElement] : []),
    ...(body.length > 0 ? [["tbody", {}, ...body] as MdElement] : []),
  ])
}

/** The hast view of a Markdown AST. */
export function toHast(ast: MdRoot): UnistNode {
  return { type: "root", children: childrenOf(ast).map(hastNode) }
}

function hastNode(node: MdNode): UnistNode {
  if (typeof node === "string") return { type: "text", value: node }
  const [tag, props] = node
  const children = (): UnistNode[] => childrenOf(node).map(hastNode)
  switch (tag) {
    case "html":
      return { type: "raw", value: codeText(node) }
    case "math":
      return { type: "element", tagName: "span", properties: { className: ["math"] }, children: children() }
    case "pre": {
      const language = typeof props.language === "string" && props.language !== "" ? props.language : undefined
      const code = childrenOf(node).map((child): UnistNode => {
        if (typeof child === "string" || child[0] !== "code") return hastNode(child)
        const properties = propsToHast(child[1])
        if (language)
          properties.className = [`language-${language}`, ...((properties.className as string[] | undefined) ?? [])]
        return {
          type: "element",
          tagName: "code",
          properties,
          children: childrenOf(child).map(hastNode),
          ...(typeof props.meta === "string" ? { data: { meta: props.meta } } : {}),
        }
      })
      return { type: "element", tagName: "pre", properties: propsToHast(omit(props, PRE_PROPS)), children: code }
    }
  }
  return { type: "element", tagName: tag, properties: propsToHast(props), children: children() }
}

/** The Markdown AST of a hast tree: `root`, `element`, `text` and `raw` only. */
export function fromHast(tree: UnistNode): MdRoot {
  if (tree.type !== "root") throw new UnknownNode(tree.type)
  return ["root", {}, ...hastChildren(tree)]
}

function hastChildren(node: UnistNode): MdNode[] {
  const out: MdNode[] = []
  for (const child of node.children ?? []) push(out, hastToNode(child))
  return out
}

function hastToNode(node: UnistNode): MdNode {
  switch (node.type) {
    case "text":
      return String(node.value ?? "")
    case "raw":
      return ["html", {}, String(node.value ?? "")]
    case "element":
      break
    default:
      throw new UnknownNode(node.type)
  }
  const tag = String(node.tagName ?? "")
  const properties = (node.properties ?? {}) as Record<string, unknown>
  const children = hastChildren(node)
  if (
    tag === "span" &&
    Array.isArray(properties.className) &&
    properties.className.length === 1 &&
    properties.className[0] === "math"
  )
    return ["math", {}, ...children]
  if (tag === "pre") return preFromHast(node, properties)
  return [tag, propsFromHast(properties), ...children]
}

function preFromHast(node: UnistNode, properties: Record<string, unknown>): MdElement {
  let language = ""
  let meta: string | undefined
  const children: MdNode[] = []
  for (const child of node.children ?? []) {
    if (child.type !== "element" || child.tagName !== "code") {
      push(children, hastToNode(child))
      continue
    }
    const own = { ...((child.properties ?? {}) as Record<string, unknown>) }
    if (Array.isArray(own.className)) {
      const classes = own.className.map(String)
      const found = classes.find((name) => name.startsWith("language-"))
      if (found !== undefined && language === "") language = found.slice("language-".length)
      own.className = classes.filter((name) => name !== found)
    }
    const given = child.data?.meta
    if (typeof given === "string" && given !== "") meta = given
    children.push(["code", propsFromHast(own), ...hastChildren(child)])
  }
  return [
    "pre",
    {
      ...preProps(language, meta === undefined ? undefined : fenceMeta(meta), children.map(textOf).join("")),
      ...propsFromHast(properties),
    },
    ...children,
  ]
}

function push(out: MdNode[], node: MdNode): void {
  if (typeof node !== "string") out.push(node)
  else if (node === "") return
  else if (typeof out.at(-1) === "string") out[out.length - 1] += node
  else out.push(node)
}

function textChildren(node: UnistNode): MdNode[] {
  const value = String(node.value ?? "")
  return value === "" ? [] : [value]
}

function codeText(node: MdElement): string {
  return childrenOf(node)
    .filter((child) => typeof child === "string")
    .join("")
}

function omit(props: MdProps, names: string[]): MdProps {
  return Object.fromEntries(Object.entries(props).filter(([name]) => !names.includes(name)))
}

function withProperties(node: UnistNode, props: MdProps): UnistNode {
  if (Object.keys(props).length === 0) return node
  return { ...node, data: { ...node.data, hProperties: propsToHast(props) } }
}

/** Directive attributes are strings; a prop whose value prints as the attribute keeps its own type on the way back. */
function attributesOf(props: MdProps): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [name, value] of Object.entries(props)) {
    if (value === false || value === null) continue
    out[name] = printed(value)
  }
  return out
}

function attributesToProps(attributes: unknown, original: MdProps): MdProps {
  const out: MdProps = {}
  if (typeof attributes !== "object" || attributes === null) return out
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined) continue
    const text = String(value)
    const before = original[name]
    out[name] = before !== undefined && before !== null && before !== false && printed(before) === text ? before : text
  }
  return out
}

function printed(value: MdProps[string]): string {
  if (value === true) return ""
  return typeof value === "object" &&
    value !== null &&
    !(Array.isArray(value) && value.every((item) => typeof item === "number"))
    ? JSON.stringify(value)
    : String(value)
}

/** hast property names: `class` is `className` (a list), `for` is `htmlFor`, `aria-x` is `ariaX`, `data-x-y` is `dataXY`. */
function propsToHast(props: MdProps): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(props)) {
    if (value === null) continue
    if (name === "class") out.className = String(value).split(/\s+/).filter(Boolean)
    else out[hastName(name)] = value
  }
  return out
}

function hastName(name: string): string {
  if (name === "for") return "htmlFor"
  if (name === "xlink:href") return "xLinkHref"
  if (/^aria-[a-z]/.test(name)) return `aria${name[5]!.toUpperCase()}${name.slice(6)}`
  if (/^data-[a-z]/.test(name))
    return `data${name.slice(5).replace(/(?:^|-)([a-z])/g, (_, char: string) => char.toUpperCase())}`
  return name
}

function propsFromHast(properties: unknown): MdProps {
  const out: MdProps = {}
  if (typeof properties !== "object" || properties === null) return out
  for (const [name, value] of Object.entries(properties)) {
    if (value === null || value === undefined) continue
    if (name === "className") {
      const classes = (Array.isArray(value) ? value : [value]).map(String).join(" ")
      if (classes !== "") out.class = classes
      continue
    }
    const key = attributeName(name)
    if (Array.isArray(value))
      out[key] = value.every((item) => typeof item === "number") ? (value as number[]) : value.join(" ")
    else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") out[key] = value
  }
  return out
}

function attributeName(name: string): string {
  if (name === "htmlFor") return "for"
  if (name === "xLinkHref") return "xlink:href"
  if (/^aria[A-Z]/.test(name)) return `aria-${name.slice(4).toLowerCase()}`
  if (/^data[A-Z]/.test(name)) return `data${name.slice(4).replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)}`
  return name
}
