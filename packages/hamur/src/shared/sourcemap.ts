const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
const DIGITS = new Int8Array(128).fill(-1)
for (let i = 0; i < BASE64.length; i++) DIGITS[BASE64.charCodeAt(i)] = i

export interface RawSourceMap {
  sources: string[]
  sourcesContent?: Array<string | null>
  sourceRoot?: string
  mappings: string
}

const IGNORED_SOURCE =
  /(?:^|\/)(?:node_modules\/|packages\/hamur\/src\/runtime\/|packages\/adapter-[^/]+\/src\/runtime\/)/

/** The indices of the sources under `node_modules/` or in Hamur's own runtime, for `x_google_ignoreList`. */
export function ignoreListOf(sources: readonly string[]): number[] {
  const list: number[] = []
  sources.forEach((source, index) => {
    if (IGNORED_SOURCE.test(source.replaceAll("\\", "/"))) list.push(index)
  })
  return list
}

/** `map` with `x_google_ignoreList` set from its `sources`. */
export function withIgnoreList<T extends { sources: string[] }>(map: T): T & { x_google_ignoreList: number[] } {
  return { ...map, x_google_ignoreList: ignoreListOf(map.sources) }
}

export interface OriginalPosition {
  source: string
  /** 1-based. */
  line: number
  /** 1-based. */
  column: number
  content?: string
}

type Segment = [generatedColumn: number, source: number, line: number, column: number]
/** Code from this column on, up to the next segment, comes from no source. */
type Unmapped = [generatedColumn: number]

function decodeLine(text: string, state: { source: number; line: number; column: number }): Array<Segment | Unmapped> {
  const segments: Array<Segment | Unmapped> = []
  let generated = 0
  for (const part of text.split(",")) {
    if (!part) continue
    const values = decodeValues(part)
    generated += values[0]!
    if (values.length < 4) {
      segments.push([generated])
      continue
    }
    state.source += values[1]!
    state.line += values[2]!
    state.column += values[3]!
    segments.push([generated, state.source, state.line, state.column])
  }
  return segments
}

function mappedLine(text: string, state: { source: number; line: number; column: number }): Segment[] {
  return decodeLine(text, state).filter((segment): segment is Segment => segment.length === 4)
}

function encode(value: number): string {
  let rest = value < 0 ? (-value << 1) | 1 : value << 1
  let out = ""
  do {
    let digit = rest & 31
    rest >>>= 5
    if (rest > 0) digit |= 32
    out += BASE64[digit]
  } while (rest > 0)
  return out
}

/** Decode one segment into a reusable buffer and stop at its delimiter. */
function readSegment(text: string, start: number, values: number[]): number {
  let value = 0
  let shift = 0
  let count = 0
  let i = start
  for (; i < text.length; i++) {
    const char = text.charCodeAt(i)
    if (char === 44 || char === 59) break // comma or semicolon
    const digit = DIGITS[char]
    if (digit === undefined || digit < 0) {
      const part = text.slice(start).split(/[,;]/, 1)[0]
      throw new SyntaxError(`Invalid source map mapping "${part}"`)
    }
    value += (digit & 31) << shift
    if (digit & 32) shift += 5
    else {
      values[count++] = value & 1 ? -(value >>> 1) : value >>> 1
      value = 0
      shift = 0
    }
  }
  values.length = count
  return i
}

function decodeValues(part: string): number[] {
  const values: number[] = []
  readSegment(part, 0, values)
  return values
}

/** A text replacement on one generated line, zero-based: segments at or after `end` move by `delta`. */
export interface ColumnShift {
  line: number
  end: number
  delta: number
}

