import type { CommentNode } from "../comments.ts"

/** The body of a comment as it is stored, a document of the few nodes `CommentNode` has. */
export type CommentBody = ["root", Record<string, never>, ...CommentNode[]]

/** How deep emphasis goes; what is deeper stays as it was written. */
const DEPTH_MAX = 4
const URL_MAX = 2000
const REL = "nofollow ugc"

/** What nobody sees: the controls, the characters that turn the direction of the text after them, and those that take no room. */
const UNSEEN = /[\p{Cc}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\ufff9-\ufffb]/gu
/** The unseen ones a text needs, to join letters of some scripts and the parts of an emoji. */
const JOINER = /[\p{Join_Control}\p{Variation_Selector}]/u
const JOINERS = /([\p{Join_Control}\p{Variation_Selector}]{2})[\p{Join_Control}\p{Variation_Selector}]+/gu
const SEEN = /[^\s\p{C}\p{Default_Ignorable_Code_Point}]/u
/** More marks on one letter than a language has, which draw over the lines around it. */
const STACKED = /(\p{M}{4})\p{M}+/gu

const clean = (text: string) =>
  text
    .replace(UNSEEN, (char) => (char === "\n" || JOINER.test(char) ? char : char === "\t" ? " " : ""))
    .replace(JOINERS, "$1")
    .replace(STACKED, "$1")

/** A name as one line without what nobody sees, so two that look the same are the same; `undefined` without a letter or a digit. */
export function commentName(value: string): string | undefined {
  const name = value
    .replace(/\s+/g, " ")
    .replace(UNSEEN, "")
    .replace(/ +/g, " ")
    .replace(STACKED, "$1")
    .normalize("NFC")
    .trim()
  return /[\p{L}\p{N}]/u.test(name) ? name : undefined
}

/** The address of a link: http or https, without a user name, which makes one host look like another. */
function hrefOf(text: unknown): string | undefined {
  if (typeof text !== "string" || text.length > URL_MAX) return undefined
  const url = URL.parse(text)
  return url && /^https?:$/.test(url.protocol) && url.username === "" && url.password === "" ? url.href : undefined
}

const link = (href: string, label: CommentNode[]): CommentNode => ["a", { href, rel: REL }, ...label]

