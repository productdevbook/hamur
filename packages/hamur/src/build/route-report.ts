import { sizeMeter, statFiles } from "./gzip-sizes.ts"
import type { TraceArgs } from "./trace.ts"
import { join, relative } from "node:path"
import { redirectEntries } from "../config/redirects.ts"
import { createRouter } from "../router/router.ts"
import { expandOptional } from "../router/pattern.ts"
import {
  cachesAnswers,
  createRouteRules,
  finiteRouteRule,
  isrSeconds,
  routeRuleKeys,
  type RouteRule,
} from "../shared/route-rules.ts"
import { clientOutDir } from "./client.ts"
import type { HamurContext } from "./context.ts"
import type { RouteRecord } from "../scan/types.ts"
import { isDynamicPage, leaves, pageUrl, probeOf } from "./prerender.ts"
import { BUILD_PHASES, type BuildPhase, type PhaseTime } from "./phases.ts"
import { formatSize } from "./report.ts"
import { chunkClosure } from "../runtime/chunk-closure.ts"
import type { ChunkGraph } from "../runtime/preload.ts"
import { chunkPrefix } from "../shared/app-id.ts"
import { assetsPath } from "./asset-name.ts"
import { ENTRY_KEY, graphSpecifier } from "./chunks.ts"
import { ROOT_RENDER_KEY } from "../shared/render-keys.ts"

/** What `hamur audit` needs from the config, written by the build so that it loads none. */
export interface AuditFacts {
  baseURL: string
  /** Below `baseURL`, ending in `/`; `""` for `baseURL` itself. */
  buildAssetsDir: string
  /** The origins of `site.url`, `app.origin` and `app.cdnURL`. */
  origins: string[]
  /** `app.cdnURL`, ending in `/`: what the URL of a file below `buildAssetsDir` starts with, in place of `baseURL`. */
  cdnURL?: string
  /** `densities` of `@hamur/image`, `[1, 2]` without the module. */
  densities: number[]
  quality?: number
  inlineStyles: number
  firstLoad?: number
  /** Each route rule that sets a file's `cache-control` or, with `false`, removes it, in the order they are applied. */
  cache: Array<{ pattern: string; value: string | false }>
  /** Present only when `app.caseSensitive` is `false`: the patterns of `cache` match in any case. */
  caseSensitive?: false
  rules?: string[]
}

/** What every `hamur build` writes to `.output/report.json`. */
export interface BuildReport {
  routes: Array<{
    path: string
    name?: string
    mode: "script-free" | "spa" | "prerendered" | "cached" | "request"
    /** `"islands"` for an island page: `firstLoad` is the islands runtime, which a document with an island loads beside the chunks of its islands, and there is no `navigation`. */
    hydrate: "full" | "islands"
    firstLoad: { bytes: number; gzip: number; files: string[] }
    /** The source files of the page scripts `firstLoad` counts; absent when the route names none. */
    scripts?: string[]
    /** The files the navigator preloads for the route's render imports beyond `firstLoad`; only when the adapter reports render imports. */
    navigation?: { bytes: number; gzip: number; files: string[] }
    /** `false` for a page served as its prerendered file only, whose modules the deployed server bundle leaves out. */
    serverModule: boolean
  }>
  server: Array<{ path: string; methods: string[] }>
  audit: AuditFacts
  /** Where the build's time went; `start` is `performance.now()` at the beginning of the phase, both in milliseconds with one decimal. */
  phases: Record<BuildPhase, PhaseTime>
  /** `off` without `build.cache`, `hit` when the client and server build came from the archive. */
  cache: "off" | "miss" | "hit"
}

