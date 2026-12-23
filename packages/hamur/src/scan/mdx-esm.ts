import { closing, mask } from "../build/source-scan.ts"

/** One run of `import` and `export` statements of an MDX file: its lines from `start` up to `end`, and whether they parse. */
export interface EsmBlock {
  start: number
  end: number
  parsed: boolean
}

/** The open containers of a line: `0` for a block quote, the width of its indent for a list item. */
type Containers = number[]

const ESM_START = /^(?:import|export) /
const FENCE = /^\s*(?:(`{3,})[^`]*|(~{3,}).*)$/
const HEADING = /^\s*#{1,6}(?:\s|$)/
const UNDERLINE = /^\s*(?:=+|-+)\s*$/
const BREAK = /^\s*([-*_])(?:\s*\1){2,}\s*$/
const QUOTE = /^\s*> ?/
const ITEM = /^\s*(?:[-*+]|\d{1,9}[.)])(?:\s+|$)/
/** Where an item may not interrupt a paragraph: an empty one, and a number other than 1. */
const LATE_ITEM = /^\s*(?:(?:[-*+]|\d+[.)])\s*$|(?!0*1[.)])\d)/
const CLOSING_TAG = /^<\s*(?:\/[^>]*)?>/
const DEFINITION = /^\s*\[(?:[^\]\\]|\\.)+\]:\s*\S+(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*$/
/** The most characters one file gives to statements and expressions that go over a blank line or never end, beyond one look at each line. */
const MOST_READ = 1_000_000

const scanner = new Bun.Transpiler({ loader: "tsx" })
const blankLine = (line: string | undefined) => line === undefined || line.trim() === ""

function scans(code: string): boolean {
  try {
    scanner.scan(code)
    return true
  } catch {
    return false
  }
}

/** Whether the statements parse; Bun refuses the `export { name }` of a name that an earlier block imports, which MDX takes. */
function parses(code: string): boolean {
  if (scans(code)) return true
  const names = [...code.matchAll(/\bexport\s*\{([^}]*)\}(?!\s*from\b)/g)]
    .flatMap(([, list]) => list!.split(","))
    .map((name) => name.trim().split(/\s/)[0]!)
    .filter(Boolean)
  return names.length > 0 && scans(`${code}\nvar ${names.join()};`)
}

const expandTabs = (line: string): string =>
  line.includes("\t")
    ? line.replace(/^[^\t]*\t[\s>*+\-\t]*/, (start) => {
        let out = ""
        for (const char of start) out += char === "\t" ? " ".repeat(4 - (out.length % 4)) : char
        return out
      })
    : line

/** The offset after the `{…}` or the tag that opens `text`, or -1 when it does not end there. */
function constructEnd(text: string): number {
  if (text[0] === "{") return closing(mask(text, { jsx: true }), 0) + 1 || -1
  const closed = CLOSING_TAG.exec(text)
  if (closed) return closed[0].length
  const masked = mask(text, { jsx: true })
  for (let at = 1, depth = 0; at < masked.length; at++) {
    if (masked[at] === "{") depth++
    else if (masked[at] === "}") depth--
    else if (masked[at] === ">" && depth === 0) return at + 1
  }
  return -1
}

/**
 * Where the ESM of an MDX file stands, by the rules of MDX: a line opens it with `import ` or `export ` at its first column, in no
 * paragraph (that of a list or a quote goes on over such a line), code block, `{…}` or tag, and it ends at the first blank line up
 * to which it parses. A block that never parses ends at its first blank line; MDX's own compile reports it.
 */
