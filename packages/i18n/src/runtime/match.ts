import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5845 } from "../diagnostics/HAMUR_E5845.ts"
import { HAMUR_E5848 } from "../diagnostics/HAMUR_E5848.ts"
import { HAMUR_E5849 } from "../diagnostics/HAMUR_E5849.ts"

export type MixedPart = string | { param: string; optional?: true }

export type Segment =
  | { kind: "static"; text: string }
  | { kind: "mixed"; parts: MixedPart[] }
  | { kind: "param"; name: string }
  | { kind: "optional"; name: string }
  | { kind: "catchAll"; name: string }
  | { kind: "optionalCatchAll"; name: string }

/** `#hamur/i18n/routes`: each base route name's pattern per locale code, and the codes that have a URL prefix. */
export interface RouteTable {
  copies: string[]
  routes: Record<string, Record<string, string>>
  /** Paths that match like `routes` but are never built: the default locale's prefixed copies under `prefix_and_default`. */
  aliases?: Record<string, Record<string, string>>
  /** Base route name → the codes whose copy is `false` (`i18n.pages`); the path such a copy would have had is in `routes`, but no page answers it. */
  missing?: Record<string, string[]>
  /** Locale code → origin; every code then has a path in `routes`, and `copies` is empty. */
  domains?: Record<string, string>
}

export interface PathMatch {
  name: string
  code: string
  params: Record<string, string | string[]>
}

const NAME = /^[A-Za-z_][A-Za-z0-9_]*/

function splitPath(path: string): string[] {
  const start = path.startsWith("/") ? 1 : 0
  const end = path.length > start && path.endsWith("/") ? path.length - 1 : path.length
  return end <= start ? [] : path.slice(start, end).split("/")
}

const SEPARATORS = "-_.~"

/** The run of `-_.~` that leaves with the optional param at `index` of a mixed segment: after it, or before it when it ends the segment. */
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

function parseSegment(text: string): Segment {
  if (text.startsWith("**:")) {
    const optional = text.endsWith("?")
    const name = text.slice(3, optional ? -1 : undefined)
    if (NAME.exec(name)?.[0] !== name) throw new Error(`bad catch-all name in "${text}"`)
    return { kind: optional ? "optionalCatchAll" : "catchAll", name }
  }
  if (!text.includes(":") && !text.includes("\\")) return { kind: "static", text }
  const parts: MixedPart[] = []
  let literal = ""
  let stray = false
  let i = 0
  while (i < text.length) {
    if (text[i] === "\\") {
      if (i === text.length - 1) throw new Error(`trailing "\\" in "${text}"`)
      literal += text[i + 1]
      i += 2
      continue
    }
    if (text[i] !== ":") {
      if (text[i] === "?") stray = true
      literal += text[i++]
      continue
    }
    const name = NAME.exec(text.slice(i + 1))?.[0]
    if (!name) throw new Error(`missing param name in "${text}"`)
    if (literal) parts.push(literal)
    else if (parts.length > 0) throw new Error(`params in "${text}" need text between them`)
    literal = ""
    i += 1 + name.length
    const optional = text[i] === "?"
    if (optional) i++
    if (optional && parts.length === 0 && i === text.length) return { kind: "optional", name }
    parts.push(optional ? { param: name, optional: true } : { param: name })
  }
  if (parts.length === 0) return { kind: "static", text: literal }
  if (literal) parts.push(literal)
  if (stray) throw new Error(`unexpected "?" in "${text}"`)
  const params = parts.filter((part) => typeof part !== "string")
  if (params.length > 1 && params.some((part) => part.optional))
    throw new Error(`an optional param in "${text}" cannot share the segment with another param`)
  const [only] = parts
  return parts.length === 1 && typeof only !== "string"
    ? { kind: "param", name: only!.param }
    : { kind: "mixed", parts }
}

/** The segments of a route pattern; throws when it is not one. */
export function parsePattern(pattern: string): Segment[] {
  if (!pattern.startsWith("/")) throw new Error('must start with "/"')
  const segments = splitPath(pattern).map((text) => {
    if (text === "") throw new Error("empty segment")
    return parseSegment(text)
  })
  const names = new Set<string>()
  segments.forEach((segment, index) => {
    for (const name of paramsOf(segment)) {
      if (names.has(name)) throw new Error(`duplicate param "${name}"`)
      names.add(name)
    }
    if (
      (segment.kind === "optional" || segment.kind === "catchAll" || segment.kind === "optionalCatchAll") &&
      index !== segments.length - 1
    ) {
      throw new Error(`"${segment.kind}" segment must be last`)
    }
  })
  return segments
}

const OPTIONAL_SEGMENT = /^:[A-Za-z_][A-Za-z0-9_]*\?$/

