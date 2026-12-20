import type { MdProps } from "./ast.ts"
import type { MarkdownOptions } from "./options.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1300 } from "../shared/diagnostics/build/HAMUR_E1300.ts"
import { HAMUR_E1322 } from "../shared/diagnostics/build/HAMUR_E1322.ts"
import { HAMUR_E1323 } from "../shared/diagnostics/build/HAMUR_E1323.ts"
import { HAMUR_E1348 } from "../shared/diagnostics/build/HAMUR_E1348.ts"
import { DEPTH_MAX, isTooDeep, readYaml, type YamlRead, type YamlTrust } from "../shared/yaml.ts"
import { at, atOf } from "./frontmatter.ts"
import { MARKDOWN_TAGS } from "./nodes.ts"
import { FENCE_MARK, INLINE_CLOSE, INLINE_OPEN, fenceMeta, type FenceMeta } from "./walk.ts"

/** A Markdown segment for Bun, or a component block. */
export type PrepassPart = string | PrepassBlock

export interface PrepassBlock {
  name: string
  props: MdProps
  /** The default slot. */
  children: PrepassPart[]
  slots: Array<{ name: string; children: PrepassPart[] }>
}

/** A binding's text, a bare URL or address, or an inline component or span whose label is Markdown inline content. */
export type InlineForm = { text: string } | { url: string } | { tag: string; props: MdProps; label: string | undefined }

export interface Prepass {
  parts: PrepassPart[]
  fences: FenceMeta[]
  inline: InlineForm[]
  /** The document's link reference definitions, for a segment or an inline label parsed on its own. */
  definitions: LinkDefinition[]
}

export interface LinkDefinition {
  text: string
  line: number
}

type Autolinks = NonNullable<MarkdownOptions["autolinks"]>

export interface PrepassOptions {
  file?: string
  /** `markdown.html`: HTML blocks exist only then, so only then are they left unread. */
  html?: boolean
  /** `markdown.autolinks`: bare URLs are links. */
  autolinks?: Autolinks
  frontmatter: Record<string, unknown>
  parseYaml(text: string): unknown
  /** Who wrote the document, whose blocks share what its aliases may stand for. */
  trust: YamlTrust
  warn?(message: string): void
}

type BlockLine =
  | { type: "open"; colons: number; name: string; attrs: string }
  | { type: "close"; colons: number }
  | { type: "markdoc-open"; name: string; attrs: string }
  | { type: "markdoc-close"; name: string }
  | { type: "slot"; name: string }

interface Line {
  text: string
  kind: "text" | "blank" | "code" | "html"
  block?: BlockLine
  /** The quotes the line is in. */
  quotes?: number
  /** The line continues a paragraph from outside its quote or list item. */
  lazy?: boolean
  inTable?: boolean
}

type Fail = (position: number, subject: string, problem: string) => never

interface Frame {
  markdoc: boolean
  colons: number
  name: string
  line: number
  node: PrepassBlock
  target: PrepassPart[]
}

