import { sizeMeter, statFiles } from "./gzip-sizes.ts"
import type { TraceArgs } from "./trace.ts"
import { join, relative } from "node:path"
import { redirectEntries } from "../config/redirects.ts"
import { createRouter } from "../router/router.ts"
import { cachesAnswers, createRouteRules, finiteRouteRule, isrSeconds, type RouteRule } from "../shared/route-rules.ts"
import { clientOutDir } from "./client.ts"
import type { HamurContext } from "./context.ts"
import { isDynamicPage, leaves, pageUrl, probeOf } from "./prerender.ts"
import { BUILD_PHASES, type BuildPhase, type PhaseTime } from "./phases.ts"
import { formatSize } from "./report.ts"
import { chunkClosure } from "../runtime/chunk-closure.ts"

/** What every `hamur build` writes to `.output/report.json`. */
export interface BuildReport {
  routes: Array<{
    path: string
    name?: string
    mode: "script-free" | "spa" | "prerendered" | "cached" | "request"
    firstLoad: { bytes: number; gzip: number; files: string[] }
  }>
  server: Array<{ path: string; methods: string[] }>
  /** Where the build's time went; `start` is `performance.now()` at the beginning of the phase, both in milliseconds with one decimal. */
  phases: Record<BuildPhase, PhaseTime>
  /** `off` without `build.cache`, `hit` when the client and server build came from the archive. */
  cache: "off" | "miss" | "hit"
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
export type ClientSizes = Map<string, { file: string; bytes: number; gzip: number }>

export const LEGEND = "○ prerendered  ◇ cached by a route rule  λ rendered per request  ◌ SPA  ∅ script-free"

const MARKS: Record<RouteMode, string> = { "script-free": "∅", spa: "◌", prerendered: "○", cached: "◇", request: "λ" }

function manifestUrls(hamur: HamurContext): string[] {
  const { manifest } = hamur
  const groups = [manifest.app, manifest.root, ...Object.values(manifest.routes)]
  return [
    ...new Set(
      [
        manifest.entry,
        ...chunkClosure(
          manifest,
          groups.flatMap((group) => group?.js ?? []),
        ),
      ].filter(Boolean),
    ),
  ]
}

/** Read straight after the client build, before a later step such as the inline bundle removes the files. */
export async function clientSizes(hamur: HamurContext, args: TraceArgs = {}): Promise<ClientSizes> {
  const publicPath = hamur.manifest.publicPath ?? ""
  const found: { url: string; path: string }[] = []
  for (const url of manifestUrls(hamur)) {
    const name = url.startsWith(publicPath) ? url.slice(publicPath.length) : url
    const path = join(clientOutDir(hamur), name)
    if (await Bun.file(path).exists()) found.push({ url, path })
  }
  const paths = found.map((f) => f.path)
  const meter = sizeMeter(hamur)
  const before = meter.gzipped
  const stats = await statFiles(paths)
  const gzip = await meter.gzip(paths, stats)
  args.files = found.length
  args.gzipped = meter.gzipped - before
  const sizes: ClientSizes = new Map()
  found.forEach(({ url, path }, i) =>
    sizes.set(url, {
      file: relative(hamur.options.outputDir, path).split("\\").join("/"),
      bytes: stats[i]!.size,
      gzip: gzip[i]!,
    }),
  )
  return sizes
}

export function createReport(
  hamur: HamurContext,
  sizes: ClientSizes,
  prerendered: string[],
): Pick<BuildReport, "routes" | "server"> {
  const { options, manifest } = hamur
  const rules = createRouteRules(hamur.routeRules)
  const routes: BuildReport["routes"] = []
  for (const route of leaves(hamur.routes)) {
    const dynamic = isDynamicPage(route.path)
    const rule = rules.match(dynamic ? probeOf(route.path) : pageUrl(route.path)).rule
    let hit = false
    if (dynamic) {
      const router = createRouter<true>({ caseSensitive: options.app.caseSensitive, escapes: true })
      router.insert(route.path, true)
      hit = prerendered.some((path) => router.match(path) !== undefined)
    } else hit = prerendered.includes(pageUrl(route.path))
    const mode = routeMode(options, rule, hit)
    const urls =
      mode === "script-free"
        ? []
        : [
            ...new Set(
              [
                manifest.entry,
                ...chunkClosure(manifest, [
                  ...(manifest.app?.js ?? []),
                  ...(manifest.root?.js ?? []),
                  ...(manifest.routes[route.name]?.js ?? []),
                ]),
              ].filter(Boolean),
            ),
          ]
    const files = urls.flatMap((url) => sizes.get(url) ?? [])
    routes.push({
      path: route.path,
      name: route.name,
      mode,
      firstLoad: {
        bytes: files.reduce((sum, f) => sum + f.bytes, 0),
        gzip: files.reduce((sum, f) => sum + f.gzip, 0),
        files: files.map((f) => f.file),
      },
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
      lines.push(`  ${MARKS[route.mode]} ${route.path.padEnd(pathWidth)}  ${sizes[i]!.padStart(sizeWidth)}`),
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
