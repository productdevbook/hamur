import type { HtmlElement, HtmlNode } from "../paste.ts"

/** How deep the elements of a text nest; a deeper one is read as what is in it. */
const DEPTH_MAX = 256
const LATIN_1 =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml"
const ENTITIES = new Map<string, string>([
  ...LATIN_1.split(" ").map((name, at): [string, string] => [name, String.fromCharCode(160 + at)]),
  ...Object.entries({
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    hellip: "…",
    mdash: "—",
    ndash: "–",
    lsquo: "‘",
    rsquo: "’",
    sbquo: "‚",
    ldquo: "“",
    rdquo: "”",
    bdquo: "„",
    lsaquo: "‹",
    rsaquo: "›",
    bull: "•",
    dagger: "†",
    Dagger: "‡",
    permil: "‰",
    prime: "′",
    Prime: "″",
    euro: "€",
    trade: "™",
    larr: "←",
    uarr: "↑",
    rarr: "→",
    darr: "↓",
    harr: "↔",
    minus: "−",
    ne: "≠",
    le: "≤",
    ge: "≥",
    infin: "∞",
    OElig: "Œ",
    oelig: "œ",
    Scaron: "Š",
    scaron: "š",
    Yuml: "Ÿ",
    fnof: "ƒ",
    circ: "ˆ",
    tilde: "˜",
    ensp: "\u2002",
    emsp: "\u2003",
    thinsp: "\u2009",
    zwnj: "\u200c",
    zwj: "\u200d",
    lrm: "\u200e",
    rlm: "\u200f",
    hearts: "♥",
    check: "✓",
  }),
])
/** What a browser reads for the references 128 to 159, which old editors wrote for Windows-1252. */
const WINDOWS = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ"

function characterOf(code: number): string {
  if (code >= 128 && code < 160) return WINDOWS[code - 128]!
  if (code < 32 && !/\s/.test(String.fromCharCode(code))) return ""
  return code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? "\ufffd" : String.fromCodePoint(code)
}

/** HTML text as it is read; a name it does not know stays as it is written. */
export const decoded = (text: string): string =>
  text.includes("&")
    ? text.replace(
        /&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z][a-z0-9]{1,30}));/gi,
        (whole, hex?: string, decimal?: string, name?: string) =>
          name === undefined
            ? characterOf(hex === undefined ? Number(decimal) : Number.parseInt(hex, 16))
            : (ENTITIES.get(name) ?? whole),
      )
    : text

const tagSets = new Map<string, ReadonlySet<string>>()
function tagsOf(selector: string): ReadonlySet<string> {
  let tags = tagSets.get(selector)
  if (!tags) tagSets.set(selector, (tags = new Set(selector.toUpperCase().split(","))))
  return tags
}

export class TextNode implements HtmlNode {
  readonly nodeType = 3
  constructor(readonly textContent: string) {}
}

export type TreeNode = TextNode | ElementNode

/** An element as `pastedBlocks` reads it; its children can be changed before it does. */
export class ElementNode implements HtmlElement {
  readonly nodeType = 1
  readonly tagName: string
  childNodes: TreeNode[] = []
  constructor(
    tag: string,
    readonly attributes: ReadonlyMap<string, string> = new Map(),
    children: readonly TreeNode[] = [],
  ) {
    this.tagName = tag.toUpperCase()
    this.childNodes.push(...children)
  }
  get children(): ElementNode[] {
    return this.childNodes.filter((node) => node instanceof ElementNode)
  }
  get textContent(): string {
    return this.childNodes.map((node) => node.textContent).join("")
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null
  }
  matches(selector: string): boolean {
    return tagsOf(selector).has(this.tagName)
  }
  querySelector(selector: string): ElementNode | null {
    for (const child of this.childNodes) {
      if (!(child instanceof ElementNode)) continue
      const found = child.matches(selector) ? child : child.querySelector(selector)
      if (found) return found
    }
    return null
  }
  /** The outermost elements `selector` matches. */
  querySelectorAll(selector: string): ElementNode[] {
    return this.children.flatMap((child) => (child.matches(selector) ? [child] : child.querySelectorAll(selector)))
  }
}

const VOID = tagsOf("area,base,br,col,embed,hr,img,input,link,meta,param,source,track,wbr")
/** Elements whose content is text up to their own end tag. */
const RAW = tagsOf("script,style,textarea,title,iframe,xmp,noembed,noframes")
/** Elements before which an open paragraph ends. */
const ENDS_P = tagsOf(
  "address,article,aside,blockquote,details,div,dl,fieldset,figcaption,figure,footer,form,h1,h2,h3,h4,h5,h6,header,hr,main,nav,ol,p,pre,section,table,ul",
)
/** Elements an end tag inside them never ends. */
const WALLS = tagsOf("td,th,caption,table")
const INLINE_MARKS = tagsOf("a,b,big,code,em,font,i,s,small,span,strike,strong,tt,u")
/** For an element that may leave its end tag out: those the start of it ends, and the elements they are looked for in. */
const ENDS: ReadonlyMap<string, readonly [ends: ReadonlySet<string>, within: ReadonlySet<string>]> = new Map(
  Object.entries({
    li: ["li", "ul,ol"],
    dt: ["dt,dd", "dl"],
    dd: ["dt,dd", "dl"],
    td: ["td,th", "tr,table"],
    th: ["td,th", "tr,table"],
    tr: ["tr", "table"],
    tbody: ["thead,tbody,tfoot,caption,colgroup", "table"],
    thead: ["thead,tbody,tfoot,caption,colgroup", "table"],
    tfoot: ["thead,tbody,tfoot,caption,colgroup", "table"],
    option: ["option", "select"],
  }).map(([tag, [ends, within]]) => [tag.toUpperCase(), [tagsOf(ends!), tagsOf(within!)] as const] as const),
)