/** The two patterns of a path with an optional param that fills a segment, with that param and without it; `undefined` for any other path. */
export function optionalForms(path: string): [present: string, absent: string] | undefined {
  const segments = splitPath(path)
  const at = segments.findIndex((text) => OPTIONAL_SEGMENT.test(text))
  if (at === -1) return undefined
  const present = segments.with(at, segments[at]!.slice(0, -1))
  return [`/${present.join("/")}`, `/${segments.toSpliced(at, 1).join("/")}`]
}

/** The router patterns of a page path, as the core expands it: two when an optional param stands before other segments. */
export function expandOptional(path: string): string[] {
  const inner = splitPath(path)
    .slice(0, -1)
    .some((text) => OPTIONAL_SEGMENT.test(text))
  return inner && path.startsWith("/") ? optionalForms(path)! : [path]
}

/** The segments of a page path, in which one optional param may stand before others; throws when it is not one. */
export function parsePagePath(path: string): Segment[] {
  const at = splitPath(path).findIndex((text) => OPTIONAL_SEGMENT.test(text))
  return parsePattern(expandOptional(path)[0]!).map((segment, index) =>
    index === at && segment.kind === "param" ? { kind: "optional", name: segment.name } : segment,
  )
}

function paramsOf(segment: Segment): string[] {
  if (segment.kind === "static") return []
  if (segment.kind === "mixed") return segment.parts.flatMap((part) => (typeof part === "string" ? [] : [part.param]))
  return [segment.name]
}

interface Leaf {
  data: { name: string; code: string }
  names: string[]
  catchAll?: string
}

