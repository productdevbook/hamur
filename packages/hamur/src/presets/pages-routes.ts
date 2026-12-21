import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { globsIntersect } from "./cloudflare-output.ts"

/** Cloudflare Pages allows this many `include` and `exclude` rules together in `_routes.json`, each at most `ROUTE_LENGTH` characters. */
export const ROUTES_LIMIT = 100
export const ROUTE_LENGTH = 100

export interface PagesRoutesInput {
  /** Files of the output's `public/`, as URL paths with a leading `/`. */
  files: string[]
  /** The app's root path, `app.baseURL`; its `index.html` also stands for it. */
  home?: string
  /** Patterns that must reach the worker (`run_worker_first` form), or `true` for every path. */
  needed: string[] | true
  /** The paths a given `exclude` must leave to the worker; default `needed`. */
  kept?: string[] | true
  /** URL paths of the files under an access rule, which only the worker has: no computed exclusion covers one. */
  guarded?: string[]
  /** Globs of the app's pages, handlers and runtime endpoints: a directory that one of them can answer in is not collapsed. */
  routes: string[]
  /** `cloudflarePages.routes`. */
  given?: { include?: string[]; exclude?: string[] }
}

const underDirectory = (rule: string, directory: string) => rule.startsWith(`${directory}/`)

function checkLength(side: "include" | "exclude", rules: string[]): void {
  for (const rule of rules) {
    if (rule.length > ROUTE_LENGTH)
      throw new DiagnosticError(
        "HAMUR_E2145",
        diagnostic("HAMUR_E2145", {
          side,
          rule: JSON.stringify(rule),
          length: rule.length,
          limit: ROUTE_LENGTH,
        }),
      )
  }
}

/** Whether every path that matches glob `inner` also matches glob `outer`, `*` standing for any characters; an `*` of `inner` is absorbed only by an `*` of `outer`. */
export function globCovers(outer: string, inner: string): boolean {
  const seen = new Map<number, boolean>()
  const go = (i: number, j: number): boolean => {
    const key = i * (inner.length + 1) + j
    const known = seen.get(key)
    if (known !== undefined) return known
    let found: boolean
    if (i === outer.length) found = j === inner.length
    else if (outer[i] === "*") found = go(i + 1, j) || (j < inner.length && go(i, j + 1))
    else found = j < inner.length && inner[j] !== "*" && outer[i] === inner[j] && go(i + 1, j + 1)
    seen.set(key, found)
    return found
  }
  return go(0, 0)
}

/** `_routes.json` `include` and `exclude`; the exclusions are the public files collapsed by directory to fit Cloudflare's limit, never a path the worker is needed for. */
export function pagesRoutes({
  files,
  home = "/",
  needed,
  kept = needed,
  guarded = [],
  routes,
  given,
}: PagesRoutesInput): {
  include: string[]
  exclude: string[]
  warnings: string[]
} {
  const warnings: string[] = []
  const include = given?.include ?? ["/*"]
  const reaches = (patterns: string[] | true, glob: string) =>
    patterns === true || patterns.some((pattern) => !pattern.startsWith("!") && globsIntersect(glob, pattern))
  const blocked = (glob: string) => reaches(needed, glob) || reaches(guarded, glob)
  if (given?.exclude) {
    for (const rule of given.exclude) {
      if (reaches(kept, rule))
        throw new DiagnosticError(
          "HAMUR_E2147",
          diagnostic("HAMUR_E2147", {
            problem: `exclude entry ${JSON.stringify(rule)} excludes paths that route rules need the worker for; Pages would serve them without it; narrow the entry`,
          }),
        )
    }
  }
  if (given?.include) {
    for (const pattern of needed === true ? ["/*"] : needed.filter((one) => !one.startsWith("!"))) {
      if (!given.include.some((rule) => globCovers(rule, pattern))) {
        throw new DiagnosticError(
          "HAMUR_E2147",
          diagnostic("HAMUR_E2147", {
            problem: `include does not cover ${JSON.stringify(pattern)}, which route rules need the worker for; Pages would serve it without the worker; add an entry that covers it`,
          }),
        )
      }
    }
  }
  const room = ROUTES_LIMIT - include.length
  if (given) {
    checkLength("include", include)
    checkLength("exclude", given.exclude ?? [])
    const exclude = given.exclude ?? computed()
    if (include.length + exclude.length > ROUTES_LIMIT) {
      throw new DiagnosticError(
        "HAMUR_E2146",
        diagnostic("HAMUR_E2146", { count: include.length + exclude.length, limit: ROUTES_LIMIT }),
      )
    }
    return { include, exclude, warnings }
  }
  return { include, exclude: computed(), warnings }

  function computed(): string[] {
    const found = publicExclusions({ files, home, routes, room, blocked, length: ROUTE_LENGTH, bare: true })
    for (const path of found.tooLong)
      warnings.push(
        `_routes.json leaves out ${path}: Cloudflare allows ${ROUTE_LENGTH} characters in a rule; the worker serves it`,
      )
    if (found.cut)
      warnings.push(
        `_routes.json excludes ${room} of ${found.cut} public path rules, Cloudflare's limit of ${ROUTES_LIMIT} rules; the worker serves the rest`,
      )
    return found.rules
  }
}

/** The public files as exclusion rules for a platform that serves them before the app: one rule per file, collapsed by directory while there are more than `room`, never a directory some route or `blocked` glob can answer in. */
export function publicExclusions({
  files,
  home = "/",
  routes,
  room,
  blocked,
  length,
  bare = false,
}: {
  files: string[]
  home?: string
  routes: string[]
  room: number
  blocked(glob: string): boolean
  length: number
  /** The platform matches `/docs/*` against `/docs` too, as Cloudflare Pages does. */
  bare?: boolean
}): { rules: string[]; tooLong: string[]; cut?: number } {
  const tooLong: string[] = []
  const hasFile = new Set(files)
  const conflicts = routes.filter((route) => !(hasFile.has(`${route}.html`) || hasFile.has(`${route}/index.html`)))
  const rules = new Set<string>()
  for (const file of files) {
    if (file.includes("*")) continue
    const path = encodeURI(file)
    if (path.length > length) {
      tooLong.push(path)
      continue
    }
    if (blocked(path)) continue
    rules.add(path)
    if (path === `${home}index.html` && !blocked(home)) rules.add(home)
  }
  const directories = () => {
    const found = new Set<string>()
    for (const rule of rules) {
      const parts = rule.split("/")
      for (let n = 2; n < parts.length; n++) found.add(parts.slice(0, n).join("/"))
    }
    return found
  }
  while (rules.size > room) {
    let best: { directory: string; gain: number } | undefined
    for (const candidate of directories()) {
      const globs = bare ? [`${candidate}/*`, candidate] : [`${candidate}/*`]
      if (globs.some((glob) => blocked(glob) || conflicts.some((route) => globsIntersect(glob, route)))) continue
      const gain = [...rules].filter((rule) => underDirectory(rule, candidate)).length - 1
      if (gain > 0 && (!best || gain > best.gain)) best = { directory: candidate, gain }
    }
    if (!best) break
    for (const rule of [...rules]) if (underDirectory(rule, best.directory)) rules.delete(rule)
    rules.add(`${best.directory}/*`)
  }
  const sorted = [...rules].sort()
  return sorted.length > room
    ? { rules: sorted.slice(0, room), tooLong, cut: sorted.length }
    : { rules: sorted, tooLong }
}
