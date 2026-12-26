import { relative } from "node:path"
import { expandOptional, InvalidPatternError, parsePattern } from "../router/pattern.ts"
import { createRouter } from "../router/router.ts"
import { ScanError } from "./pages.ts"
import type { RouteRecord } from "./types.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { isRefusedMethod } from "../shared/refused-method.ts"

export interface ServerRouteRecord {
  name: string
  path: string
  file: string
  /** Absent when the handler answers every method. */
  method?: string
  /** The handler whose literal `route` this is. */
  fn: FunctionRoute
}

/** What a route's record knows of its handler, read with nothing imported. */
export interface FunctionRoute {
  /** The scan found a JSON literal answer. The server transform verifies it again. */
  literal?: true
  id: string
  name: string
  file: string
  export: string
  raw: boolean
  status?: number
  /** The route upgrades to a socket. */
  websocket?: true
  /** The route answers JSON-RPC calls; OpenAPI lists none. */
  jsonRpc?: true
  /** The route is an MCP endpoint; OpenAPI lists none. */
  mcp?: true
  /** The action the handler checks. */
  authorize?: { action: string }
  /** The handler runs middleware, its own or a door's `handlerMiddleware`. */
  middleware?: true
  /** The named import whose one call is the `handler`, read from the definition's file. */
  handlerImport?: HandlerImport
}

/** `from` is the specifier as written, `name` the imported name. */
export interface HandlerImport {
  from: string
  name: string
}

const METHOD_NAMES = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "QUERY"]

const shapeOf = (path: string) => path.replace(/:[A-Za-z_][A-Za-z0-9_]*/g, ":")

/** Upper-cases and de-duplicates a method or a method list; a name outside the eight methods and an empty list throw. */
export function checkServerMethods(method: string | string[], field: (key: "method") => string): string[] {
  if (Array.isArray(method) && method.length === 0) {
    throw new ScanError(
      "HAMUR_E1325",
      diagnostic("HAMUR_E1325", {
        field: field("method"),
        problem: "it is an empty list; give at least one method or leave it out to answer every method",
      }),
    )
  }
  const names = (Array.isArray(method) ? method : [method]).map((name) => {
    const upper = name.toUpperCase()
    if (!METHOD_NAMES.includes(upper)) {
      throw new ScanError(
        "HAMUR_E1325",
        diagnostic("HAMUR_E1325", {
          field: field("method"),
          problem: isRefusedMethod(name)
            ? `${JSON.stringify(name)} cannot be a route's method: the Fetch standard forbids CONNECT, TRACE and TRACK in a Request, and Hamur answers them with 501`
            : `${JSON.stringify(name)} is not a method; use ${METHOD_NAMES.slice(0, -1).join(", ")} or ${METHOD_NAMES.at(-1)}`,
        }),
      )
    }
    return upper
  })
  return [...new Set(names)]
}

const scopeOf = (field: (key: "route") => string): string => field("route").replace(/route$/, "")

/** A last segment `**` becomes the optional catch-all `**:_?`; any other `*` or `**` segment has no meaning in Hamur's syntax. */
function toPattern(route: string, field: (key: "route") => string): string {
  const segments = route.split("/")
  while (segments.length > 1 && segments[segments.length - 1] === "") segments.pop()
  segments.forEach((segment, index) => {
    if (segment !== "*" && segment !== "**") return
    if (segment === "**" && index === segments.length - 1) segments[index] = "**:_?"
    else
      throw new ScanError(
        "HAMUR_E1326",
        diagnostic("HAMUR_E1326", {
          scope: scopeOf(field),
          problem: ` ${JSON.stringify(route)} uses "${segment}"; name the segment (":id") or end the route with "/**"`,
        }),
      )
  })
  return segments.join("/") || "/"
}

/** A handler's `route` and `method` as records, one per method. */
export function toServerRouteRecords(
  input: { route: string; method?: string | string[] },
  field: (key: "route" | "method") => string,
): Array<Omit<ServerRouteRecord, "file" | "fn">> {
  const { route, method } = input
  if (!route.startsWith("/"))
    throw new ScanError(
      "HAMUR_E1326",
      diagnostic("HAMUR_E1326", {
        scope: scopeOf(field),
        problem: ` must start with "/" (got ${JSON.stringify(route)})`,
      }),
    )
  const path = toPattern(route, field)
  try {
    parsePattern(path, { escapes: false })
  } catch (error) {
    if (error instanceof InvalidPatternError)
      throw new ScanError(
        "HAMUR_E1326",
        diagnostic("HAMUR_E1326", { scope: scopeOf(field), problem: `: ${error.message}` }),
      )
    throw error
  }
  const named = method === undefined ? [] : checkServerMethods(method, field)
  return (named.length ? named : [undefined]).map((verb) => ({ name: path, path, ...(verb ? { method: verb } : {}) }))
}