/** `mappings` with the generated columns moved by same-line replacements; every other field is kept. */
export function shiftMappings(mappings: string, shifts: ColumnShift[]): string {
  const byLine = new Map<number, ColumnShift[]>()
  for (const shift of shifts) byLine.set(shift.line, [...(byLine.get(shift.line) ?? []), shift])
  if (byLine.size === 0) return mappings
  return mappings
    .split(";")
    .map((text, line) => {
      const lineShifts = byLine.get(line)
      if (!lineShifts) return text
      let generated = 0
      let previous = 0
      return text
        .split(",")
        .map((part) => {
          if (!part) return part
          const values = decodeValues(part)
          generated += values[0]!
          let moved = generated
          for (const shift of lineShifts) if (generated >= shift.end) moved += shift.delta
          values[0] = moved - previous
          previous = moved
          return values.map(encode).join("")
        })
        .join(",")
    })
    .join(";")
}

/** `mappings` with the columns in each source moved by same-line replacements in its text, listed by the source's index; every other field is kept. */
export function shiftSourceColumns(mappings: string, shifts: ReadonlyArray<readonly ColumnShift[]>): string {
  let source = 0
  let line = 0
  let column = 0
  let previous = 0
  return mappings
    .split(";")
    .map((text) =>
      text
        .split(",")
        .map((part) => {
          const values = part ? decodeValues(part) : []
          if (values.length < 4) return part
          source += values[1]!
          line += values[2]!
          column += values[3]!
          let moved = column
          for (const shift of shifts[source] ?? []) if (shift.line === line && column >= shift.end) moved += shift.delta
          values[3] = moved - previous
          previous = moved
          return values.map(encode).join("")
        })
        .join(","),
    )
    .join(";")
}

function decodeMappings(mappings: string): Array<Array<Segment | Unmapped>> {
  const state = { source: 0, line: 0, column: 0 }
  return mappings.split(";").map((text) => decodeLine(text, state))
}

/**
 * `outer` maps a file to the one file it was made from, `inner` maps that file to its sources; the result
 * maps the first file to `inner`'s sources, with `outer`'s names. A list has the mappings of each source of `outer`
 * over one file of its own: the sources keep their indices, and one without mappings its positions. Code that either map
 * says comes from no source stays so, or it would take the position of the code before it on the line.
 */
export function composeMappings(outer: string, inner: string | ReadonlyArray<string | undefined>): string {
  const single = typeof inner === "string"
  const decoded = (single ? [inner] : inner).map((mappings) =>
    mappings === undefined ? undefined : decodeMappings(mappings),
  )
  const at = { source: 0, line: 0, column: 0, name: 0 }
  const last = { source: 0, line: 0, column: 0, name: 0 }
  return outer
    .split(";")
    .map((text) => {
      let generated = 0
      let previous = 0
      let mapped = false
      const encoded: string[] = []
      const unmapped = () => {
        if (!mapped) return
        encoded.push(encode(generated - previous))
        previous = generated
        mapped = false
      }
      for (const part of text.split(",")) {
        if (!part) continue
        const values = decodeValues(part)
        generated += values[0]!
        if (values.length < 4) {
          unmapped()
          continue
        }
        at.source += values[1]!
        at.line += values[2]!
        at.column += values[3]!
        if (values.length > 4) at.name += values[4]!
        const lines = decoded[single ? 0 : at.source]
        let found: Segment | undefined
        if (lines) {
          for (const segment of lines[at.line] ?? []) {
            if (segment[0] > at.column) break
            found = segment.length === 4 ? segment : undefined
          }
          if (found && !single) found = [found[0], at.source, found[2], found[3]]
        } else found = [at.column, at.source, at.line, at.column]
        if (!found) {
          unmapped()
          continue
        }
        let segment =
          encode(generated - previous) +
          encode(found[1] - last.source) +
          encode(found[2] - last.line) +
          encode(found[3] - last.column)
        if (values.length > 4) {
          segment += encode(at.name - last.name)
          last.name = at.name
        }
        previous = generated
        ;[, last.source, last.line, last.column] = found
        encoded.push(segment)
        mapped = true
      }
      return encoded.join(",")
    })
    .join(";")
}

/** One map to merge: `line` and `column` shift its generated side, `sourceLine` and `sourceColumn` the source side, all zero-based. */
export interface MapPiece {
  map: { mappings: string }
  line: number
  sourceLine?: number
  sourceColumn?: number
}

