import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1324 } from "../shared/diagnostics/build/HAMUR_E1324.ts"
import { atOf } from "./frontmatter.ts"
import { childrenOf, textOf, type MdElement, type MdNode, type MdProps } from "./ast.ts"

/** U+FDD2 joins a fence's language to its index in the fence table. */
export const FENCE_MARK = "\uFDD2"

/** U+FDD0 `<n>` U+FDD1 in text stands for the pre-pass's inline form `n`. */
export const INLINE_OPEN = "\uFDD0"
export const INLINE_CLOSE = "\uFDD1"
const PLACEHOLDER = /\uFDD0(\d+)\uFDD1/g

export interface FenceMeta {
  meta: string
  filename?: string
  /** The line list's numbers and ranges, as written. */
  ranges: Array<[from: number, to: number]>
  /** The fence's line in the source, for messages about the block. */
  line?: number
}

interface WalkContext {
  tagOf(type: unknown): string | undefined
  fences: FenceMeta[]
  /** The text a character reference such as `&copy;` stands for, or the reference itself when it is not one. */
  reference(text: string): string
  /** The nodes of the pre-pass's inline form `index`. */
  inline?(index: number): MdNode[]
  /** Filled with the source line of each `pre` whose fence the pre-pass read. */
  lines?: WeakMap<MdElement, number>
}

interface ElementLike {
  type: unknown
  props?: Record<string, unknown>
}

