import {
  clientPathReason,
  emptyClientPaths,
  hasPayloadFile,
  listedPath,
  type ClientCondition,
  type ClientPaths,
  type ClientRuleEntry,
} from "../app/client-paths.ts"
import { createPatternProbe, type PageAddresses } from "../app/service-worker-pages.ts"
import { readSocketKeys, socketFraming } from "../presets/socket-routes.ts"
import { overlaps } from "../presets/vercel-proxy.ts"
import { expandOptional, parsePattern, type Segment } from "../router/index.ts"
import type { ServerRouteRecord } from "../scan/server.ts"
import type { RouteRecord } from "../scan/types.ts"
import {
  appRules,
  createAccessRules,
  createRouteRules,
  hasConstraint,
  isrSeconds,
  matchRule,
  pathSegments,
  routeRuleKeys,
  ruleSegments,
  samplePath,
  type Condition,
  type RouteRule,
  type RouteRuleTable,
  type RuleEntry,
} from "../shared/route-rules.ts"
import { payloadKey } from "../shared/payload-key.ts"
import { isPublicPath, routeOfFile } from "../shared/static.ts"
import { fileAddress } from "./guarded-apart.ts"

/** A `public/` directory holding more than this many files (at any depth) and no page under it is one `/<dir>/**` entry. */
export const MAX_DIR_FILES = 50

