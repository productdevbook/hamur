import { optionalRun, parsePattern, splitPath, type MixedPart, type PatternOptions } from "./pattern.ts"

export class MalformedPathError extends Error {
  readonly status = 400
  constructor(path: string) {
    super(`Malformed URL escape in path "${path}"`)
    this.name = "MalformedPathError"
  }
}

export class DuplicateRouteError extends Error {
  constructor(pattern: string, existing: string) {
    super(`Route "${pattern}" conflicts with "${existing}"`)
    this.name = "DuplicateRouteError"
  }
}

export interface RouteMatch<T> {
  data: T
  params: Record<string, string | string[]>
  /** Under `caseSensitive: false`, the path with the matched static text lower-cased, set only when that changed it. */
  canonical?: string
}

export interface RouterOptions extends PatternOptions {
  /** `false` compares the static text of patterns and paths lower-cased; params keep their case. */
  caseSensitive?: boolean
}

/** `false` makes the param a dead end, and matching falls back to the next ranked route. */
export type ParamMatcher = (value: string) => boolean

export interface InsertOptions {
  /** Param name → matcher; a catch-all's matcher gets its segments joined by `/`. */
  matchers?: Record<string, ParamMatcher>
}

export interface Router<T> {
  insert(pattern: string, data: T, options?: InsertOptions): void
  match(path: string): RouteMatch<T> | undefined
  /** Every inserted route in the order `match` tries them: at each node its own route, then static, mixed and param children, then the optional, catch-all and optional catch-all routes. */
  list(): Array<{ pattern: string; data: T }>
}

interface Leaf<T> {
  pattern: string
  data: T
  names: string[]
  catchAll?: string
  matcher: ParamMatcher | undefined
}

interface MixedChild<T> {
  key: string
  regex: RegExp
  literalLength: number
  /** A segment with an optional param ranks after those with required ones. */
  optional: boolean
  matchers: Array<ParamMatcher | undefined>
  node: Node<T>
}

interface ParamChild<T> {
  matcher: ParamMatcher | undefined
  node: Node<T>
}

interface Node<T> {
  statics: Map<string, Node<T>> | undefined
  mixed: MixedChild<T>[] | undefined
  param: ParamChild<T>[] | undefined
  route: Leaf<T> | undefined
  optional: Leaf<T>[] | undefined
  catchAll: Leaf<T>[] | undefined
  optionalCatchAll: Leaf<T>[] | undefined
}

function createNode<T>(): Node<T> {
  return {
    statics: undefined,
    mixed: undefined,
    param: undefined,
    route: undefined,
    optional: undefined,
    catchAll: undefined,
    optionalCatchAll: undefined,
  }
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&")
}

const matcherIds = new WeakMap<ParamMatcher, number>()
let lastMatcherId = 0

function matcherKey(matcher: ParamMatcher | undefined): string {
  if (!matcher) return ""
  let id = matcherIds.get(matcher)
  if (id === undefined) matcherIds.set(matcher, (id = ++lastMatcherId))
  return String(id)
}

function mixedKey(parts: MixedPart[], matchers: Array<ParamMatcher | undefined>, fold: boolean): string {
  let index = 0
  return parts
    .map((p) =>
      typeof p === "string"
        ? fold
          ? p.toLowerCase()
          : p
        : `\0${p.optional ? "?" : ""}${matcherKey(matchers[index++])}\0`,
    )
    .join("")
}

/** A matcher before none; the order of insertion among the rest. */
function insertRanked<I extends { matcher: ParamMatcher | undefined }>(list: I[], item: I): void {
  if (!item.matcher) {
    list.push(item)
    return
  }
  const firstPlain = list.findIndex((other) => !other.matcher)
  list.splice(firstPlain === -1 ? list.length : firstPlain, 0, item)
}

function mixedRegex(parts: MixedPart[], fold: boolean): RegExp {
  const at = parts.findIndex((p) => typeof p !== "string" && p.optional)
  const { side, run }: ReturnType<typeof optionalRun> = at === -1 ? { side: "after", run: "" } : optionalRun(parts, at)
  const source = parts
    .map((p, index) => {
      if (typeof p === "string") {
        if (at === -1 || index !== at + (side === "after" ? 1 : -1)) return escapeRegex(p)
        return escapeRegex(side === "after" ? p.slice(run.length) : p.slice(0, p.length - run.length))
      }
      if (!p.optional) return "(.+?)"
      return side === "after" ? `(?:(.+?)${escapeRegex(run)})?` : `(?:${escapeRegex(run)}(.+?))?`
    })
    .join("")
  return new RegExp(`^${source}$`, fold ? "di" : "")
}

