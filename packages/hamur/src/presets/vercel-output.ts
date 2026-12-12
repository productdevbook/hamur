import { createHash } from "node:crypto"
import { cp, mkdir, rm } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { scheduledTaskTable, platformQueue } from "../build/tasks.ts"
import { assetsPath } from "../build/shared.ts"
import { buildLogger } from "../log/index.ts"
import { checkPlatformServed, rateLimitInMemory, warnPlatformLimits } from "./access-rules.ts"
import { hasEdgeRule, runtimeName, VERCEL_EDGE, type Preset, type StorageTarget } from "./index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { redirectEntries } from "../config/redirects.ts"
import {
  fillTarget,
  hasConstraint,
  hasIsrRule,
  routeRuleKeys,
  ruleSegments,
  sortRouteRules,
  type Condition,
  type RouteRule,
  type RuleEntry,
} from "../shared/route-rules.ts"
import { assertWildcardHost, redirectTarget } from "../shared/url.ts"
import { cspHeaderName, headerOnlyPolicy, reportingEndpoints } from "../runtime/csp.ts"
import { vercelIsrRoutes, writeVercelIsr } from "./vercel-isr.ts"
import { vercelProxyRoutes } from "./vercel-proxy.ts"
import { serverBranches, branchRoutes, copyPublicBelowBase } from "./output.ts"

/** The consumer group of the queue trigger, `_hamur/vercel/queue` encoded as `@vercel/build-utils`' `sanitizeConsumerName` writes it into a processed trigger, which a prebuilt output must carry itself. */
export const VERCEL_QUEUE_CONSUMER = "__hamur_Svercel_Squeue"

/** The folder of a branch's function below `functions/` is `_hamur/branch/<id>.func`. */
const VERCEL_BRANCH = "_hamur/branch"

/** Node.js runtime of the Vercel function: the lowest Node the output supports. */
export const VERCEL_RUNTIME = "nodejs24.x"

/** `runtime` and `bunVersion` of a `vercel.runtime: "bun"` function; Vercel's pages list neither for the Build Output API, so the vercel-smoke deploy settles them. */
export const VERCEL_BUN_RUNTIME = "bun1.x"

export const VERCEL_BUN_VERSION = "1.x"

/** `.vc-config.json` of an Edge Function; `regions` is the one setting of `vercel.functions` and of a `function` rule it reads. */
export const vercelEdgeConfig = (regions?: string[]) => ({
  runtime: "edge",
  entrypoint: "index.mjs",
  ...(regions ? { regions } : {}),
})

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export const IMMUTABLE = "public, max-age=31536000, immutable"

/** A route rule pattern as a Vercel `src` regex below `baseURL`; `**` and `**:name` are the capture group `$1`, `:name` a segment as `*` is, `:name?` an optional one. */
export function vercelSource(pattern: string, baseURL = "/"): string {
  const base = escapeRegex(baseURL.replace(/\/+$/, ""))
  let source = ""
  let open = true
  for (const segment of ruleSegments(pattern)) {
    if (segment.kind === "rest") {
      source += "(?:/(.*))?"
      open = false
    } else if (segment.kind === "optional") source += "(?:/[^/]+)?"
    else source += segment.kind === "one" ? "/[^/]+" : `/${escapeRegex(segment.text)}`
  }
  return `^${base}${source}${open ? "/?" : ""}$`
}

/** A rule's `headers` and `noindex` as the platform files carry them; a `false` header cannot be removed there, so it is left out. */
export function ruleHeaders(rule: RouteRule): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const [name, value] of Object.entries(rule.headers ?? {})) if (value !== false) headers[name] = value
  return { ...headers, ...(rule.noindex ? { "x-robots-tag": "noindex" } : {}) }
}

/** Cloudflare's `_headers` takes `! name`, which drops a header a less specific block set; Netlify's parser skips such a line and joins the values of every matching block. */
export const DETACHES_HEADERS = new Set(["cloudflare", "cloudflare-pages"])

const JOINS_HEADERS = new Set(["netlify", "static"])