const ATTRIBUTE = /[\s/]*([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/y

/** The attributes between `from` and `to`, the first of each name, and its names in small letters. */
function attributesOf(html: string, from: number, to: number): Map<string, string> {
  const attributes = new Map<string, string>()
  const text = html.slice(from, to)
  ATTRIBUTE.lastIndex = 0
  for (let match = ATTRIBUTE.exec(text); match; match = ATTRIBUTE.exec(text)) {
    const name = match[1]!.toLowerCase()
    if (!attributes.has(name)) attributes.set(name, decoded(match[2] ?? match[3] ?? match[4] ?? ""))
  }
  return attributes
}

function tagEnd(html: string, at: number): number {
  let quote = ""
  for (let index = at; index < html.length; index++) {
    const character = html[index]!
    if (quote !== "") {
      if (character === quote) quote = ""
    } else if ((character === '"' || character === "'") && /[=\s]/.test(html[index - 1]!)) quote = character
    else if (character === ">") return index
  }
  return -1
}

/**
 * The tree of the HTML of an entry, as near to a browser's as a text needs: end tags that may be left out are, one that ends nothing is
 * ignored, and the contents of scripts are text of theirs. It runs and loads nothing. `nodes` counts what is in it; it stops after `most`.
 */
export function parseHtml(html: string, most: number = Infinity): { body: ElementNode; nodes: number } {
  const body = new ElementNode("body")
  const open = [body]
  let nodes = 0
  /** Elements past `DEPTH_MAX` whose end tags are still to come. */
  let deeper = 0
  const add = (node: TreeNode) => {
    nodes++
    open.at(-1)!.childNodes.push(node)
  }
  const text = (value: string) => void (value !== "" && add(new TextNode(value)))
  const end = (ends: ReadonlySet<string>, within: ReadonlySet<string>) => {
    for (let index = open.length - 1; index > 0; index--) {
      const { tagName } = open[index]!
      if (ends.has(tagName)) return void (open.length = index)
      if (within.has(tagName)) return
    }
  }
  const close = (tag: string) => {
    if (deeper) return void deeper--
    const isInline = INLINE_MARKS.has(tag)
    for (let index = open.length - 1; index > 0; index--) {
      const { tagName } = open[index]!
      if (tagName === tag) return void (open.length = index)
      if (
        isInline ? ENDS_P.has(tagName) || WALLS.has(tagName) : WALLS.has(tagName) && !WALLS.has(tag) && !ENDS.has(tag)
      )
        return
    }
  }
  for (let at = 0; at < html.length && nodes <= most;) {
    const next = html.indexOf("<", at)
    if (next === -1) {
      text(decoded(html.slice(at)))
      break
    }
    const after = html[next + 1] ?? ""
    const isEnd = after === "/"
    if (!/[a-z!?/]/i.test(after) || (isEnd && !/[a-z]/i.test(html[next + 2] ?? ""))) {
      text(decoded(html.slice(at, next + 1)))
      at = next + 1
      continue
    }
    text(decoded(html.slice(at, next)))
    const isComment = html.startsWith("<!--", next)
    const last = isComment ? html.indexOf("-->", next + 4) : tagEnd(html, next + 1)
    if (last === -1) break
    at = last + (isComment ? 3 : 1)
    if (after === "!" || after === "?") continue
    const from = next + (isEnd ? 2 : 1)
    const name = /^[^\s/>]+/.exec(html.slice(from, Math.min(last, from + 64)))![0]
    const tag = name.toUpperCase()
    if (isEnd) {
      close(tag)
      continue
    }
    if (ENDS_P.has(tag)) end(tagsOf("p"), WALLS)
    const ends = ENDS.get(tag)
    if (ends) end(...ends)
    const element = new ElementNode(tag, attributesOf(html, from + name.length, last))
    if (VOID.has(tag)) add(element)
    else if (RAW.has(tag)) {
      const closing = new RegExp(`</${name.replace(/[^a-z0-9]/gi, "")}(?=[\\s/>])`, "gi")
      closing.lastIndex = at
      const found = closing.exec(html)
      const stop = found?.index ?? html.length
      if (stop > at) element.childNodes.push(new TextNode(html.slice(at, stop)))
      add(element)
      const closed = found ? html.indexOf(">", stop) : -1
      at = closed === -1 ? html.length : closed + 1
    } else if (open.length > DEPTH_MAX) deeper++
    else {
      add(element)
      open.push(element)
    }
  }
  return { body, nodes }
}

/** What an HTML text says on one line, such as a title or an excerpt. */
export function plainText(html: string): string {
  const read = (node: TreeNode): string => {
    if (node instanceof TextNode) return node.textContent
    if (RAW.has(node.tagName)) return ""
    const inside = node.childNodes.map(read).join("")
    return INLINE_MARKS.has(node.tagName) ? inside : ` ${inside} `
  }
  return read(parseHtml(html).body)
    .replace(/[\s\u00a0]+/g, " ")
    .trim()
}
