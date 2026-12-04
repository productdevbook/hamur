import { decode, tokenize } from "../links/scan.ts"

export interface MarkdownOptions {
  /** The absolute URL of the page, which relative `href` and `src` values resolve against. */
  base: string
  /** The id of the app root element, read when the page has no `<main>`. */
  rootId?: string
}

export interface PageInfo {
  title?: string
  description?: string
  noindex: boolean
}

interface Element {
  name: string
  attrs: Map<string, string>
  children: Node[]
}

type Node = string | Element

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
])
const DROPPED = new Set(["script", "style", "nav", "noscript", "template", "svg", "iframe", "form", "button"])
const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"])
const PARAGRAPH_ENDS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "div",
  "dl",
  "fieldset",
  "footer",
  "form",
  "header",
  "hr",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "ul",
  ...HEADINGS,
])
const BLOCKS = new Set([
  ...PARAGRAPH_ENDS,
  "body",
  "details",
  "dd",
  "dt",
  "figcaption",
  "figure",
  "hgroup",
  "html",
  "li",
  "summary",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
])
const IMPLICIT: Record<string, ReadonlySet<string>> = {
  li: new Set(["li"]),
  tr: new Set(["td", "th", "tr"]),
  td: new Set(["td", "th"]),
  th: new Set(["td", "th"]),
  dt: new Set(["dt", "dd"]),
  dd: new Set(["dt", "dd"]),
}
const P_ONLY: ReadonlySet<string> = new Set(["p"])

function parse(html: string): Element {
  const root: Element = { name: "#root", attrs: new Map(), children: [] }
  const stack: Element[] = [root]
  const top = () => stack[stack.length - 1]!
  for (const token of tokenize(html)) {
    if ("text" in token) {
      top().children.push(token.text)
    } else if ("open" in token) {
      const closes = IMPLICIT[token.open] ?? (PARAGRAPH_ENDS.has(token.open) ? P_ONLY : undefined)
      while (closes && stack.length > 1 && closes.has(top().name)) stack.pop()
      const element: Element = { name: token.open, attrs: token.attrs, children: [] }
      top().children.push(element)
      if (!VOID.has(token.open) && !token.selfClosing) stack.push(element)
    } else {
      const at = stack.findLastIndex((element, index) => index > 0 && element.name === token.close)
      if (at !== -1) stack.length = at
    }
  }
  return root
}

function find(
  node: Node,
  test: (element: Element) => boolean,
  skip?: (element: Element) => boolean,
): Element | undefined {
  if (typeof node === "string") return undefined
  if (node.name !== "#root" && test(node)) return node
  if (skip?.(node)) return undefined
  for (const child of node.children) {
    const found = find(child, test, skip)
    if (found) return found
  }
  return undefined
}

const plain = (nodes: readonly Node[]): string =>
  nodes
    .map((node) => (typeof node === "string" ? decode(node) : DROPPED.has(node.name) ? "" : plain(node.children)))
    .join("")

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim()

/** The title, the description and whether the robots meta holds `noindex`, read from a rendered page. */
export function pageInfo(html: string): PageInfo {
  const tree = parse(html)
  const title = find(
    tree,
    (element) => element.name === "title",
    (element) => element.name === "svg",
  )
  const metas: Element[] = []
  const walk = (node: Node) => {
    if (typeof node === "string") return
    if (node.name === "meta") metas.push(node)
    node.children.forEach(walk)
  }
  walk(tree)
  const meta = (name: string) =>
    metas.find((element) => element.attrs.get("name")?.toLowerCase() === name)?.attrs.get("content")
  const titleText = title ? oneLine(plain(title.children)) : ""
  const description = oneLine(meta("description") ?? "")
  return {
    ...(titleText ? { title: titleText } : {}),
    ...(description ? { description } : {}),
    noindex: /(^|[\s,])(noindex|none)([\s,]|$)/i.test(meta("robots") ?? ""),
  }
}

class Run {
  text = ""

  constructor(private readonly trimStart = true) {}

  add(piece: string): void {
    if (piece === "") return
    const spaced = this.text === "" ? this.trimStart : /[ \n]$/.test(this.text)
    this.text += spaced && piece.startsWith(" ") ? piece.slice(1) : piece
  }
}

const fence = (text: string, char: string, least: number): string =>
  char.repeat(
    Math.max(least, Math.max(0, ...(text.match(new RegExp(`${char}+`, "g")) ?? []).map((run) => run.length)) + 1),
  )

const indent = (text: string, by: string): string =>
  text
    .split("\n")
    .map((line, index) => (index === 0 || line === "" ? line : by + line))
    .join("\n")

function rawText(nodes: readonly Node[]): string {
  return nodes
    .map((node) =>
      typeof node === "string"
        ? decode(node)
        : node.name === "br"
          ? "\n"
          : DROPPED.has(node.name)
            ? ""
            : rawText(node.children),
    )
    .join("")
}

class Converter {
  constructor(private readonly base: string) {}

  private url(value: string): string {
    try {
      return new URL(value.trim(), this.base).href
    } catch {
      return value.trim()
    }
  }

  inline(nodes: readonly Node[], trimStart = true): string {
    const run = new Run(trimStart)
    for (const node of nodes) this.addInline(run, node)
    return run.text
  }