/** The pretty-printed report, bounded by one route or server entry even when many routes list the same files. */
export async function writeReport(path: string, report: BuildReport): Promise<void> {
  const writer = Bun.file(path).writer()
  try {
    await writer.write("{\n")
    let separator = ""
    for (const [key, value] of Object.entries(report)) {
      if (Array.isArray(value) && value.length) {
        const open = `  ${JSON.stringify(key)}: [\n`
        await writer.write(separator + open)
        for (const [index, item] of value.entries()) {
          // Let JSON.stringify indent nested values at their actual depth, without reindenting every line.
          const row = JSON.stringify([[item]], null, 2).slice("[\n  [\n".length, -"\n  ]\n]".length)
          await writer.write(index ? ",\n" + row : row)
        }
        await writer.write("\n  ]")
      } else {
        const field = JSON.stringify({ [key]: value }, null, 2)
        await writer.write(separator + field.slice("{\n".length, -"\n}".length))
      }
      separator = ",\n"
    }
    await writer.write("\n}\n")
  } finally {
    await writer.end()
  }
}

export type RouteMode = BuildReport["routes"][number]["mode"]

/** The mode of a page route, from the app's scripts and `ssr` switches, the merged rule of its path and whether a build writes the page. */
export function routeMode(
  options: { app: { scripts: boolean }; ssr?: boolean | "data-only" },
  rule: RouteRule,
  prerendered: boolean,
): RouteMode {
  return !options.app.scripts || rule.scripts === false
    ? "script-free"
    : options.ssr === false || rule.ssr === false
      ? "spa"
      : prerendered
        ? "prerendered"
        : cachesAnswers(rule)
          ? "cached"
          : "request"
}

/** The mode as the dev badge shows it; `cached` names the rule and its seconds or profile (`cached swr 60`, `cached isr 60`, `cached cache 60`). */
export function modeText(mode: RouteMode, rule: RouteRule): string {
  if (mode !== "cached") return mode
  const isr = isrSeconds(rule)
  if (isr !== undefined) return rule.isr === true ? "cached isr" : `cached isr ${isr}`
  const { cache, swr } = rule
  if (cache) {
    const kept = typeof cache === "string" ? cache : (cache.maxAge ?? cache.profile)
    return kept === undefined ? "cached cache" : `cached cache ${kept}`
  }
  return typeof swr === "number" || typeof swr === "string" ? `cached swr ${swr}` : "cached swr"
}

/** The size of each client JS file the manifest names, by URL, read from disk. */
export interface ClientSizes extends Map<string, { file: string; bytes: number; gzip: number }> {
  /** By leaf route name, the URLs `__<appId>_render` links for the route, its chain and the root; only when the chunk graph has render imports. */
  navigation?: Map<string, string[]>
}

export const LEGEND = "○ prerendered  ◇ cached by a route rule  λ rendered per request  ◌ SPA  ∅ script-free"

const MARKS: Record<RouteMode, string> = { "script-free": "∅", spa: "◌", prerendered: "○", cached: "◇", request: "λ" }

function manifestUrls(hamur: HamurContext): string[] {
  const { manifest } = hamur
  const groups = [manifest.app, manifest.root, ...Object.values(manifest.routes)]
  const runtime = manifest.islands?.runtime
  return [
    ...new Set(
      [
        ...Object.values(manifest.pageScripts ?? {}).flatMap((list) => list.flatMap(({ url }) => url ?? [])),
        manifest.entry,
        ...chunkClosure(
          manifest,
          groups.flatMap((group) => group?.js ?? []),
        ),
        ...(runtime ? chunkClosure(manifest, [runtime]) : []),
      ].filter(Boolean),
    ),
  ]
}

const fileOf = (hamur: HamurContext, url: string): string => {
  const publicPath = hamur.manifest.publicPath ?? ""
  return join(clientOutDir(hamur), url.startsWith(publicPath) ? url.slice(publicPath.length) : url)
}

/** The chunk graph file of the build when it holds render imports. */
async function renderGraph(hamur: HamurContext): Promise<ChunkGraph | undefined> {
  const url = hamur.chunkURLs?.[graphSpecifier(hamur.options.appId)]
  if (!url) return undefined
  const file = Bun.file(fileOf(hamur, url))
  if (!(await file.exists())) return undefined
  const graph = (await file.json()) as ChunkGraph
  return graph.render && graph.routes ? graph : undefined
}

/** Each leaf route with the names of its chain, the leaf last. */
function chains(
  routes: RouteRecord[],
  parents: string[] = [],
  found = new Map<string, string[]>(),
): Map<string, string[]> {
  for (const route of routes) {
    const names = [...parents, route.name]
    found.set(route.name, names)
    chains(route.children, names, found)
  }
  return found
}