/** One `mappings` string over a single source, merged from the maps of the parts a module was joined from. */
export function mergeMappings(pieces: MapPiece[]): string {
  // Each piece has independent source deltas. Only segments on the same generated line can interleave.
  const starts = pieces
    .map((piece, index) => ({ piece, index, at: 0, line: 0, column: 0 }))
    .sort((a, b) => a.piece.line - b.piece.line)
  const active: typeof starts = []
  const values: number[] = []
  const row: [column: number, sourceLine: number, sourceColumn: number, piece: number][] = []
  let next = 0
  let written = 0
  let sourceLine = 0
  let sourceColumn = 0
  let out = ""
  for (let line = 0; next < starts.length || active.length; line++) {
    if (!active.length) {
      const first = starts[next++]!
      line = first.piece.line
      active.push(first)
    }
    while (starts[next]?.piece.line === line) active.push(starts[next++]!)
    row.length = 0
    let ordered = active.length === 1
    let kept = 0
    for (const cursor of active) {
      const {
        map: { mappings },
        sourceLine = 0,
        sourceColumn = 0,
      } = cursor.piece
      let column = 0
      while (cursor.at < mappings.length) {
        const start = cursor.at
        const end = readSegment(mappings, start, values)
        cursor.at = end + 1
        if (end > start) column += values[0]!
        if (values.length >= 4) {
          cursor.line += values[2]!
          cursor.column += values[3]!
          if (row.length && column < row[row.length - 1]![0]) ordered = false
          row.push([
            column,
            cursor.line + sourceLine,
            cursor.line === 0 ? cursor.column + sourceColumn : cursor.column,
            cursor.index,
          ])
        }
        if (mappings[end] !== ",") break
      }
      if (cursor.at < mappings.length) active[kept++] = cursor
    }
    active.length = kept
    if (!row.length || line < 0 || !Number.isInteger(line)) continue
    // Equal columns keep the input piece order, even when a later piece started on an earlier line.
    if (!ordered) row.sort((a, b) => a[0] - b[0] || a[3] - b[3])
    out += ";".repeat(line - written)
    written = line
    let column = 0
    for (let i = 0; i < row.length; i++) {
      const [col, srcLine, srcColumn] = row[i]!
      if (i) out += ","
      out += encode(col - column) + "A" + encode(srcLine - sourceLine) + encode(srcColumn - sourceColumn)
      column = col
      sourceLine = srcLine
      sourceColumn = srcColumn
    }
  }
  return out
}

const INLINE_MAP = /\/\/# sourceMappingURL=data:application\/json;base64,([A-Za-z0-9+/=]+)\s*$/
const INLINE_PREFIX = "//# sourceMappingURL=data:application/json;base64,"

/** A source map as a plugin or a transform writes it (v3). */
export interface SourceMapV3 extends RawSourceMap {
  version: 3
  names?: string[]
  file?: string
}

/** The map of an inline `sourceMappingURL` comment's base64 text; `undefined` when it is not JSON. */
export function decodeInlineMap(encoded: string): SourceMapV3 | undefined {
  try {
    return JSON.parse(
      new TextDecoder().decode(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0))),
    ) as SourceMapV3
  } catch {
    return undefined
  }
}

/** `content` without its trailing inline map comment: `tail` is the removed text, newline included, and `encoded` the map's base64. */
export function splitInlineMap(content: string): { code: string; tail: string; encoded?: string } {
  const at = content.lastIndexOf(INLINE_PREFIX)
  const match = at === -1 ? null : INLINE_MAP.exec(content.slice(at))
  if (!match) return { code: content, tail: "" }
  const start = at > 0 && content[at - 1] === "\n" ? at - 1 : at
  return { code: content.slice(0, start), tail: content.slice(start), encoded: match[1] }
}