/** The rule's headers that change a security header, as `[name as written, value]`. */
export function securityOverrides(hamur: HamurContext, rule: RouteRule): Array<[string, string | false]> {
  const defaults = hamur.options.server.securityHeaders
  return Object.entries(rule.headers ?? {}).filter(([name, value]) => {
    const fallback = defaults[name.toLowerCase()]
    return fallback !== undefined && (value === false || value.trim().toLowerCase() !== fallback.toLowerCase())
  })
}

/** One warning per rule pattern and security header that the platform's own files cannot change as the rule says. */
export function removedHeaderWarnings(hamur: HamurContext, preset: string): string[] {
  if (DETACHES_HEADERS.has(preset)) return []
  const defaults = hamur.options.server.securityHeaders
  const warnings: string[] = []
  for (const [pattern, rule] of sortRouteRules(hamur.routeRules)) {
    if (hasConstraint(pattern)) continue
    for (const [name, value] of securityOverrides(hamur, rule)) {
      const key = name.toLowerCase()
      if (value === false)
        warnings.push(
          `Route rule ${JSON.stringify(pattern)} headers.${name} is false: files the ${preset} platform serves under it keep the default; the function's answers do not.`,
        )
      else if (JOINS_HEADERS.has(runtimeName(preset))) {
        warnings.push(
          `Route rule ${JSON.stringify(pattern)} headers.${name} replaces a security header: files the ${preset} platform serves under it send the default and this value joined (${JSON.stringify(`${defaults[key]}, ${value}`)}); the function's answers do not. Set server.securityHeaders[${JSON.stringify(key)}] to false to leave it to your rules.`,
        )
      }
    }
  }
  return warnings
}

/**
 * A route rule redirect target as the platform files and the build check see it: the part before
 * `**` (or the whole literal target) through `redirectTarget`. Throws when the target is refused: a bad scheme, or a
 * `**` with no path or host of its own before it, which would let the request choose where it goes.
 */

export function ruleRedirectTarget(to: string): string {
  const at = to.indexOf("**")
  if (at === -1) return redirectTarget(to)
  return `${wildcardPrefix(to, at, "Redirect")}${to.slice(at)}`
}

/** A route rule proxy target as the build check sees it: returned as it is, refused like a redirect target when its `**` could let the request choose the upstream. */
export function ruleProxyTarget(to: string): string {
  const at = to.indexOf("**")
  if (at !== -1) wildcardPrefix(to, at, "Proxy")
  return to
}

function wildcardPrefix(to: string, at: number, kind: "Redirect" | "Proxy"): string {
  const prefix = redirectTarget(to.slice(0, at))
  if (/^[\\/]*$/.test(prefix) || /^[A-Za-z][A-Za-z\d+.-]*:[\\/]*$/.test(prefix)) {
    throw new TypeError(
      kind === "Redirect"
        ? `Redirect target ${JSON.stringify(to)} starts with **, so the request would choose the target; put a path or host before **`
        : `Proxy target ${JSON.stringify(to)} starts with **, so the request would choose the upstream; put a host before **`,
    )
  }
  assertWildcardHost(to, kind)
  return prefix
}

export function redirectOf(rule: RouteRule): { to: string; status: number } | undefined {
  if (!rule.redirect) return undefined
  return typeof rule.redirect === "string"
    ? { to: ruleRedirectTarget(rule.redirect), status: 307 }
    : { to: ruleRedirectTarget(rule.redirect.to), status: rule.redirect.status ?? 307 }
}

const vercelCondition = (condition: Condition) =>
  condition.type === "host"
    ? { type: "host", value: `^(?:${condition.value})$` }
    : {
        type: condition.type,
        key: condition.key,
        ...(condition.value === undefined ? {} : { value: `^(?:${condition.value})$` }),
      }

/**
 * A conditional key's entries as Vercel's `has` and `missing`, each value anchored as the server matches it. Vercel applies every
 * matching `continue` route while the server takes the first entry that applies, so each entry also misses the one `has` of every earlier
 * entry; `undefined` when an earlier entry is not one `has` condition, which Vercel cannot negate exactly.
 */

