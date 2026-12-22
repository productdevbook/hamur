import { createRouter, expandOptional, MalformedPathError, parsePagePath, type Router } from "../router/index.ts"
import {
  compilePattern,
  decodeSegment,
  fillRewrite,
  matchRule,
  pathSegments,
  type AppRule,
  type CompiledPattern,
} from "../shared/route-rules.ts"
import { payloadKey } from "../shared/payload-key.ts"
import { rewriteQuery } from "../shared/rewrite-query.ts"
import { stripBase } from "../shared/url.ts"
import { pagePatterns, type RouteTable } from "./routes.ts"

/** `#hamur/client-paths`: what the server answers that is not a page. Everything is below `app.baseURL`. */
export interface ClientPaths {
  /** Patterns of server routes that answer `GET`. */
  server: string[]
  /** Decoded file paths of `public/`; a directory with many files and no page under it is one `/<dir>/**` entry. */
  public: string[]
  /** Route-rule patterns whose merged rule has `proxy`. */
  proxy: string[]
  /** Route-rule patterns whose rule sets `appLayout` or `scripts`, with those only; the server matches the same table. */
  rules?: Record<string, AppRule>
  /** Route-rule patterns whose merged rule has `redirect`. */
  redirect: string[]
  /** The entries of each `redirect` pattern whose key is a list of conditional entries, as the client tests them; a `redirect` pattern absent here always redirects. */
  redirectWhen?: Record<string, ClientRuleEntry[]>
  /** Patterns of the pages whose payload file a navigation reads, least specific first; `!<pattern>` ends it for a narrower one. Absent in dev and on a static build. */
  prerender?: string[]
  /** The build writes `<baseURL>_payloads.json`: the pages read from their payload file that no `prerender` pattern covers, and the keys whose file holds nothing. `"all"`: `paths` names every page without a `load` that has something to read, so one it does not name has no file (a static build with `ssr: false`). Absent in dev, and with `ssr` off on a server preset. */
  payloads?: true | "all"
  /** `rewrite` rules as `[pattern, target]`, least specific first; a `null` target (a conditional rule) is a full load. */
  rewrite?: Array<[pattern: string, target: string | null]>
  /** Socket route patterns, each `true` when its `websocket` object literal sets `schema`, so `connectWebSocket` speaks JSON there. */
  sockets?: Array<[pattern: string, json: boolean]>
  /** The path of the synced state socket (`server.syncedState.path`, default `/_hamur/synced`), present only when `server.syncedState` is on. */
  synced?: string
  /** `server.fallbackProxy` is set, so a path no concrete page matches may be another origin's: a full load. Never the URL. */
  fallbackProxy?: true
  /** Present only when `app.caseSensitive` is `false`: the pages and the route-rule patterns match in any case. */
  caseSensitive?: false
}

/** A `when` condition as the client tests it against the URL; `server` is a header or a cookie, which only the server reads. */
export type ClientCondition =
  { type: "host"; value: string } | { type: "query"; key: string; value?: string } | { type: "server" }

/** One entry of a conditional rule list: whether it redirects, and its conditions. */
export interface ClientRuleEntry {
  redirect?: true
  has?: ClientCondition[]
  missing?: ClientCondition[]
}

export interface PageMatch {
  /** The matched page's route pattern. */
  pattern: string
  /** A server route matches the path with the same shape as the page (the server renders the page then). */
  sameShapeAsServer: boolean
}

/** The page for a path below `baseURL`, or undefined. */
export type PageProbe = (path: string) => PageMatch | undefined

export type PathReason = "public" | "rewrite" | "proxy" | "server-route" | "fallback-proxy" | "no-page" | "extension"

export const emptyClientPaths = (): ClientPaths => ({ server: [], public: [], proxy: [], redirect: [] })

interface CompiledCondition {
  type: ClientCondition["type"]
  key?: string
  test?: RegExp
}

interface CompiledEntry {
  redirect: boolean
  has: CompiledCondition[]
  missing: CompiledCondition[]
}

interface Compiled {
  lists: unknown[]
  files: Set<string>
  prefixes: string[]
  server: Router<string>
  proxy: CompiledPattern[]
  redirect: Array<{ pattern: CompiledPattern; entries?: CompiledEntry[] }>
  prerender: Array<{ pattern: CompiledPattern; reads: boolean }>
  rewrite: Array<{ pattern: CompiledPattern; target: string | null }>
}

const compiled = new WeakMap<ClientPaths, Compiled>()
const shapeOf = (path: string) => path.replace(/:[A-Za-z_][A-Za-z0-9_]*/g, ":")
const EXTENSION = /\.[A-Za-z0-9]+$/

/** The app's `app.caseSensitive`, as the list carries it. */
export const pathsCaseSensitive = (paths: ClientPaths | undefined): boolean => paths?.caseSensitive !== false

function matchesRule(rules: CompiledPattern[], path: string): boolean {
  if (!rules.length) return false
  const { raw, decoded } = pathSegments(path)
  return rules.some((rule) => matchRule(rule, decoded, raw) !== undefined)
}