/** `segment` with the text outside the captures of `match` lower-cased. */
function foldedSegment(segment: string, match: RegExpExecArray): string {
  let folded = ""
  let at = 0
  for (const span of match.indices!.slice(1)) {
    if (!span) continue
    folded += segment.slice(at, span[0]).toLowerCase() + segment.slice(span[0], span[1])
    at = span[1]
  }
  return folded + segment.slice(at).toLowerCase()
}

export function createRouter<T>({ caseSensitive = true, ...syntax }: RouterOptions = {}): Router<T> {
  const root = createNode<T>()
  const fold = !caseSensitive

  function insert(pattern: string, data: T, options?: InsertOptions): void {
    const segments = parsePattern(pattern, syntax)
    const matcherOf = (name: string) => options?.matchers?.[name]
    const names: string[] = []
    let node = root
    let leafSlot: "route" | "optional" | "catchAll" | "optionalCatchAll" = "route"
    let catchAll: string | undefined
    let terminal: ParamMatcher | undefined

    for (const segment of segments) {
      switch (segment.kind) {
        case "static": {
          node.statics ??= new Map()
          const text = fold ? segment.text.toLowerCase() : segment.text
          let next = node.statics.get(text)
          if (!next) node.statics.set(text, (next = createNode()))
          node = next
          break
        }
        case "mixed": {
          const matchers: Array<ParamMatcher | undefined> = []
          for (const part of segment.parts) {
            if (typeof part === "string") continue
            names.push(part.param)
            matchers.push(matcherOf(part.param))
          }
          const key = mixedKey(segment.parts, matchers, fold)
          node.mixed ??= []
          let child = node.mixed.find((m) => m.key === key)
          if (!child) {
            child = {
              key,
              regex: mixedRegex(segment.parts, fold),
              optional: segment.parts.some((p) => typeof p !== "string" && p.optional === true),
              literalLength: segment.parts.reduce<number>((sum, p) => sum + (typeof p === "string" ? p.length : 0), 0),
              matchers,
              node: createNode(),
            }
            node.mixed.push(child)
            node.mixed.sort(
              (a, b) =>
                Number(a.optional) - Number(b.optional) ||
                b.literalLength - a.literalLength ||
                b.matchers.filter(Boolean).length - a.matchers.filter(Boolean).length,
            )
          }
          node = child.node
          break
        }
        case "param": {
          names.push(segment.name)
          const matcher = matcherOf(segment.name)
          node.param ??= []
          let child = node.param.find((candidate) => candidate.matcher === matcher)
          if (!child) {
            child = { matcher, node: createNode() }
            insertRanked(node.param, child)
          }
          node = child.node
          break
        }
        case "optional":
          names.push(segment.name)
          terminal = matcherOf(segment.name)
          leafSlot = "optional"
          break
        case "catchAll":
          catchAll = segment.name
          terminal = matcherOf(segment.name)
          leafSlot = "catchAll"
          break
        case "optionalCatchAll":
          catchAll = segment.name
          terminal = matcherOf(segment.name)
          leafSlot = "optionalCatchAll"
          break
      }
    }

    const leaf: Leaf<T> = { pattern, data, names, catchAll, matcher: terminal }
    if (leafSlot === "route") {
      if (node.route) throw new DuplicateRouteError(pattern, node.route.pattern)
      node.route = leaf
      return
    }
    const slot = (node[leafSlot] ??= [])
    const existing = slot.find((candidate) => candidate.matcher === terminal)
    if (existing) throw new DuplicateRouteError(pattern, existing.pattern)
    insertRanked(slot, leaf)
  }

  function build(leaf: Leaf<T>, captured: Array<string | undefined>, rest: string[]): RouteMatch<T> {
    const params: Record<string, string | string[]> = {}
    for (let i = 0; i < leaf.names.length; i++) {
      if (captured[i] !== undefined) params[leaf.names[i]!] = captured[i]!
    }
    if (leaf.catchAll !== undefined) params[leaf.catchAll] = rest
    return { data: leaf.data, params }
  }

  // Under `fold`, `folded[i]` is segment i as the canonical path writes it, set only when that differs from the request.
  function walk(
    node: Node<T>,
    segments: string[],
    index: number,
    captured: Array<string | undefined>,
    folded: Array<string | undefined>,
  ): RouteMatch<T> | undefined {
    if (index === segments.length) {
      const leaf = node.route ?? node.optional?.[0] ?? node.optionalCatchAll?.[0]
      return leaf && build(leaf, captured, [])
    }
    const segment = segments[index]!
    const last = index === segments.length - 1

    const key = fold ? segment.toLowerCase() : segment
    const staticChild = node.statics?.get(key)
    if (staticChild) {
      if (fold) folded[index] = key === segment ? undefined : key
      const found = walk(staticChild, segments, index + 1, captured, folded)
      if (found) return found
    }

    if (node.mixed && segment !== "") {
      for (const child of node.mixed) {
        const m = child.regex.exec(segment)
        if (!m) continue
        if (child.matchers.some((matcher, i) => matcher && m[i + 1] !== undefined && !matcher(m[i + 1]!))) continue
        const depth = captured.length
        for (let i = 1; i < m.length; i++) captured.push(m[i])
        if (fold) {
          const text = foldedSegment(segment, m)
          folded[index] = text === segment ? undefined : text
        }
        const found = walk(child.node, segments, index + 1, captured, folded)
        if (found) return found
        captured.length = depth
      }
    }

    if (node.param && segment !== "") {
      for (const child of node.param) {
        if (child.matcher && !child.matcher(segment)) continue
        captured.push(segment)
        folded[index] = undefined
        const found = walk(child.node, segments, index + 1, captured, folded)
        if (found) return found
        captured.pop()
      }
    }

    if (last && node.optional && segment !== "") {
      const leaf = node.optional.find((candidate) => !candidate.matcher || candidate.matcher(segment))
      if (leaf) {
        folded[index] = undefined
        return build(leaf, [...captured, segment], [])
      }
    }
    if (!node.catchAll && !node.optionalCatchAll) return undefined
    folded.length = index
    const rest = segments.slice(index)
    const joined = rest.join("/")
    const catchAll = node.catchAll?.find((candidate) => !candidate.matcher || candidate.matcher(joined))
    if (catchAll) return build(catchAll, captured, rest)
    const optionalCatchAll = node.optionalCatchAll?.find((candidate) => !candidate.matcher || candidate.matcher(joined))
    if (optionalCatchAll) return build(optionalCatchAll, captured, rest)
    return undefined
  }

  function leavesOf(node: Node<T>): Leaf<T>[] {
    return [
      ...(node.route ? [node.route] : []),
      ...[...(node.statics?.values() ?? [])].flatMap(leavesOf),
      ...(node.mixed ?? []).flatMap((child) => leavesOf(child.node)),
      ...(node.param ?? []).flatMap((child) => leavesOf(child.node)),
      ...(node.optional ?? []),
      ...(node.catchAll ?? []),
      ...(node.optionalCatchAll ?? []),
    ]
  }

  return {
    insert,
    list: () => leavesOf(root).map(({ pattern, data }) => ({ pattern, data })),
    match(path) {
      const raw = splitPath(path)
      const segments = fold ? [...raw] : raw
      for (let i = 0; i < segments.length; i++) {
        const segment = segments[i]!
        if (segment.includes("%")) {
          try {
            segments[i] = decodeURIComponent(segment)
          } catch {
            throw new MalformedPathError(path)
          }
        }
      }
      if (!fold) return walk(root, segments, 0, [], [])
      const folded: Array<string | undefined> = []
      const found = walk(root, segments, 0, [], folded)
      if (!found || !folded.some((text) => text !== undefined)) return found
      const canonical = raw
        .map((segment, at) => (folded[at] === undefined ? segment : encodeURIComponent(folded[at]!)))
        .join("/")
      return { ...found, canonical: `/${canonical}${raw.length && path.endsWith("/") ? "/" : ""}` }
    },
  }
}