/**
 * The positions `names` reach in `graph` through static and render imports, the named chunks included, dependencies first; the
 * entry's render imports first when the graph lists the entry.
 */
export function renderClosure(
  graph: Pick<ChunkGraph, "keys" | "imports" | "render" | "routes">,
  names: string[],
): number[] {
  const out: number[] = []
  const seen = new Set<number>()
  const edgesOf = (at: number) => [...(graph.imports[at] ?? []), ...(graph.render?.[String(at)] ?? [])]
  const entry = graph.keys.at(-1) === ENTRY_KEY ? [graph.keys.length - 1] : []
  for (const name of [...entry, ...names]) {
    const root =
      typeof name === "number"
        ? name
        : graph.routes && Object.hasOwn(graph.routes, name)
          ? graph.routes[name]!
          : undefined
    if (root === undefined || seen.has(root)) continue
    seen.add(root)
    const stack: Array<[number, number]> = [[root, 0]]
    while (stack.length) {
      const top = stack[stack.length - 1]!
      const [at, next] = top
      const edges = edgesOf(at)
      if (next < edges.length) {
        top[1]++
        const to = edges[next]!
        if (seen.has(to)) continue
        seen.add(to)
        stack.push([to, 0])
      } else {
        stack.pop()
        out.push(at)
      }
    }
  }
  return out
}

/** By leaf route name, the URLs of `renderClosure` for its chain and the root. */
async function navigationUrls(hamur: HamurContext): Promise<Map<string, string[]> | undefined> {
  const graph = await renderGraph(hamur)
  if (!graph) return undefined
  const prefix = chunkPrefix(hamur.options.appId)
  const urls = hamur.chunkURLs ?? {}
  const navigation = new Map<string, string[]>()
  const all = chains(hamur.routes)
  for (const route of leaves(hamur.routes)) {
    const names = [...(all.get(route.name) ?? [route.name]), ROOT_RENDER_KEY]
    navigation.set(
      route.name,
      renderClosure(graph, names).flatMap((at) => urls[`${prefix}${graph.keys[at]}`] ?? []),
    )
  }
  return navigation
}

/** Read straight after the client build, before a later step such as the inline bundle removes the files. */
export async function clientSizes(hamur: HamurContext, args: TraceArgs = {}): Promise<ClientSizes> {
  const navigation = await navigationUrls(hamur)
  const sizes: ClientSizes = new Map()
  if (navigation) sizes.navigation = navigation
  await measure(hamur, new Set([...manifestUrls(hamur), ...[...(navigation?.values() ?? [])].flat()]), sizes, args)
  return sizes
}

/** The sizes of the page script files the manifest lists, added to `sizes`; read after the server build, which may be the first to write one. */
export async function addPageScriptSizes(hamur: HamurContext, sizes: ClientSizes): Promise<void> {
  const urls = Object.values(hamur.manifest.pageScripts ?? {}).flatMap((list) => list.flatMap(({ url }) => url ?? []))
  await measure(hamur, new Set(urls.filter((url) => !sizes.has(url))), sizes)
}

async function measure(
  hamur: HamurContext,
  urls: Set<string>,
  sizes: ClientSizes,
  args: TraceArgs = {},
): Promise<void> {
  const found: { url: string; path: string }[] = []
  for (const url of urls) {
    const path = fileOf(hamur, url)
    if (await Bun.file(path).exists()) found.push({ url, path })
  }
  const paths = found.map((f) => f.path)
  const meter = sizeMeter(hamur)
  const before = meter.gzipped
  const stats = await statFiles(paths)
  const gzip = await meter.gzip(paths, stats)
  args.files = found.length
  args.gzipped = meter.gzipped - before
  found.forEach(({ url, path }, i) =>
    sizes.set(url, {
      file: relative(hamur.options.outputDir, path).split("\\").join("/"),
      bytes: stats[i]!.size,
      gzip: gzip[i]!,
    }),
  )
}

type Load = BuildReport["routes"][number]["firstLoad"]