/**
 * Every pattern parses, no two routes match the same URLs with different param names, and no two
 * answer the same method on one path. Throws a `ScanError` naming both sides; `describe` says where a route comes from.
 */
export function checkServerRoutes(routes: ServerRouteRecord[], describe: (route: ServerRouteRecord) => string): void {
  for (const route of routes) {
    try {
      parsePattern(route.path, { escapes: false })
    } catch (error) {
      if (error instanceof InvalidPatternError)
        throw new ScanError(
          "HAMUR_E1123",
          diagnostic("HAMUR_E1123", {
            route: JSON.stringify(route.path),
            file: describe(route),
            reason: error.message,
          }),
        )
      throw error
    }
  }
  for (let i = 0; i < routes.length; i++) {
    for (let j = i + 1; j < routes.length; j++) {
      const a = routes[i]!
      const b = routes[j]!
      if (shapeOf(a.path) !== shapeOf(b.path)) continue
      const clash = `Server route ${JSON.stringify(b.path)} (${describe(b)}) conflicts with ${JSON.stringify(a.path)} (${describe(a)})`
      if (a.path !== b.path) throw new ScanError("HAMUR_E1124", diagnostic("HAMUR_E1124", { clash }))
      if (a.method === b.method)
        throw new ScanError(
          "HAMUR_E1125",
          diagnostic("HAMUR_E1125", { clash, method: a.method ? `${a.method} ` : "", path: a.path }),
        )
    }
  }
}

/** The paths a page answers on: its own and those of `meta.alias`. */
const servedPaths = (record: RouteRecord): string[] => [record.path, ...(record.aliases ?? [])].flatMap(expandOptional)

/** Pairs of a page and a server route answering `GET` on the same path, as build warnings. */
export function ambiguousRoutes(pages: RouteRecord[], serverRoutes: ServerRouteRecord[], rootDir: string): string[] {
  const byShape = new Map<string, RouteRecord>()
  const visit = (records: RouteRecord[]) => {
    for (const record of records) {
      if (!record.pathless) for (const path of servedPaths(record)) byShape.set(shapeOf(path), record)
      visit(record.children)
    }
  }
  visit(pages)
  const warnings: string[] = []
  for (const route of serverRoutes) {
    if (route.method && route.method !== "GET" && route.method !== "HEAD") continue
    const page = byShape.get(shapeOf(route.path))
    if (!page) continue
    warnings.push(
      diagnostic("HAMUR_W1194", {
        route: slashPath(relative(rootDir, route.file)),
        page: slashPath(relative(rootDir, page.file)),
        path: route.path,
      }),
    )
  }
  return warnings
}

/** The revalidation endpoint answers before routing, so a page or server route on its exact path would never be reached. */
export function revalidatePathClash(
  path: string,
  pages: RouteRecord[],
  serverRoutes: ServerRouteRecord[],
  rootDir: string,
  caseSensitive: boolean,
): string | undefined {
  const exact = (pattern: string, escapes: boolean) => {
    const router = createRouter<true>({ caseSensitive, escapes })
    router.insert(pattern, true)
    const match = router.match(path)
    return match !== undefined && Object.keys(match.params).length === 0
  }
  const clash = (what: string, file: string) =>
    `server.revalidate.path ${JSON.stringify(path)} is the path of the ${what} ${slashPath(relative(rootDir, file))}; the revalidation endpoint answers first and would hide it. Set another path`
  for (const route of serverRoutes) if (exact(route.path, false)) return clash("server route", route.file)
  const visit = (records: RouteRecord[]): string | undefined => {
    for (const record of records) {
      if (!record.pathless && servedPaths(record).some((path) => exact(path, true))) return clash("page", record.file)
      const below = visit(record.children)
      if (below) return below
    }
    return undefined
  }
  return visit(pages)
}
