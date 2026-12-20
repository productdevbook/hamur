import { relative } from "node:path"
import { hasIndexChild } from "../app/routes.ts"
import { buildLogger } from "../log/index.ts"
import { overlaps } from "../presets/vercel-proxy.ts"
import { createRouter, expandOptional, parsePattern } from "../router/index.ts"
import type { SsrMode } from "../runtime/ssr-mode.ts"
import { mergeShellLiterals, shellLiteralsOf, ssrOf, unreadShellKey, type ShellLiterals } from "../scan/page-meta.ts"
import type { RouteRecord } from "../scan/types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import {
  createRouteRules,
  matchRule,
  pathSegments,
  routeRuleKeys,
  ruleSegments,
  type RuleSegment,
} from "../shared/route-rules.ts"
import { slashPath } from "../shared/slash-path.ts"
import type { HamurContext } from "./context.ts"
import { isDynamicPage, pageUrl, probeOf } from "./prerender.ts"

interface ShellScan {
  /** The records of the chains whose document may be a shell. */
  routes: Set<RouteRecord>
  /** What their page files and folder configs hold for it, and the root not-found component. */
  files: Map<string, ShellLiterals>
  logged: Set<string>
}

const scans = new WeakMap<HamurContext, ShellScan>()

const literalsOf = async (hamur: HamurContext, file: string): Promise<ShellLiterals> => {
  const source = Bun.file(file)
  return (await source.exists())
    ? shellLiteralsOf(file, await source.text(), slashPath(relative(hamur.options.rootDir, file)))
    : {}
}

const filesOf = (route: RouteRecord): string[] => [...(route.folderConfig ?? []), route.file]

function segmentsOf(pattern: string): RuleSegment[] {
  return parsePattern(pattern).map((segment): RuleSegment => {
    if (segment.kind === "static" || segment.kind === "optional") return segment
    return { kind: segment.kind === "catchAll" || segment.kind === "optionalCatchAll" ? "rest" : "one" }
  })
}

interface BaseModes {
  /** Every mode a request of the page can have before its `meta` is asked. */
  modes: SsrMode[]
  /** What sets the mode of a plain request, as a message names it. */
  from: string
}

