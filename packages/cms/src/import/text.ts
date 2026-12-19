import type { MdElement, MdNode } from "hamur/markdown"
import { IMAGE_SCHEMES, NODES_MAX, safeUrl } from "../body.ts"
import { BLOCK, pastedBlocks } from "../paste.ts"
import { ElementNode, parseHtml, TextNode, type TreeNode } from "./html.ts"
import type { Tally } from "./tally.ts"

export interface Picture {
  src: string
  alt: string
}

/** What a text of the export names outside itself, and where what it loses is counted. */
export interface TextSource {
  /** The entry, as the report names it. */
  where: string
  /** The content of a block saved to be used again. */
  savedBlock(id: string): string | undefined
  /** The pictures of a gallery: those of `ids`, or those attached to the entry. */
  gallery(ids: string[] | undefined): Picture[]
  shortcodes: Tally
  blocks: Tally
  dropped: Tally
}

/** How deep saved blocks name others, and how many one text takes in, with how many characters. */
const SAVED_DEPTH = 4
const SAVED_MAX = 100
const SAVED_LENGTH = 8_388_608
const ATTRIBUTE_MAX = 500

/** The element around content of the classic editor, whose paragraphs are blank lines. */
const CLASSIC = "hamur-classic"
/** The attribute of a paragraph that stands for a block, which is no shortcode for all its brackets. */
const DRAWN = "data-hamur-block"
/** Blocks of WordPress that may be empty and then say nothing. */
const MAY_BE_EMPTY = new Set(
  "audio,button,buttons,code,column,columns,cover,embed,file,freeform,gallery,group,heading,html,image,list,list-item,media-text,missing,more,nextpage,paragraph,preformatted,pullquote,quote,separator,shortcode,spacer,table,verse,video".split(
    ",",
  ),
)
/** Attributes of a block that say how it looks. */
const LOOKS = new Set(["align", "className", "lock", "metadata", "style", "layout", "anchor", "mode", "name", "id"])

const escaped = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;")

/** The values of a block that are text, as a shortcode would write them. */
function blockAttributes(json: string): string {
  let values: unknown
  try {
    values = JSON.parse(json)
  } catch {
    return ""
  }
  if (typeof values !== "object" || values === null) return ""
  const { data, ...own } = values as Record<string, unknown>
  const all = { ...own, ...(typeof data === "object" ? data : {}) }
  return Object.entries(all)
    .filter(([name, value]) => !LOOKS.has(name) && !name.startsWith("_") && /^(?:string|number)$/.test(typeof value))
    .map(([name, value]) => ` ${name}="${String(value).slice(0, ATTRIBUTE_MAX)}"`)
    .join("")
}

/**
 * The HTML of a text without the comments that mark its blocks. A block the server of WordPress draws has no HTML in an export: it
 * becomes a paragraph that names it, and one saved to be used again its content, `undefined` when they hold more than `SAVED_LENGTH`. What is
 * outside every block is `CLASSIC`.
 */