export function vercelEntries(
  entries: RuleEntry[],
): Array<{ entry: RuleEntry; has?: unknown[]; missing?: unknown[] }> | undefined {
  const out: Array<{ entry: RuleEntry; has?: unknown[]; missing?: unknown[] }> = []
  const earlier: Condition[] = []
  for (const [at, entry] of entries.entries()) {
    const has = entry.when?.has ?? []
    const missing = [...(entry.when?.missing ?? []), ...earlier]
    out.push({
      entry,
      ...(has.length ? { has: has.map(vercelCondition) } : {}),
      ...(missing.length ? { missing: missing.map(vercelCondition) } : {}),
    })
    if (!has.length && !entry.when?.missing?.length) break
    if (at === entries.length - 1) break
    if (has.length !== 1 || entry.when?.missing?.length) return undefined
    earlier.push(has[0]!)
  }
  return out
}

const setsHeaders = (entry: RouteRule) => Object.keys(ruleHeaders(entry)).length > 0

/** The patterns whose rule says `prerender: "shell"` that a platform file can name (a regex constraint cannot be). */
export function shellPatterns(hamur: HamurContext): string[] {
  const patterns = routeRuleKeys(hamur.routeRules)
    .filter(({ pattern, entries }) => !hasConstraint(pattern) && entries.some((entry) => entry.prerender === "shell"))
    .map(({ pattern }) => pattern)
  return [...new Set(patterns)]
}

/**
 * What the platform files put on a shell path, after every rule's headers: its answer holds the visitor's holes, so no CDN
 * stores it, whatever a wider rule asks; a CDN reads its own header before `cache-control`, so each is `no-store` too.
 */

export function shellHeaders(preset: "vercel" | "netlify"): Record<string, string> {
  return {
    "cache-control": "private, no-store",
    "cdn-cache-control": "no-store",
    [`${preset}-cdn-cache-control`]: "no-store",
  }
}

/** One warning per key whose `headers` or `noindex` the function alone applies: a method key, a regex constraint, or a condition the platform files cannot test (on vercel, one `vercelEntries` cannot write). */
export function functionHeaderWarnings(hamur: HamurContext, preset: string): string[] {
  const warnings: string[] = []
  for (const { key, method, pattern, entries, rule } of routeRuleKeys(hamur.routeRules)) {
    const constrained = hasConstraint(pattern)
    if (method === undefined && rule && !constrained) continue
    if (method === undefined && !constrained && preset === "vercel" && vercelEntries(entries)) continue
    const names = (["headers", "noindex"] as const).filter((name) =>
      entries.some((entry) =>
        name === "headers" ? Object.keys(entry.headers ?? {}).length > 0 : entry.noindex === true,
      ),
    )
    if (!names.length) continue
    const verb = names.length === 1 && names[0] === "noindex" ? "is" : "are"
    warnings.push(
      `Route rule ${JSON.stringify(key)} ${names.join(" and ")} ${verb} matched by the function only (${method !== undefined ? "method key" : constrained ? "regex constraint" : "condition"}): files the ${preset} platform serves under it do not get them.`,
    )
  }
  return warnings
}

/**
 * On Vercel: build assets immutable, then `headers`/`noindex` (least specific first, so a more specific value
 * is applied last), then files, then the function, which answers `redirect` rules itself so the request query is kept;
 * the `server.csp` directives a meta cannot hold go on files only.
 */