function baseModes(hamur: HamurContext): (route: RouteRecord) => BaseModes {
  const { ssr, prerender, app } = hamur.options
  const rules = createRouteRules(hamur.routeRules)
  const keys = routeRuleKeys(hamur.routeRules)
    .filter(({ entries }) => entries.some((entry) => entry.ssr !== undefined))
    .map(({ pattern, entries }) => ({ segments: ruleSegments(pattern), entries }))
  const listed = (pattern: string): boolean => {
    if (!Array.isArray(prerender.routes)) return prerender.routes !== undefined
    const router = createRouter<true>({ caseSensitive: app.caseSensitive, escapes: true })
    router.insert(pattern, true)
    return prerender.routes.some((path) => router.match(path.split(/[?#]/, 1)[0]!) !== undefined)
  }
  return (route) => {
    const found: BaseModes = { modes: [], from: "the config" }
    for (const pattern of [route.path, ...(route.aliases ?? [])].flatMap(expandOptional)) {
      const dynamic = isDynamicPage(pattern)
      const path = dynamic ? probeOf(pattern) : pageUrl(pattern)
      for (const rule of rules.variants(path)) {
        found.modes.push(rule.ssr ?? ssr)
        if (rule.ssr === undefined && ssr === false && listed(pattern)) found.modes.push(true)
      }
      const by = rules.match(path).matches.findLast(({ rule }) => rule.ssr !== undefined)
      if (by) found.from = `the route rule ${JSON.stringify(by.pattern)}`
      if (!dynamic) continue
      const own = segmentsOf(pattern)
      const { raw, decoded } = pathSegments(path)
      for (const { segments, entries } of keys)
        if (overlaps(segments, own) && !matchRule(segments, decoded, raw))
          for (const entry of entries) if (entry.ssr !== undefined) found.modes.push(entry.ssr)
    }
    return found
  }
}

/**
 * Reads, for the server's route records, the `meta` of every page whose document may be a shell (`ssr: false`), so the server
 * answers it without the page's modules. Logs once per file a key the build cannot read, and a `meta.ssr` that turns nothing on.
 */
export async function readShellMeta(hamur: HamurContext): Promise<void> {
  const { rootDir, ssr } = hamur.options
  const scan: ShellScan = { routes: new Set(), files: new Map(), logged: scans.get(hamur)?.logged ?? new Set() }
  const modesOf = baseModes(hamur)
  const ignored = new Map<string, { value: SsrMode; from: string; page: boolean } | undefined>()
  const visit = (route: RouteRecord, above: RouteRecord[]): void => {
    const chain = [...above, route]
    if (!route.pathless && !hasIndexChild(route) && !route.islands) {
      const { modes, from } = modesOf(route)
      if (modes.includes(false) || chain.some((entry) => ssrOf(entry).value === false))
        for (const entry of chain) scan.routes.add(entry)
      const shellOnly = modes.every((mode) => mode === false)
      for (const entry of chain) {
        const { value, folder } = ssrOf(entry)
        if (value !== true && value !== "data-only") continue
        const file = folder ?? entry.file
        if (!shellOnly) ignored.set(file, undefined)
        else if (!ignored.has(file)) ignored.set(file, { value, from, page: folder === undefined && entry === route })
      }
    }
    for (const child of route.children) visit(child, chain)
  }
  for (const route of hamur.routes) visit(route, [])

  const files = new Set([...scan.routes].flatMap(filesOf))
  const shown = (file: string) => slashPath(relative(rootDir, file))
  const warn = (line: string) => {
    if (scan.logged.has(line)) return
    scan.logged.add(line)
    buildLogger("hamur").warn(line)
  }
  const read = await Promise.all([...files].map(async (file) => [file, await literalsOf(hamur, file)] as const))
  for (const [file, literals] of read) {
    scan.files.set(file, literals)
    const key = unreadShellKey(literals)
    if (key === undefined) continue
    const inBrowser = key !== "meta.document" && key !== "meta.scripts"
    warn(
      diagnostic("HAMUR_W1492", {
        file: shown(file),
        key,
        browser: inBrowser ? " and the browser sets it" : "",
        place: key === "meta.head" || key === "meta" ? " or put it in app.head" : "",
      }),
    )
  }
  for (const [file, found] of ignored)
    if (found)
      warn(
        diagnostic("HAMUR_W1493", {
          file: shown(file),
          value: JSON.stringify(found.value),
          from: found.from,
          pages: found.page ? "the page renders" : "its pages render",
          fix: found.page ? "meta.rules: { ssr: true } renders it" : "a route rule with ssr: true renders them",
        }),
      )

  const shells =
    ssr === false || routeRuleKeys(hamur.routeRules).some(({ entries }) => entries.some((entry) => entry.ssr === false))
  if (hamur.notFound && shells) scan.files.set(hamur.notFound, await literalsOf(hamur, hamur.notFound))
  scans.set(hamur, scan)
}

/** The `meta` a shell holds of `route`, read without its modules; `undefined` when no document of the route is a shell. */
export function shellMetaOf(hamur: HamurContext, route: RouteRecord): Record<string, unknown> | undefined {
  const scan = scans.get(hamur)
  if (!scan?.routes.has(route)) return undefined
  const { value } = ssrOf(route)
  return {
    ...(value === undefined || value === null ? {} : { ssr: value }),
    ...mergeShellLiterals(filesOf(route).map((file) => scan.files.get(file) ?? {})),
  }
}

/** `shellMetaOf` for the root not-found component. */
export function notFoundShellMeta(hamur: HamurContext): Record<string, unknown> | undefined {
  const literals = hamur.notFound === undefined ? undefined : scans.get(hamur)?.files.get(hamur.notFound)
  return literals && mergeShellLiterals([literals])
}

/** Dev: whether one of the saved `files` gives a shell something else than the last scan read. */
export async function shellMetaChanged(hamur: HamurContext, files: string[]): Promise<boolean> {
  const known = scans.get(hamur)?.files
  const changed = await Promise.all(
    files.map(async (file) => {
      const read = known?.get(file)
      if (!read) return false
      try {
        return !Bun.deepEquals(await literalsOf(hamur, file), read)
      } catch {
        return true
      }
    }),
  )
  return changed.includes(true)
}
