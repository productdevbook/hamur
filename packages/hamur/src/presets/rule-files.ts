import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { assetsPath } from "../build/asset-name.ts"
import { buildLogger } from "../log/index.ts"
import { runtimeName } from "./index.ts"
import { shownPath } from "../config/errors.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { redirectEntries, redirectsFile } from "../config/redirects.ts"
import {
  bareTarget,
  everyRouteRule,
  fillTarget,
  hasConstraint,
  routeRuleKeys,
  ruleSegments,
  sortRouteRules,
  splitRuleKey,
  type RuleSegment,
} from "../shared/route-rules.ts"
import { mayMeet } from "../router/fold.ts"
import { locationValue, rewriteTarget, slashForm } from "../shared/url.ts"
import { cspHeaderName, headerOnlyPolicy, reportingEndpoints } from "../runtime/csp.ts"
import { cdnRules, type CdnEntry, type CdnPlatform } from "./cdn-rules.ts"
import {
  IMMUTABLE,
  ruleHeaders,
  DETACHES_HEADERS,
  securityOverrides,
  removedHeaderWarnings,
  redirectOf,
  shellPatterns,
  shellHeaders,
  functionHeaderWarnings,
} from "./vercel-output.ts"

/** The platform whose `_redirects` also carries `rewrite` and `proxy` rules the function would answer the same way; the static presets write their rewrites themselves. */
function filePlatform(preset: string): CdnPlatform | undefined {
  const runtime = runtimeName(preset)
  if (runtime === "netlify" || runtime === "netlify-edge") return "netlify"
  return runtime === "cloudflare" ? "cloudflare" : undefined
}

const unsafe = (subject: string, files: string): DiagnosticError =>
  new DiagnosticError("HAMUR_E2149", diagnostic("HAMUR_E2149", { subject, files }))

function checkLine(text: string, what: string): string {
  if (/[\r\n]/.test(text))
    throw new DiagnosticError("HAMUR_E2148", diagnostic("HAMUR_E2148", { what, text: JSON.stringify(text) }))
  return text
}

/**
 * The `_headers`/`_redirects` paths for a pattern: `*` → `*` or `:pN`, `:name` → `:name`, `/x/:name?` → `/x` and `/x/:name`, `/x/**` and
 * `/x/**:name` → `/x` and `/x/*` (whose rest is `:splat`); `params` is what each target `:name` becomes on that path.
 */

function platformPaths(
  pattern: string,
  baseURL: string,
  single: "*" | ":p",
): Array<{ path: string; rest: string; params: Record<string, string> }> {
  if (/\s/.test(pattern)) throw unsafe(`Route rule pattern ${JSON.stringify(pattern)}`, "_headers/_redirects")
  let paths = [{ path: baseURL.replace(/\/+$/, ""), params: {} as Record<string, string> }]
  let n = 0
  for (const segment of ruleSegments(pattern)) {
    if (segment.kind === "rest") {
      const { name } = segment
      return paths.flatMap(({ path, params }) => [
        { path: path || "/", rest: "", params: name === undefined ? params : { ...params, [name]: "" } },
        { path: `${path}/*`, rest: ":splat", params: name === undefined ? params : { ...params, [name]: ":splat" } },
      ])
    }
    if (segment.kind === "optional") {
      const text = `:${segment.name}`
      paths = paths.flatMap((one) => [
        one,
        { path: `${one.path}/${text}`, params: { ...one.params, [segment.name]: text } },
      ])
      continue
    }
    const text =
      segment.kind === "static"
        ? segment.text
        : segment.name !== undefined
          ? `:${segment.name}`
          : single === "*"
            ? "*"
            : `:p${++n}`
    const name = segment.kind === "one" ? segment.name : undefined
    paths = paths.map((one) => ({
      path: `${one.path}/${text}`,
      params: name === undefined ? one.params : { ...one.params, [name]: text },
    }))
  }
  return paths.map(({ path, params }) => ({ path: path || "/", rest: "", params }))
}