const RESERVED = /[\uFDD0-\uFDD2]/
const MAX_DEPTH = 64
/** Nested lists and quotes have no limit in `Bun.markdown`, which reads each blank line once per open list; the AST is read by recursion, which a deeper tree overflows. */
export const MAX_NESTING = 1000
const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const MDC_OPEN = /^(:{2,})([A-Za-z][A-Za-z0-9-]*)(.*)$/
const MDC_CLOSE = /^(:{2,})[ \t]*$/
const MARKDOC_NAME = /^[ \t]*([A-Za-z][A-Za-z0-9-]*)(?=[ \t]|$)/
const MARKDOC_CLOSE = /^\{%[ \t]*\/([A-Za-z][A-Za-z0-9-]*)[ \t]*%\}[ \t]*$/
const SLOT = /^#([a-z][a-z0-9]*(?:-[a-z0-9]+)*)[ \t]*$/
const FENCE_OPEN = /^(`{3,}(?=[^`]*$)|~{3,})(.*)$/
const LIST_MARKER = /^(?:[-+*]|\d{1,9}[.)])(?=[ \t]|$)/
const CONTAINER = /[ \t]*(?:(>)|(?:[-+*]|\d{1,9}[.)])(?=[ \t]|$))/y
const QUOTE_PREFIX = /^[ \t]*> ?/
const THEMATIC_BREAK = /^(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/
const ATX_HEADING = /^#{1,6}(?:[ \t]|$)/
const SETEXT_UNDERLINE = /^(?:=+|-+)[ \t]*$/
const DEFINITION =
  /^\[(?:[^\]\\]|\\.)+\]:[ \t]*(?:<[^<>\n]*>|[^\s<]\S*)(?:[ \t]+(?:"[^"]*"|'[^']*'|\([^()]*\)))?[ \t]*$/
const HTML_BLOCK_TAGS =
  "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul"
const HTML_STARTS: Array<[start: RegExp, end: RegExp | "blank", interrupts: boolean]> = [
  [/^<(?:script|pre|style|textarea)(?:[ \t>]|$)/i, /<\/(?:script|pre|style|textarea)>/i, true],
  [/^<!--/, /-->/, true],
  [/^<\?/, /\?>/, true],
  [/^<![A-Za-z]/, />/, true],
  [/^<!\[CDATA\[/, /\]\]>/, true],
  [new RegExp(`^</?(?:${HTML_BLOCK_TAGS})(?:[ \\t>]|/>|$)`, "i"), "blank", true],
  [
    /^(?:<[A-Za-z][A-Za-z0-9-]*(?:[ \t]+[A-Za-z_:][\w.:-]*(?:[ \t]*=[ \t]*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*[ \t]*\/?>|<\/[A-Za-z][A-Za-z0-9-]*[ \t]*>)[ \t]*$/,
    "blank",
    false,
  ],
]
const BINDING = /\{\{[ \t]*\$doc((?:\.[A-Za-z_$][\w$-]*)+)[ \t]*\}\}/y
const COMPONENT_NAME = /:([A-Za-z][A-Za-z0-9-]*)/y
const AUTOLINK_OR_TAG =
  /<[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*>|<[A-Za-z][A-Za-z0-9+.-]{1,31}:[^\s<>]*>|<[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z_:][\w.:-]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*\s*\/?>|<\/[A-Za-z][A-Za-z0-9-]*\s*>/y
const BEFORE_URL = /[\s*_~({]/
const WORD = /[\p{L}\p{N}_]/u
const URL_WORD = /[\w.+-]*/y
const BARE_URL =
  /(?:(?:https?|ftp):\/\/|www\.)[a-z0-9][\w-]*(?:\.[\w-]*)*(?:\/[\w/.+%~*-]*)?(?:\?[\w/?&.+=()%~*-]*)?(?:#[\w.+%~*-]*)?/iy
const BARE_EMAIL = /[a-z0-9][\w.+-]*@[a-z0-9][\w-]*(?:\.[\w-]+)+/iy
const URL_HOST = /^(?:www\.|[a-z]+:\/\/[^/?#]*\.)[a-z0-9]/i
/** A character Bun links no URL before, with more of the URL after it. */
const URL_GOES_ON = /[$'"(:=@^\\]+[a-z0-9/]/iy
const ATTRIBUTE_NAME = /^[A-Za-z_][\w-]*/
const CLASS_OR_ID = /^[\w-]+/
const ESCAPABLE = /[!-/:-@[-`{-~]/

/**
 * Hamur's scanner before `Bun.markdown`: splits the body into Markdown segments and component blocks, replaces
 * inline components, span attributes and bindings with placeholders, and encodes each fence's info string.
 */
export function prepass(source: string, options: PrepassOptions): Prepass {
  const body = source.replaceAll("\r\n", "\n")
  const reserved = RESERVED.exec(body)
  if (reserved) {
    const line = body.slice(0, reserved.index).split("\n").length
    throw new DiagnosticError(
      HAMUR_E1348,
      { codePoint: reserved[0].codePointAt(0)!.toString(16).toUpperCase() },
      atOf(at(options.file, line)),
    )
  }
  const fences: FenceMeta[] = []
  const definitions: LinkDefinition[] = []
  const lines = classify(body.split("\n"), options.html === true, fences, definitions, options.file)
  const inline: InlineForm[] = []
  const scanner = new InlineScanner(options, inline)
  const parts = build(lines, options, scanner)
  return { parts, fences, inline, definitions }
}

/** The CommonMark block rules the pre-pass needs: fenced and indented code, HTML blocks, and list and quote containers for both. */
function classify(
  source: string[],
  html: boolean,
  fences: FenceMeta[],
  definitions: LinkDefinition[],
  file: string | undefined,
): Line[] {
  const out: Line[] = []
  let fence: { char: string; length: number } | undefined
  let htmlEnd: RegExp | "blank" | undefined
  let containers: Container[] = []
  let paragraph = false
  /** The line before opened a list item and holds no more: a blank line ends that item. */
  let opensEmpty = false
  for (const [index, raw] of source.entries()) {
    const blank = raw.trim() === ""
    const afterEmpty = opensEmpty
    opensEmpty = false
    if (fence) {
      const { inside, indent, text } = enter(raw, containers)
      if (inside === containers.length) {
        const closing = indent < 4 ? FENCE_OPEN.exec(text) : null
        if (closing && closing[1]![0] === fence.char && closing[1]!.length >= fence.length && closing[2]!.trim() === "")
          fence = undefined
        out.push({ text: raw, kind: "code" })
        continue
      }
      fence = undefined
    }
    if (htmlEnd) {
      if (htmlEnd === "blank" && blank) {
        htmlEnd = undefined
      } else {
        if (htmlEnd !== "blank" && htmlEnd.test(raw)) htmlEnd = undefined
        out.push({ text: raw, kind: "html" })
        continue
      }
    }
    if (blank) {
      if (afterEmpty) containers.pop()
      paragraph = false
      out.push({ text: raw, kind: "blank" })
      continue
    }
    const block = blockLine(raw)
    if (block) {
      ;[containers, paragraph] = [[], false]
      out.push({ text: raw, kind: "text", block })
      continue
    }
    let { inside, indent, text: trimmed } = enter(raw, containers)
    const isContinued = paragraph && (indent >= 4 || !startsBlock(trimmed))
    const lazy = isContinued && inside < containers.length
    if (inside < containers.length && !isContinued) {
      containers.length = inside
      paragraph = false
    }
    if (afterEmpty && trimmed === "" && typeof containers.at(-1) === "number") containers.pop()
    const open = containers.reduce((sum: number, container) => sum + (container === ">" ? 1 : 2), 0)
    if (open + elementsOpened(trimmed) > MAX_NESTING)
      throw new DiagnosticError(HAMUR_E1300, { depth: MAX_NESTING }, atOf(at(file, index + 1)))
    let tried: string | undefined
    for (;;) {
      if (indent >= 4) break
      if (trimmed[0] === ">") {
        ;({ indent, text: trimmed } = afterQuote(trimmed))
        containers.push(">")
        ;[paragraph, tried] = [false, undefined]
        continue
      }
      // A line of one marker that is no break holds no shorter one of it, so each marker is read once.
      if (trimmed[0] !== tried && THEMATIC_BREAK.test(trimmed)) break
      tried = trimmed[0]
      const marker = LIST_MARKER.exec(trimmed)
      if (!marker) break
      const after = trimmed.slice(marker[0].length)
      const spaces = indentOf(after)
      const width = after.trimStart() === "" || spaces > 4 ? 1 : spaces
      containers.push(indent + marker[0].length + width)
      paragraph = false
      trimmed = after.trimStart()
      indent = trimmed !== "" && spaces > width ? spaces - width : 0
      opensEmpty = trimmed === ""
    }
    const quotes = containers.filter((container) => container === ">").length
    if (indent >= 4) {
      out.push(paragraph ? { text: raw, kind: "text", quotes, lazy } : { text: raw, kind: "code" })
      continue
    }
    const prefix = raw.slice(0, raw.length - trimmed.length)
    const opening = FENCE_OPEN.exec(trimmed)
    if (opening) {
      fence = { char: opening[1]![0]!, length: opening[1]!.length }
      paragraph = false
      out.push({ text: prefix + encodeFence(opening[1]!, opening[2]!, fences, file, index + 1), kind: "code" })
      continue
    }
    const start = html
      ? HTML_STARTS.find(([pattern, , interrupts]) => pattern.test(trimmed) && (interrupts || !paragraph))
      : undefined
    if (start) {
      const [, end] = start
      htmlEnd = end === "blank" || !end.test(trimmed) ? end : undefined
      paragraph = false
      out.push({ text: raw, kind: "html" })
      continue
    }
    if (!paragraph && DEFINITION.test(trimmed)) {
      definitions.push({ text: trimmed, line: index + 1 })
      out.push({ text: raw, kind: "text", quotes })
      continue
    }
    paragraph = !(
      ATX_HEADING.test(trimmed) ||
      THEMATIC_BREAK.test(trimmed) ||
      (paragraph && SETEXT_UNDERLINE.test(trimmed)) ||
      trimmed === ""
    )
    out.push({ text: raw, kind: "text", quotes, lazy })
  }
  return out
}

/** How many elements the list and quote markers at the start of a line open: a list and its item, or a quote. */
function elementsOpened(text: string): number {
  if (THEMATIC_BREAK.test(text)) return 0
  let count = 0
  CONTAINER.lastIndex = 0
  for (let match = CONTAINER.exec(text); match; match = CONTAINER.exec(text)) count += match[1] ? 1 : 2
  return count
}

/** A quote, or a list item by the columns its content is in from the container around it. */
type Container = ">" | number

/** A line's text without indentation, and the columns that text is in. */
interface Indented {
  indent: number
  text: string
}

const indented = (line: string): Indented => {
  const text = line.trimStart()
  return { indent: text === "" ? 0 : indentOf(line), text }
}

/** What follows the `>` that `text` starts with. */
const afterQuote = (text: string): Indented => indented(text.slice(text[1] === " " ? 2 : 1))

/** How many of `containers`, outermost first, the line continues, and what it holds in them; a blank line continues a list item. */
function enter(line: string, containers: readonly Container[]): Indented & { inside: number } {
  let { indent, text } = indented(line)
  let inside = 0
  for (const container of containers) {
    if (container === ">") {
      if (indent >= 4 || text[0] !== ">") break
      ;({ indent, text } = afterQuote(text))
    } else if (text !== "") {
      if (indent < container) break
      indent -= container
    }
    inside++
  }
  return { inside, indent, text }
}

function indentOf(text: string): number {
  let column = 0
  for (const char of text) {
    if (char === " ") column++
    else if (char === "\t") column += 4 - (column % 4)
    else break
  }
  return column
}

function startsBlock(text: string): boolean {
  return (
    LIST_MARKER.test(text) ||
    FENCE_OPEN.test(text) ||
    ATX_HEADING.test(text) ||
    THEMATIC_BREAK.test(text) ||
    text.startsWith(">") ||
    text.startsWith("<")
  )
}

/** `<language>U+FDD2<n>`: the fence table keeps the meta and the line of each fence. */
function encodeFence(
  marker: string,
  rest: string,
  fences: FenceMeta[],
  file: string | undefined,
  line: number,
): string {
  const info = rest.trim()
  const space = info.search(/\s/)
  let language = space === -1 ? info : info.slice(0, space)
  let meta = space === -1 ? "" : info.slice(space).trim()
  if (/^[[{]/.test(language)) [language, meta] = ["", info]
  fences.push({ ...fenceMeta(meta, at(file, line)), line })
  return `${marker}${language}${FENCE_MARK}${fences.length - 1}`
}

function blockLine(raw: string): BlockLine | undefined {
  let match = MDC_CLOSE.exec(raw)
  if (match) return { type: "close", colons: match[1]!.length }
  match = MDC_OPEN.exec(raw)
  if (match) return { type: "open", colons: match[1]!.length, name: match[2]!, attrs: match[3]! }
  match = MARKDOC_CLOSE.exec(raw)
  if (match) return { type: "markdoc-close", name: match[1]! }
  const markdoc = markdocOpen(raw)
  if (markdoc) return markdoc
  match = SLOT.exec(raw)
  if (match) return { type: "slot", name: match[1]! }
  return undefined
}

/** `{% name attrs %}` read by hand: a pattern with a lazy middle backtracks quadratically on a line with no `%}`. */
function markdocOpen(raw: string): BlockLine | undefined {
  const line = raw.trimEnd()
  if (!line.startsWith("{%") || !line.endsWith("%}") || line.length < 4) return undefined
  const inner = line.slice(2, -2).trimEnd()
  const name = MARKDOC_NAME.exec(inner)
  if (!name || inner.endsWith("/")) return undefined
  return { type: "markdoc-open", name: name[1]!, attrs: inner.slice(name[0].length) }
}

/** `::Alert` and `::MyCard` read as `alert` and `my-card`; a name that is not kebab case after that is no component. */
function kebab(name: string): string | undefined {
  const kebabName = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()
  return NAME.test(kebabName) ? kebabName : undefined
}

function build(lines: Line[], options: PrepassOptions, scanner: InlineScanner): PrepassPart[] {
  const root: PrepassPart[] = []
  const stack: Frame[] = []
  let buffer: number[] = []
  const closed = closedOpens(lines)
  const nextRule = nextWhere(lines, (line) => line.text.trimEnd() === "---")
  const nextBlock = nextWhere(lines, (line) => line.block !== undefined)
  const fail = (index: number, subject: string, problem: string): never => {
    throw new DiagnosticError(HAMUR_E1322, { subject, problem }, atOf(at(options.file, index + 1)))
  }
  const shown = (frame: Frame): string =>
    frame.markdoc ? `{% ${frame.name} %}` : `${":".repeat(frame.colons)}${frame.name}`
  const notClosed = (frame: Frame): never =>
    fail(
      frame.line,
      shown(frame),
      `is not closed; add a line ${frame.markdoc ? `{% /${frame.name} %}` : ":".repeat(frame.colons)} after its body`,
    )
  const flush = (): void => {
    const segment = scanner.segment(lines, buffer)
    if (segment !== undefined) (stack.at(-1)?.target ?? root).push(segment)
    buffer = []
  }
  const reserved = (index: number, written: string, name: string): void => {
    if (MARKDOWN_TAGS.has(name))
      fail(index, `${written}: "${name}"`, "is a Markdown element; give the component another name")
  }
  const open = (index: number, markdoc: boolean, colons: number, name: string, props: MdProps, body: boolean): void => {
    flush()
    const node: PrepassBlock = { name, props, children: [], slots: [] }
    ;(stack.at(-1)?.target ?? root).push(node)
    if (!body) return
    if (stack.length >= MAX_DEPTH) fail(index, "components and spans", `nest more than ${MAX_DEPTH} levels deep`)
    stack.push({ markdoc, colons, name, line: index, node, target: node.children })
  }
  const close = (): void => {
    flush()
    stack.pop()
  }

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!
    const block = line.block
    if (!block) {
      buffer.push(index)
      continue
    }
    switch (block.type) {
      case "open": {
        const name = kebab(block.name)
        const attrs = block.attrs.trim()
        if (name === undefined || (attrs !== "" && !attrs.startsWith("{"))) break
        const written = `${":".repeat(block.colons)}${block.name}`
        reserved(index, written, name)
        let props: MdProps = {}
        if (attrs !== "") {
          const end = braceEnds(attrs)[1]!
          if (end === -1) fail(index, attrs, "is not closed by }")
          if (attrs.slice(end + 1).trim() !== "") break
          const parsed = attributeList(attrs.slice(1, end), (subject, problem) => fail(index, subject, problem))
          if (!parsed) break
          props = parsed
        }
        const next = lines[index + 1]
        const detached =
          next === undefined ||
          next.kind === "blank" ||
          (next.block !== undefined &&
            (next.block.type !== "open" || next.block.colons <= block.colons) &&
            next.block.type !== "slot")
        const body = !detached || closed.has(index)
        if (body && lines[index + 1]?.text.trimEnd() === "---") {
          const end = nextRule[index + 2] ?? -1
          const stop = nextBlock[index + 2] ?? -1
          if (end !== -1 && (stop === -1 || stop > end)) {
            props = {
              ...yamlProps(
                lines
                  .slice(index + 2, end)
                  .map((other) => other.text)
                  .join("\n"),
                index + 1,
                `${":".repeat(block.colons)}${name}`,
                options,
              ),
              ...props,
            }
            open(index, false, block.colons, name, props, true)
            index = end
            continue
          }
        }
        open(index, false, block.colons, name, props, body)
        continue
      }
      case "close": {
        if (stack.length === 0) break
        const frame = stack.findLast((candidate) => !candidate.markdoc && candidate.colons === block.colons)
        if (!frame) fail(index, ":".repeat(block.colons), "closes no component")
        if (frame !== stack.at(-1)) notClosed(stack.at(-1)!)
        close()
        continue
      }
      case "markdoc-open": {
        const name = kebab(block.name)
        if (name === undefined) break
        reserved(index, `{% ${block.name} %}`, name)
        const props = attributeList(block.attrs, (subject, problem) => fail(index, subject, problem))
        if (!props) break
        open(index, true, 0, name, props, true)
        continue
      }
      case "markdoc-close": {
        const top = stack.at(-1)
        if (!top) fail(index, `{% /${block.name} %}`, "closes no component")
        if (!top!.markdoc) notClosed(top!)
        if (kebab(block.name) !== top!.name) fail(index, `{% /${block.name} %}`, `closes {% ${top!.name} %}`)
        close()
        continue
      }
      case "slot": {
        const top = stack.at(-1)
        if (!top) fail(index, `#${block.name}`, "is a slot and needs an enclosing component")
        flush()
        if (block.name === "default") {
          top!.target = top!.node.children
        } else {
          const slot = { name: block.name, children: [] as PrepassPart[] }
          top!.node.slots.push(slot)
          top!.target = slot.children
        }
        continue
      }
    }
    buffer.push(index)
  }
  if (stack.length > 0) notClosed(stack.at(-1)!)
  flush()
  return root
}

/** The opening lines a closing line of their colons closes before a closing line with fewer colons does: so a block whose next line is blank has a body. */
function closedOpens(lines: Line[]): Set<number> {
  const closed = new Set<number>()
  const open = new Map<number, number[]>()
  for (const [index, line] of lines.entries()) {
    const block = line.block
    if (block?.type === "open") {
      let stack = open.get(block.colons)
      if (!stack) open.set(block.colons, (stack = []))
      stack.push(index)
    } else if (block?.type === "close") {
      const opener = open.get(block.colons)?.pop()
      if (opener !== undefined) closed.add(opener)
      for (const colons of open.keys()) if (colons > block.colons) open.delete(colons)
    }
  }
  return closed
}

/** For each line, the first line at or after it that `test` accepts, or -1. */
function nextWhere(lines: Line[], test: (line: Line) => boolean): number[] {
  const next = new Array<number>(lines.length + 1).fill(-1)
  for (let index = lines.length - 1; index >= 0; index--) next[index] = test(lines[index]!) ? index : next[index + 1]!
  return next
}

function yamlProps(text: string, index: number, shown: string, options: PrepassOptions): MdProps {
  let read: YamlRead
  try {
    read = readYaml(text, options.parseYaml, options.trust)
  } catch (error) {
    throw new DiagnosticError(
      HAMUR_E1323,
      { component: shown, problem: `cannot be read: ${(error as Error).message}` },
      atOf(at(options.file, index + 1)),
    )
  }
  if (read.flaw !== undefined)
    throw new DiagnosticError(
      HAMUR_E1323,
      { component: shown, problem: `have ${read.flaw}` },
      atOf(at(options.file, index + 1 + (read.line ?? 0))),
    )
  const { value } = read
  if (value === null || value === undefined) return {}
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new DiagnosticError(
      HAMUR_E1323,
      { component: shown, problem: `must be a mapping (got ${Array.isArray(value) ? "array" : typeof value})` },
      atOf(at(options.file, index + 1)),
    )
  }
  return value as MdProps
}

/** For each place in `text`, the `}` that closes a `{` right before it on the same line, quotes respected; -1 when there is none. */
function braceEnds(text: string): Int32Array {
  const ends = new Int32Array(text.length + 1).fill(-1)
  let [plain, double, single] = [-1, -1, -1]
  for (let index = text.length - 1; index >= 0; index--) {
    const char = text[index]
    if (char === "\n") [plain, double, single] = [-1, -1, -1]
    else if (char === '"') [plain, double] = [double, plain]
    else if (char === "'") [plain, single] = [single, plain]
    else if (char === "}") plain = index
    ends[index] = plain
  }
  return ends
}

/** The attribute forms; `undefined` when the text is not an attribute list, so the form stays text. */
function attributeList(text: string, fail: (subject: string, problem: string) => never): MdProps | undefined {
  const props: MdProps = {}
  const classes: string[] = []
  let rest = text.trimStart()
  while (rest !== "") {
    const sigil = rest[0]
    if (sigil === "." || sigil === "#") {
      const value = CLASS_OR_ID.exec(rest.slice(1))?.[0]
      if (!value) return undefined
      if (sigil === ".") classes.push(value)
      else props.id = value
      rest = rest.slice(1 + value.length)
    } else {
      const json = sigil === ":"
      const name = ATTRIBUTE_NAME.exec(json ? rest.slice(1) : rest)?.[0]
      if (!name || name === "__proto__") return undefined
      rest = rest.slice(name.length + (json ? 1 : 0))
      if (!rest.startsWith("=")) {
        if (json) return undefined
        props[name] = true
      } else {
        const value = /^=(?:"([^"]*)"|'([^']*)'|([^\s"'=}]+))/.exec(rest)
        if (!value) return undefined
        const written = value[1] ?? value[2] ?? value[3]!
        if (json) {
          let parsed: unknown
          try {
            parsed = JSON.parse(written)
          } catch {
            fail(`:${name}${value[0]}:`, "not JSON")
          }
          if (isTooDeep(parsed)) fail(`:${name}`, `nests more than ${DEPTH_MAX} levels deep`)
          props[name] = parsed as MdProps[string]
        } else {
          props[name] = written
        }
        rest = rest.slice(value[0].length)
      }
    }
    if (rest !== "" && !/^\s/.test(rest)) return undefined
    rest = rest.trimStart()
  }
  if (classes.length > 0)
    props.class = typeof props.class === "string" ? `${props.class} ${classes.join(" ")}` : classes.join(" ")
  return props
}

/** Inline components, span attributes and bindings in the text lines of one segment, code spans left alone. */
class InlineScanner {
  private readonly warned = new Set<string>()

  constructor(
    private readonly options: PrepassOptions,
    private readonly forms: InlineForm[],
  ) {}

  /** The segment's Markdown: text runs scanned, code and HTML lines as they are; `undefined` when it holds only blank lines. */
  segment(lines: Line[], indexes: number[]): string | undefined {
    if (indexes.every((index) => lines[index]!.kind === "blank")) return undefined
    const out: string[] = []
    let run: number[] = []
    const end = (): void => {
      if (run.length === 0) return
      const rows = run.map((index) => lines[index]!)
      markTable(rows)
      out.push(this.scan(rows.map((row) => row.text).join("\n"), run[0]! + 1, 0, rows))
      run = []
    }
    for (const index of indexes) {
      if (lines[index]!.kind === "text" && (run.length === 0 || run.at(-1) === index - 1)) {
        run.push(index)
        continue
      }
      end()
      if (lines[index]!.kind === "text") run.push(index)
      else out.push(lines[index]!.text)
    }
    end()
    return out.join("\n")
  }

  private scan(text: string, firstLine: number, depth: number, rows: Line[] = []): string {
    const source = new ScanText(text, firstLine, rows)
    const fail = (position: number, subject: string, problem: string): never => {
      throw new DiagnosticError(HAMUR_E1322, { subject, problem }, atOf(at(this.options.file, source.lineAt(position))))
    }
    if (depth > MAX_DEPTH) fail(0, "components and spans", `nest more than ${MAX_DEPTH} levels deep`)
    let out = ""
    let index = 0
    let urlsFrom = 0
    while (index < text.length) {
      const char = text[index]!
      if (char === "\\" && ESCAPABLE.test(text[index + 1] ?? "")) {
        out += text.slice(index, index + 2)
        index += 2
        continue
      }
      if (char === "`") {
        const end = source.codeSpanEnd(index)
        out += text.slice(index, end)
        index = end
        continue
      }
      if (char === "<") {
        const end = source.tagEnd(index)
        if (end !== -1) {
          out += text.slice(index, end)
          index = end
          continue
        }
      }
      if (char === "{" && text[index + 1] === "{") {
        const binding = sticky(BINDING, text, index)
        if (binding) {
          out += this.placeholder({ text: this.bind(binding[1]!.slice(1), binding[0], source.lineAt(index)) })
          index += binding[0].length
          continue
        }
      }
      if (char === ":" && !/[\p{L}\p{N}:]/u.test(text[index - 1] ?? "")) {
        const form = this.component(source, index, depth, fail)
        if (form) {
          out += form.text
          index = form.end
          continue
        }
      }
      if (char === "[" && text[index - 1] !== "!" && text[index - 1] !== "]") {
        const form = this.span(source, index, depth, fail)
        if (form) {
          out += form.text
          index = form.end
          continue
        }
      }
      if (
        this.options.autolinks &&
        index >= urlsFrom &&
        /[a-z0-9]/i.test(char) &&
        BEFORE_URL.test(text[index - 1] ?? " ") &&
        !isInAddress(text, index)
      ) {
        const { url, end } = bareUrl(text, index, this.options.autolinks)
        urlsFrom = end
        if (url !== undefined) {
          out += this.placeholder({ url })
          index += url.length
          continue
        }
      }
      out += char
      index++
    }
    return out
  }

  private component(
    source: ScanText,
    start: number,
    depth: number,
    fail: Fail,
  ): { text: string; end: number } | undefined {
    const { text } = source
    const written = sticky(COMPONENT_NAME, text, start)?.[1]
    if (!written) return undefined
    const name = kebab(written)
    if (name === undefined) return undefined
    let index = start + 1 + written.length
    const open = index
    const close = text[open] === "[" ? source.bracketEnd(open) : -1
    if (close !== -1) index = close + 1
    let props: MdProps = {}
    if (text[index] === "{") {
      const attrs = this.attributes(source, index, fail)
      if (!attrs) return undefined
      ;[props, index] = [attrs.props, attrs.end]
    } else if (close === -1) {
      return undefined
    }
    if (MARKDOWN_TAGS.has(name))
      fail(start, `:${written}: "${name}"`, "is a Markdown element; give the component another name")
    const label = close === -1 ? undefined : this.scan(source.labelOf(open + 1, close), source.lineAt(open), depth + 1)
    return { text: this.placeholder({ tag: name, props, label }), end: index }
  }

  private span(source: ScanText, start: number, depth: number, fail: Fail): { text: string; end: number } | undefined {
    const { text } = source
    const close = source.bracketEnd(start)
    if (close === -1 || text[close + 1] !== "{" || text[close + 2] === "{") return undefined
    const attrs = this.attributes(source, close + 1, fail)
    if (!attrs) return undefined
    const label = this.scan(source.labelOf(start + 1, close), source.lineAt(start), depth + 1)
    return { text: this.placeholder({ tag: "span", props: attrs.props, label }), end: attrs.end }
  }

  private attributes(source: ScanText, start: number, fail: Fail): { props: MdProps; end: number } | undefined {
    const { text } = source
    const end = source.braceEnd(start)
    if (end === -1) fail(start, text.slice(start).split("\n")[0]!.trimEnd(), "is not closed by }")
    const props = attributeList(source.inRow(start + 1, end), (subject, problem) => fail(start, subject, problem))
    return props && { props, end: end + 1 }
  }

  private bind(path: string, written: string, line: number): string {
    let value: unknown = this.options.frontmatter
    for (const step of path.split(".")) {
      if (typeof value !== "object" || value === null || !Object.hasOwn(value, step)) {
        if (!this.warned.has(path)) {
          this.warned.add(path)
          this.options.warn?.(
            `${at(this.options.file, line)}${written.replace(/\s+/g, " ")}: frontmatter has no "${path}"`,
          )
        }
        return ""
      }
      value = (value as Record<string, unknown>)[step]
    }
    if (typeof value === "string") return value
    if (typeof value === "number" || typeof value === "boolean" || value === null) return String(value)
    return JSON.stringify(value) ?? ""
  }

  private placeholder(form: InlineForm): string {
    this.forms.push(form)
    return `${INLINE_OPEN}${this.forms.length - 1}${INLINE_CLOSE}`
  }
}

/**
 * The bare URL or address at `start` that Bun would end wrongly, and where the text read for one ends. Bun 1.5.0 takes one of two marks
 * after a URL into it, the emphasis they close stays open, and `react()` drops every element open at the end of the document
 * (oven-sh/bun#43980); of `a_b@c.dev` it writes `a_` twice. GitHub's autolinks end before trailing `?!.,:*_~` and an unpaired `)`.
 */
function bareUrl(text: string, start: number, kinds: Autolinks): { url?: string; end: number } {
  const word = start + sticky(URL_WORD, text, start)![0].length
  const address = sticky(BARE_URL, text, start)
  const found = (address ?? sticky(BARE_EMAIL, text, start))?.[0]
  if (found === undefined) return { end: word }
  const closing = address ? closingMark(text, start, found) : -1
  const match = closing === -1 ? found : found.slice(0, closing)
  const end = start + match.length
  let unpaired = match.split(")").length - match.split("(").length
  let length = match.length
  for (; length > 0; length--) {
    const last = match[length - 1]!
    if (last === ")" && unpaired > 0) unpaired--
    else if (!(address ? "?!.,:*_~" : "._-").includes(last)) break
  }
  const url = match.slice(0, length)
  const marks = match.slice(length)
  // `Foo_(bar)` is one URL that Bun does not link; two marks close an emphasis whatever follows.
  const isSplit = sticky(URL_GOES_ON, text, end) !== null && !/[*_~]{2}/.test(marks)
  const isRead = closing === -1 && !/[*_~]/.test(marks) && !(address ? /[*~]|__/ : /_/).test(url)
  const kind = !address ? "email" : /^www\./i.test(url) ? "www" : "url"
  if (kinds !== true && !(kinds && kinds[kind])) return { end }
  if (isRead || (address && !URL_HOST.test(url)) || isSplit || isDestination(text, start)) return { end }
  // A domain holds no `_`; Bun reads such a text as it is.
  if (!address && url.slice(url.indexOf("@")).includes("_")) return { end }
  if (text[end] === ";" && /&\w+$/.test(match)) return { end }
  return { url, end }
}

/** Where in the URL `found` at `start` the marks right before it are closed, or -1: `**https://a.dev**s` is a bold URL and a letter. */
function closingMark(text: string, start: number, found: string): number {
  const mark = text[start - 1] ?? ""
  if (!/[*_~]/.test(mark)) return -1
  let before = start - 1
  while (text[before] === mark) before--
  const outside = text[before] ?? " "
  if (outside === "\\" || (mark === "_" && WORD.test(outside))) return -1
  for (const run of found.matchAll(/([*_~])\1*/g)) {
    const after = text[start + run.index + run[0].length] ?? " "
    if (run[1] === mark && run[0].length === start - 1 - before && !(mark === "_" && WORD.test(after))) return run.index
  }
  return -1
}

/** Whether a `_` joins the word at `start` to one before it, so that an address there started earlier. */
function isInAddress(text: string, start: number): boolean {
  let before = start - 1
  while (text[before] === "_") before--
  return before < start - 1 && /[\p{L}\p{N}.+-]/u.test(text[before] ?? "") && !sticky(BARE_URL, text, start)
}

/** Whether what starts at `start` is the destination of a link: after `](` or `]:`. */
function isDestination(text: string, start: number): boolean {
  let before = start - 1
  while (/\s/.test(text[before] ?? "")) before--
  return text[before - 1] === "]" && (text[before] === "(" || text[before] === ":")
}

function withoutQuotes(line: string, quotes: number): string {
  let rest = line
  for (let depth = 0; depth < quotes && QUOTE_PREFIX.test(rest); depth++) rest = rest.replace(QUOTE_PREFIX, "")
  return rest
}

/** The rows of the tables in a run of text lines: the line before a delimiter row, and all after it up to another block. */
function markTable(rows: Line[]): void {
  let inTable = false
  for (const [index, row] of rows.entries()) {
    if (inTable && endsTable(row, rows[index - 1]!)) inTable = false
    if (!inTable && index > 0 && row.text.includes("|") && isTableRule(row.text)) {
      inTable = true
      rows[index - 1]!.inTable = true
    }
    if (inTable) row.inTable = true
  }
}

/** Whether a row starts a heading, a break, a list item or a quote, or is outside the quote or list item of the row `before`. A `<` starts a row's first cell here, as an HTML block is no text line. */
function endsTable({ text, quotes = 0, lazy }: Line, before: Line): boolean {
  if ((lazy && !before.lazy) || quotes !== (before.quotes ?? 0)) return true
  const content = withoutQuotes(text, quotes).trimStart()
  return content[0] !== "<" && startsBlock(content)
}

function isTableRule(text: string): boolean {
  const cells = text
    .replace(/^[\s>]+/, "")
    .trimEnd()
    .split("|")
  if (cells[0] === "") cells.shift()
  if (cells.at(-1) === "") cells.pop()
  return cells.length > 0 && cells.every((cell) => /^:?-+:?$/.test(cell.trim()))
}

function sticky(pattern: RegExp, text: string, index: number): RegExpExecArray | null {
  pattern.lastIndex = index
  return pattern.exec(text)
}

/**
 * One text run of the inline scan, with what the scan looks up at many positions computed once, so that hostile input
 * (many unclosed `[`, backtick runs, `]{` or `<!--`) stays linear: line starts, backtick runs by length, bracket and brace pairs.
 */
class ScanText {
  private readonly lineStarts: number[] = [0]
  private readonly runsByLength = new Map<number, number[]>()
  private readonly brackets = new Map<number, number>()
  private commentClose: number | undefined
  private braces: Int32Array | undefined

  constructor(
    readonly text: string,
    private readonly firstLine: number,
    private readonly rows: readonly Line[],
  ) {
    for (let index = 0; index < text.length; index++) {
      if (text[index] === "\n") this.lineStarts.push(index + 1)
    }
    for (let index = 0; index < text.length;) {
      if (text[index] !== "`") {
        index++
        continue
      }
      let end = index
      while (text[end] === "`") end++
      let starts = this.runsByLength.get(end - index)
      if (!starts) this.runsByLength.set(end - index, (starts = []))
      starts.push(index)
      index = end
    }
    const open: number[] = []
    for (let index = 0; index < text.length; index++) {
      const char = text[index]
      if (char === "\\") index++
      else if (char === "`") index = this.codeSpanEnd(index) - 1
      else if (char === "[") open.push(index)
      else if (char === "]" && open.length > 0) this.brackets.set(open.pop()!, index)
    }
  }

  lineAt(position: number): number {
    let [low, high] = [0, this.lineStarts.length - 1]
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (this.lineStarts[middle]! <= position) low = middle
      else high = middle - 1
    }
    return this.firstLine + low
  }

  /** `text` from `start` to `end`; Bun reads no part of a form, so the `\|` a table asks for in a cell is read here. */
  inRow(start: number, end: number): string {
    const text = this.text.slice(start, end)
    return this.rows[this.lineAt(start) - this.firstLine]?.inTable ? text.replaceAll("\\|", "|") : text
  }

  /** The label from `start` to `end`, without the `>` each later line has in a quote. */
  labelOf(start: number, end: number): string {
    const label = this.inRow(start, end)
    const quotes = this.rows[this.lineAt(start) - this.firstLine]?.quotes ?? 0
    if (quotes === 0 || !label.includes("\n")) return label
    const [first, ...later] = label.split("\n")
    return [first, ...later.map((line) => withoutQuotes(line, quotes))].join("\n")
  }

  /** The end of the code span that opens at `start`, or the end of its backtick run when no later run of the same length closes it. */
  codeSpanEnd(start: number): number {
    let run = start
    while (this.text[run] === "`") run++
    const starts = this.runsByLength.get(run - start) ?? []
    let [low, high] = [0, starts.length]
    while (low < high) {
      const middle = (low + high) >> 1
      if (starts[middle]! < run) low = middle + 1
      else high = middle
    }
    return low < starts.length ? starts[low]! + (run - start) : run
  }

  /** The `]` that closes the `[` at `start`, escapes and code spans respected; -1 when there is none. */
  bracketEnd(start: number): number {
    return this.brackets.get(start) ?? -1
  }

  /** The `}` that closes the `{` at `start` on its line, or -1. */
  braceEnd(start: number): number {
    this.braces ??= braceEnds(this.text)
    return this.braces[start + 1]!
  }

  /** The end of the autolink, HTML tag or HTML comment that starts at `start`, or -1. */
  tagEnd(start: number): number {
    if (this.text.startsWith("<!--", start)) {
      if (this.commentClose === undefined || (this.commentClose !== -1 && this.commentClose < start + 4))
        this.commentClose = this.text.indexOf("-->", start + 4)
      return this.commentClose === -1 ? -1 : this.commentClose + 3
    }
    const tag = sticky(AUTOLINK_OR_TAG, this.text, start)
    return tag ? start + tag[0].length : -1
  }
}
