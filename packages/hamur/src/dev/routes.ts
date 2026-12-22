import { relative, sep } from "node:path"
import { createRouteTable, type RouteTable, setRouteMatching } from "../app/routes.ts"
import type { HamurContext } from "../build/context.ts"
import { pageReads, type PageRead } from "../build/page-reads.ts"
import { lazyRoutes, probeOf, registerParamMatchers } from "../build/prerender.ts"
import { createRouter, expandOptional } from "../router/index.ts"
import type { RouteRecord } from "../scan/types.ts"
import { appRules, createRouteRules, matchAppRule, type RouteRule } from "../shared/route-rules.ts"

const SEPARATOR = "___"

/** The JSON of `<baseURL>_hamur/routes` and the result of `hamur routes --format json`. */
export interface DevRouteTable {
  pages: Array<{
    name: string
    path: string
    file: string
    parent?: string
    layout?: string
    middleware: string[]
    loader?: string
    /** Every read a visit to the page runs, those of its layout and the pages around it too, and when each starts. */
    reads?: PageRead[]
    rules: RouteRule
    copies?: Array<{ locale: string; path: string }>
  }>
  serverRoutes: Array<{
    method: string
    path: string
    name: string
    file: string
    module?: string
    authorize?: { action: string }
    rules: RouteRule
  }>
  routeRules: Record<string, RouteRule>
}

/** What the match box shows: the chain the router picked, outermost first, and the params it read. */
export interface DevRouteMatch {
  path: string
  chain: Array<{ name: string; path: string; file: string }>
  params: Record<string, string | string[]>
}

/** The order the router tries the paths of one level; paths of one shape (they differ only in param names, which the router refuses to hold twice) stay together, and statics of one node go by path text. */
function inMatchOrder<T>(items: T[], pathOf: (item: T) => string, escapes: boolean): T[] {
  const router = createRouter<T[]>({ escapes })
  const groups = new Map<string, T[]>()
  for (const item of [...items].sort((a, b) => (pathOf(a) < pathOf(b) ? -1 : pathOf(a) > pathOf(b) ? 1 : 0))) {
    let index = 0
    const shape = pathOf(item).replace(/:[A-Za-z_]\w*/g, () => `:p${index++}`)
    let group = groups.get(shape)
    if (!group) {
      groups.set(shape, (group = []))
      for (const pattern of expandOptional(shape.startsWith("/") ? shape : `/${shape}`)) router.insert(pattern, group)
    }
    group.push(item)
  }
  return [...new Set(router.list().map(({ data }) => data))].flat()
}

const shown = (rootDir: string, file: string): string => relative(rootDir, file).split(sep).join("/")

const namesOf = (routes: RouteRecord[]): string[] => routes.flatMap((route) => [route.name, ...namesOf(route.children)])

function copiesOf(routes: RouteRecord[]): Map<string, Array<{ locale: string; path: string }>> {
  const names = new Set(namesOf(routes))
  const found = new Map<string, Array<{ locale: string; path: string }>>()
  const walk = (list: RouteRecord[]) => {
    for (const route of list) {
      const at = route.name.indexOf(SEPARATOR)
      const base = at === -1 ? "" : route.name.slice(0, at)
      if (names.has(base)) {
        found.set(base, [
          ...(found.get(base) ?? []),
          { locale: route.name.slice(at + SEPARATOR.length), path: route.path },
        ])
      }
      walk(route.children)
    }
  }
  walk(routes)
  return found
}

/** What the build already knows, read from the context; nothing is imported or run. */
export function devRouteTable(hamur: HamurContext): DevRouteTable {
  const { rootDir } = hamur.options
  const rules = createRouteRules(hamur.routeRules, hamur.options.app.caseSensitive)
  const appRule = appRules(hamur.routeRules)
  const middleware = hamur.middleware.map((entry) => shown(rootDir, entry.path))
  const hasDefault = hamur.layouts.some((layout) => layout.name === "default")
  const copies = copiesOf(hamur.routes)
  const names = new Set(namesOf(hamur.routes))
  const isCopy = (name: string) => names.has(name.slice(0, Math.max(name.indexOf(SEPARATOR), 0)))
  const pages: DevRouteTable["pages"] = []
  const walk = (list: RouteRecord[], parent: string | undefined, above: RouteRecord[]) => {
    for (const route of inMatchOrder(list, (item) => item.path, true)) {
      const chain = [...above, route]
      const own = route.pathless || isCopy(route.name) ? undefined : route
      if (own) {
        const rule = matchAppRule(appRule, own.path, hamur.options.app.caseSensitive)
        const layout =
          typeof rule.appLayout === "string"
            ? rule.appLayout
            : rule.appLayout === false || !hasDefault
              ? undefined
              : "default"
        const found = copies.get(own.name)
        const reads = pageReads(hamur, chain)
        pages.push({
          name: own.name,
          path: own.path,
          file: shown(rootDir, own.file),
          ...(parent ? { parent } : {}),
          ...(layout ? { layout } : {}),
          middleware: [...middleware],
          ...(own.loader ? { loader: shown(rootDir, own.loader) } : {}),
          ...(reads.length ? { reads } : {}),
          rules: rules.match(probeOf(own.path)).rule,
          ...(found ? { copies: found } : {}),
        })
      }
      walk(route.children, own?.name ?? parent, chain)
    }
  }
  walk(hamur.routes, undefined, [])
  const serverRoutes = inMatchOrder(hamur.serverRoutes, (route) => route.path, false).map((route) => ({
    method: route.method ?? "*",
    path: route.path,
    name: route.name,
    file: shown(rootDir, route.file),
    ...(route.fn.authorize ? { authorize: route.fn.authorize } : {}),
    rules: rules.match(probeOf(route.path)).rule,
  }))
  return { pages, serverRoutes, routeRules: JSON.parse(JSON.stringify(hamur.routeRules)) as Record<string, RouteRule> }
}