const LABELLED = /\[([^[\]\n]{1,300})\]\((https?:\/\/[^\s()<>"]{1,2000})\)/iy
const BARE = /https?:\/\/[^\s<>"]{1,2000}/iy
const ADDRESS = /:\/\/|[\p{L}\p{N}]\p{M}*[.\u3002][\p{L}\p{N}]/u

const shownText = (nodes: readonly CommentNode[]): string =>
  nodes.map((node) => (typeof node === "string" ? node : shownText(node.slice(2) as CommentNode[]))).join("")

/** Whether a link may not show `label`: nobody sees it, or it reads as an address, which could name another than the link opens. */
function misleads(label: readonly CommentNode[]): boolean {
  const text = shownText(label).replace(UNSEEN, "").normalize("NFKC")
  return !SEEN.test(text) || ADDRESS.test(text)
}

/** `url` without the punctuation of the sentence around it. */
function addressIn(url: string): string {
  const ends = `.,;:!?*'"${url.includes("(") ? "" : ")"}`
  let end = url.length
  while (end > 0 && ends.includes(url[end - 1]!)) end--
  return url.slice(0, end)
}

type Mark = "*" | "**"

/** Whether a backslash that is no escaped one itself stands before `at`. */
function isEscaped(text: string, at: number): boolean {
  let from = at
  while (text[from - 1] === "\\") from--
  return (at - from) % 2 === 1
}

/** Where `mark` closes what opened before `start`, or -1. */
function closingAt(text: string, mark: Mark, start: number): number {
  for (let at = text.indexOf(mark, start + 1); at !== -1; at = text.indexOf(mark, at + 1)) {
    if (isEscaped(text, at)) continue
    if (mark === "*" && text[at + 1] === "*") {
      at++
      continue
    }
    const end = mark === "**" && text[at + 2] === "*" ? at + 1 : at
    if (!/\s/.test(text[end - 1]!)) return end
  }
  return -1
}

function inline(text: string, depth = 0, linked = false): CommentNode[] {
  const nodes: CommentNode[] = []
  let plain = ""
  // Where no mark closes one opener, none closes a later one: without this each opener of a hostile text scans all of it.
  const unclosed = new Set<Mark>()
  const add = (node: CommentNode) => {
    if (plain !== "") nodes.push(plain)
    plain = ""
    nodes.push(node)
  }
  for (let at = 0; at < text.length;) {
    const char = text[at]!
    if (char === "\n") {
      add(["br", {}])
      at++
      continue
    }
    if (char === "\\" && /[\\*[\]()]/.test(text[at + 1] ?? "")) {
      plain += text[at + 1]!
      at += 2
      continue
    }
    if (char === "*" && depth < DEPTH_MAX) {
      const mark = text[at + 1] === "*" ? "**" : "*"
      const start = at + mark.length
      const opens = !unclosed.has(mark) && start < text.length && !/\s/.test(text[start]!)
      const end = opens ? closingAt(text, mark, start) : -1
      if (opens && end === -1) unclosed.add(mark)
      if (end === -1) plain += mark
      else add([mark === "*" ? "em" : "strong", {}, ...inline(text.slice(start, end), depth + 1, linked)])
      at = end === -1 ? start : end + mark.length
      continue
    }
    if (char === "!" && text[at + 1] === "[") {
      LABELLED.lastIndex = at + 1
      const image = `!${LABELLED.exec(text)?.[0] ?? ""}`
      plain += image
      at += image.length
      continue
    }
    if (!linked && char === "[") {
      LABELLED.lastIndex = at
      const found = LABELLED.exec(text)
      const href = hrefOf(found?.[2])
      if (found && href !== undefined) {
        const label = inline(found[1]!, depth + 1, true)
        add(link(href, misleads(label) ? [href] : label))
        at += found[0].length
        continue
      }
    }
    if (!linked && (char === "h" || char === "H") && !/\w/.test(text[at - 1] ?? "")) {
      BARE.lastIndex = at
      const address = addressIn(BARE.exec(text)?.[0] ?? "")
      const href = hrefOf(address)
      if (href !== undefined) add(link(href, [href]))
      else plain += address
      at += address.length
      if (address !== "") continue
    }
    plain += char
    at++
  }
  if (plain !== "") nodes.push(plain)
  return nodes
}

/**
 * The body of a comment from the text a visitor wrote: paragraphs, `*emphasis*`, `**strong**`, `[a label](https://…)` and an address alone.
 * Everything else, HTML and images among it, stays the text it is. `undefined` for one without anything to read.
 */
export function commentBody(text: string): CommentBody | undefined {
  const lines = clean(text)
    .split("\n")
    .map((line) => line.trim())
  const paragraphs = lines
    .join("\n")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
  const nodes = paragraphs
    .filter((paragraph) => SEEN.test(paragraph))
    .map((paragraph): CommentNode => ["p", {}, ...inline(paragraph)])
  return nodes.length ? ["root", {}, ...nodes] : undefined
}

const TAGS = new Set<unknown>(["p", "strong", "em", "a", "br"])

function kept(node: unknown, depth: number): CommentNode[] {
  if (typeof node === "string") return [node]
  if (!Array.isArray(node) || depth > DEPTH_MAX + 2) return []
  const children = node.slice(2).flatMap((child) => kept(child, depth + 1))
  if (!TAGS.has(node[0])) return children
  if (node[0] !== "a") return [[node[0] as "p", {}, ...children]]
  const href = hrefOf((node[1] as { href?: unknown } | null)?.href)
  return href === undefined ? children : [link(href, children)]
}

/** The nodes of a stored body that a page may show: a row another program wrote brings no other element and no other attribute. */
export const commentNodes = (body: unknown): CommentNode[] =>
  Array.isArray(body) ? body.slice(2).flatMap((node) => kept(node, 0)) : []

/** The nodes as the text they were written as, each link with its whole address, for who judges them. */
export function commentSource(nodes: readonly CommentNode[]): string {
  const source = (node: CommentNode): string => {
    if (typeof node === "string") return node
    const [tag, attributes, ...children] = node
    const text = children.map(source).join("")
    if (tag === "br") return "\n"
    if (tag === "strong") return `**${text}**`
    if (tag === "em") return `*${text}*`
    if (tag === "a") return text === attributes.href ? text : `[${text}](${attributes.href})`
    return text
  }
  return nodes.map(source).join("\n\n")
}
