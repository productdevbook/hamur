import type { MdProps } from "./ast.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1300 } from "../shared/diagnostics/build/HAMUR_E1300.ts"
import { HAMUR_E1322 } from "../shared/diagnostics/build/HAMUR_E1322.ts"
import { HAMUR_E1323 } from "../shared/diagnostics/build/HAMUR_E1323.ts"
import { HAMUR_E1348 } from "../shared/diagnostics/build/HAMUR_E1348.ts"
import { DEPTH_MAX, isTooDeep, readYaml, type YamlRead, type YamlRoom } from "../shared/yaml.ts"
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

/** A binding's text, or an inline component or span whose label is Markdown inline content. */
export type InlineForm = { text: string } | { tag: string; props: MdProps; label: string | undefined }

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

export interface PrepassOptions {
  file?: string
  /** `markdown.html`: HTML blocks exist only then, so only then are they left unread. */
  html?: boolean
  frontmatter: Record<string, unknown>
  parseYaml(text: string): unknown
  /** What the aliases of the document may still cost; without it each block has a room of its own. */
  room?: YamlRoom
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
const QUOTE = /^ {0,3}> ?/
const FENCE_OPEN = /^(`{3,}|~{3,})(.*)$/
const LIST_MARKER = /^(?:[-+*]|\d{1,9}[.)])(?=[ \t]|$)/
const CONTAINER = /[ \t]*(?:(>)|(?:[-+*]|\d{1,9}[.)])(?=[ \t]|$))/y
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
  /<[A-Za-z][A-Za-z0-9+.-]{1,31}:[^\s<>]*>|<[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z_:][\w.:-]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*\s*\/?>|<\/[A-Za-z][A-Za-z0-9-]*\s*>/y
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
  let fence: { char: string; length: number; quotes: number; column: number } | undefined
  let htmlEnd: RegExp | "blank" | undefined
  let lists: number[] = []
  let quotes = 0
  let paragraph = false
  for (const [index, raw] of source.entries()) {
    const blank = raw.trim() === ""
    if (fence) {
      const { depth, rest } = stripQuotes(raw, fence.quotes)
      const indent = indentOf(rest)
      if (depth === fence.quotes && (blank || fence.column === 0 || indent >= fence.column)) {
        const closing = indent - fence.column < 4 ? FENCE_OPEN.exec(rest.trimStart()) : null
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
      paragraph = false
      out.push({ text: raw, kind: "blank" })
      continue
    }
    const block = blockLine(raw)
    if (block) {
      ;[lists, quotes, paragraph] = [[], 0, false]
      out.push({ text: raw, kind: "text", block })
      continue
    }
    const { depth, rest } = stripQuotes(raw, Infinity)
    if (depth !== quotes && !(paragraph && depth < quotes)) lists = []
    quotes = depth
    let indent = indentOf(rest)
    let trimmed = rest.trimStart()
    const ends = !paragraph || startsBlock(trimmed)
    while (ends && lists.length > 0 && indent < lists.at(-1)!) lists.pop()
    let base = lists.at(-1) ?? 0
    if (indent - base >= 4 && !paragraph) {
      out.push({ text: raw, kind: "code" })
      continue
    }
    if (quotes + 2 * lists.length + elementsOpened(trimmed) > MAX_NESTING)
      throw new DiagnosticError(HAMUR_E1300, { depth: MAX_NESTING }, atOf(at(file, index + 1)))
    let tried: string | undefined
    for (;;) {
      // A line of one marker that is no break holds no shorter one of it, so each marker is read once.
      if (trimmed[0] !== tried && THEMATIC_BREAK.test(trimmed)) break
      tried = trimmed[0]
      const marker = LIST_MARKER.exec(trimmed)
      if (!marker) break
      const after = trimmed.slice(marker[0].length)
      const spaces = indentOf(after)
      const width = after.trimStart() === "" || spaces > 4 ? 1 : spaces
      lists.push(indent + marker[0].length + width)
      paragraph = false
      indent = lists.at(-1)!
      trimmed = after.trimStart()
      base = indent
    }
    const prefix = raw.slice(0, raw.length - trimmed.length)
    const open = FENCE_OPEN.exec(trimmed)
    if (open && !(open[1]![0] === "`" && open[2]!.includes("`"))) {
      fence = { char: open[1]![0]!, length: open[1]!.length, quotes, column: base }
      paragraph = false
      out.push({ text: prefix + encodeFence(open[1]!, open[2]!, fences, file, index + 1), kind: "code" })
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
      out.push({ text: raw, kind: "text" })
      continue
    }
    paragraph = !(
      ATX_HEADING.test(trimmed) ||
      THEMATIC_BREAK.test(trimmed) ||
      (paragraph && SETEXT_UNDERLINE.test(trimmed)) ||
      trimmed === ""
    )
    out.push({ text: raw, kind: "text" })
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

function stripQuotes(line: string, max: number): { depth: number; rest: string } {
  let depth = 0
  let rest = line
  for (let match = QUOTE.exec(rest); match && depth < max; match = QUOTE.exec(rest)) {
    rest = rest.slice(match[0].length)
    depth++
  }
  return { depth, rest }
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
    read = readYaml(text, options.parseYaml, options.room)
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
      out.push(this.scan(run.map((index) => lines[index]!.text).join("\n"), run[0]! + 1, 0))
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

  private scan(text: string, firstLine: number, depth: number): string {
    const source = new ScanText(text, firstLine)
    const fail = (position: number, subject: string, problem: string): never => {
      throw new DiagnosticError(HAMUR_E1322, { subject, problem }, atOf(at(this.options.file, source.lineAt(position))))
    }
    if (depth > MAX_DEPTH) fail(0, "components and spans", `nest more than ${MAX_DEPTH} levels deep`)
    let out = ""
    let index = 0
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
    const label = close === -1 ? undefined : this.scan(text.slice(open + 1, close), source.lineAt(open), depth + 1)
    return { text: this.placeholder({ tag: name, props, label }), end: index }
  }

  private span(source: ScanText, start: number, depth: number, fail: Fail): { text: string; end: number } | undefined {
    const { text } = source
    const close = source.bracketEnd(start)
    if (close === -1 || text[close + 1] !== "{" || text[close + 2] === "{") return undefined
    const attrs = this.attributes(source, close + 1, fail)
    if (!attrs) return undefined
    const label = this.scan(text.slice(start + 1, close), source.lineAt(start), depth + 1)
    return { text: this.placeholder({ tag: "span", props: attrs.props, label }), end: attrs.end }
  }

  private attributes(source: ScanText, start: number, fail: Fail): { props: MdProps; end: number } | undefined {
    const { text } = source
    const end = source.braceEnd(start)
    if (end === -1) fail(start, text.slice(start).split("\n")[0]!.trimEnd(), "is not closed by }")
    const props = attributeList(text.slice(start + 1, end), (subject, problem) => fail(start, subject, problem))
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