/** `path` run through the router's own table, with the param matchers of `app/params` registered. */
export async function matchDevRoute(hamur: HamurContext, path: string): Promise<DevRouteMatch | undefined> {
  const { app, rootDir } = hamur.options
  if (hamur.params.length) await registerParamMatchers(hamur)
  setRouteMatching({ caseSensitive: app.caseSensitive, trailingSlash: app.trailingSlash })
  const match = createRouteTable(lazyRoutes(hamur.routes)).match(path.split(/[?#]/, 1)[0]!)
  if (!match) return undefined
  const files = new Map<string, string>()
  const collect = (list: RouteRecord[]) =>
    list.forEach((route) => (files.set(route.name, route.file), collect(route.children)))
  collect(hamur.routes)
  return {
    path: match.path,
    chain: match.chain.map((route) => ({
      name: route.name,
      path: route.path,
      file: shown(rootDir, files.get(route.name) ?? ""),
    })),
    params: match.params,
  }
}

const pageTables = new WeakMap<
  RouteRecord[],
  { table: RouteTable; records: Map<string, RouteRecord>; files: Set<string> }
>()

const ownFiles = (record: RouteRecord) => [record.file, ...(record.loader ? [record.loader] : [])]

/**
 * True when the page `path` (without the base URL) renders loads none of `files`: each is a page or load file, which a
 * request loads only for the pages it renders, and the router matches `path` to a chain without them. False as well
 * when a param matcher of `app/params` would have to run.
 */
export function rendersNone(hamur: HamurContext, path: string, files: Set<string>): boolean {
  if (hamur.params.length) return false
  let found = pageTables.get(hamur.routes)
  if (!found) {
    const records = new Map<string, RouteRecord>()
    const collect = (list: RouteRecord[]) =>
      list.forEach((route) => (records.set(route.name, route), collect(route.children)))
    collect(hamur.routes)
    const { app } = hamur.options
    setRouteMatching({ caseSensitive: app.caseSensitive, trailingSlash: app.trailingSlash })
    const table = createRouteTable(lazyRoutes(hamur.routes))
    found = { table, records, files: new Set([...records.values()].flatMap(ownFiles)) }
    pageTables.set(hamur.routes, found)
  }
  for (const file of files) if (!found.files.has(file)) return false
  const { app } = hamur.options
  setRouteMatching({ caseSensitive: app.caseSensitive, trailingSlash: app.trailingSlash })
  const match = found.table.match(path.split(/[?#]/, 1)[0]!)
  return (
    match !== undefined &&
    match.chain.every((route) => {
      const record = found.records.get(route.name)
      return record !== undefined && !ownFiles(record).some((file) => files.has(file))
    })
  )
}

/** The input of a read as its page writes it. */
function inputText(value: unknown): string {
  if (typeof value !== "object" || value === null) return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(inputText).join(", ")}]`
  const { "~p": param, "~s": search } = value as Record<string, unknown>
  if (param !== undefined) return `param(${JSON.stringify(param)})`
  if (search !== undefined) return `searchParam(${JSON.stringify(search)})`
  const entries = Object.entries(value).map(
    ([key, item]) => `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${inputText(item)}`,
  )
  return entries.length ? `{ ${entries.join(", ")} }` : "{}"
}

function readText({ name, handler, input, lazy, start, reason }: PageRead): string {
  const call = `${handler}(${input === undefined ? "" : inputText(input)})`
  return `    reads.${name}: ${call}${lazy ? ", lazy" : ""}, starts with the ${start}${reason ? `: ${reason}` : ""}`
}

/** `hamur routes`: `Server routes:` then `Pages:`, one padded line per route, and below a page one per read. */
export function routesText(table: DevRouteTable): string {
  const block = (title: string, rows: string[][], below: (row: number) => string[] = () => []): string[] => {
    if (!rows.length) return []
    const widths = rows[0]!.map((_, column) => Math.max(...rows.map((row) => row[column]!.length)))
    return [
      `${title}:`,
      ...rows.flatMap((row, index) => [
        `  ${row.map((cell, column) => (column === row.length - 1 ? cell : cell.padEnd(widths[column]!))).join("  ")}`,
        ...below(index),
      ]),
    ]
  }
  const lines = [
    ...block(
      "Server routes",
      table.serverRoutes.map((route) => [route.method, route.path, route.name, route.file]),
    ),
    ...block(
      "Pages",
      table.pages.map((page) => ["PAGE", page.path, page.name, page.file]),
      (row) => (table.pages[row]!.reads ?? []).map(readText),
    ),
  ]
  return lines.length ? lines.join("\n") : "No routes"
}

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!)

function routesHtml(table: DevRouteTable): string {
  const rows = [
    ...table.serverRoutes.map((route) => [route.method, route.path, route.name, route.file]),
    ...table.pages.map((page) => ["PAGE", page.path, page.name, page.file]),
  ]
  const body = rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")
  return `<!doctype html><html><head><meta charset="utf-8"><title>Routes</title></head><body><table><thead><tr><th>Method</th><th>Path</th><th>Name</th><th>File</th></tr></thead><tbody>${body}</tbody></table></body></html>`
}

/** `GET <baseURL>_hamur/routes`, JSON for `Accept: application/json`, else one HTML table. */
export function routesResponse(table: DevRouteTable, request: Request): Response {
  const headers = { "cache-control": "no-store", "x-content-type-options": "nosniff" }
  if (request.headers.get("accept")?.includes("application/json")) return Response.json(table, { headers })
  return new Response(routesHtml(table), { headers: { ...headers, "content-type": "text/html; charset=utf-8" } })
}