export function esmBlocks(lines: readonly string[]): EsmBlock[] {
  const blocks: EsmBlock[] = []
  const last = lines.findLastIndex((line) => ESM_START.test(line))
  let left = MOST_READ
  let containers: Containers = []
  let fence: string | undefined
  let paragraph = false
  /** The paragraph holds link definitions alone, which no line under them makes a heading. */
  let definitions = false
  /** The number of containers without the item that the last line left empty, which a blank line closes. */
  let unopened: number | undefined

  /** `lines` from `start` in growing parts of whole lines, each with the line it ends before. */
  function* parts(start: number, first: number): Generator<{ text: string; end: number }> {
    for (let size = first; ; size *= 2) {
      const end = Math.min(start + size, lines.length)
      const text = lines.slice(start, end).join("\n")
      if (size > first && (left -= text.length) < 0) return
      yield { text, end }
      if (end === lines.length) return
    }
  }

  function esmEnd(start: number): { end: number; parsed: boolean } {
    let first = start + 1
    while (!blankLine(lines[first])) first++
    if (parses(lines.slice(start, first).join("\n"))) return { end: first, parsed: true }
    let checked = first
    for (const { text, end } of parts(start, (first - start) * 2)) {
      const masked = mask(text, { jsx: true }).split("\n")
      let depth = 0
      let template = false
      for (let at = start; at <= end; at++) {
        const ends = at > checked && blankLine(lines[at]) && (at < end || end === lines.length)
        if (ends && depth === 0 && !template) {
          checked = at
          const code = lines.slice(start, at).join("\n")
          if ((left -= code.length) < 0) return { end: first, parsed: false }
          if (parses(code)) return { end: at, parsed: true }
        }
        for (const char of masked[at - start] ?? "")
          if (char === "`") template = !template
          else if ("([{".includes(char)) depth++
          else if (")]}".includes(char)) depth--
      }
    }
    return { end: first, parsed: false }
  }

  /** The last line of the `{…}` and tags that take up whole lines from `start` on, whose text is `rest`; `undefined` when text stands beside them. */
  function flowEnd(start: number, rest: string): number | undefined {
    const indent = lines[start]!.length - rest.trimStart().length
    let line = start
    let from = Math.max(indent, 0)
    for (;;) {
      const quoted = containers.includes(0)
      let found: number | undefined
      for (const { text } of parts(line, 1)) {
        const end = constructEnd(text.slice(from))
        if (end !== -1) found = from + end
        if (found !== undefined || quoted) break
      }
      if (found === undefined) return undefined
      let after = found
      while (after > lines[line]!.length) after -= lines[line++]!.length + 1
      const tail = lines[line]!.slice(after)
      if (tail.trim() === "") return line
      from = lines[line]!.length - tail.trimStart().length
      if (!"{<".includes(lines[line]![from]!)) return undefined
    }
  }

  for (let at = 0; at <= last; at++) {
    const line = lines[at]!
    let rest = expandTabs(line)
    let matched = 0
    for (; matched < containers.length; matched++) {
      const size = containers[matched]!
      const quote = size === 0 ? QUOTE.exec(rest) : undefined
      if (quote) rest = rest.slice(quote[0].length)
      else if (size > 0 && blankLine(rest)) continue
      else if (size > 0 && blankLine(rest.slice(0, size))) rest = rest.slice(size)
      else break
    }
    const lazy = () => matched < containers.length
    if (fence !== undefined) {
      if (!lazy()) {
        const close = rest.trim()
        if (close.length >= fence.length && close === fence[0]!.repeat(close.length)) fence = undefined
        continue
      }
      fence = undefined
      paragraph = false
    }
    if (blankLine(rest)) {
      paragraph = false
      containers = containers.slice(0, Math.min(matched, unopened ?? matched))
      unopened = undefined
      continue
    }
    unopened = undefined
    for (;;) {
      const quote = QUOTE.exec(rest)
      const item = quote || BREAK.test(rest) ? undefined : ITEM.exec(rest)
      if (!quote && (!item || (paragraph && !lazy() && LATE_ITEM.test(rest)))) break
      containers = containers.slice(0, matched++)
      const empty = item?.[0].length === rest.length
      containers.push(quote ? 0 : empty ? rest.trimEnd().length + 1 : item![0].length)
      if (empty) unopened = matched - 1
      rest = rest.slice((quote ?? item)![0].length)
      paragraph = false
    }
    if (blankLine(rest)) continue
    if (!paragraph && rest === line && ESM_START.test(line)) {
      const block = { start: at, ...esmEnd(at) }
      blocks.push(block)
      containers = []
      at = block.end
      continue
    }
    const opened = FENCE.exec(rest)
    const flow = /^\s*[{<]/.test(rest) ? flowEnd(at, rest) : undefined
    if (opened) fence = opened[1] ?? opened[2]
    if (opened || flow !== undefined || HEADING.test(rest) || BREAK.test(rest)) paragraph = false
    else if (paragraph) {
      if (!definitions && !lazy() && UNDERLINE.test(rest)) paragraph = false
      definitions &&= DEFINITION.test(rest)
      continue
    } else {
      paragraph = true
      definitions = DEFINITION.test(rest)
    }
    containers = containers.slice(0, matched)
    if (flow !== undefined) at = flow
  }
  return blocks
}