export function vercelRoutes(
  hamur: HamurContext,
  branches: Map<string, string[]> = new Map(),
  files = false,
): unknown[] {
  const { baseURL } = hamur.options.app
  const rules = routeRuleKeys(hamur.routeRules)
  const assets = assetsPath(hamur)
  const routes: unknown[] = []
  const { securityHeaders, csp } = hamur.options.server
  const cspFiles = csp ? headerOnlyPolicy(csp) : undefined
  if (Object.keys(securityHeaders).length)
    routes.push({ src: "^/.*$", headers: { ...securityHeaders }, continue: true })
  if (assets) {
    const dir = `${escapeRegex(baseURL.replace(/\/+$/, ""))}/${escapeRegex(assets.replace(/\/$/, ""))}`
    routes.push({ src: `^${dir}/(?!data/).+$`, headers: { "cache-control": IMMUTABLE }, continue: true })
  }
  for (const { pattern, method, entries, rule } of rules) {
    if (method !== undefined || hasConstraint(pattern)) continue
    const written = rule ? [{ entry: rule }] : (vercelEntries(entries) ?? [])
    for (const { entry, ...conditions } of written) {
      if (setsHeaders(entry))
        routes.push({ src: vercelSource(pattern, baseURL), ...conditions, headers: ruleHeaders(entry), continue: true })
    }
  }
  for (const pattern of shellPatterns(hamur))
    routes.push({ src: vercelSource(pattern, baseURL), headers: shellHeaders("vercel"), continue: true })
  if (files) routes.push(...vercelFileRoutes(hamur))
  else if (scheduledTaskTable(hamur).length)
    routes.push({
      src: `^${escapeRegex(baseURL.replace(/\/+$/, ""))}/_hamur/cron$`,
      headers: { "cache-control": "no-store" },
      continue: true,
    })
  routes.push({ handle: "filesystem" })
  if (!files) {
    routes.push(...vercelProxyRoutes(hamur, (pattern) => vercelSource(pattern, baseURL)))
    routes.push(...vercelIsrRoutes(hamur, (pattern) => vercelSource(pattern, baseURL)))
    for (const { pattern, hash } of functionRules(hamur).ordered)
      routes.push({ src: vercelSource(pattern, baseURL), dest: `/__hamur-${hash}` })
    for (const [id, patterns] of branches) {
      for (const pattern of patterns)
        routes.push({ src: vercelSource(pattern.replace(/\/:[^/]+/g, "/*"), baseURL), dest: `/${VERCEL_BRANCH}/${id}` })
    }
    routes.push({ src: "^/.*$", dest: "/__hamur" })
  }
  // The "hit" phase runs only for a file of static/, so the function's documents keep the full policy they send.
  if (csp && cspFiles)
    routes.push(
      { handle: "hit" },
      {
        src: "^/.*$",
        headers: { [cspHeaderName(csp.reportOnly)]: cspFiles, ...Object.fromEntries(reportingEndpoints(csp)) },
        continue: true,
      },
    )
  return routes
}

/** What `vercel-static` writes after the header routes and before the files: each unconditional `redirect` rule as a route, most specific first, `**` in `to` as `$1`. */
function vercelFileRoutes(hamur: HamurContext): unknown[] {
  const { baseURL } = hamur.options.app
  const log = buildLogger("hamur")
  const routes: unknown[] = []
  let literal = false
  for (const { key, pattern, method, rule } of routeRuleKeys(hamur.routeRules).toReversed()) {
    if (method !== undefined || !rule || hasConstraint(pattern)) continue
    if (typeof rule.rewrite === "string")
      log.warn(
        diagnostic(
          "HAMUR_W2063",
          `Route rule ${JSON.stringify(key)} rewrite is not written: the vercel-static preset has no function to answer it`,
        ),
      )
    const redirect = redirectOf(rule)
    if (!redirect) continue
    if (/(^|\/):[A-Za-z_]/.test(redirect.to)) {
      log.warn(
        diagnostic(
          "HAMUR_W2064",
          `Route rule ${JSON.stringify(key)} redirect is not written: a Vercel route cannot fill a :param in ${JSON.stringify(redirect.to)}`,
        ),
      )
      continue
    }
    if (!redirect.to.includes("**")) literal = true
    routes.push({
      src: vercelSource(pattern, baseURL),
      status: redirect.status,
      headers: { location: fillTarget(redirect.to, "$1", {}, "file") },
    })
  }
  if (redirectEntries(hamur.options).length)
    log.warn(
      diagnostic(
        "HAMUR_W2065",
        `The redirects file is not written to config.json: the vercel-static preset has no function to answer it`,
      ),
    )
  if (literal)
    log.info(
      "redirect rules are written as routes in config.json; a redirect to a literal target drops the request query, one with ** keeps the path",
    )
  return routes
}

type FunctionSetting = NonNullable<RouteRule["function"]>

export interface FunctionGroup {
  hash: string
  setting: FunctionSetting
  patterns: string[]
}

