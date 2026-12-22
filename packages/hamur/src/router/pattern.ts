export type MixedPart = string | { param: string; optional?: true }

export type Segment =
  | { kind: "static"; text: string }
  | { kind: "mixed"; parts: MixedPart[] }
  | { kind: "param"; name: string }
  | { kind: "optional"; name: string }
  | { kind: "catchAll"; name: string }
  | { kind: "optionalCatchAll"; name: string }

export class InvalidPatternError extends Error {
  constructor(pattern: string, reason: string) {
    super(`Invalid route pattern "${pattern}": ${reason}`)
    this.name = "InvalidPatternError"
  }
}

const NAME = /^[A-Za-z_][A-Za-z0-9_]*/

export function splitPath(path: string): string[] {
  let start = 0
  let end = path.length
  if (path.charCodeAt(0) === 47) start = 1
  if (end > start && path.charCodeAt(end - 1) === 47) end--
  if (end <= start) return []
  return path.slice(start, end).split("/")
}

const OPTIONAL_SEGMENT = /^:[A-Za-z_][A-Za-z0-9_]*\?$/

/** Where an optional param stands before other segments, -1 for none. */
const innerOptional = (segments: string[]) =>
  segments.findIndex((text, index) => index < segments.length - 1 && OPTIONAL_SEGMENT.test(text))

/** The router patterns of a page path: an optional param before other segments gives two, with the segment and without it. */
export function expandOptional(path: string): string[] {
  const segments = splitPath(path)
  const at = innerOptional(segments)
  if (at === -1) return [path]
  const pattern = (...param: string[]) =>
    `${path.startsWith("/") ? "/" : ""}${[...segments.slice(0, at), ...param, ...segments.slice(at + 1)].join("/")}`
  return [pattern(segments[at]!.slice(0, -1)), pattern()]
}

const SEPARATORS = "-_.~"

/** The optional param at `index` of a mixed segment drops with the run of `-_.~` beside it, after it unless it ends the segment. */
export function optionalRun(parts: MixedPart[], index: number): { side: "before" | "after"; run: string } {
  const next = parts[index + 1]
  if (typeof next === "string") {
    let run = 0
    while (run < next.length && SEPARATORS.includes(next[run]!)) run++
    return { side: "after", run: next.slice(0, run) }
  }
  const previous = parts[index - 1] as string
  let run = previous.length
  while (run > 0 && SEPARATORS.includes(previous[run - 1]!)) run--
  return { side: "before", run: previous.slice(run) }
}

/** The text of a mixed segment: `value` gives each param's text, `undefined` for an optional one that is left out together with its run. */
export function fillMixed(
  parts: MixedPart[],
  value: (name: string) => string | undefined,
  literal: (text: string) => string = (text) => text,
): string {
  const at = parts.findIndex((part) => typeof part !== "string" && part.optional)
  let kept = parts
  if (at !== -1 && value((parts[at] as { param: string }).param) === undefined) {
    const { side, run } = optionalRun(parts, at)
    kept = parts.flatMap((part, index) => {
      if (index === at) return []
      if (index === at + (side === "after" ? 1 : -1))
        return [
          side === "after"
            ? (part as string).slice(run.length)
            : (part as string).slice(0, (part as string).length - run.length),
        ]
      return [part]
    })
  }
  return kept.map((part) => (typeof part === "string" ? literal(part) : (value(part.param) ?? ""))).join("")
}

/** `escapes: false` is the syntax of a server route, which is a literal: no `\` escape, no optional group. */
export interface PatternOptions {
  escapes?: boolean
}

function parseSegment(pattern: string, text: string, escapes: boolean): Segment {
  if (text.startsWith("**:")) {
    const optional = text.endsWith("?")
    const name = text.slice(3, optional ? -1 : undefined)
    if (!NAME.test(name) || NAME.exec(name)![0] !== name) {
      throw new InvalidPatternError(pattern, `bad catch-all name in "${text}"`)
    }
    return { kind: optional ? "optionalCatchAll" : "catchAll", name }
  }
  if (!text.includes(":") && !(escapes && text.includes("\\"))) return { kind: "static", text }

  const parts: MixedPart[] = []
  let literal = ""
  let stray = false
  let i = 0
  while (i < text.length) {
    const char = text[i]!
    if (escapes && char === "\\") {
      if (i === text.length - 1) throw new InvalidPatternError(pattern, `trailing "\\" in "${text}"`)
      literal += text[i + 1]
      i += 2
      continue
    }
    if (char !== ":") {
      if (char === "?") stray = true
      literal += char
      i++
      continue
    }
    const match = NAME.exec(text.slice(i + 1))
    if (!match) throw new InvalidPatternError(pattern, `missing param name in "${text}"`)
    if (literal) parts.push(literal)
    else if (parts.length > 0) {
      throw new InvalidPatternError(pattern, `params in "${text}" need text between them`)
    }
    literal = ""
    i += 1 + match[0].length
    const optional = text[i] === "?"
    if (optional) i++
    if (optional && parts.length === 0 && i === text.length) return { kind: "optional", name: match[0] }
    if (optional && !escapes) throw new InvalidPatternError(pattern, `unexpected "?" in "${text}"`)
    parts.push(optional ? { param: match[0], optional: true } : { param: match[0] })
  }
  if (parts.length === 0) return { kind: "static", text: literal }
  if (literal) parts.push(literal)
  if (stray) throw new InvalidPatternError(pattern, `unexpected "?" in "${text}"`)
  const params = parts.filter((part) => typeof part !== "string")
  if (params.length > 1 && params.some((part) => part.optional)) {
    throw new InvalidPatternError(pattern, `an optional param in "${text}" cannot share the segment with another param`)
  }
  if (parts.length === 1 && typeof parts[0] !== "string") {
    return { kind: "param", name: parts[0].param }
  }
  return { kind: "mixed", parts }
}

export function parsePattern(pattern: string, { escapes = true }: PatternOptions = {}): Segment[] {
  if (!pattern.startsWith("/")) throw new InvalidPatternError(pattern, 'must start with "/"')
  const segments = splitPath(pattern).map((text) => {
    if (text === "") throw new InvalidPatternError(pattern, "empty segment")
    return parseSegment(pattern, text, escapes)
  })
  const names = new Set<string>()
  segments.forEach((segment, index) => {
    const own =
      segment.kind === "static"
        ? []
        : segment.kind === "mixed"
          ? segment.parts.flatMap((p) => (typeof p === "string" ? [] : [p.param]))
          : [segment.name]
    for (const name of own) {
      if (names.has(name)) throw new InvalidPatternError(pattern, `duplicate param "${name}"`)
      names.add(name)
    }
    const terminal = segment.kind === "optional" || segment.kind === "catchAll" || segment.kind === "optionalCatchAll"
    if (terminal && index !== segments.length - 1) {
      throw new InvalidPatternError(pattern, `"${segment.kind}" segment must be last`)
    }
  })
  return segments
}

/** The param names of a page path. */
export function paramNames(path: string): string[] {
  return parsePagePath(path).flatMap((segment) =>
    segment.kind === "static"
      ? []
      : segment.kind === "mixed"
        ? segment.parts.flatMap((part) => (typeof part === "string" ? [] : [part.param]))
        : [segment.name],
  )
}

/** The segments of a page path, in which one optional param may stand before others. */
export function parsePagePath(path: string): Segment[] {
  const at = innerOptional(splitPath(path))
  return parsePattern(expandOptional(path)[0]!).map((segment, index) =>
    index === at && segment.kind === "param" ? { kind: "optional", name: segment.name } : segment,
  )
}