/** Whether some path matches both patterns; a param, a constraint or an optional segment may be any text, a rest any rest. */
function overlaps(a: RuleSegment[], b: RuleSegment[], caseSensitive: boolean): boolean {
  for (let i = 0; ; i++) {
    const x = a[i]
    const y = b[i]
    if (x?.kind === "rest" || y?.kind === "rest" || x?.kind === "optional" || y?.kind === "optional") return true
    if (x === undefined || y === undefined) return x === y
    if (x.kind === "static" && y.kind === "static" && !mayMeet(x.text, y.text, caseSensitive)) return false
  }
}

/**
 * Whether a pattern or path may fall under a key that sets `basicAuth` or `ipRestriction`, of any method or entry. The platform
 * answers `_redirects` before the function checks access, so such a redirect stays with the function.
 */

export function underAccessRule(hamur: HamurContext): (pattern: string) => boolean {
  const guarded = everyRouteRule(hamur.routeRules)
    .filter(([, rule]) => rule.basicAuth || rule.ipRestriction)
    .map(([key]) => ruleSegments(splitRuleKey(key).pattern))
  return (pattern) => {
    if (!guarded.length) return false
    const segments = ruleSegments(pattern)
    return guarded.some((guard) => overlaps(guard, segments, hamur.options.app.caseSensitive))
  }
}

const staticSegments = (path: string): RuleSegment[] =>
  path
    .split("/")
    .filter(Boolean)
    .map((text): RuleSegment => ({ kind: "static", text }))

/**
 * Whether a pattern may match a path that a more specific key answers with `redirect` and `_redirects` cannot hold (a regex
 * constraint, a method, a condition). The platform reads the file before the function, so such a line would answer for that key;
 * without a function (the static presets) nothing else can answer, and the line stays.
 */

function shadowedByUnheld(hamur: HamurContext): (segments: RuleSegment[], above: number) => boolean {
  const unheld = routeRuleKeys(hamur.routeRules).flatMap(({ method, pattern, entries }, index) =>
    entries.some(
      (entry) => entry.redirect && (entry.when !== undefined || method !== undefined || hasConstraint(pattern)),
    )
      ? [{ index, segments: ruleSegments(pattern) }]
      : [],
  )
  return (segments, above) =>
    unheld.some((key) => key.index > above && overlaps(key.segments, segments, hamur.options.app.caseSensitive))
}

/**
 * For Netlify, Cloudflare and static: `_headers` (immutable build assets, rule `headers`/`noindex`) and the rule lines of `_redirects`.
 * A path appears once in each: the first, most specific redirect wins; header blocks of one path are merged, the more specific value
 * replacing a header of the same name. `listed` holds the redirects file's lines, which go before the rule lines; `held` names
 * the rule and file redirects left out because an access rule may cover them.
 */

