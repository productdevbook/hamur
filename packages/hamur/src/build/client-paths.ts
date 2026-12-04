import type { ClientPaths } from "../app/client-paths.ts"
import { readSocketKeys, socketFraming } from "../presets/socket-routes.ts"
import type { ServerRouteRecord } from "../scan/server.ts"
import { appRules, hasConstraint, routeRuleKeys, type RouteRuleTable } from "../shared/route-rules.ts"
import { isPublicPath } from "../shared/static.ts"

/** A `public/` directory holding more than this many files (at any depth) is one `/<dir>/**` entry. */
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

/** Files as they are, and each topmost directory holding more than `MAX_DIR_FILES` files as `/<dir>/**`. */
function collapse(files: string[]): string[] {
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
      if (inside.length > MAX_DIR_FILES) out.push(`${dir}/**`)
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

const navigable = (rules: RouteRuleTable) =>
  routeRuleKeys(rules).filter(({ method }) => method === undefined || method === "GET")

/** Each `rewrite` rule a navigation can match as `[pattern, target]`, least specific first, as the merge sorts; a conditional or regex-constrained one as `null`, a full load. */
const rewritesOf = (rules: RouteRuleTable): Array<[string, string | null]> =>
  navigable(rules).flatMap(({ pattern, entries, rule }): Array<[string, string | null]> => {
    if (rule) return typeof rule.rewrite === "string" ? [[pattern, hasConstraint(pattern) ? null : rule.rewrite]] : []
    return entries.some((entry) => entry.rewrite !== undefined) ? [[pattern, null]] : []
  })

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
): ClientPaths {
  const server = serverRoutes
    .filter(({ method }) => !method || method === "GET" || method === "HEAD")
    .map(({ path }) => path)
  const rewrite = rewritesOf(routeRules)
  const sockets = socketsOf(serverRoutes)
  return {
    server: [...new Set(server)].sort(),
    public: [...new Set(collapse(publicFiles))].sort(),
    proxy: patternsWith(routeRules, "proxy"),
    redirect: patternsWith(routeRules, "redirect"),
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