function compile(paths: ClientPaths): Compiled {
  let entry = compiled.get(paths)
  const lists = [
    paths.server,
    paths.public,
    paths.proxy,
    paths.redirect,
    paths.redirectWhen,
    paths.rewrite,
    paths.prerender,
    paths.caseSensitive,
  ]
  if (!entry || entry.lists.some((list, index) => list !== lists[index])) {
    const server = createRouter<string>({ escapes: false })
    for (const pattern of new Set(paths.server)) server.insert(pattern, pattern)
    const pattern = (text: string) => compilePattern(text, pathsCaseSensitive(paths))
    const dirs = paths.public.filter((path) => path.endsWith("/**"))
    entry = {
      lists,
      files: new Set(paths.public.filter((path) => !path.endsWith("/**"))),
      prefixes: dirs.map((path) => path.slice(0, -2)),
      server,
      proxy: paths.proxy.map(pattern),
      redirect: paths.redirect.map((key) => {
        const entries = paths.redirectWhen?.[key]
        return { pattern: pattern(key), ...(entries ? { entries: entries.map(compileEntry) } : {}) }
      }),
      prerender: (paths.prerender ?? []).map((entry) => {
        const reads = !entry.startsWith("!")
        return { pattern: pattern(reads ? entry : entry.slice(1)), reads }
      }),
      rewrite: (paths.rewrite ?? []).map(([key, target]) => ({ pattern: pattern(key), target })).reverse(),
    }
    compiled.set(paths, entry)
  }
  return entry
}

/** A page probe over the route table; `table` must have been created with `baseURL` and `path` is below it. */
export function createPageProbe(table: RouteTable, paths: ClientPaths, baseURL: string): PageProbe {
  const base = baseURL.replace(/\/+$/, "")
  const { server } = compile(paths)
  return (path) => {
    let page
    let route
    try {
      page = table.match(`${base}${path}`)
      route = server.match(path)
    } catch (error) {
      if (error instanceof MalformedPathError) return undefined
      throw error
    }
    if (!page) return undefined
    const patterns = pagePatterns(page)
    return {
      pattern: patterns[0]!,
      sameShapeAsServer:
        route !== undefined &&
        patterns.flatMap(expandOptional).some((pattern) => shapeOf(pattern) === shapeOf(route.data)),
    }
  }
}

/** True when the page's last pattern segment is text that ends in `extension` (`sitemap.xml.tsx`). */
function pageClaims(pattern: string, extension: string): boolean {
  const last = parsePagePath(pattern).at(-1)
  if (last?.kind === "static") return last.text.endsWith(extension)
  if (last?.kind === "mixed") {
    const tail = last.parts.at(-1)
    return typeof tail === "string" && tail.endsWith(extension)
  }
  return false
}

/** Why a URL path (below `baseURL`, as in `location.pathname`) is a normal browser load, or undefined when a page owns it. */
export function clientPathReason(path: string, paths: ClientPaths, matchPage: PageProbe): PathReason | undefined {
  const { files, prefixes, server, proxy } = compile(paths)
  let decoded = path
  try {
    decoded = decodeURIComponent(path)
  } catch {
    // a malformed escape is left to the page router
  }
  if (files.has(decoded) || prefixes.some((prefix) => decoded.startsWith(prefix))) return "public"
  let rewritten: string | null | undefined
  try {
    rewritten = ruleRewrite(path, "", paths)
  } catch {
    rewritten = null
  }
  if (rewritten === null) return "rewrite"
  if (rewritten !== undefined) return undefined
  if (matchesRule(proxy, path)) return "proxy"
  const page = matchPage(path)
  let route
  try {
    route = server.match(path)
  } catch (error) {
    if (!(error instanceof MalformedPathError)) throw error
  }
  if (route && !page?.sameShapeAsServer) return "server-route"
  if (paths.fallbackProxy && (!page || page.pattern.includes("**"))) return "fallback-proxy"
  if (!page) return "no-page"
  const extension = EXTENSION.exec(path.slice(path.lastIndexOf("/") + 1))?.[0]
  if (extension && !pageClaims(page.pattern, extension)) return "extension"
  return undefined
}

/** The reason for a pathname that includes `baseURL`; undefined too when it lies outside the base (the router has no page there). */
export function nativeReason(
  pathname: string,
  baseURL: string,
  paths: ClientPaths,
  matchPage: PageProbe,
): PathReason | undefined {
  const path = stripBase(pathname, baseURL)
  return path === undefined ? undefined : clientPathReason(path, paths, matchPage)
}

const compileCondition = (condition: ClientCondition): CompiledCondition =>
  condition.type === "server"
    ? { type: "server" }
    : {
        type: condition.type,
        ...(condition.type === "query" ? { key: condition.key } : {}),
        ...(condition.value === undefined ? {} : { test: new RegExp(`^(?:${condition.value})$`) }),
      }

