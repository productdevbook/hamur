import { relative } from "node:path"
import { hasIndexChild } from "../app/routes.ts"
import { buildLogger } from "../log/index.ts"
import { overlaps } from "../presets/vercel-proxy.ts"
import { createRouter, expandOptional, parsePattern } from "../router/index.ts"
import type { SsrMode } from "../runtime/ssr-mode.ts"
import {
  mergeShellLiterals,
  pageRules,
  shellLiteralsOf,
  ssrOf,
  unreadShellKeys,
  type ShellLiterals,
} from "../scan/page-meta.ts"
import type { RouteRecord } from "../scan/types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import {
  compilePattern,
  createRouteRules,
  matchRule,
  pathSegments,
  routeRuleKeys,
  ruleSegments,
  type RuleSegment,
} from "../shared/route-rules.ts"
import { slashPath } from "../shared/slash-path.ts"
import type { HamurContext } from "./context.ts"
import { ignoredBy, isDynamicPage, pageUrl, probeOf } from "./prerender.ts"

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
  /** The key of the route rule that sets the mode of a plain request; `undefined` when the config does. */
  rule?: string
  /** `prerender.routes` lists every path of the page, so each is written in full and the build writes no shell of it. */
  written: boolean
}

const pathOf = (pattern: string): string => (isDynamicPage(pattern) ? probeOf(pattern) : pageUrl(pattern))

const patternsOf = (route: RouteRecord): string[] => [route.path, ...(route.aliases ?? [])].flatMap(expandOptional)

/** Whether `meta.rules: { ssr: true }` on the page would turn rendering on: a rule on the same or a narrower pattern wins over it. */
function ownRuleHolds(hamur: HamurContext, route: RouteRecord): boolean {
  const { redirect: _, ...record } = route
  let own: ReturnType<typeof pageRules>
  try {
    own = pageRules([{ ...record, rules: { ssr: true }, children: [] }])
  } catch {
    return false
  }
  const table = { ...hamur.routeRules }
  for (const pattern of Object.keys(own)) {
    const known = table[pattern]
    const config = hamur.options.routeRules[pattern]
    const replaces = route.rules?.ssr !== undefined && !Array.isArray(config) && config?.ssr === undefined
    table[pattern] = Array.isArray(known)
      ? known.map((entry) => ({ ssr: true, ...entry }))
      : { ssr: true, ...known, ...(replaces ? { ssr: true } : {}) }
  }
  const rules = createRouteRules(table, hamur.options.app.caseSensitive)
  return patternsOf(route).every((pattern) => rules.match(pathOf(pattern)).rule.ssr === true)
}