/** `code` ending with `map` as an inline map comment. */
export function withInlineMap(code: string, map: SourceMapV3): string {
  const bytes = new TextEncoder().encode(JSON.stringify(map))
  let binary = ""
  for (let at = 0; at < bytes.length; at += 8192) binary += String.fromCharCode(...bytes.subarray(at, at + 8192))
  return `${code}\n${INLINE_PREFIX}${btoa(binary)}`
}

/** True when `content` ends with an inline source map comment. */
export function hasInlineMap(content: string): boolean {
  return INLINE_MAP.test(content)
}

const DATA_MAP = /\/\/[#@] sourceMappingURL=data:\S*/g

/** `written` with every line that is not in `code` blanked, so that it says nothing `code` does not; positions stay. */
function linesIn(written: string, code: string): string {
  return written
    .split("\n")
    .map((line) => (code.includes(line.trim()) ? line : line.replace(/\S/g, " ")))
    .join("\n")
}

/**
 * A browser bundle's map with the positions of each module that ends with an inline map taken through it, to the file as
 * written. The text of that file may hold what the build took out for the browser, such as server code, so only its lines
 * that are in the module Bun bundled stay, and no inline map is left in `sourcesContent`.
 */
export function throughInlineMaps<T extends RawSourceMap>(map: T): T {
  if (!map.sourcesContent?.some((content) => content?.includes("sourceMappingURL=data:"))) return map
  const inner: Array<string | undefined> = []
  const sourcesContent = map.sourcesContent.map((content, index) => {
    if (!content) return content
    const { code, encoded } = splitInlineMap(content)
    const bundled = code.replace(DATA_MAP, "")
    const module = encoded === undefined ? undefined : decodeInlineMap(encoded)
    if (module?.sources?.length !== 1 || typeof module.mappings !== "string") return bundled
    try {
      decodeMappings(module.mappings)
    } catch {
      return bundled
    }
    inner[index] = module.mappings
    const written = module.sourcesContent?.[0]
    return typeof written === "string" ? linesIn(written, bundled) : null
  })
  return { ...map, mappings: composeMappings(map.mappings, inner), sourcesContent }
}

/**
 * Bun's dev bundler ignores the `//# sourceMappingURL` a plugin puts at the end of its `contents`, as `Bun.build` does
 * without `inputSourcemaps`, and keeps the plugin output as the `content` of the position it maps to. When `content`
 * ends with an inline map, maps the position once more through it, to the original line, column and source text; any
 * other position comes back as it was.
 */
export function throughInlineMap(position: OriginalPosition): OriginalPosition {
  const encoded = position.content?.match(INLINE_MAP)?.[1]
  if (!encoded) return position
  const map = decodeInlineMap(encoded)
  if (!map) return position
  try {
    const inner = createSourceMapper(map)(position.line, position.column)
    return inner
      ? {
          source: position.source,
          line: inner.line,
          column: inner.column,
          ...(inner.content ? { content: inner.content } : {}),
        }
      : position
  } catch {
    return position
  }
}

/** Source map v3 lookup (decoded lazily, line by line): generated 1-based line and column → original position. */
export function createSourceMapper(map: RawSourceMap): (line: number, column: number) => OriginalPosition | undefined {
  const lines = map.mappings.split(";")
  const decoded: Segment[][] = []
  const state = { source: 0, line: 0, column: 0 }
  return (line, column) => {
    if (line < 1 || line > lines.length) return undefined
    while (decoded.length < line) decoded.push(mappedLine(lines[decoded.length]!, state))
    let found: Segment | undefined
    for (const segment of decoded[line - 1]!) {
      if (segment[0] > column - 1) break
      found = segment
    }
    if (!found) return undefined
    const source = map.sources[found[1]]
    if (source === undefined) return undefined
    const content = map.sourcesContent?.[found[1]] ?? undefined
    return {
      source: map.sourceRoot ? `${map.sourceRoot.replace(/\/?$/, "/")}${source}` : source,
      line: found[2] + 1,
      column: found[3] + 1,
      ...(content ? { content } : {}),
    }
  }
}