export function ruleFiles(hamur: HamurContext): {
  headers: string
  redirects: string
  listed: string[]
  held: string[]
} {
  const { baseURL } = hamur.options.app
  const rules = sortRouteRules(hamur.routeRules)
  const blocks = new Map<string, Map<string, [string, string]>>()
  const detached = new Map<string, Map<string, string>>()
  const addHeaders = (path: string, headers: Array<[string, string]>) => {
    let block = blocks.get(path)
    if (!block) blocks.set(path, (block = new Map()))
    for (const [name, value] of headers) block.set(name.toLowerCase(), [name, value])
  }
  const detach = (path: string, names: string[]) => {
    if (!blocks.has(path)) blocks.set(path, new Map())
    let block = detached.get(path)
    if (!block) detached.set(path, (block = new Map()))
    for (const name of names) block.set(name.toLowerCase(), name)
  }
  const detaches = DETACHES_HEADERS.has(hamur.options.preset)
  const security = Object.entries(hamur.options.server.securityHeaders).map(([name, value]): [string, string] => [
    checkLine(name, "header"),
    checkLine(value, "header value"),
  ])
  const { csp } = hamur.options.server
  const cspFiles = csp ? headerOnlyPolicy(csp) : undefined
  if (csp && cspFiles)
    security.push(
      [cspHeaderName(csp.reportOnly), checkLine(cspFiles, "header value")],
      ...reportingEndpoints(csp).map(([name, value]): [string, string] => [name, checkLine(value, "header value")]),
    )
  if (security.length) addHeaders("/*", security)
  const assets = assetsPath(hamur)
  if (assets) addHeaders(`${baseURL.replace(/\/+$/, "")}/${assets}*`, [["Cache-Control", IMMUTABLE]])
  for (const [pattern, rule] of rules) {
    if (hasConstraint(pattern)) continue
    const headers = Object.entries(ruleHeaders(rule)).map(([name, value]): [string, string] => [
      checkLine(name, "header"),
      checkLine(value, "header value"),
    ])
    const overridden = detaches ? securityOverrides(hamur, rule).map(([name]) => checkLine(name, "header")) : []
    if (!headers.length && !overridden.length) continue
    for (const { path } of platformPaths(pattern, baseURL, "*")) {
      if (overridden.length) detach(path, overridden)
      if (headers.length) addHeaders(path, headers)
    }
  }
  // Workers apply `_headers` to static assets only; Netlify does not say that its rules skip a function's answer.
  if (hamur.options.preset === "netlify")
    for (const pattern of shellPatterns(hamur))
      for (const { path } of platformPaths(pattern, baseURL, "*"))
        addHeaders(path, Object.entries(shellHeaders("netlify")))
  const redirects = new Map<string, string>()
  const rewrites = runtimeName(hamur.options.preset) === "static"
  const guarded = underAccessRule(hamur)
  const held: string[] = []
  const shadowed = rewrites ? () => false : shadowedByUnheld(hamur)
  const order = routeRuleKeys(hamur.routeRules).map(({ key }) => key)
  const base = baseURL.replace(/\/+$/, "")
  const file = redirectsFile(hamur.options)
  const shown = file === undefined ? "redirects" : shownPath(hamur.options.rootDir, file)
  const heldByFile: string[] = []
  const listedPaths = new Set<string>()
  const listed = redirectEntries(hamur.options).flatMap(({ from, to, status }) => {
    if (guarded(from)) {
      heldByFile.push(`${shown} ${JSON.stringify(from)}`)
      return []
    }
    if (shadowed(staticSegments(from), -1)) return []
    for (const text of [from, to]) if (/\s/.test(text)) throw unsafe(`redirects: ${JSON.stringify(text)}`, "_redirects")
    listedPaths.add(`${base}${from}`)
    return [`${base}${from} ${locationValue(to)} ${status}`]
  })
  for (const [pattern, rule] of rules.toReversed()) {
    if (hasConstraint(pattern)) continue
    const redirect =
      redirectOf(rule, hamur, pattern) ??
      (rewrites && typeof rule.rewrite === "string"
        ? { to: `${baseURL.replace(/\/+$/, "")}${rewriteTarget(rule.rewrite)}`, status: 200 }
        : undefined)
    if (!redirect) continue
    if (guarded(pattern)) {
      held.push(`route rule ${JSON.stringify(pattern)}`)
      continue
    }
    if (shadowed(ruleSegments(pattern), order.indexOf(pattern))) continue
    checkLine(redirect.to, redirect.status === 200 ? "rewrite" : "redirect")
    if (/\s/.test(redirect.to))
      throw unsafe(
        `Route rule ${redirect.status === 200 ? "rewrite" : "redirect"} ${JSON.stringify(redirect.to)}`,
        "_redirects",
      )
    for (const { path, rest, params } of platformPaths(pattern, baseURL, ":p")) {
      if (redirects.has(path) || listedPaths.has(path)) continue
      const target = fillTarget(bareTarget(redirect.to, rest), rest, params, "file")
      redirects.set(path, `${path} ${redirect.status === 200 ? target : locationValue(target)} ${redirect.status}`)
    }
  }
  if (hamur.options.app.trailingSlash === "always") {
    for (const route of hamur.routes) {
      if (/[:*\s]/.test(route.path)) continue
      const slashed = slashForm(`${base}${route.path === "/" ? "" : route.path}`, baseURL)
      if (slashed && !redirects.has(slashed.slice(0, -1)) && !listedPaths.has(slashed.slice(0, -1)))
        redirects.set(slashed.slice(0, -1), `${slashed.slice(0, -1)} ${locationValue(slashed)} 308`)
    }
  }
  const platform = filePlatform(hamur.options.preset)
  if (platform)
    for (const { key, kind, written } of cdnRules(hamur, platform)) {
      if (kind === "redirect") continue
      const [{ to }] = written as [CdnEntry]
      checkLine(to, kind)
      for (const { path, rest, params } of platformPaths(key.pattern, baseURL, ":p")) {
        if (redirects.has(path) || listedPaths.has(path)) continue
        const target = kind === "rewrite" ? `${base}${bareTarget(rewriteTarget(to), rest)}` : to
        redirects.set(path, `${path} ${fillTarget(target, rest, params, "file")} 200`)
      }
    }
  const fallback = `${baseURL.replace(/\/+$/, "")}/*`
  if (hamur.options.app.history === "hash" && !redirects.has(fallback))
    redirects.set(fallback, `${fallback} ${fallback.slice(0, -1)}index.html 200`)
  const headerBlocks = [...blocks].map(([path, block]) => {
    const lines = [...(detached.get(path)?.values() ?? [])].map((name) => `  ! ${name}`)
    for (const [name, value] of block.values()) lines.push(`  ${name}: ${value}`)
    return `${path}\n${lines.join("\n")}\n`
  })
  held.push(...heldByFile)
  return {
    headers: headerBlocks.join("\n"),
    redirects: redirects.size ? `${[...redirects.values()].join("\n")}\n` : "",
    listed,
    held,
  }
}