/** The `function` rules, most specific first (the order the platform tries them in), and one group per distinct setting; a method key or a regex constraint cannot be written as a platform path, so it is `skipped`. */
export function functionRules(hamur: HamurContext): {
  ordered: Array<{ pattern: string; hash: string }>
  groups: FunctionGroup[]
  skipped: string[]
} {
  const groups = new Map<string, FunctionGroup>()
  const ordered: Array<{ pattern: string; hash: string }> = []
  const skipped: string[] = []
  for (const { key, method, pattern, rule } of routeRuleKeys(hamur.routeRules).toReversed()) {
    const given = rule?.function
    if (!given) continue
    if (method !== undefined || hasConstraint(pattern)) {
      skipped.push(
        `Route rule ${JSON.stringify(key)} function is ignored on the ${hamur.options.preset} preset (${method !== undefined ? "method key" : "regex constraint"})`,
      )
      continue
    }
    const setting: FunctionSetting = {
      ...(given.maxDuration === undefined ? {} : { maxDuration: given.maxDuration }),
      ...(given.memory === undefined ? {} : { memory: given.memory }),
      ...(given.regions === undefined ? {} : { regions: given.regions }),
      ...(given.runtime === undefined ? {} : { runtime: given.runtime }),
    }
    const hash = createHash("sha256").update(JSON.stringify(setting)).digest("hex").slice(0, 8)
    const group = groups.get(hash) ?? { hash, setting, patterns: [] }
    group.patterns.push(pattern)
    groups.set(hash, group)
    ordered.push({ pattern, hash })
  }
  return { ordered, groups: [...groups.values()], skipped }
}

/** One `crons` entry per distinct Vercel form of `scheduledTasks`, calling `<baseURL>_hamur/cron?expr=<form>`. */
export function vercelCrons(hamur: HamurContext): Array<{ path: string; schedule: string }> {
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  const forms = [...new Set(scheduledTaskTable(hamur).map((entry) => entry.schedule))]
  return forms.map((schedule) => ({ path: `${base}/_hamur/cron?expr=${encodeURIComponent(schedule)}`, schedule }))
}

/** Build Output API v3 under `.vercel/output/`: `config.json`, `static/`, the Node function `__hamur.func`, a prerender function per `isr` pattern and, with `tasks.queue`, the private queue consumer `_hamur/vercel/queue.func`. */
export async function finalizeVercel(hamur: HamurContext): Promise<void> {
  await checkPlatformServed(hamur, "vercel")
  await rateLimitInMemory(hamur, "vercel")
  warnPlatformLimits(hamur, "vercel")
  const out = join(hamur.options.rootDir, ".vercel/output")
  const func = join(out, "functions/__hamur.func")
  await rm(out, { recursive: true, force: true })
  await mkdir(func, { recursive: true })
  await copyPublicBelowBase(hamur, join(out, "static"))
  const server = join(hamur.options.outputDir, "server")
  await cp(server, func, {
    recursive: true,
    filter: (source) => relative(server, source) !== "isr",
  })
  await Bun.write(join(func, "package.json"), `${JSON.stringify({ type: "module" }, null, 2)}\n`)
  const onEdge = hamur.options.vercel.runtime === "edge"
  const vcConfig = onEdge
    ? vercelEdgeConfig(hamur.options.vercel.functions.regions)
    : hamur.options.vercel.runtime === "bun"
      ? {
          ...hamur.options.vercel.functions,
          runtime: VERCEL_BUN_RUNTIME,
          bunVersion: VERCEL_BUN_VERSION,
          handler: "index.mjs",
          supportsResponseStreaming: true,
        }
      : {
          ...hamur.options.vercel.functions,
          runtime: VERCEL_RUNTIME,
          handler: "index.mjs",
          launcherType: "Nodejs",
          shouldAddHelpers: false,
          supportsResponseStreaming: true,
        }
  await Bun.write(join(func, ".vc-config.json"), `${JSON.stringify(vcConfig, null, 2)}\n`)
  const queue = platformQueue(hamur)
  if (queue) {
    const consumer = join(out, "functions/_hamur/vercel/queue.func")
    await cp(func, consumer, { recursive: true })
    await Bun.write(join(consumer, "queue.mjs"), `import entry from "./index.mjs";\nexport default entry.queue;\n`)
    const triggers = {
      ...vcConfig,
      handler: "queue.mjs",
      experimentalTriggers: [{ type: "queue/v2beta", topic: queue.name, consumer: VERCEL_QUEUE_CONSUMER }],
    }
    await Bun.write(join(consumer, ".vc-config.json"), `${JSON.stringify(triggers, null, 2)}\n`)
    buildLogger("hamur").warn(diagnostic("HAMUR_W2066", "Vercel Queues is a beta feature"))
  }
  const table = await serverBranches(hamur)
  const branches = branchRoutes(table)
  for (const id of branches.keys()) {
    const others = new Set(Object.values(table).filter((other) => other !== id))
    await cp(func, join(out, "functions", VERCEL_BRANCH, `${id}.func`), {
      recursive: true,
      filter: (source) => !others.has(relative(func, source).split(sep)[0]!),
    })
  }
  await writeVercelIsr(hamur, join(out, "functions"), func)
  const { groups, skipped } = functionRules(hamur)
  for (const { hash, setting } of groups) {
    const sibling = join(out, "functions", `__hamur-${hash}.func`)
    const edge = join(hamur.options.outputDir, "server-edge")
    if (setting.runtime === "edge" && !onEdge)
      await cp(edge, sibling, { recursive: true, filter: (source) => !source.endsWith(".map") })
    else await cp(func, sibling, { recursive: true })
    const { runtime: _runtime, ...rest } = setting
    const config =
      setting.runtime === "edge" || onEdge
        ? vercelEdgeConfig(setting.regions ?? hamur.options.vercel.functions.regions)
        : { ...vcConfig, ...rest }
    await Bun.write(join(sibling, ".vc-config.json"), `${JSON.stringify(config, null, 2)}\n`)
  }
  for (const warning of skipped) buildLogger("hamur").warn(diagnostic("HAMUR_W2047", warning))
  const crons = vercelCrons(hamur)
  const { images } = hamur.options.vercel.config
  const platform = {
    version: 3,
    routes: vercelRoutes(hamur, branches),
    ...(crons.length ? { crons } : {}),
    ...(images && Object.keys(images).length ? { images } : {}),
  }
  await Bun.write(join(out, "config.json"), `${JSON.stringify(platform, null, 2)}\n`)
  for (const warning of removedHeaderWarnings(hamur, "vercel"))
    buildLogger("hamur").warn(diagnostic("HAMUR_W2067", warning))
  for (const warning of functionHeaderWarnings(hamur, "vercel"))
    buildLogger("hamur").warn(diagnostic("HAMUR_W2068", warning))
}