const EMAIL = /^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/
const SOURCE_ESCAPE = /\\([!-/:-@[-`{-~])|&(?:#\d{1,7}|#[xX][\da-fA-F]{1,6}|[A-Za-z][A-Za-z\d]{1,31});/g

/** The children of Bun's `react()` element tree as Markdown AST nodes; elements are read by `type` and `props` only. */
export function walk(tree: unknown, context: WalkContext): MdNode[] {
  const out: MdNode[] = []
  collect(tree, out, context)
  return placeholders(out, context)
}

function collect(value: unknown, out: MdNode[], context: WalkContext): void {
  if (value === null || value === undefined || typeof value === "boolean") return
  if (Array.isArray(value)) {
    for (const item of value) collect(item, out, context)
    return
  }
  if (typeof value === "string" || typeof value === "number") {
    const text = String(value)
    if (text === "") return
    const last = out.at(-1)
    if (typeof last === "string") out[out.length - 1] = last + text
    else out.push(text)
    return
  }
  if (typeof value !== "object" || !("type" in value)) return
  const element = value as ElementLike
  const props = element.props ?? {}
  const tag = context.tagOf(element.type) ?? (typeof element.type === "string" ? element.type : undefined)
  if (tag === undefined) return collect(props.children, out, context)
  const children: MdNode[] = []
  collect(props.children, children, context)
  out.push(toElement(tag, props, placeholders(children, context), context))
}

function append(out: MdNode[], node: MdNode): void {
  if (node === "") return
  const last = out.at(-1)
  if (typeof node === "string" && typeof last === "string") out[out.length - 1] = last + node
  else out.push(node)
}

/** Each placeholder in text replaced by its inline form's nodes, adjacent strings merged again. */
function placeholders(nodes: MdNode[], context: WalkContext): MdNode[] {
  if (!context.inline || !nodes.some((node) => typeof node === "string" && node.includes(INLINE_OPEN))) return nodes
  const out: MdNode[] = []
  const push = (node: MdNode): void => append(out, node)
  for (const node of nodes) {
    if (typeof node !== "string") {
      push(node)
      continue
    }
    let from = 0
    for (const match of node.matchAll(PLACEHOLDER)) {
      push(node.slice(from, match.index!))
      for (const child of context.inline(Number(match[1]))) push(child)
      from = match.index! + match[0].length
    }
    push(node.slice(from))
  }
  return out
}

/** A placeholder inside an attribute (a link's URL or title, an image's alt) stands for its form's text. */
function plain(value: string, context: WalkContext): string {
  return context.inline && value.includes(INLINE_OPEN)
    ? value.replace(PLACEHOLDER, (_, index: string) => context.inline!(Number(index)).map(textOf).join(""))
    : value
}

function toElement(tag: string, props: Record<string, unknown>, children: MdNode[], context: WalkContext): MdElement {
  const own: MdProps = {}
  switch (tag) {
    case "pre": {
      const element = pre(props, children, context.fences)
      if (element.line !== undefined) context.lines?.set(element.node, element.line)
      return element.node
    }
    case "ol":
      own.start = typeof props.start === "number" ? props.start : 1
      break
    case "li":
      if (typeof props.checked === "boolean") own.checked = props.checked
      break
    case "th":
    case "td":
      if (typeof props.align === "string") own.align = props.align
      break
    case "a":
      own.href = plain(href(props, children, context), context)
      if (typeof props.title === "string") own.title = plain(decode(props.title, context), context)
      break
    case "img":
      own.src = typeof props.src === "string" ? plain(decode(props.src, context), context) : ""
      own.alt = typeof props.alt === "string" ? plain(props.alt, context) : ""
      if (typeof props.title === "string") own.title = plain(decode(props.title, context), context)
      break
  }
  return [tag, own, ...(tag === "a" ? unlinked(children) : children)]
}

/** A wiki link comes as `a` with `target` and no `href`; GFM autolinks come without their scheme. */
function href(props: Record<string, unknown>, children: MdNode[], context: WalkContext): string {
  if (typeof props.href !== "string") return typeof props.target === "string" ? props.target : ""
  return children.length === 1 && children[0] === props.href ? urlOf(props.href) : decode(props.href, context)
}

/** The `href` of a URL or an address that is a link as it is written. */
export function urlOf(written: string): string {
  if (/^www\./i.test(written)) return `http://${written}`
  return EMAIL.test(written) ? `mailto:${written}` : written
}

/** The content of a link without the links in it: a bare URL there is text. */
function unlinked(nodes: MdNode[]): MdNode[] {
  if (!nodes.some((node) => typeof node !== "string")) return nodes
  const out: MdNode[] = []
  for (const node of nodes) {
    const isLink = typeof node !== "string" && node[0] === "a"
    if (typeof node !== "string" && (node[0] === "em" || node[0] === "strong" || node[0] === "del"))
      out.push([node[0], node[1], ...unlinked(childrenOf(node))])
    else for (const child of isLink ? unlinked(childrenOf(node)) : [node]) append(out, child)
  }
  return out
}

/** `react()` gives link destinations and titles as written, with backslash escapes and character references undecoded. */
function decode(value: string, context: WalkContext): string {
  return value.replace(SOURCE_ESCAPE, (match, escaped: string | undefined) => escaped ?? context.reference(match))
}

function pre(
  props: Record<string, unknown>,
  children: MdNode[],
  fences: FenceMeta[],
): { node: MdElement; line: number | undefined } {
  const info = typeof props.language === "string" ? props.language : ""
  const mark = info.indexOf(FENCE_MARK)
  const language = mark === -1 ? info : info.slice(0, mark)
  const fence = mark === -1 ? undefined : fences[Number(info.slice(mark + 1))]
  const code = children.map(textOf).join("")
  return {
    node: ["pre", preProps(language, fence, code), code ? ["code", {}, code] : ["code", {}]],
    line: fence?.line,
  }
}

/** A `pre` node's props from its language, its fence's meta and its code. */
export function preProps(language: string, fence: FenceMeta | undefined, code: string): MdProps {
  const own: MdProps = {}
  if (language) own.language = language
  if (fence) {
    if (fence.filename !== undefined) own.filename = fence.filename
    const highlights = highlightedLines(fence.ranges, code)
    if (highlights.length > 0) own.highlights = highlights
    if (fence.meta !== "") own.meta = fence.meta
  }
  return own
}

/** The text between the first `[` and the `]` that closes it, or the first `]` when none does: `[slug].tsx` has a pair inside. */
function bracketed(text: string): string | undefined {
  const start = text.indexOf("[")
  let depth = 0
  for (let at = start; at !== -1 && at < text.length; at++) {
    if (text[at] === "[") depth++
    else if (text[at] === "]" && --depth === 0) return text.slice(start + 1, at)
  }
  return between(text, "[", "]")
}

/** The text from the first `open` to the `close` after it; a pattern reads the rest of the text again for each `open` that is not closed. */
function between(text: string, open: string, close: string): string | undefined {
  const start = text.indexOf(open)
  const end = start === -1 ? -1 : text.indexOf(close, start)
  return end === -1 ? undefined : text.slice(start + 1, end)
}

/** The `filename` (`[name]`) and `highlights` (`{1,3-4}`) a fence's meta string gives; `where` starts the message of a bad line list. */
export function fenceMeta(meta: string, where = ""): FenceMeta {
  const filename = bracketed(meta)
  const ranges: Array<[number, number]> = []
  const list = between(meta, "{", "}")
  for (const part of list === undefined || list.trim() === "" ? [] : list.split(",")) {
    // Five digits at most, so a range cannot expand into millions of lines.
    const range = /^\s*(\d{1,5})\s*(?:-\s*(\d{1,5})\s*)?$/.exec(part)
    const from = Number(range?.[1])
    const to = range?.[2] === undefined ? from : Number(range[2])
    if (!range || from < 1 || to < from)
      throw new DiagnosticError(HAMUR_E1324, { list: String(list), part: JSON.stringify(part.trim()) }, atOf(where))
    ranges.push([from, to])
  }
  return { meta, ...(filename === undefined ? {} : { filename }), ranges }
}

/**
 * The lines `ranges` name, each range at most one line longer than the block: enough for the warning about lines the
 * block lacks. Sorted ranges are walked once, so repeated ones cost nothing and the work follows the lines named.
 */
function highlightedLines(ranges: ReadonlyArray<readonly [number, number]>, code: string): number[] {
  if (ranges.length === 0) return []
  const count = code === "" ? 0 : code.split("\n").length - (code.endsWith("\n") ? 1 : 0)
  const cut = ranges.map(([from, to]) => [from, Math.min(to, from + count)] as const).sort((a, b) => a[0] - b[0])
  const lines: number[] = []
  let next = 1
  for (const [from, to] of cut) {
    for (let line = Math.max(from, next); line <= to; line++) lines.push(line)
    next = Math.max(next, to + 1)
  }
  return lines
}