const compileEntry = (entry: ClientRuleEntry): CompiledEntry => ({
  redirect: entry.redirect === true,
  has: (entry.has ?? []).map(compileCondition),
  missing: (entry.missing ?? []).map(compileCondition),
})

/** Whether the condition holds for `url`, as the server tests the request; undefined when the client cannot know. */
function holdsFor(condition: CompiledCondition, url: URL | undefined): boolean | undefined {
  if (!url || condition.type === "server") return undefined
  if (condition.type === "host") return condition.test!.test(url.hostname)
  const values = url.searchParams.getAll(condition.key!)
  return condition.test ? values.some((value) => condition.test!.test(value)) : values.length > 0
}

function appliesTo(entry: CompiledEntry, url: URL | undefined): boolean | undefined {
  let known = true
  for (const condition of entry.has) {
    const held = holdsFor(condition, url)
    if (held === false) return false
    if (held === undefined) known = false
  }
  for (const condition of entry.missing) {
    const held = holdsFor(condition, url)
    if (held === true) return false
    if (held === undefined) known = false
  }
  return known || undefined
}

/** True unless the entries surely choose no redirect for `url`: the first entry that applies is the key's rule. */
function mayRedirect(entries: CompiledEntry[], url: URL | undefined): boolean {
  for (const entry of entries) {
    const applies = appliesTo(entry, url)
    if (applies === false) continue
    if (entry.redirect) return true
    if (applies) return false
  }
  return false
}

/**
 * True when a `redirect` route rule may answer the path (below `baseURL`) of `url`: the server decides, so the navigator loads
 * the document. A conditional entry is tested against the host and the query of `url`; a header or cookie condition, or no `url`,
 * counts as one that may hold.
 */
export function hasRedirectRule(path: string, paths: ClientPaths, url?: URL): boolean {
  const { redirect } = compile(paths)
  if (!redirect.length) return false
  const { raw, decoded } = pathSegments(path)
  return redirect.some(
    ({ pattern, entries }) => matchRule(pattern, decoded, raw) !== undefined && (!entries || mayRedirect(entries, url)),
  )
}

/**
 * True when a navigation to the page at `path` (below `baseURL`, without a query) reads its payload file: the most specific
 * `prerender` pattern says so, or `listed`, the paths of `_payloads.json`, holds it. With the `query` of a payload key, only
 * `listed` can hold its file, as `path?query`.
 */
export function hasPayloadFile(path: string, paths: ClientPaths, listed?: ReadonlySet<string>, query = ""): boolean {
  if (query) return listed?.has(payloadKey(listedPath(path), query)) ?? false
  if (listed?.has(listedPath(path))) return true
  const { prerender } = compile(paths)
  if (!prerender.length) return false
  const { raw, decoded } = pathSegments(path)
  return prerender.findLast(({ pattern }) => matchRule(pattern, decoded, raw) !== undefined)?.reads === true
}

/** True when `empty`, the empty keys of `_payloads.json`, holds the page at `path` (below `baseURL`, without a query): its file holds nothing. */
export function isEmptyPayload(path: string, empty: ReadonlySet<string>): boolean {
  return empty.has(listedPath(path))
}

/** `path` as `_payloads.json` lists it: no trailing `/`, each segment decoded unless that adds a separator, a dot segment, or the `?` or `#` that would end the path of a key. */
export function listedPath(path: string): string {
  const trimmed = path.replace(/(.)\/+$/, "$1")
  return trimmed
    .split("/")
    .map((segment) => {
      const text = decodeSegment(segment)
      return /[/\\\0?#]/.test(text) || text === "." || text === ".." ? segment : text
    })
    .join("/")
}

/**
 * The app path the document at `location` was rendered for, when a rewrite rendered it: `payload.rewrite`, or the
 * client path list's entry for a host that answered a rewrite with the target's file (a `_redirects` 200 line), which has none.
 */
export function startRewrite(
  rewrite: unknown,
  location: URL,
  baseURL: string,
  paths: ClientPaths | undefined,
): string | undefined {
  if (typeof rewrite === "string") return rewrite
  const below = stripBase(location.pathname, baseURL)
  if (below === undefined || !paths) return undefined
  try {
    return ruleRewrite(below, location.search, paths) ?? undefined
  } catch {
    return undefined
  }
}

/**
 * The app path with its query that the most specific `rewrite` rule of `path` (below `baseURL`) renders, `**`, `:name` and the
 * query filled in as the server fills them; `null` when that rule's target is not known here (the server decides), `undefined` without one.
 */
export function ruleRewrite(path: string, search: string, paths: ClientPaths): string | null | undefined {
  const { rewrite } = compile(paths)
  if (!rewrite.length) return undefined
  const { raw, decoded } = pathSegments(path)
  for (const { pattern, target } of rewrite) {
    const hit = matchRule(pattern, decoded, raw)
    if (hit === undefined) continue
    return target === null ? null : rewriteQuery(fillRewrite(target, hit.rest.join("/"), hit.params), search)
  }
  return undefined
}
