import type { CommentNode } from "../comments.ts"

/** The body of a comment as it is stored, a document of the few nodes `CommentNode` has. */
export type CommentBody = ["root", Record<string, never>, ...CommentNode[]]

/** How deep emphasis goes; what is deeper stays as it was written. */
const DEPTH_MAX = 4
const URL_MAX = 2000
const REL = "nofollow ugc"

/** The controls, and the characters that turn the direction of the text after them. */
const UNSEEN = /[\p{Cc}\p{Zl}\p{Zp}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu
/** More marks on one letter than a language has, which draw over the lines around it. */
const STACKED = /(\p{M}{4})\p{M}+/gu

const clean = (text: string) =>
  text.replace(UNSEEN, (char) => (char === "\n" ? char : char === "\t" ? " " : "")).replace(STACKED, "$1")

/** A name as one line, `undefined` without a letter or a digit. */
export function commentName(value: string): string | undefined {
  const name = clean(value.replace(/\s+/g, " ")).trim()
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
/** A label that reads as an address, which must not name another than the link opens. */
const ADDRESS = /:\/\/|\w\.\w/

/** `url` without the punctuation of the sentence around it. */
function addressIn(url: string): string {
  let end = url.length
  while (end > 0 && (".,;:!?*'\"".includes(url[end - 1]!) || (url[end - 1] === ")" && !url.includes("(")))) end--
  return url.slice(0, end)
}

/** Where `mark` closes what opened before `start`, or -1. */
function closingAt(text: string, mark: "*" | "**", start: number): number {
  if (start >= text.length || /\s/.test(text[start]!)) return -1
  for (let at = text.indexOf(mark, start + 1); at !== -1; at = text.indexOf(mark, at + 1)) {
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
      const end = closingAt(text, mark, start)
      if (end === -1) plain += mark
      else add([mark === "*" ? "em" : "strong", {}, ...inline(text.slice(start, end), depth + 1, linked)])
      at = end === -1 ? start : end + mark.length
      continue
    }
    if (!linked && char === "[") {
      LABELLED.lastIndex = at
      const found = LABELLED.exec(text)
      const href = hrefOf(found?.[2])
      if (found && href !== undefined) {
        add(link(href, ADDRESS.test(found[1]!) ? [href] : inline(found[1]!, depth + 1, true)))
        at += found[0].length
        continue
      }
    }
    if (!linked && (char === "h" || char === "H") && !/\w/.test(text[at - 1] ?? "")) {
      BARE.lastIndex = at
      const address = addressIn(BARE.exec(text)?.[0] ?? "")
      const href = hrefOf(address)
      if (href !== undefined) {
        add(link(href, [href]))
        at += address.length
        continue
      }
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
    .filter((paragraph) => /[^\s\p{C}]/u.test(paragraph))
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