/** The files below the `public/` dirs as decoded URL paths, each path once; none for a dir that does not exist. */
export async function scanPublicFiles(publicDirs: string | string[]): Promise<string[]> {
  const found = new Set<string>()
  for (const publicDir of typeof publicDirs === "string" ? [publicDirs] : publicDirs) {
    try {
      for await (const file of new Bun.Glob("**/*").scan({ cwd: publicDir, dot: true, onlyFiles: true })) {
        const path = file.replaceAll("\\", "/")
        if (isPublicPath(path)) found.add(`/${path}`)
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    }
  }
  return [...found].sort()
}

/**
 * `files` without each `guarded` one that the client loads from the server without its name, as `clientPathReason` says over
 * `addresses`, whose `paths` list no file. Under `lazy` route discovery the client may not know the page yet, so a file that a page
 * also matches keeps its name.
 */
export function withoutGuardedFiles(
  files: string[],
  guarded: (path: string) => boolean,
  addresses: PageAddresses,
  lazy = false,
): string[] {
  const probe = createPatternProbe(addresses, "/")
  return files.filter((file) => {
    const path = fileAddress(file)
    if (!guarded(path) || clientPathReason(path, addresses.paths, probe) === undefined) return true
    return lazy && probe(path) !== undefined
  })
}

/** Every path a page answers, aliases, slot pages and intercepting routes included, as router patterns. */
export function pagePatterns(routes: RouteRecord[]): string[] {
  const out = new Set<string>()
  const join = (parent: string, path: string) =>
    path.startsWith("/") ? path : `${parent.replace(/\/+$/, "")}/${path}`.replace(/\/+$/, "") || "/"
  const walk = (records: RouteRecord[], parent: string) => {
    for (const route of records) {
      const own = join(parent, route.path)
      if (!route.pathless)
        for (const path of [own, ...(route.aliases ?? []).map((alias) => join(parent, alias))])
          for (const pattern of expandOptional(path)) out.add(pattern)
      walk(route.children, own)
      for (const slot of Object.values(route.slots ?? {})) {
        walk(slot.routes, own)
        walk(slot.intercepts, own)
      }
    }
  }
  walk(routes, "/")
  return [...out]
}

/** A page of `page` can answer a URL below the directory `dir` (its segments), or is the directory's own index. */
function pageUnder(page: Segment[], dir: string[]): boolean {
  for (const [at, text] of dir.entries()) {
    const segment = page[at]
    if (!segment) return false
    if (segment.kind === "catchAll" || segment.kind === "optionalCatchAll") return true
    if (segment.kind === "static" && segment.text !== text) return false
  }
  return page.length > dir.length || page.every((segment) => segment.kind === "static")
}

/** Files as they are, and each topmost directory holding more than `MAX_DIR_FILES` files and no page as `/<dir>/**`. */
function collapse(files: string[], pages: string[]): string[] {
  const parsed = pages.map((page) => parsePattern(page))
  const out: string[] = []
  const walk = (prefix: string, entries: string[]) => {
    const dirs = new Map<string, string[]>()
    for (const entry of entries) {
      const slash = entry.indexOf("/", prefix.length + 1)
      if (slash === -1) out.push(entry)
      else {
        const dir = entry.slice(0, slash)
        dirs.set(dir, [...(dirs.get(dir) ?? []), entry])
      }
    }
    for (const [dir, inside] of dirs) {
      const segments = dir.slice(1).split("/")
      if (inside.length > MAX_DIR_FILES && !parsed.some((page) => pageUnder(page, segments))) out.push(`${dir}/**`)
      else walk(dir, inside)
    }
  }
  walk("", files)
  return out
}

/** The patterns of the keys a client navigation (a `GET`) can match that set `key` in any entry; the client makes them a full load. */
const patternsWith = (rules: RouteRuleTable, key: "proxy" | "redirect") =>
  [
    ...new Set(
      navigable(rules).flatMap(({ pattern, entries }) => (entries.some((entry) => entry[key]) ? [pattern] : [])),
    ),
  ].sort()

const clientCondition = (condition: Condition): ClientCondition =>
  condition.type === "host"
    ? { type: "host", value: condition.value }
    : condition.type === "query"
      ? { type: "query", key: condition.key, ...(condition.value === undefined ? {} : { value: condition.value }) }
      : { type: "server" }

const clientEntry = ({ redirect, when }: RuleEntry): ClientRuleEntry => ({
  ...(redirect ? { redirect: true as const } : {}),
  ...(when?.has?.length ? { has: when.has.map(clientCondition) } : {}),
  ...(when?.missing?.length ? { missing: when.missing.map(clientCondition) } : {}),
})

/** The entries of each `redirect` pattern whose one key is a conditional list, so the client tests the host and the query; header and cookie conditions are only marked. */
function redirectWhen(rules: RouteRuleTable): Record<string, ClientRuleEntry[]> | undefined {
  const found = new Map<string, ClientRuleEntry[] | undefined>()
  for (const { pattern, entries, rule } of navigable(rules)) {
    if (!entries.some((entry) => entry.redirect)) continue
    found.set(pattern, rule || found.has(pattern) ? undefined : entries.map(clientEntry))
  }
  const listed = [...found].filter((pair): pair is [string, ClientRuleEntry[]] => pair[1] !== undefined)
  return listed.length ? Object.fromEntries(listed.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : undefined
}

const navigable = (rules: RouteRuleTable) =>
  routeRuleKeys(rules).filter(({ method }) => method === undefined || method === "GET")

/** Each `rewrite` rule a navigation can match as `[pattern, target]`, least specific first, as the merge sorts; a conditional or regex-constrained one as `null`, a full load. */
const rewritesOf = (rules: RouteRuleTable): Array<[string, string | null]> =>
  navigable(rules).flatMap(({ pattern, entries, rule }): Array<[string, string | null]> => {
    if (rule) return typeof rule.rewrite === "string" ? [[pattern, hasConstraint(pattern) ? null : rule.rewrite]] : []
    return entries.some((entry) => entry.rewrite !== undefined) ? [[pattern, null]] : []
  })

const PAYLOAD_KEYS = ["prerender", "isr", "ssr", "basicAuth", "ipRestriction"] as const

type AccessRules = ReturnType<typeof createAccessRules>[]

const accessRules = (rules: RouteRuleTable): AccessRules => [
  createAccessRules(rules, "basicAuth"),
  createAccessRules(rules, "ipRestriction"),
]

/** The page at `path`, under its merged `rule`, is a file of the build that no `basicAuth` or `ipRestriction` covers, nor its payload file. */
function readsFile(rule: RouteRule, access: AccessRules, path: string): boolean {
  const file = `${path === "/" ? "" : path}/_payload.json`
  return (
    (rule.ssr ?? true) === true &&
    isrSeconds(rule) === undefined &&
    !access.some((one) => one.match(path).route || one.match(file).files.length)
  )
}

/**
 * The patterns whose pages a navigation reads from their payload file, least specific first: the merged rule has `prerender: true`
 * and the page is a file of the build. A narrower key that ends that is `!<pattern>`. A path under `basicAuth` or `ipRestriction` is
 * left out, also where such a key covers only some of a pattern's paths: a prefetch that gets a 401 would open the browser's login dialog.
 */
export function payloadPatterns(rules: RouteRuleTable): string[] {
  const table = createRouteRules(rules)
  const access = accessRules(rules)
  const guards = navigable(rules)
    .filter(({ entries }) => entries.some((entry) => entry.basicAuth || entry.ipRestriction))
    .flatMap(({ pattern }) => guardedPages(pattern))
    .map((pattern) => ({ pattern, segments: ruleSegments(pattern) }))
  const out: string[] = []
  for (const { pattern, entries } of navigable(rules)) {
    if (!entries.some((entry) => PAYLOAD_KEYS.some((key) => entry[key] !== undefined))) continue
    const path = samplePath(pattern)
    const { rule } = table.match(path)
    const reads = !hasConstraint(pattern) && rule.prerender === true && readsFile(rule, access, path)
    if (!reads) {
      if (out.length) out.push(`!${pattern}`)
      continue
    }
    out.push(pattern)
    const own = ruleSegments(pattern)
    const { raw, decoded } = pathSegments(path)
    for (const guard of guards)
      // A guard of the whole pattern is lifted there, or the pattern would not read.
      if (overlaps(guard.segments, own) && !matchRule(guard.segments, decoded, raw)) out.push(`!${guard.pattern}`)
  }
  return out.filter((entry, at) => out.lastIndexOf(entry) === at)
}

/**
 * `_payloads.json`'s keys: of `written` (the app paths the prerender wrote a payload file for, `path?query` for the file of a query),
 * those whose file a navigation reads, as `listedPath` writes their path, sorted. A key of `empty` (its file holds nothing) is in
 * `empty` only, also under a pattern of `payloadPatterns`; any other is in `paths` when no such pattern covers it. A pattern never
 * covers a query.
 */
export function payloadListPaths(
  rules: RouteRuleTable,
  written: Iterable<string>,
  empty: Iterable<string> = [],
): { paths: string[]; empty: string[] } {
  const table = createRouteRules(rules)
  const access = accessRules(rules)
  const covered = { ...emptyClientPaths(), prerender: payloadPatterns(rules) }
  const nothing = new Set(empty)
  const paths = new Set<string>()
  const listed = new Set<string>()
  for (const key of written) {
    const at = key.indexOf("?")
    const path = at < 0 ? key : key.slice(0, at)
    const query = at < 0 ? "" : key.slice(at + 1)
    if (!readsFile(table.match(path).rule, access, path)) continue
    if (nothing.has(key)) listed.add(payloadKey(listedPath(path), query))
    else if (query || !hasPayloadFile(path, covered)) paths.add(payloadKey(listedPath(path), query))
  }
  return { paths: [...paths].sort(), empty: [...listed].sort() }
}

/**
 * The patterns of the pages whose path or payload file `pattern` covers: `/a/*` also covers `/a/_payload.json`, the file of `/a`, and a
 * pattern that names a page's file (`/a.html`, `/:name(.*\.html)`) covers the page's other files.
 */
function guardedPages(pattern: string): string[] {
  const out = [pattern]
  const route = routeOfFile(pattern)
  if (route !== undefined) out.push(route)
  const above = ruleSegments(pattern)
  const last = above.pop()
  const dir = `/${above.map((segment) => (segment.kind === "static" ? segment.text : "*")).join("/")}`
  if (last?.kind === "one") {
    out.push(dir)
    if (last.test?.test("index.html") && !last.test.test("index")) out.push(`${dir === "/" ? "" : dir}/*`)
  }
  return out
}

/**
 * The client path list; `proxy` and `redirect` hold the route-rule patterns only, never their targets; `rewrite` the
 * patterns with their targets, which the navigator applies; `rules` the patterns with their layout and middleware names;
 * `fallbackProxy` only says that `server.fallbackProxy` is set.
 */
export function clientPaths(
  serverRoutes: ServerRouteRecord[],
  publicFiles: string[],
  routeRules: RouteRuleTable = {},
  synced?: string,
  fallbackProxy = false,
  pages: string[] = [],
): ClientPaths {
  const server = serverRoutes
    .filter(({ method }) => !method || method === "GET" || method === "HEAD")
    .map(({ path }) => path)
  const rewrite = rewritesOf(routeRules)
  const when = redirectWhen(routeRules)
  const sockets = socketsOf(serverRoutes)
  return {
    server: [...new Set(server)].sort(),
    public: [...new Set(collapse(publicFiles, pages))].sort(),
    proxy: patternsWith(routeRules, "proxy"),
    redirect: patternsWith(routeRules, "redirect"),
    ...(when ? { redirectWhen: when } : {}),
    ...(rewrite.length ? { rewrite } : {}),
    rules: appRules(routeRules),
    ...(sockets.length ? { sockets } : {}),
    ...(synced === undefined ? {} : { synced }),
    ...(fallbackProxy ? { fallbackProxy: true as const } : {}),
  }
}

/** Each socket route's pattern, `true` when its `websocket` object literal sets `schema`; one the build cannot read is raw, and the build says so. */
function socketsOf(serverRoutes: ServerRouteRecord[]): Array<[string, boolean]> {
  const sockets = new Map<string, boolean>()
  for (const { path, fn } of serverRoutes) {
    if (!fn?.websocket || sockets.has(path)) continue
    sockets.set(path, socketFraming(readSocketKeys(fn.file, fn.export)) === "json")
  }
  return [...sockets].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
}