function baseModes(hamur: HamurContext): (route: RouteRecord) => BaseModes {
  const { ssr, prerender, app } = hamur.options
  const rules = createRouteRules(hamur.routeRules, app.caseSensitive)
  const keys = routeRuleKeys(hamur.routeRules)
    .filter(({ entries }) => entries.some((entry) => entry.ssr !== undefined))
    .map(({ pattern, entries }) => ({ compiled: compilePattern(pattern, app.caseSensitive), entries }))
  const listed = (pattern: string): boolean => {
    if (!Array.isArray(prerender.routes)) return prerender.routes !== undefined
    const router = createRouter<true>({ caseSensitive: app.caseSensitive, escapes: true })
    router.insert(pattern, true)
    return prerender.routes.some((path) => router.match(path.split(/[?#]/, 1)[0]!) !== undefined)
  }
  return (route) => {
    const found: BaseModes = { modes: [], written: ssr === false && Array.isArray(prerender.routes) }
    for (const pattern of patternsOf(route)) {
      const dynamic = isDynamicPage(pattern)
      const path = pathOf(pattern)
      if (dynamic || !listed(pattern) || ignoredBy(prerender.ignore, path)) found.written = false
      for (const rule of rules.variants(path)) {
        found.modes.push(rule.ssr ?? ssr)
        if (rule.ssr === undefined && ssr === false && listed(pattern)) found.modes.push(true)
        if (rule.ssr === false || rule.prerender === false) found.written = false
      }
      const by = rules.match(path).matches.findLast(({ rule }) => rule.ssr !== undefined)
      if (by) found.rule = by.pattern
      if (!dynamic) continue
      const own = segmentsOf(pattern)
      const { raw, decoded } = pathSegments(path)
      for (const { compiled, entries } of keys)
        if (overlaps(compiled.segments, own, app.caseSensitive) && !matchRule(compiled, decoded, raw))
          for (const entry of entries) if (entry.ssr !== undefined) found.modes.push(entry.ssr)
    }
    return found
  }
}

/**
 * Reads, for the server's route records, the `meta` of every page whose document may be a shell (`ssr: false`), so the server
 * answers it without the page's modules. Logs once per file what the build cannot read, and a `meta.ssr` that turns nothing on.
 */
export async function readShellMeta(hamur: HamurContext): Promise<void> {
  const { rootDir, ssr } = hamur.options
  const scan: ShellScan = { routes: new Set(), files: new Map(), logged: scans.get(hamur)?.logged ?? new Set() }
  const modesOf = baseModes(hamur)
  const ignored = new Map<string, { value: SsrMode; rule?: string; route?: RouteRecord } | undefined>()
  const shells = new Set<RouteRecord>()
  const visit = (route: RouteRecord, above: RouteRecord[]): void => {
    const chain = [...above, route]
    if (!route.pathless && !hasIndexChild(route) && !route.islands) {
      const { modes, rule, written } = modesOf(route)
      const off = chain.some((entry) => ssrOf(entry).value === false)
      if (off || modes.includes(false))
        for (const entry of chain) {
          scan.routes.add(entry)
          if (off || !written) shells.add(entry)
        }
      const shellOnly = modes.every((mode) => mode === false)
      for (const entry of chain) {
        const { value, folder } = ssrOf(entry)
        if (off || (value !== true && value !== "data-only")) continue
        const file = folder ?? entry.file
        if (!shellOnly) ignored.set(file, undefined)
        else if (!ignored.has(file))
          ignored.set(file, {
            value,
            ...(rule === undefined ? {} : { rule }),
            ...(folder === undefined && entry === route ? { route } : {}),
          })
      }
    }
    for (const child of route.children) visit(child, chain)
  }
  for (const route of hamur.routes) visit(route, [])

  const files = new Set([...scan.routes].flatMap(filesOf))
  const reported = new Set([...shells].flatMap(filesOf))
  const shown = (file: string) => slashPath(relative(rootDir, file))
  const warn = (line: string) => {
    if (scan.logged.has(line)) return
    scan.logged.add(line)
    buildLogger("hamur").warn(line)
  }
  const warnUnread = (file: string, keys: string[]) => {
    if (!keys.length) return
    const many = keys.length > 1
    const it = many ? "them" : "it"
    const inBrowser = keys.every((key) => key === "meta.head" || key === "meta.layout")
    warn(
      diagnostic(
        "HAMUR_W1494",
        diagnostic("HAMUR_W1494", {
          file: shown(file),
          what: many
            ? `${keys.slice(0, -1).join(", ")} and ${keys.at(-1)} are not literals`
            : `${keys[0]} is not a literal`,
          it,
          browser: inBrowser ? ` and the browser sets ${it}` : "",
          literal: many ? "literals" : "a literal",
          place: keys.every((key) => key === "meta.head") ? " or put it in app.head" : "",
        }),
      ),
    )
  }
  const read = await Promise.all([...files].map(async (file) => [file, await literalsOf(hamur, file)] as const))
  for (const [file, literals] of read) {
    scan.files.set(file, literals)
    if (reported.has(file)) warnUnread(file, unreadShellKeys(literals))
  }
  for (const [file, found] of ignored) {
    if (!found) continue
    const { value, rule, route } = found
    const named = rule === undefined ? undefined : `the route rule ${JSON.stringify(rule)}`
    const fix =
      route && ownRuleHolds(hamur, route)
        ? "meta.rules: { ssr: true }"
        : named
          ? `ssr: true in ${named}`
          : "a route rule with ssr: true"
    warn(
      diagnostic(
        "HAMUR_W1495",
        diagnostic("HAMUR_W1495", {
          file: shown(file),
          value: JSON.stringify(value),
          from: named ?? "the config",
          pages: route ? "the page renders" : "its pages render",
          fix: `${fix} renders ${route ? "it" : "them"}`,
        }),
      ),
    )
  }

  const anyShell =
    ssr === false || routeRuleKeys(hamur.routeRules).some(({ entries }) => entries.some((entry) => entry.ssr === false))
  if (hamur.notFound && anyShell) {
    const literals = await literalsOf(hamur, hamur.notFound)
    scan.files.set(hamur.notFound, literals)
    if (literals.scripts === null) warnUnread(hamur.notFound, ["meta.scripts"])
    else if (literals.scripts === undefined && literals.open) warnUnread(hamur.notFound, [literals.open])
  }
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