function blockHtml(content: string, source: TextSource): string | undefined {
  let [saved, characters] = [0, 0]
  const read = (text: string, depth: number): string => {
    const parts: string[] = []
    const open: Array<{ name: string; json: string; isEmpty: boolean }> = []
    const add = (html: string) => {
      const block = open.at(-1)
      const isBlank = html.trim() === ""
      if (block && !isBlank) block.isEmpty = false
      const isClassic = !isBlank && (block === undefined || block.name === "freeform")
      parts.push(isClassic ? `<${CLASSIC}>${html}</${CLASSIC}>` : html)
    }
    const drawn = (name: string, json: string, isClosed: boolean) => {
      if (name === "block") {
        const ref = /"ref"\s*:\s*(\d+)/.exec(json)?.[1]
        const content = ref === undefined ? undefined : source.savedBlock(ref)
        if (content !== undefined && depth < SAVED_DEPTH && saved < SAVED_MAX) {
          saved++
          characters += content.length
          return void (characters <= SAVED_LENGTH && parts.push(read(content, depth + 1)))
        }
      }
      if (MAY_BE_EMPTY.has(name) && (isClosed || json === "")) return
      source.blocks.add(name, source.where)
      parts.push(`<p ${DRAWN}>${escaped(`[${name}${blockAttributes(json)}]`)}</p>`)
    }
    for (let at = 0; ;) {
      const start = text.indexOf("<!--", at)
      const end = start === -1 ? -1 : text.indexOf("-->", start + 4)
      add(text.slice(at, start === -1 ? undefined : start))
      if (end === -1) break
      at = end + 3
      const comment = text.slice(start + 4, end).trim()
      const name = /^\/?wp:([a-z][\w-]*(?:\/[a-z][\w-]*)?)(?=[\s/]|$)/i.exec(comment)?.[1]
      if (name === undefined) continue
      const block = name.replace(/^core\//, "")
      if (comment.startsWith("/")) {
        const closed = open.pop()
        if (closed?.isEmpty) drawn(closed.name, closed.json, true)
        const around = open.at(-1)
        if (around) around.isEmpty = false
        continue
      }
      const isWhole = comment.endsWith("/")
      const json = comment.slice("wp:".length + name.length, isWhole ? -1 : undefined).trim()
      if (!isWhole) open.push({ name: block, json, isEmpty: true })
      else {
        drawn(block, json, false)
        const around = open.at(-1)
        if (around) around.isEmpty = false
      }
    }
    return parts.join("")
  }
  if (!/<!--\s+wp:/.test(content)) return `<${CLASSIC}>${content}</${CLASSIC}>`
  const html = read(content, 0)
  return characters > SAVED_LENGTH ? undefined : html
}

const br = () => new ElementNode("br")
const isBlank = (node: TreeNode | undefined) => node instanceof TextNode && node.textContent.trim() === ""
const isTag = (node: TreeNode | undefined, ...tags: string[]) =>
  node instanceof ElementNode && tags.includes(node.tagName)
const isBlock = (node: TreeNode | undefined) => node instanceof ElementNode && node.matches(BLOCK)

const HOLDS_PARAGRAPHS = new Set(
  `${CLASSIC},article,aside,blockquote,center,details,div,figure,footer,form,header,main,section`
    .toUpperCase()
    .split(","),
)
const HOLDS_PARTS = new Set(["UL", "OL", "DL", "TABLE", "THEAD", "TBODY", "TFOOT", "TR"])

/** `nodes` with a line break for each newline of their texts, but beside a picture, a block or a line break. */
function withLineBreaks(nodes: readonly TreeNode[]): TreeNode[] {
  return nodes.flatMap((node, index): TreeNode[] => {
    if (!(node instanceof TextNode)) {
      if (!isTag(node, "PRE", "CODE")) asClassic(node as ElementNode)
      return [node]
    }
    if (!node.textContent.includes("\n")) return [node]
    const [before, after] = [nodes[index - 1], nodes[index + 1]]
    const stands = (other: TreeNode | undefined) =>
      other === undefined || isBlock(other) || isTag(other, "BR") || (isBlank(node) && isTag(other, "IMG"))
    const words = node.textContent.trim()
    if (words === "") return stands(before) || stands(after) ? [new TextNode(" ")] : [br()]
    const from = node.textContent.indexOf(words)
    /** The space between the words and `other`, where a newline is no line break of its own. */
    const space = (text: string, other: TreeNode | undefined) =>
      text.includes("\n") && stands(other) ? (other === undefined ? " " : "") : text
    const [start, end] = [node.textContent.slice(0, from), node.textContent.slice(from + words.length)]
    return `${space(start, before)}${words}${space(end, after)}`
      .split("\n")
      .flatMap((line, at) => [...(at ? [br()] : []), ...(line === "" ? [] : [new TextNode(line)])])
  })
}

/** Gives an element of the classic editor the paragraphs and the line breaks that its newlines stand for. */
function asClassic(element: ElementNode): void {
  const { tagName } = element
  if (tagName === "PRE" || tagName === "CODE") return
  if (HOLDS_PARTS.has(tagName)) {
    for (const child of element.children) asClassic(child)
    return
  }
  if (!HOLDS_PARAGRAPHS.has(tagName)) {
    element.childNodes = withLineBreaks(element.childNodes)
    return
  }
  const out: TreeNode[] = []
  let line: TreeNode[] = []
  const flush = () => {
    if (!line.every(isBlank)) out.push(new ElementNode("p", new Map(), withLineBreaks(line)))
    line = []
  }
  for (const child of element.childNodes) {
    if (child instanceof TextNode)
      for (const [index, part] of child.textContent.split(/\n[ \t]*\n/).entries()) {
        if (index) flush()
        if (part !== "") line.push(new TextNode(part))
      }
    else if (isBlock(child) || HOLDS_PARAGRAPHS.has(child.tagName)) {
      flush()
      asClassic(child)
      out.push(child)
    } else line.push(child)
  }
  flush()
  element.childNodes = out
}

const SHORTCODE =
  /\[(\[[^[\]]{0,2000}\])\]|\[(\/?)([a-z][\w-]{0,60})((?:\s(?:[^[\]"']|"[^"]{0,2000}"|'[^']{0,2000}'){0,2000})?)\/?\]/g
const SHORTCODE_ATTRIBUTE = /([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+))/g
/** The attributes of `[audio]` and `[video]` that name a file. */
const MEDIA_ATTRIBUTES = ["src", "mp4", "webm", "ogv", "m4v", "mp3", "m4a", "ogg", "wav"]
/** Elements dropped with all that is in them, by the name the report gives them. */
const DROPPED: Readonly<Record<string, string>> = {
  SCRIPT: "script",
  STYLE: "style sheet",
  NOSCRIPT: "noscript",
  TEMPLATE: "template",
  SVG: "svg",
  MATH: "math",
  INPUT: "form control",
  BUTTON: "form control",
  SELECT: "form control",
  TEXTAREA: "form control",
}
/** The address of the picture in full, which a picture that links to it loses nothing by. */
const IMAGE_FILE = /\.(?:jpe?g|png|gif|webp|avif)$/i
const FRAMES = ["IFRAME", "EMBED", "OBJECT"]

const linkTo = (url: string) => {
  const href = url.startsWith("//") ? `https:${url}` : url
  return new ElementNode("p", new Map(), [new ElementNode("a", new Map([["href", href]]), [new TextNode(href)])])
}
const isWeb = (url: string) => url !== "" && safeUrl(url, IMAGE_SCHEMES)

/** What a part of a table or a list holds; a browser shows anything else in it all the same. */
const HOLDS: Readonly<Record<string, readonly string[]>> = {
  TABLE: ["THEAD", "TBODY", "TFOOT", "TR", "COLGROUP", "COL"],
  THEAD: ["TR"],
  TBODY: ["TR"],
  TFOOT: ["TR"],
  TR: ["TD", "TH"],
}

/** Takes out of a table what is in none of its cells, its caption and stray text. */
function straysOf(element: ElementNode): TreeNode[] {
  const held = HOLDS[element.tagName]
  if (!held) return []
  const strays: TreeNode[] = []
  element.childNodes = element.childNodes.filter((node) => {
    if (isBlank(node)) return true
    if (!isTag(node, ...held)) {
      strays.push(new ElementNode("div", new Map(), [node]))
      return false
    }
    strays.push(...straysOf(node as ElementNode))
    return true
  })
  return strays
}

/** `nodes` with a newline for each `<br>`, which the text of a `<pre>` is read without. */
const withNewlines = (nodes: readonly TreeNode[]): TreeNode[] =>
  nodes.map((node) => {
    if (isTag(node, "BR")) return new TextNode("\n")
    if (node instanceof ElementNode) node.childNodes = withNewlines(node.childNodes)
    return node
  })

/**
 * Takes what a text must not carry out of the tree, with a count of each, and turns the shortcodes that have a counterpart into it. `false`
 * when its galleries show more pictures than a document has nodes.
 */
function clean(body: ElementNode, source: TextSource): boolean {
  let caption: "none" | "open" | "shown" = "none"
  let pictured = 0
  const drop = (name: string) => source.dropped.add(name, source.where)

  const shortcode = (name: string, attributes: ReadonlyMap<string, string>): TreeNode[] | undefined => {
    if (name === "caption" || name === "wp_caption") {
      caption = "open"
      const text = attributes.get("caption")
      return text === undefined ? [] : [new TextNode(text)]
    }
    if (name === "embed") return []
    if (name === "gallery") {
      const ids = attributes.get("ids") ?? attributes.get("include")
      if (pictured > NODES_MAX) return []
      const pictures = source.gallery(ids?.split(",").map((id) => id.trim()))
      pictured += pictures.length
      if (pictured > NODES_MAX) return []
      return pictures.length
        ? pictures.map(
            ({ src, alt }) =>
              new ElementNode("p", new Map(), [
                new ElementNode(
                  "img",
                  new Map([
                    ["src", src],
                    ["alt", alt],
                  ]),
                ),
              ]),
          )
        : undefined
    }
    if (name !== "audio" && name !== "video") return undefined
    const url = MEDIA_ATTRIBUTES.map((key) => attributes.get(key)).find((value) => value !== undefined && isWeb(value))
    return url === undefined ? undefined : [linkTo(url)]
  }

  const readText = (text: string): TreeNode[] => {
    const out: TreeNode[] = []
    const add = (value: string) => {
      if (value === "") return
      if (caption === "shown" && value.trim() !== "") {
        caption = "none"
        out.push(br())
      }
      out.push(new TextNode(value))
    }
    let at = 0
    for (const match of text.matchAll(SHORTCODE)) {
      const [whole, literal, slash, name, rest = ""] = match
      const given = rest.replace(/\/$/, "")
      add(text.slice(at, match.index))
      at = match.index + whole.length
      if (literal !== undefined) {
        add(literal)
        continue
      }
      const attributes = new Map(
        [...given.matchAll(SHORTCODE_ATTRIBUTE)].map(([, key, double, single, bare]): [string, string] => [
          key!.toLowerCase(),
          double ?? single ?? bare ?? "",
        ]),
      )
      if (slash !== "") {
        if (name === "caption" || name === "wp_caption") caption = "none"
        else if (!["embed", "audio", "video", "gallery"].includes(name!)) add(whole)
        continue
      }
      const isOne = attributes.size > 0 || (given.trim() === "" && name !== "sic")
      const nodes = isOne ? shortcode(name!, attributes) : undefined
      if (nodes) out.push(...nodes)
      else {
        if (isOne) source.shortcodes.add(name!, source.where)
        add(whole)
      }
    }
    add(text.slice(at))
    return out
  }

  const readElement = (element: ElementNode, inCode: boolean): TreeNode[] => {
    const tag = element.tagName
    for (const name of element.attributes.keys()) if (/^on./.test(name)) drop("event handler")
    const dropped = DROPPED[tag]
    if (dropped !== undefined) {
      drop(dropped)
      return []
    }
    if (FRAMES.includes(tag)) {
      const url = ["src", "data", "data-src"].map((name) => element.getAttribute(name) ?? "").find(isWeb)
      drop(url === undefined ? "frame" : "frame, with a link to it in its place")
      return url === undefined ? [] : [linkTo(url)]
    }
    if (tag === "VIDEO" || tag === "AUDIO") {
      const named = [element, ...element.children.filter((child) => child.tagName === "SOURCE")]
      const url = named.map((one) => one.getAttribute("src") ?? "").find(isWeb)
      return url === undefined ? [] : [linkTo(url)]
    }
    if (tag === "IMG") {
      if (caption === "open") caption = "shown"
      const src = element.getAttribute("src") ?? ""
      const lazy = element.getAttribute("data-src") ?? ""
      if (src !== "" && isWeb(src)) return [element]
      if (isWeb(lazy)) return [new ElementNode("img", new Map([...element.attributes, ["src", lazy]]))]
      drop("image without an address to load")
      return []
    }
    if (tag === "PRE") element.childNodes = withNewlines(element.childNodes)
    if (tag === "A" && !safeUrl(element.getAttribute("href") ?? "")) drop("unsafe link")
    if (tag === "A" && element.querySelector("img") && !IMAGE_FILE.test(element.getAttribute("href") ?? ""))
      drop("link around a picture")
    walk(element, inCode || tag === "PRE" || tag === "CODE" || element.attributes.has(DRAWN))
    if (tag === "UL" || tag === "OL")
      element.childNodes = element.childNodes.map((node) =>
        node instanceof TextNode && !isBlank(node) ? new ElementNode("li", new Map(), [node]) : node,
      )
    if (tag === "TABLE") return [...straysOf(element), element]
    return [element]
  }

  const walk = (parent: ElementNode, inCode: boolean): void => {
    parent.childNodes = parent.childNodes.flatMap((node) => {
      if (node instanceof ElementNode) return readElement(node, inCode)
      return inCode ? [node] : readText(node.textContent)
    })
  }
  walk(body, false)
  return pictured <= NODES_MAX
}

/** A paragraph that is an address alone is a link to it: how an export writes an embed. */
function linked(block: MdNode): MdNode {
  if (typeof block === "string" || block[0] !== "p" || block.length !== 3) return block
  const text = block[2]
  return typeof text === "string" && /^https?:\/\/\S+$/.test(text)
    ? (["p", {}, ["a", { href: text }, text]] satisfies MdElement)
    : block
}

/** How many nodes `node` holds, with each newline that `asClassic` makes a line break of. */
function sizeOf(node: TreeNode, isClassic = false): number {
  if (node instanceof TextNode) return isClassic ? node.textContent.split("\n").length : 1
  const { tagName } = node
  const reads = tagName === CLASSIC.toUpperCase() || (isClassic && tagName !== "PRE" && tagName !== "CODE")
  return node.childNodes.reduce((size, child) => size + sizeOf(child, reads), 1)
}

/** The content of an entry as the blocks of a document, or why it is none. */
export function textBlocks(content: string, source: TextSource): { blocks: MdNode[] } | { problem: string } {
  const html = blockHtml(content, source)
  if (html === undefined) return { problem: "its saved blocks hold more than 8 MB" }
  const { body, nodes } = parseHtml(html, NODES_MAX)
  const tooLong = { problem: `its text has more than ${NODES_MAX} nodes, which is what a document holds` }
  if (nodes > NODES_MAX) return tooLong
  if (!clean(body, source)) return { problem: `its galleries show more than ${NODES_MAX} pictures` }
  if (sizeOf(body) > NODES_MAX) return tooLong
  for (const child of body.querySelectorAll(CLASSIC)) asClassic(child)
  // The cells that fill up a table count too; a document with more than these is refused as a whole, so none is cut off.
  return { blocks: pastedBlocks(body, NODES_MAX * 4).map(linked) }
}
