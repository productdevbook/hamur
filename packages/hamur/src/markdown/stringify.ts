import { childrenOf, textOf, type MdElement, type MdNode, type MdProps, type MdRoot } from "./ast.ts"
import { stringifyYaml } from "./yaml.ts"

const INLINE = new Set(["em", "strong", "del", "a", "img", "code", "br", "span"])
const KNOWN = new Set([
  ...INLINE,
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "ul",
  "ol",
  "li",
  "pre",
  "hr",
  "html",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "template",
])
const NOT_NODES = new Set(["root", "u", "math"])
const COMPONENT = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const ATTRIBUTE_KEY = /^[A-Za-z_][\w-]*$/
const ENTITY = /^&(?:#\d{1,7}|#[xX][\da-fA-F]{1,6}|[A-Za-z][A-Za-z\d]{1,31});/
const ENTITY_AHEAD = /&(?=(?:#\d{1,7}|#[xX][\da-fA-F]{1,6}|[A-Za-z][A-Za-z\d]{1,31});)/g
const ABSOLUTE_URI = /^[a-z][a-z0-9+.-]{1,31}:[^\s<>]*$/i
const PLAIN_URL =
  /^(?:https?:\/\/|www\.)[a-z\d-]+(?:\.[a-z\d-]+)+(?:\/[a-z\d./-]*)?(?:\?[a-z\d=./-]*)?(?:#[a-z\d.-]*)?(?<=[a-z\d/])$/i
const EMAIL = /^[^\s@/:<>]+@[^\s@/:<>]+\.[^\s@/:<>]+$/
const WORD = /[\p{L}\p{N}]/u
const FIRST_WORD = /^[\p{L}\p{N}]/u
/** The elements whose content has a mark or a bracket on both sides. */
const INLINE_PARENTS = new Set(["em", "strong", "del", "a", "span"])
const LINE_SYNTAX = /^(?:#|>|[-+](?:\s|$)|-+\s*$|=+\s*$|::|\{%)/
const LIST_NUMBER = /^(\d{1,9})([.)])(?=\s|$)/

// A table cell escapes every pipe once, after its inline source is built; elsewhere the text escapes its own.
let inCell = false
// A URL in a link's text is no link of its own, so it needs no escape there.
let inLink = false

interface Context {
  /** The colons a component of this level opens with, less two. */
  depth: number
  /** In a list item or a quote: a component is inline, and so is an `html` node that ends without a newline. */
  inner: boolean
  separator: string
  /** Inside a list item a rule is `***`: `- ---` is itself a rule. */
  item: boolean
  /** The first block after a component's opening line, or of a document without frontmatter, is not `---`: that opens YAML there. */
  afterOpen: boolean
}

/**
 * The Markdown of an AST: what `parseMarkdown` reads back to the same AST, with `options.frontmatter` as a YAML block first. Markdown has
 * no syntax for `u` and `math`: they throw, or with `unwritten: "text"` are written as the children of a `u` and the source of a `math`.
 */
export function stringifyMarkdown(
  ast: MdRoot,
  options: { frontmatter?: Record<string, unknown>; unwritten?: "text" } = {},
): string {
  const asText = options.unwritten === "text"
  check(childrenOf(ast), "", asText)
  const children = asText ? written(childrenOf(ast)) : childrenOf(ast)
  const yaml = options.frontmatter ? stringifyYaml(options.frontmatter) : ""
  const body = blocks(children, { depth: 0, inner: false, separator: "\n\n", item: false, afterOpen: yaml === "" })
  const head = yaml === "" ? "" : `---\n${yaml}---\n`
  return head + (head !== "" && body !== "" ? "\n" : "") + (body === "" ? "" : `${body}\n`)
}

/** `nodes` with each `u` as its children and each `math` as its source, one string with the text beside it. */
function written(nodes: MdNode[]): MdNode[] {
  const out: MdNode[] = []
  const add = (node: MdNode): void => {
    const last = out.at(-1)
    if (typeof node === "string" && typeof last === "string") out[out.length - 1] = last + node
    else out.push(node)
  }
  for (const node of nodes) {
    if (typeof node === "string") add(node)
    else if (node[0] === "u") written(childrenOf(node)).forEach(add)
    else if (node[0] === "math") add(textOf(node))
    else add([node[0], node[1], ...written(childrenOf(node))])
  }
  return out
}

function check(nodes: MdNode[], path: string, asText: boolean): void {
  nodes.forEach((node, index) => {
    if (typeof node === "string") return
    const at = `${path}children[${index}]`
    const tag: unknown = Array.isArray(node) ? node[0] : undefined
    const isText = asText && (tag === "u" || tag === "math")
    if (typeof tag !== "string" || (NOT_NODES.has(tag) && !isText) || !(KNOWN.has(tag) || COMPONENT.test(tag))) {
      const type = typeof tag === "string" ? tag : node === null ? "null" : Array.isArray(node) ? "array" : typeof node
      throw new Error(`stringifyMarkdown: unknown node type ${JSON.stringify(type)} at ${at}`)
    }
    check(childrenOf(node), `${at}.`, asText)
  })
}

const htmlText = (node: MdElement): string => childrenOf(node).map(textOf).join("")

function isInline(node: MdNode, inner: boolean): boolean {
  if (typeof node === "string" || INLINE.has(node[0])) return true
  if (node[0] === "html") return inner && !htmlText(node).endsWith("\n")
  return inner && !KNOWN.has(node[0])
}

function blocks(nodes: MdNode[], context: Context): string {
  const out: string[] = []
  let run: MdNode[] = []
  let list: { tag: string; turn: number } | undefined
  const push = (text: string): void => {
    if (text !== "") out.push(text)
  }
  const flush = (): void => {
    if (run.length > 0) push(inline(run, true, "p"))
    run = []
  }
  for (const node of nodes) {
    if (isInline(node, context.inner)) {
      run.push(node)
      list = undefined
      continue
    }
    flush()
    const element = node as MdElement
    const tag = element[0]
    const previous = list
    list = undefined
    if (tag === "ul" || tag === "ol") {
      list = { tag, turn: previous?.tag === tag ? previous.turn + 1 : 0 }
      push(listBlock(element, list.turn, context.depth))
    } else if (tag === "p") {
      push(inline(childrenOf(element), true, "p"))
    } else if (/^h[1-6]$/.test(tag)) {
      push(heading(element))
    } else if (tag === "blockquote") {
      const quoted = blocks(childrenOf(element), {
        ...context,
        inner: true,
        separator: "\n\n",
        item: false,
        afterOpen: false,
      })
      push(quoted === "" ? ">" : prefix(quoted, "> ", ">", "> "))
    } else if (tag === "pre") {
      push(fence(element))
    } else if (tag === "hr") {
      push(context.item || (context.afterOpen && out.length === 0) ? "***" : "---")
    } else if (tag === "table") {
      push(table(element))
    } else if (tag === "html") {
      push(htmlText(element).replace(/\n+$/, ""))
    } else if (KNOWN.has(tag)) {
      push(blocks(childrenOf(element), context))
    } else {
      push(component(element, context.depth))
    }
  }
  flush()
  return out.join(context.separator)
}

function prefix(text: string, first: string, blank: string, rest: string): string {
  return text
    .split("\n")
    .map((line, index) =>
      line === "" ? (index === 0 ? first.trimEnd() : blank) : `${index === 0 ? first : rest}${line}`,
    )
    .join("\n")
}

function listBlock(node: MdElement, turn: number, depth: number): string {
  const ordered = node[0] === "ol"
  const start = typeof node[1].start === "number" ? node[1].start : 1
  const items = childrenOf(node).map((item): MdElement =>
    typeof item !== "string" && item[0] === "li" ? item : ["li", {}, item],
  )
  const loose = items.some((item) => childrenOf(item).some((child) => typeof child !== "string" && child[0] === "p"))
  const separator = loose ? "\n\n" : "\n"
  return items
    .map((item, index) => {
      const marker = ordered ? `${start + index}${turn % 2 === 0 ? "." : ")"}` : turn % 2 === 0 ? "-" : "*"
      let content = blocks(childrenOf(item), { depth, inner: true, separator, item: true, afterOpen: false })
      if (typeof item[1].checked === "boolean")
        content = `[${item[1].checked ? "x" : " "}]${content === "" ? "" : ` ${content}`}`
      return content === "" ? marker : prefix(content, `${marker} `, "", " ".repeat(marker.length + 1))
    })
    .join(separator)
}

function heading(node: MdElement): string {
  const text = inline(childrenOf(node), false, node[0]).replace(/(^|\s)(#+)$/, "$1\\$2")
  return `${"#".repeat(Number(node[0][1]))}${text === "" ? "" : ` ${text}`}`
}

function fence(node: MdElement): string {
  const code = textOf(node)
  const info = [typeof node[1].language === "string" ? node[1].language : "", fenceMeta(node[1])]
    .filter(Boolean)
    .join(" ")
  const char = info.includes("`") ? "~" : "`"
  const longest = Math.max(0, ...(code.match(char === "~" ? /~+/g : /`+/g) ?? []).map((run) => run.length))
  const mark = char.repeat(Math.max(3, longest + 1))
  const text = code.endsWith("\n") ? code.slice(0, -1) : code
  return code === "" ? `${mark}${info}\n${mark}` : `${mark}${info}\n${text}\n${mark}`
}

function fenceMeta(props: MdProps): string {
  if (typeof props.meta === "string") return props.meta
  const parts: string[] = []
  if (typeof props.filename === "string") parts.push(`[${props.filename}]`)
  const lines = Array.isArray(props.highlights)
    ? props.highlights.filter((line): line is number => typeof line === "number")
    : []
  if (lines.length > 0) {
    const ranges: string[] = []
    for (let index = 0; index < lines.length;) {
      let end = index
      while (lines[end + 1] === lines[end]! + 1) end++
      ranges.push(end === index ? String(lines[index]) : `${lines[index]}-${lines[end]}`)
      index = end + 1
    }
    parts.push(`{${ranges.join(",")}}`)
  }
  return parts.join(" ")
}

function table(node: MdElement): string {
  const elements = (parent: MdElement, tag: string): MdElement[] =>
    childrenOf(parent).filter((child): child is MdElement => typeof child !== "string" && child[0] === tag)
  const [head, ...body] = childrenOf(node)
    .filter((section): section is MdElement => typeof section !== "string")
    .flatMap((section) => (section[0] === "thead" || section[0] === "tbody" ? elements(section, "tr") : []))
  const cells = (row: MdElement): MdElement[] =>
    childrenOf(row).filter((cell): cell is MdElement => typeof cell !== "string")
  const cell = (node: MdElement): string => {
    inCell = true
    try {
      return inline(childrenOf(node), false, node[0]).replaceAll("|", "\\|").replaceAll("\n", " ")
    } finally {
      inCell = false
    }
  }
  const text = (row: MdElement): string => `| ${cells(row).map(cell).join(" | ")} |`
  if (head === undefined) return ""
  const rule = cells(head).map((cell) => {
    const align = cell[1].align
    return align === "left" ? ":---" : align === "center" ? ":---:" : align === "right" ? "---:" : "---"
  })
  return [text(head), `| ${rule.join(" | ")} |`, ...body.map(text)].join("\n")
}

function component(node: MdElement, depth: number): string {
  const colons = ":".repeat(2 + depth)
  const open = `${colons}${node[0]}${attributes(node[0], node[1])}`
  const children = childrenOf(node)
  if (children.length === 0) return open
  const segments: Array<{ name: string | undefined; nodes: MdNode[] }> = []
  for (const child of children) {
    const slot = typeof child !== "string" && child[0] === "template"
    const name = slot ? (typeof child[1].slot === "string" ? child[1].slot : "default") : undefined
    const last = segments.at(-1)
    if (slot) segments.push({ name, nodes: childrenOf(child) })
    else if (last) last.nodes.push(child)
    else segments.push({ name: undefined, nodes: [child] })
  }
  const pieces = segments.map(({ name, nodes }, index) => {
    const body = blocks(nodes, {
      depth: depth + 1,
      inner: false,
      separator: "\n\n",
      item: false,
      afterOpen: index === 0 && name === undefined,
    })
    return name === undefined ? body : body === "" ? `#${name}` : `#${name}\n${body}`
  })
  return `${open}\n${pieces.filter((piece) => piece !== "").join("\n\n")}\n${colons}`
}

function attributes(name: string, props: MdProps): string {
  const parts: string[] = []
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined) continue
    if (!ATTRIBUTE_KEY.test(key) || key === "__proto__")
      throw new Error(
        `stringifyMarkdown: prop ${JSON.stringify(key)} of ${JSON.stringify(name)} cannot be written as an attribute`,
      )
    if (value === true) {
      parts.push(key)
    } else if (typeof value === "string" && !value.includes('"') && !value.includes("\n")) {
      parts.push(`${key}="${value}"`)
    } else {
      const json = JSON.stringify(value)
      parts.push(json.includes('"') ? `:${key}='${json.replaceAll("'", "\\u0027")}'` : `:${key}="${json}"`)
    }
  }
  return parts.length === 0 ? "" : `{${parts.join(" ")}}`
}

/** The emphasis around inline nodes: the character of its mark, and whether a letter or a digit touches it outside. */
interface Around {
  mark: "*" | "_" | "~"
  before: boolean
  after: boolean
}

function inline(nodes: MdNode[], lineStart: boolean, parent: string, around?: Around): string {
  if (parent === "a" || parent === "span" || !KNOWN.has(parent)) {
    const outer = inLink
    inLink = parent === "a"
    try {
      return inlineNodes(nodes, lineStart, parent, around)
    } finally {
      inLink = outer
    }
  }
  return inlineNodes(nodes, lineStart, parent, around)
}

function inlineNodes(nodes: MdNode[], lineStart: boolean, parent: string, around?: Around): string {
  let out = ""
  nodes.forEach((node, index) => {
    const start = out === "" ? lineStart : out.endsWith("\n")
    if (typeof node === "string") {
      const first =
        isMarked(nodes[index - 1]) && touchesMark(nodes[index - 1]!, out) ? FIRST_WORD.exec(node)?.[0] : undefined
      out +=
        first === undefined
          ? escapeText(node, start)
          : `&#${first.codePointAt(0)};${escapeText(node.slice(first.length), false)}`
      return
    }
    const children = childrenOf(node)
    const props = node[1]
    const touched = { before: isWord(nodes[index - 1], "end"), after: isWord(nodes[index + 1], "start") }
    switch (node[0]) {
      case "em": {
        const mark = emMark(nodes, index, out, touched, around)
        out = beforeMark(out, `${mark}${inline(children, false, "em", { mark, ...touched })}${mark}`)
        return
      }
      case "strong": {
        // The second of two that touch is written with * when a letter follows it, so the first one is not.
        const isBeforeStar = isEmphasis(nodes[index + 1]) && isWord(nodes[index + 2], "start")
        const canUnderline = !touched.before && !touched.after
        const mark = canUnderline && (isBeforeStar || out.endsWith("*")) ? "_" : "*"
        out = beforeMark(out, `${mark}${mark}${inline(children, false, "strong", { mark, ...touched })}${mark}${mark}`)
        return
      }
      case "del":
        out = beforeMark(out, `~~${inline(children, false, "del", { mark: "~", ...touched })}~~`)
        return
      case "code":
        out += codeSpan(children.map(textOf).join(""))
        return
      case "br":
        out += "\\\n"
        return
      case "a":
        out = beforeBracket(
          out,
          link(
            node,
            (nodes.length === 1 && around !== undefined && (around.before || around.after)) ||
              (/^www\./i.test(textOf(node)) && isApart(nodes, index, out, parent)),
          ),
        )
        return
      case "img":
        out += `![${escapeText(String(props.alt ?? ""), false)}](${destination(String(props.src ?? ""))}${title(props.title)})`
        return
      case "span":
        // No span opens after a `!`, escaped or not.
        out = `${out.replace(/!$/, "&#33;")}[${inline(children, false, "span")}]${attributes("span", props) || "{}"}`
        return
      case "html":
        out += htmlText(node)
        return
    }
    if (!KNOWN.has(node[0])) {
      const label = children.length === 0 ? "" : `[${inline(children, false, node[0])}]`
      const next = nodes[index + 1]
      let attrs = attributes(node[0], props)
      if (attrs === "" && (label === "" || (typeof next === "string" && next.startsWith("{")))) attrs = "{}"
      out += `:${node[0]}${label}${attrs}`
      return
    }
    out += inline(children, start, node[0])
  })
  return out
}

const isMarked = (node: MdNode | undefined): boolean =>
  isEmphasis(node) || (typeof node === "object" && node[0] === "del")

/** Whether a letter after the mark that ends `out` would be read into the URL before the mark, or make the mark text: one after punctuation closes nothing before a letter. */
const touchesMark = (node: MdNode, out: string): boolean => {
  const last = childrenOf(node as MdElement).at(-1)
  return (
    (/[^\p{L}\p{N}\s*_~][*_~]+$/u.test(out) && (typeof last === "string" || !isWord(last, "end"))) ||
    PLAIN_URL.test(textOf(node))
  )
}

/** `text`, an emphasis, after `out`; a letter before a mark that punctuation follows would make the mark text. */
const beforeMark = (out: string, text: string): string =>
  (/^[*_~]+[^\p{L}\p{N}\s*_~:]/u.test(text)
    ? out.replace(/[\p{L}\p{N}]$/u, (letter) => `&#${letter.codePointAt(0)};`)
    : out) + text

const isEm = (node: MdNode | undefined): boolean => typeof node === "object" && node[0] === "em"

const isEmphasis = (node: MdNode | undefined): boolean =>
  typeof node === "object" && (isEm(node) || node[0] === "strong")

/** Whether `node` starts or ends with what Markdown reads as a letter beside a mark: one, a digit, or a component or span. */
const isWord = (node: MdNode | undefined, side: "start" | "end"): boolean =>
  typeof node === "string"
    ? (side === "start" ? /^[\p{L}\p{N}]/u : /[\p{L}\p{N}_]$/u).test(node)
    : node !== undefined && (node[0] === "span" || !KNOWN.has(node[0]))

/** The mark of the `em` at `index`: `*`, or `_` where a `*` beside it would be read with it and no letter makes `_` text. */
function emMark(
  nodes: MdNode[],
  index: number,
  out: string,
  touched: Pick<Around, "before" | "after">,
  around: Around | undefined,
): "*" | "_" {
  if (touched.before || touched.after) return "*"
  const [isFirst, isLast] = [index === 0, index === nodes.length - 1]
  if (around && around.mark !== "~" && (isFirst || isLast))
    return around.mark === "_" || (isFirst && around.before) || (isLast && around.after) ? "*" : "_"
  const children = childrenOf(nodes[index] as MdElement)
  const isStarInside =
    (isEm(children[0]) && isWord(children[1], "start")) || (isEm(children.at(-1)) && isWord(children.at(-2), "end"))
  return out.endsWith("*") || isEmphasis(nodes[index + 1]) || isStarInside ? "_" : "*"
}

/** `text` after `out`, whose last `!` would make an image of a `[`. */
const beforeBracket = (out: string, text: string): string =>
  (out.endsWith("!") && text.startsWith("[") ? `${out.slice(0, -1)}\\!` : out) + text

/** Whether a URL at `index` ends where its text does and no mark, letter or bracket but a round one touches it. */
function isApart(nodes: MdNode[], index: number, out: string, parent: string): boolean {
  const isBlock = !INLINE_PARENTS.has(parent) && KNOWN.has(parent)
  const next = nodes[index + 1]
  if (!(out === "" ? isBlock : /[\s(]$/.test(out))) return false
  if (next === undefined) return isBlock
  if (typeof next !== "string") return false
  return /^[.,;:!?)]*\s/.test(next) || (isBlock && index + 2 === nodes.length && /^[.,;:!?)]+$/.test(next))
}

/** A link as Markdown; `bare` for a URL that is read as a link as it stands, or whose emphasis touches a letter, so that a `<` or a `[` inside would make the mark text. */
function link(node: MdElement, bare: boolean): string {
  const href = typeof node[1].href === "string" ? node[1].href : ""
  const children = childrenOf(node)
  const text = children.length === 1 ? children[0] : undefined
  if (typeof text === "string" && node[1].title === undefined) {
    if (bare && PLAIN_URL.test(text) && href === (/^www/i.test(text) ? `http://${text}` : text)) return text
    if (text === href && ABSOLUTE_URI.test(href)) return `<${href}>`
    if (href === `mailto:${text}` && EMAIL.test(text) && !text.slice(text.indexOf("@")).includes("_"))
      return `<${text}>`
  }
  return `[${inline(children, false, "a")}](${destination(href)}${title(node[1].title)})`
}

function destination(href: string): string {
  const escaped = href.replaceAll("\\", "\\\\").replace(ENTITY_AHEAD, "\\&")
  return /[\s()<>\u0000-\u001f]/.test(href) ? `<${escaped.replace(/[<>]/g, "\\$&")}>` : escaped
}

function title(value: unknown): string {
  if (typeof value !== "string") return ""
  return ` "${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"').replace(ENTITY_AHEAD, "\\&")}"`
}

function codeSpan(text: string): string {
  const runs = new Set((text.match(/`+/g) ?? []).map((run) => run.length))
  let length = 1
  while (runs.has(length)) length++
  const tick = "`".repeat(length)
  const pad =
    text.startsWith("`") || text.endsWith("`") || (text.startsWith(" ") && text.endsWith(" ") && text.trim() !== "")
      ? " "
      : ""
  return `${tick}${pad}${text}${pad}${tick}`
}

/** Text as source that reads back as that text: the characters that start syntax get a backslash or a character reference. */
function escapeText(text: string, lineStart: boolean): string {
  let out = ""
  for (let index = 0; index < text.length; index++) {
    const char = text[index]!
    if (index === 0 ? lineStart : text[index - 1] === "\n") {
      if (char === " " || char === "\t") {
        out += `&#${char.charCodeAt(0)};`
        continue
      }
      const end = text.indexOf("\n", index)
      const line = text.slice(index, end === -1 ? undefined : end)
      const number = LIST_NUMBER.exec(line)
      if (number) {
        out += `${number[1]}\\${number[2]}`
        index += number[0].length - 1
        continue
      }
      if (LINE_SYNTAX.test(line)) {
        out += `\\${char}`
        continue
      }
    }
    const before = text[index - 1]
    const after = text[index + 1]
    switch (char) {
      case "\\":
      case "*":
      case "`":
      case "[":
      case "]":
      case "<":
      case "~":
        out += `\\${char}`
        break
      case "|":
        out += inCell ? char : "\\|"
        break
      case "_":
        out += before !== undefined && after !== undefined && WORD.test(before) && WORD.test(after) ? char : "\\_"
        break
      case "&":
        out += ENTITY.test(text.slice(index, index + 40)) ? "\\&" : char
        break
      case ":":
        if (text.startsWith("://", index)) out += inLink ? char : "&#58;"
        else if ((before === undefined || !/[\p{L}\p{N}:]/u.test(before)) && /[A-Za-z]/.test(after ?? "")) out += "\\:"
        else out += char
        break
      case ".":
        out += text.slice(Math.max(0, index - 3), index).toLowerCase() === "www" && !inLink ? "&#46;" : char
        break
      case "@":
        out += before !== undefined && after !== undefined && /\w/.test(before) && /\w/.test(after) ? "&#64;" : char
        break
      case "{":
        out += after === "{" ? "\\{" : char
        break
      default:
        out += char
    }
  }
  return out
}