  private addInline(run: Run, node: Node): void {
    if (typeof node === "string") {
      run.add(decode(node).replace(/\s+/g, " "))
      return
    }
    if (DROPPED.has(node.name)) return
    switch (node.name) {
      case "br":
        run.text = run.text.replace(/ +$/, "")
        run.text += "  \n"
        return
      case "img": {
        const src = node.attrs.get("src")?.trim()
        if (src) run.add(`![${oneLine(node.attrs.get("alt") ?? "")}](${this.url(src)})`)
        return
      }
      case "strong":
      case "b":
        run.add(this.emphasis(node, "**"))
        return
      case "em":
      case "i":
        run.add(this.emphasis(node, "*"))
        return
      case "code": {
        const code = oneLine(rawText(node.children))
        if (code === "") return
        const ticks = fence(code, "`", 1)
        run.add(code.startsWith("`") || code.endsWith("`") ? `${ticks} ${code} ${ticks}` : `${ticks}${code}${ticks}`)
        return
      }
      case "a": {
        const text = oneLine(this.inline(node.children))
        const href = node.attrs.get("href")?.trim()
        if (text === "") return
        run.add(href && !/^javascript:/i.test(href) ? `[${text}](${this.url(href)})` : text)
        return
      }
    }
    if (BLOCKS.has(node.name)) {
      run.add(" ")
      for (const child of node.children) this.addInline(run, child)
      run.add(" ")
      return
    }
    for (const child of node.children) this.addInline(run, child)
  }

  private emphasis(node: Element, mark: string): string {
    const text = this.inline(node.children, false)
    const core = text.trim()
    if (core === "") return text
    return `${text.slice(0, text.length - text.trimStart().length)}${mark}${core}${mark}${text.slice(text.trimEnd().length)}`
  }

  flow(nodes: readonly Node[]): string[] {
    const chunks: string[] = []
    let run = new Run()
    const flush = () => {
      const text = run.text.trim().replace(/\n{3,}/g, "\n\n")
      if (text !== "") chunks.push(text)
      run = new Run()
    }
    for (const node of nodes) {
      if (typeof node !== "string" && BLOCKS.has(node.name) && !DROPPED.has(node.name)) {
        flush()
        chunks.push(...this.block(node))
      } else {
        this.addInline(run, node)
      }
    }
    flush()
    return chunks
  }

  private block(node: Element): string[] {
    const name = node.name
    if (HEADINGS.has(name)) {
      const text = oneLine(this.inline(node.children))
      return text === "" ? [] : [`${"#".repeat(Number(name.slice(1)))} ${text}`]
    }
    switch (name) {
      case "hr":
        return ["---"]
      case "pre":
        return [this.pre(node)]
      case "blockquote": {
        const body = this.flow(node.children).join("\n\n")
        return body === ""
          ? []
          : [
              body
                .split("\n")
                .map((line) => (line === "" ? ">" : `> ${line}`))
                .join("\n"),
            ]
      }
      case "ul":
      case "ol":
        return this.list(node)
      case "table":
        return this.table(node)
    }
    return this.flow(node.children)
  }

  private pre(node: Element): string {
    const code = find(node, (element) => element.name === "code")
    const language = /(?:^|\s)language-(\S+)/.exec(code?.attrs.get("class") ?? "")?.[1] ?? ""
    const text = rawText(node.children).replace(/^\n/, "").replace(/\s+$/, "")
    const ticks = fence(text, "`", 3)
    return `${ticks}${language}\n${text}\n${ticks}`
  }

  private list(node: Element): string[] {
    const ordered = node.name === "ol"
    const start = Number.parseInt(node.attrs.get("start") ?? "1", 10)
    let number = Number.isNaN(start) ? 1 : start
    const items: string[] = []
    for (const child of node.children) {
      if (typeof child === "string" || child.name !== "li") continue
      const body = this.flow(child.children).join("\n")
      const marker = ordered ? `${number++}.` : "-"
      items.push(`${marker} ${indent(body, " ".repeat(marker.length + 1))}`.trimEnd())
    }
    return items.length ? [items.join("\n")] : []
  }

  private table(node: Element): string[] {
    const rows: string[][] = []
    const walk = (parent: Element) => {
      for (const child of parent.children) {
        if (typeof child === "string") continue
        if (child.name === "tr") {
          rows.push(
            child.children.flatMap((cell) =>
              typeof cell !== "string" && (cell.name === "td" || cell.name === "th")
                ? [oneLine(this.inline(cell.children)).replaceAll("|", "\\|")]
                : [],
            ),
          )
        } else if (child.name === "thead" || child.name === "tbody" || child.name === "tfoot") {
          walk(child)
        }
      }
    }
    walk(node)
    const width = Math.max(0, ...rows.map((row) => row.length))
    if (width === 0) return []
    const line = (row: string[]) => `| ${Array.from({ length: width }, (_, index) => row[index] ?? "").join(" | ")} |`
    const [header, ...body] = rows
    return [[line(header!), line(Array.from({ length: width }, () => "---")), ...body.map(line)].join("\n")]
  }
}

/** The Markdown of a page's `<main>`, else of the app root element, else of its `<body>`. */
export function htmlToMarkdown(html: string, { base, rootId }: MarkdownOptions): string {
  const tree = parse(html)
  const root =
    find(tree, (element) => element.name === "main") ??
    (rootId === undefined ? undefined : find(tree, (element) => element.attrs.get("id") === rootId)) ??
    find(tree, (element) => element.name === "body") ??
    tree
  const text = new Converter(base).flow(root.children).join("\n\n").trim()
  return text === "" ? "" : `${text}\n`
}