function loadSizes(sizes: ClientSizes, urls: string[]): Load {
  const files: string[] = []
  let bytes = 0
  let gzip = 0
  for (const url of urls) {
    const size = sizes.get(url)
    if (!size) continue
    bytes += size.bytes
    gzip += size.gzip
    files.push(size.file)
  }
  return { bytes, gzip, files }
}

export function createReport(
  hamur: HamurContext,
  sizes: ClientSizes,
  prerendered: string[],
  fileOnly: ReadonlySet<RouteRecord> = new Set(),
): Pick<BuildReport, "routes" | "server"> {
  const { options, manifest } = hamur
  const rules = createRouteRules(hamur.routeRules, hamur.options.app.caseSensitive)
  const routes: BuildReport["routes"] = []
  const written = new Set(prerendered)
  // Localized routes can have the same ordered imports. Walk them once per report.
  const loads = new Map<string, { firstLoad: Load; navigation?: Load }>()
  for (const route of leaves(hamur.routes)) {
    const dynamic = isDynamicPage(route.path)
    const url = dynamic ? probeOf(route.path) : pageUrl(route.path)
    const rule = rules.match(url).rule
    let hit = false
    if (dynamic) {
      const router = createRouter<true>({ caseSensitive: options.app.caseSensitive, escapes: true })
      for (const path of expandOptional(route.path)) router.insert(path, true)
      hit = prerendered.some((path) => router.match(path) !== undefined)
    } else hit = written.has(url)
    const mode = routeMode(options, rule, hit)
    const island = route.islands === true && mode !== "script-free"
    const runtime = manifest.islands?.runtime
    const full = mode !== "script-free" && !island
    const roots = full
      ? [...(manifest.app?.js ?? []), ...(manifest.root?.js ?? []), ...(manifest.routes[route.name]?.js ?? [])]
      : island && runtime
        ? [runtime]
        : []
    const scripts = manifest.pageScripts?.[route.name] ?? []
    const scriptUrls = scripts.flatMap(({ url }) => (url === undefined ? [] : [url]))
    const preloaded = full ? sizes.navigation?.get(route.name) : undefined
    const key = JSON.stringify([full, roots, scriptUrls, preloaded])
    let load = loads.get(key)
    if (!load) {
      const imports = chunkClosure(manifest, roots)
      const urls = full ? [...new Set([manifest.entry, ...imports].filter(Boolean))] : imports
      const firstLoad = loadSizes(sizes, [...urls, ...scriptUrls])
      load = { firstLoad }
      if (preloaded) {
        const loaded = new Set(urls)
        load.navigation = loadSizes(
          sizes,
          preloaded.filter((url) => !loaded.has(url)),
        )
      }
      loads.set(key, load)
    } else {
      // A build:done hook can edit one route without changing another.
      const { firstLoad, navigation } = load
      load = { firstLoad: { ...firstLoad, files: firstLoad.files.slice() } }
      if (navigation) load.navigation = { ...navigation, files: navigation.files.slice() }
    }
    routes.push({
      path: route.path,
      name: route.name,
      mode,
      hydrate: route.islands === true ? "islands" : "full",
      firstLoad: load.firstLoad,
      ...(scripts.length ? { scripts: scripts.map(({ source }) => source) } : {}),
      ...(load.navigation ? { navigation: load.navigation } : {}),
      serverModule: !fileOnly.has(route),
    })
  }
  routes.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const byPath = new Map<string, Set<string>>()
  for (const route of hamur.serverRoutes) {
    const methods = byPath.get(route.path) ?? new Set<string>()
    methods.add(route.method ?? "*")
    byPath.set(route.path, methods)
  }
  const server = [...byPath]
    .map(([path, methods]) => ({ path, methods: [...methods].sort() }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  return { routes, server }
}

interface ImageOptions {
  densities?: number[]
  quality?: number
}

/** The `cache-control` of the rules that hold for a `GET` of every visitor, least specific first. */
function cacheRules(hamur: HamurContext): AuditFacts["cache"] {
  return routeRuleKeys(hamur.routeRules).flatMap(({ method, pattern, rule }) => {
    if (method !== undefined && method !== "GET") return []
    const value = Object.entries(rule?.headers ?? {}).find(([name]) => name.toLowerCase() === "cache-control")?.[1]
    return value !== undefined ? [{ pattern, value }] : []
  })
}

export function auditFacts(hamur: HamurContext): AuditFacts {
  const { app, site, build, audit, modules } = hamur.options
  const image = modules.find((use) => (use["~use"] as { meta?: { name?: string } }).meta?.name === "image")?.options as
    ImageOptions | undefined
  const urls = [site.url, app.origin, app.cdnURL].flatMap((url) => (url ? [url] : []))
  return {
    baseURL: app.baseURL,
    buildAssetsDir: assetsPath(hamur),
    origins: [...new Set(urls.map((url) => new URL(url).origin))],
    ...(app.cdnURL ? { cdnURL: app.cdnURL } : {}),
    densities: [...new Set(image?.densities ?? [1, 2])].sort((a, b) => a - b),
    ...(image?.quality === undefined ? {} : { quality: image.quality }),
    inlineStyles: build.inlineStyles,
    ...(audit.firstLoad === undefined ? {} : { firstLoad: audit.firstLoad }),
    cache: cacheRules(hamur),
    ...(app.caseSensitive === false ? { caseSensitive: app.caseSensitive } : {}),
    ...(audit.rules.length ? { rules: audit.rules } : {}),
  }
}

/** `--debug`: one line per build phase in seconds, the cache's state beside `cache`, and the sum. */
export function formatPhases(report: BuildReport): string[] {
  const seconds = (ms: number) => (ms / 1000).toFixed(1).padStart(6)
  const lines = ["", "Phases:"]
  for (const name of BUILD_PHASES)
    lines.push(`  ${name.padEnd(9)}${seconds(report.phases[name].ms)} s${name === "cache" ? `  ${report.cache}` : ""}`)
  lines.push(`  ${"total".padEnd(9)}${seconds(BUILD_PHASES.reduce((sum, name) => sum + report.phases[name].ms, 0))} s`)
  return lines
}

/** The printed route report: `Routes:`, `Server routes:` and the legend; nothing for an app without either. */
export function formatReport(report: BuildReport): string[] {
  if (!report.routes.length && !report.server.length) return []
  const lines = [""]
  if (report.routes.length) {
    const sizes = report.routes.map((route) => formatSize(route.firstLoad.gzip))
    const pathWidth = Math.max(...report.routes.map((route) => route.path.length))
    const sizeWidth = Math.max(...sizes.map((size) => size.length))
    lines.push("Routes:")
    report.routes.forEach((route, i) =>
      lines.push(
        `  ${MARKS[route.mode]} ${route.path.padEnd(pathWidth)}  ${sizes[i]!.padStart(sizeWidth)}${route.hydrate === "islands" && route.mode !== "script-free" ? "  + its islands" : route.navigation ? `  +${formatSize(route.navigation.gzip)} on navigation` : ""}`,
      ),
    )
    lines.push("")
  }
  if (report.server.length) {
    const width = Math.max(...report.server.map((route) => route.methods.join(",").length))
    lines.push("Server routes:")
    for (const route of report.server) lines.push(`  ${route.methods.join(",").padEnd(width)}  ${route.path}`)
    lines.push("")
  }
  lines.push(LEGEND)
  return lines
}

const hidePassword = (key: string, value: unknown) =>
  key === "password" && typeof value === "string" ? "[hidden]" : value

/** `--debug`: the resolved route rules and the redirects file's entries. */
export function formatRules(hamur: HamurContext): string[] {
  const lines = ["", "Route rules:"]
  const patterns = Object.keys(hamur.routeRules).sort()
  if (!patterns.length) lines.push("  (none)")
  for (const pattern of patterns) {
    lines.push(`  ${pattern}  ${JSON.stringify(finiteRouteRule(hamur.routeRules[pattern]!), hidePassword)}`)
  }
  const redirects = redirectEntries(hamur.options)
  lines.push("", "Redirects:")
  if (!redirects.length) lines.push("  (none)")
  for (const entry of redirects) lines.push(`  ${entry.from} -> ${entry.to} (${entry.status})`)
  return lines
}