/** The names the storage rule runs for: the Edge Function bundle beside the Node or Bun one, or alone. */
export function vercelStorageTargets(hamur: HamurContext, preset: Preset): StorageTarget[] {
  const runtime = hamur.options.vercel?.runtime
  const edge: StorageTarget = {
    name: VERCEL_EDGE,
    traits: { lifetime: "request", serverTarget: "browser", runtime: "vercel" },
  }
  if (runtime === "edge") return [edge]
  const own: StorageTarget = {
    name: preset.name,
    traits: {
      lifetime: preset.lifetime,
      runtime: preset.runtime,
      serverTarget: runtime === "bun" ? "bun" : preset.serverTarget,
    },
  }
  return hasEdgeRule(hamur.routeRules) ? [own, edge] : [own]
}

export function vercelServerTarget(hamur: HamurContext): Preset["serverTarget"] {
  return hamur.options.vercel?.runtime === "edge" ? "browser" : "node"
}

/** The options the Edge and Bun functions cannot take. */
export function vercelProblems(hamur: HamurContext): string[] {
  const runtime = hamur.options.vercel?.runtime
  const problems: string[] = []
  if (runtime === "edge" && platformQueue(hamur)) {
    problems.push('tasks.queue is not supported with vercel.runtime "edge": the queue consumer is a Node function')
  }
  if (runtime === "edge" && hasIsrRule(hamur.routeRules ?? {})) {
    problems.push(
      'Route rules with isr are not supported with vercel.runtime "edge": an Edge Function has no prerender function; use swr or cache, or run the isr paths on "node"',
    )
  }
  if ((runtime === "edge" || hasEdgeRule(hamur.routeRules)) && Object.keys(hamur.options.devStorage ?? {}).length) {
    problems.push(
      `devStorage is not supported with Edge Functions on vercel: the prerender loads its drivers with a top-level await, which an Edge Function bundle cannot hold`,
    )
  }
  if (runtime === "bun" && platformQueue(hamur)) {
    problems.push('tasks.queue is not supported with vercel.runtime "bun": the queue consumer is a Node function')
  }
  return problems
}