interface Node {
  statics?: Map<string, Node>
  mixed?: { key: string; regex: RegExp; literal: number; optional: boolean; node: Node }[]
  param?: Node
  route?: Leaf
  optional?: Leaf
  catchAll?: Leaf
  optionalCatchAll?: Leaf
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&")

function mixedRegex(parts: MixedPart[]): RegExp {
  const at = parts.findIndex((part) => typeof part !== "string" && part.optional)
  const { side, run }: ReturnType<typeof optionalRun> = at === -1 ? { side: "after", run: "" } : optionalRun(parts, at)
  const source = parts
    .map((part, index) => {
      if (typeof part === "string") {
        if (at === -1 || index !== at + (side === "after" ? 1 : -1)) return escapeRegex(part)
        return escapeRegex(side === "after" ? part.slice(run.length) : part.slice(0, part.length - run.length))
      }
      if (!part.optional) return "(.+?)"
      return side === "after" ? `(?:(.+?)${escapeRegex(run)})?` : `(?:${escapeRegex(run)}(.+?))?`
    })
    .join("")
  return new RegExp(`^${source}$`)
}

function insert(root: Node, segments: Segment[], data: Leaf["data"]): void {
  const names: string[] = []
  let node = root
  let slot: "route" | "optional" | "catchAll" | "optionalCatchAll" = "route"
  let catchAll: string | undefined
  for (const segment of segments) {
    if (segment.kind === "static") {
      node.statics ??= new Map()
      let next = node.statics.get(segment.text)
      if (!next) node.statics.set(segment.text, (next = {}))
      node = next
    } else if (segment.kind === "mixed") {
      const key = segment.parts
        .map((part) => (typeof part === "string" ? part : part.optional ? "\0?\0" : "\0"))
        .join("")
      names.push(...paramsOf(segment))
      node.mixed ??= []
      let child = node.mixed.find((entry) => entry.key === key)
      if (!child) {
        const regex = mixedRegex(segment.parts)
        const literal = segment.parts.reduce((sum, part) => sum + (typeof part === "string" ? part.length : 0), 0)
        node.mixed.push(
          (child = {
            key,
            regex,
            literal,
            optional: segment.parts.some((part) => typeof part !== "string" && part.optional === true),
            node: {},
          }),
        )
        node.mixed.sort((a, b) => Number(a.optional) - Number(b.optional) || b.literal - a.literal)
      }
      node = child.node
    } else if (segment.kind === "param") {
      names.push(segment.name)
      node = node.param ??= {}
    } else if (segment.kind === "optional") {
      names.push(segment.name)
      slot = "optional"
    } else {
      catchAll = segment.name
      slot = segment.kind
    }
  }
  node[slot] ??= { data, names, ...(catchAll !== undefined ? { catchAll } : {}) }
}

function leafMatch(leaf: Leaf, captured: Array<string | undefined>, rest: string[]): PathMatch {
  const params: Record<string, string | string[]> = {}
  leaf.names.forEach((name, index) => {
    if (captured[index] !== undefined) params[name] = captured[index]!
  })
  if (leaf.catchAll !== undefined) params[leaf.catchAll] = rest
  return { ...leaf.data, params }
}

function walk(
  node: Node,
  segments: string[],
  index: number,
  captured: Array<string | undefined>,
): PathMatch | undefined {
  if (index === segments.length) {
    const leaf = node.route ?? node.optional ?? node.optionalCatchAll
    return leaf && leafMatch(leaf, captured, [])
  }
  const segment = segments[index]!
  const next = node.statics?.get(segment)
  const viaStatic = next && walk(next, segments, index + 1, captured)
  if (viaStatic) return viaStatic
  if (segment !== "") {
    for (const child of node.mixed ?? []) {
      const found = child.regex.exec(segment)
      if (!found) continue
      const depth = captured.length
      captured.push(...found.slice(1))
      const match = walk(child.node, segments, index + 1, captured)
      if (match) return match
      captured.length = depth
    }
    if (node.param) {
      captured.push(segment)
      const match = walk(node.param, segments, index + 1, captured)
      if (match) return match
      captured.pop()
    }
    if (index === segments.length - 1 && node.optional) return leafMatch(node.optional, [...captured, segment], [])
  }
  const all = node.catchAll ?? node.optionalCatchAll
  return all && leafMatch(all, captured, segments.slice(index))
}

function encodeParam(value: string): string {
  return encodeURIComponent(value)
}

export interface Matcher {
  /** The base route name, locale code and params of an app path; one trailing `/` is ignored and segments are percent-decoded. */
  matchPath(path: string): PathMatch | undefined
  /** The app path of a base route name in a locale, its params filled in. */
  buildPath(name: string, code: string, params?: Record<string, string | string[]>): string
}

/** The matcher over `#hamur/i18n/routes`, ranking as the core router does. */
export function createMatcher(table: RouteTable): Matcher {
  const root: Node = {}
  const parsed = new Map<string, Segment[]>()
  for (const [name, patterns] of Object.entries(table.routes)) {
    for (const [code, pattern] of Object.entries(patterns)) {
      parsed.set(`${name}\0${code}`, parsePagePath(pattern))
      for (const path of expandOptional(pattern)) insert(root, parsePattern(path), { name, code })
    }
  }
  for (const [name, patterns] of Object.entries(table.aliases ?? {})) {
    for (const [code, pattern] of Object.entries(patterns))
      for (const path of expandOptional(pattern)) insert(root, parsePattern(path), { name, code })
  }
  return {
    matchPath(path) {
      const segments = splitPath(path)
      try {
        for (let i = 0; i < segments.length; i++)
          if (segments[i]!.includes("%")) segments[i] = decodeURIComponent(segments[i]!)
      } catch {
        return undefined
      }
      return walk(root, segments, 0, [])
    },
    buildPath(name, code, params = {}) {
      const segments = parsed.get(`${name}\0${code}`)
      if (!segments) {
        if (!table.routes[name]) throw new DiagnosticError(HAMUR_E5845, { name })
        throw new DiagnosticError(HAMUR_E5848, { name, code })
      }
      const value = (param: string): string | string[] | undefined => params[param]
      const required = (param: string): string => {
        const given = value(param)
        const text = Array.isArray(given) ? given.join("/") : given
        if (text === undefined || text === "") throw new DiagnosticError(HAMUR_E5849, { name, param })
        return text
      }
      const out: string[] = []
      for (const segment of segments) {
        if (segment.kind === "static") out.push(segment.text)
        else if (segment.kind === "mixed") {
          const optional = segment.parts.find((part) => typeof part !== "string" && part.optional) as
            { param: string } | undefined
          const absent = optional !== undefined && (value(optional.param) === undefined || value(optional.param) === "")
          const at = segment.parts.findIndex((part) => part === optional)
          const { side, run } = absent ? optionalRun(segment.parts, at) : { side: "after" as const, run: "" }
          out.push(
            segment.parts
              .flatMap((part, index) => {
                if (typeof part !== "string")
                  return absent && part === optional ? [] : [encodeParam(required(part.param))]
                if (!absent || index !== at + (side === "after" ? 1 : -1)) return [part]
                return [side === "after" ? part.slice(run.length) : part.slice(0, part.length - run.length)]
              })
              .join(""),
          )
        } else if (segment.kind === "param") out.push(encodeParam(required(segment.name)))
        else {
          const given = value(segment.name)
          const list = given === undefined ? [] : Array.isArray(given) ? given : [given]
          if (segment.kind === "catchAll" && list.length === 0) required(segment.name)
          out.push(...list.filter((part) => part !== "").map(encodeParam))
        }
      }
      return `/${out.join("/")}`
    },
  }
}