const HEADERS_RULE_LIMIT = 100

const HEADERS_LINE_LIMIT = 2000

const REDIRECTS_STATIC_LIMIT = 2000

const REDIRECTS_DYNAMIC_LIMIT = 100

const REDIRECTS_LINE_LIMIT = 1000

/** The limits Cloudflare documents for `_headers` and `_redirects`; past them it drops rules without a word. Netlify documents none. */
export function ruleFileWarnings({ headers, redirects }: { headers: string; redirects: string }): string[] {
  const warnings: string[] = []
  const headerLines = headers.split("\n")
  const rules = headerLines.filter((line) => line !== "" && !/^[\s#]/.test(line)).length
  if (rules > HEADERS_RULE_LIMIT)
    warnings.push(`_headers has ${rules} rules; Cloudflare reads the first ${HEADERS_RULE_LIMIT} and ignores the rest`)
  const longHeaders = headerLines.filter((line) => line.length > HEADERS_LINE_LIMIT).length
  if (longHeaders)
    warnings.push(
      `_headers has ${longHeaders} line${longHeaders === 1 ? "" : "s"} over ${HEADERS_LINE_LIMIT} characters; Cloudflare does not accept them`,
    )
  const redirectLines = rulesOf(redirects)
  const dynamic = redirectLines.filter(isDynamic).length
  const fixed = redirectLines.length - dynamic
  if (fixed > REDIRECTS_STATIC_LIMIT)
    warnings.push(
      `_redirects has ${fixed} static rules; Cloudflare reads the first ${REDIRECTS_STATIC_LIMIT} and ignores the rest`,
    )
  if (dynamic > REDIRECTS_DYNAMIC_LIMIT)
    warnings.push(
      `_redirects has ${dynamic} dynamic rules; Cloudflare reads the first ${REDIRECTS_DYNAMIC_LIMIT} and ignores the rest`,
    )
  const longRedirects = redirectLines.filter((line) => line.length > REDIRECTS_LINE_LIMIT).length
  if (longRedirects)
    warnings.push(
      `_redirects has ${longRedirects} line${longRedirects === 1 ? "" : "s"} over ${REDIRECTS_LINE_LIMIT} characters; Cloudflare does not accept them`,
    )
  return warnings
}

export const rulesOf = (redirects: string) =>
  redirects.split("\n").filter((line) => line !== "" && !line.startsWith("#"))

const isDynamic = (line: string) => /[*:]/.test(line.split(" ")[0]!)

/**
 * On Cloudflare: the redirects file's lines that fit what is left of the static budget after the app's own lines and the rule
 * lines, none longer than a line may be; the worker answers the others from `#hamur/redirects`, and one info line says how many.
 */

function cloudflareListed(listed: string[], own: string | undefined, rules: string): string[] {
  const used = [...rulesOf(own ?? ""), ...rulesOf(rules)].filter((line) => !isDynamic(line)).length
  let room = Math.max(0, REDIRECTS_STATIC_LIMIT - used)
  const kept = listed.filter((line) => line.length <= REDIRECTS_LINE_LIMIT && room-- > 0)
  if (kept.length < listed.length) {
    buildLogger("hamur").info(
      `redirects: ${kept.length} of ${listed.length} entries are in _redirects (Cloudflare reads ${REDIRECTS_STATIC_LIMIT} static redirects); the worker answers the other ${listed.length - kept.length}`,
    )
  }
  return kept
}

const GENERATED = "# Generated by Hamur"

/** The user's own file text, then `# Generated by Hamur` and Hamur's lines; both hosts apply the first matching `_redirects` line, so the user's win. */
function mergeRuleFile(own: string | undefined, generated: string): string {
  if (own === undefined) return generated
  if (!generated) return own
  return `${own}${own === "" || own.endsWith("\n") ? "" : "\n"}${GENERATED}\n${generated}`
}

/** Writes `_headers` and `_redirects` into `dir` after the app's own `public/_headers` and `public/_redirects`; with `limits`, warns past Cloudflare's documented limits on the merged files. */
export async function writeRuleFiles(hamur: HamurContext, dir: string, limits = false): Promise<void> {
  for (const warning of removedHeaderWarnings(hamur, hamur.options.preset))
    buildLogger("hamur").warn(diagnostic("HAMUR_W2067", warning))
  if (runtimeName(hamur.options.preset) !== "static")
    for (const warning of functionHeaderWarnings(hamur, hamur.options.preset))
      buildLogger("hamur").warn(diagnostic("HAMUR_W2068", warning))
  const { listed, held, ...files } = ruleFiles(hamur)
  if (held.length) {
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W2069", diagnostic("HAMUR_W2069", { platform: hamur.options.preset, held: held.join(", ") })),
    )
  }
  const merged = { headers: "", redirects: "" }
  for (const name of ["headers", "redirects"] as const) {
    const file = Bun.file(join(hamur.options.publicDir, `_${name}`))
    const own = (await file.exists()) ? await file.text() : undefined
    const lines =
      name === "redirects"
        ? runtimeName(hamur.options.preset) === "cloudflare"
          ? cloudflareListed(listed, own, files.redirects)
          : listed
        : []
    const generated = `${lines.map((line) => `${line}\n`).join("")}${files[name]}`
    merged[name] = mergeRuleFile(own, generated)
    if (generated) await Bun.write(join(dir, `_${name}`), merged[name])
  }
  if (limits)
    for (const warning of ruleFileWarnings(merged)) buildLogger("hamur").warn(diagnostic("HAMUR_W2070", warning))
}
