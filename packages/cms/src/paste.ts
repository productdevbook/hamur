import type { MdElement, MdNode } from "hamur/markdown"
import { IMAGE_SCHEMES, NODES_MAX, safeUrl } from "./body.ts"
import { marked, normalized, type Mark } from "./inline.ts"

/** How deep the lists and quotes of a paste nest; what is deeper is read as its text. */
const DEPTH_MAX = 12

/** A whole `style` element, or the tag of any other. */
const TAG = /(<style(?=[\s/>])(?:"[^"]*"|'[^']*'|[^"'>])*>[\s\S]*?<\/style\s*>)|<[a-z](?:"[^"]*"|'[^']*'|[^"'>])*>/gi
const ATTRIBUTE = /[\s/]([^\s"'>/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?/g

/**
 * Pasted `html` without its `style` elements and its `style` and `on*` attributes. `pastedBlocks` reads none of them, but a browser
 * checks them against the page's `Content-Security-Policy` as it parses, in a document that runs nothing too, and reports each one.
 */
export const withoutInline = (html: string): string =>
  html.replace(TAG, (tag, style?: string) =>
    style === undefined
      ? tag.replace(ATTRIBUTE, (text, name: string) => (/^(?:on|style$)/i.test(name) ? " " : text))
      : "",
  )

const MARK_OF: Readonly<Record<string, string>> = {
  B: "strong",
  STRONG: "strong",
  I: "em",
  EM: "em",
  S: "del",
  STRIKE: "del",
  DEL: "del",
  CODE: "code",
}
/** Elements whose text is no text of the page. */
const DROPPED = new Set([
  "SCRIPT",
  "STYLE",
  "TEMPLATE",
  "HEAD",
  "TITLE",
  "META",
  "LINK",
  "NOSCRIPT",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "SVG",
  "MATH",
  "TEXTAREA",
  "SELECT",
  "BUTTON",
  "INPUT",
])
/** The elements that stand on their own between paragraphs. */
export const BLOCK =
  "address,article,aside,blockquote,dd,div,dl,dt,fieldset,figcaption,figure,footer,form,h1,h2,h3,h4,h5,h6,header,hr,li,main,nav,ol,p,pre,section,table,ul"

/** What is read of a node: one of a browser's document, or of `parseHtml`. */
export interface HtmlNode {
  readonly nodeType: number
  readonly textContent: string | null
}

export interface HtmlElement extends HtmlNode {
  readonly tagName: string
  readonly children: Iterable<HtmlElement>
  readonly childNodes: Iterable<HtmlNode>
  getAttribute(name: string): string | null
  /** `selector` names tags alone, with commas between them. */
  querySelector(selector: string): unknown
  matches(selector: string): boolean
}

const elementsOf = (parent: HtmlElement, ...tags: string[]) =>
  [...parent.children].filter((child) => tags.includes(child.tagName))

/**
 * The blocks of pasted HTML: the elements a document has, each with the attributes named here and no other, and of every other element its
 * text. `body` belongs to a document of its own, in which no script runs and no image loads. What comes after `most` nodes is left out.
 */
export function pastedBlocks(body: HtmlElement, most: number = NODES_MAX): MdNode[] {
  let left = most

  /** The blocks of `nodes`; inline content between them is a paragraph. */
  const collect = (nodes: Iterable<HtmlNode>, depth: number): MdElement[] => {
    const blocks: MdElement[] = []
    let line: MdNode[] = []
    const add = (nodes: MdNode[]) => void line.push(...nodes)
    const flush = (tag = "p") => {
      const text = trimmed(line)
      line = []
      if (text.length) blocks.push([tag, {}, ...text])
    }
    const visit = (node: HtmlNode, marks: Mark[]): void => {
      if (left-- <= 0) return
      if (node.nodeType === 3) return add(marked((node.textContent ?? "").replace(/[\s\u00a0]+/g, " "), marks))
      if (node.nodeType !== 1) return
      const element = node as HtmlElement
      const tag = element.tagName.toUpperCase()
      if (DROPPED.has(tag)) return
      const inside = (next = marks) => {
        for (const child of element.childNodes) visit(child, next)
      }
      if (tag === "BR") return add([["br", {}]])
      if (tag === "IMG") {
        const src = element.getAttribute("src") ?? ""
        if (src === "" || !safeUrl(src, IMAGE_SCHEMES)) return
        return add([["img", { src, alt: element.getAttribute("alt") ?? "", ...titleOf(element) }]])
      }
      const mark = MARK_OF[tag]
      const href = tag === "A" ? element.getAttribute("href") : null
      if (mark !== undefined || href !== null) {
        const own: Mark | undefined =
          mark !== undefined
            ? { tag: mark, props: {} }
            : safeUrl(href!) && href !== ""
              ? { tag: "a", props: { href: href!, ...titleOf(element) } }
              : undefined
        // A browser wraps a whole copied page in <b>, which then marks nothing.
        if (!own || marks.some(({ tag }) => tag === own.tag || tag === "code") || element.querySelector(BLOCK))
          return inside()
        return inside(own.tag === "a" ? [own, ...marks] : [...marks, own])
      }
      if (!element.matches(BLOCK)) return inside()
      flush()
      if (depth >= DEPTH_MAX) {
        add([element.textContent!.replace(/[\s\u00a0]+/g, " ")])
        return flush()
      }
      if (/^H[1-6]$/.test(tag)) {
        inside()
        return flush(tag.toLowerCase())
      }
      if (tag === "HR") return void blocks.push(["hr", {}])
      if (tag === "PRE") {
        const code = element.textContent!.replace(/\n$/, "")
        return void blocks.push(["pre", {}, code === "" ? ["code", {}] : ["code", {}, `${code}\n`]])
      }
      if (tag === "BLOCKQUOTE") {
        const quoted = collect(element.childNodes, depth + 1)
        if (quoted.length) blocks.push(["blockquote", {}, ...quoted])
        return
      }
      if (tag === "UL" || tag === "OL") {
        const list = listOf(element, depth)
        if (list) blocks.push(list)
        return
      }
      if (tag === "TABLE") {
        for (const block of tableOf(element, depth)) blocks.push(block)
        return
      }
      inside()
      flush()
    }
    for (const node of nodes) visit(node, [])
    flush()
    return blocks
  }

  const listOf = (element: HtmlElement, depth: number): MdElement | undefined => {
    const items: MdElement[] = []
    for (const child of element.children) {
      if (left <= 0) break
      const blocks = collect(child.tagName === "LI" ? child.childNodes : [child], depth + 1)
      const paragraphs = blocks.filter(([tag]) => tag === "p")
      const content =
        paragraphs.length > 1
          ? blocks
          : blocks.flatMap((block) => (block[0] === "p" ? (block.slice(2) as MdNode[]) : [block]))
      const last = items.at(-1)
      // Word and old editors put a nested list beside the item it belongs to.
      if (child.tagName !== "LI" && last) last.push(...content)
      else if (content.length) items.push(["li", {}, ...content])
    }
    if (!items.length) return undefined
    const start = Number(element.getAttribute("start") ?? 1)
    return element.tagName === "OL"
      ? ["ol", { start: Number.isSafeInteger(start) && start >= 0 ? start : 1 }, ...items]
      : ["ul", {}, ...items]
  }

  /** The table, its rows as wide as the widest; a paragraph for each row when that is more nodes than a document holds. */
  const tableOf = (element: HtmlElement, depth: number): MdElement[] => {
    const rows = [element, ...elementsOf(element, "THEAD", "TBODY", "TFOOT")]
      .flatMap((part) => elementsOf(part, "TR"))
      .map((row) => elementsOf(row, "TH", "TD").map((cell) => inlineOf(collect(cell.childNodes, depth + 1))))
      .filter((row) => row.length)
    const columns = rows.reduce((most, row) => Math.max(most, row.length), 0)
    if (!columns) return []
    const size = (columns + 1) * rows.length
    if (size > left)
      return rows
        .map((row): MdElement => ["p", {}, ...trimmed(row.flatMap((cell) => [...cell, " "]))])
        .filter((row) => row.length > 2)
    left -= size
    const rowOf = (cells: MdNode[][], tag: string): MdElement => [
      "tr",
      {},
      ...Array.from({ length: columns }, (_, index): MdElement => [tag, {}, ...(cells[index] ?? [])]),
    ]
    const [head, ...rest] = rows
    return [
      [
        "table",
        {},
        ["thead", {}, rowOf(head!, "th")],
        ...(rest.length ? [["tbody", {}, ...rest.map((row) => rowOf(row, "td"))] as MdElement] : []),
      ],
    ]
  }

  return collect(body.childNodes, 0)
}

function titleOf(element: HtmlElement): { title?: string } {
  const title = element.getAttribute("title")
  return title ? { title } : {}
}

/** Inline nodes without the spaces and line breaks at their ends and without one space after another. */
function trimmed(nodes: readonly MdNode[]): MdNode[] {
  let open = true
  const spaced = (list: readonly MdNode[]): MdNode[] =>
    list.map((node): MdNode => {
      if (typeof node === "string") {
        const text = open ? node.replace(/^ /, "") : node
        if (text !== "") open = text.endsWith(" ")
        return text
      }
      if (node[0] === "br") {
        open = true
        return node
      }
      if (node[0] === "img") {
        open = false
        return node
      }
      return [node[0], node[1], ...spaced(node.slice(2) as MdNode[])]
    })
  const out = withoutEnd(normalized(spaced(nodes)))
  const start = out.findIndex((node) => typeof node === "string" || node[0] !== "br")
  return start === -1 ? [] : out.slice(start)
}

/** `nodes` without the spaces and line breaks they end in, inside their marks too. */
function withoutEnd(nodes: readonly MdNode[]): MdNode[] {
  for (let end = nodes.length; end > 0; end--) {
    const last = nodes[end - 1]!
    if (typeof last === "string") {
      const text = last.replace(/ +$/, "")
      if (text !== "") return [...nodes.slice(0, end - 1), text]
    } else if (last[0] === "img") return nodes.slice(0, end)
    else if (last[0] !== "br") {
      const inside = withoutEnd(last.slice(2) as MdNode[])
      if (inside.length) return [...nodes.slice(0, end - 1), [last[0], last[1], ...inside]]
    }
  }
  return []
}

/** The text of blocks on one line, for a place that holds no block: a table cell, a heading. */
export function inlineOf(blocks: readonly MdNode[]): MdNode[] {
  const INLINE = new Set(["a", "strong", "em", "del", "code", "img"])
  const read = (nodes: readonly MdNode[]): MdNode[] =>
    nodes.flatMap((node): MdNode[] => {
      if (typeof node === "string") return [node]
      if (node[0] === "br") return [" "]
      if (INLINE.has(node[0])) return [node]
      return [...read(node.slice(2) as MdNode[]), " "]
    })
  return trimmed(read(blocks))
}

/** The paragraphs of pasted plain text: an empty line ends one, any other line break stays in it. */
export function pastedText(text: string): MdNode[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((part) => part.replace(/^\n+|\n+$/g, ""))
    .filter((part) => part.trim() !== "")
    .map((part): MdElement => [
      "p",
      {},
      ...part
        .split("\n")
        .flatMap((line, index): MdNode[] => [
          ...(index ? [["br", {}] as MdElement] : []),
          ...(line === "" ? [] : [line]),
        ]),
    ])
}
