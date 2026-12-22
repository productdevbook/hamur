import { cp, mkdir, readFile, symlink } from "node:fs/promises"
import { basename, dirname, join, relative } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { allowedQueryNames } from "../server/cache-key.ts"
import { buildLogger } from "../log/index.ts"
import {
  createRouteRules,
  hasConstraint,
  hasIsrRule,
  isrSeconds,
  routeRuleKeys,
  ruleCache,
  ruleSegments,
  samplePath,
  unconditionalRule,
  type RouteRule,
  type RuleKey,
} from "../shared/route-rules.ts"
import { isrAccess } from "./isr-access.ts"
import { isrSeedDir } from "./isr-seeds.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"

/** The query parameter, and the named group of the route's `src`, that carries the request path to a prerender function. */
export const ISR_ROUTE_PARAM = "__isr_route"

const VERCEL_ISR_FUNCTION = "__hamur-isr"

/** Set to `1` in the environment of the prerender functions alone. */
const ISR_FUNCTION_ENV = "HAMUR_VERCEL_ISR"

const tokens = new WeakMap<HamurContext, string>()

/** The build's `bypassToken`, `HAMUR_ISR_BYPASS_TOKEN` or 32 random bytes; `undefined` off vercel or without an `isr` rule. */
export function isrBypassToken(hamur: HamurContext): string | undefined {
  if (hamur.options.preset !== "vercel" || !hasIsrRule(hamur.routeRules)) return undefined
  const known = tokens.get(hamur)
  if (known) return known
  const given = process.env.HAMUR_ISR_BYPASS_TOKEN
  let token: string
  if (given) {
    if (given.length < 32) throw new DiagnosticError("HAMUR_E2151", diagnostic("HAMUR_E2151", { length: given.length }))
    token = given
  } else {
    token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url")
    buildLogger("hamur").warn(diagnostic("HAMUR_W2053", diagnostic("HAMUR_W2053", {})))
  }
  tokens.set(hamur, token)
  return token
}

/** A pattern as the function path below `functions/`: `**` is `[...]`, `**:rest` `[...rest]`, `:id` `[id]`, the `i`-th `*` `[_i]`, `/` is `index`. */
export function isrDest(pattern: string): string {
  let unnamed = 0
  const parts = ruleSegments(pattern).map((segment) => {
    if (segment.kind === "static") return segment.text
    if (segment.kind === "rest") return `[...${segment.name ?? ""}]`
    return `[${segment.name ?? `_${unnamed++}`}]`
  })
  return parts.length ? parts.join("/") : "index"
}

interface IsrPattern {
  pattern: string
  rule: RouteRule
  /** `undefined` for a pattern that lifts a broader `isr` or is under an access rule, whose paths go to `__hamur`. */
  dest?: string
  /** The prerender config's `allowQuery`; `undefined` lets every query vary the entry (`cache.allowQuery: true`). */
  allowQuery?: string[]
}

/**
 * `cache.allowQuery` of the pattern merged over the broader keys that match it, never a narrower one, with `__isr_route`; without
 * a list, `["__isr_route"]`, so a query is not part of Vercel's key and the `HEAD` of the bare path revalidates every query of it.
 */
function isrAllowQuery(
  keys: Array<{ pattern: string; rule?: RouteRule }>,
  at: number,
  caseSensitive: boolean,
): string[] | undefined {
  const upTo = createRouteRules(
    Object.fromEntries(keys.slice(0, at + 1).map((key) => [key.pattern, key.rule!])),
    caseSensitive,
  )
  const allowQuery = (ruleCache(upTo.match(samplePath(keys[at]!.pattern)).rule) as { allowQuery?: unknown } | undefined)
    ?.allowQuery
  if (allowQuery === true) return undefined
  return [...new Set([...(allowedQueryNames(allowQuery as true | string[] | undefined) ?? []), ISR_ROUTE_PARAM])]
}

/** The server routes that answer a `GET`, as rule patterns (a segment that mixes text and a param is `*`), each with whether its handler has `authorize`. */
function answeringRoutes(hamur: HamurContext): Map<string, boolean> {
  const routes = (hamur.serverRoutes ?? []).filter(({ method }) => method === undefined || method === "GET")
  const patternOf = (path: string) =>
    path
      .split("/")
      .map((segment) =>
        segment.startsWith("**") ? "**" : /^:\w+\?$/.test(segment) || !segment.includes(":") ? segment : "*",
      )
      .join("/")
  return new Map(
    [...routes.filter(({ method }) => !method), ...routes.filter(({ method }) => method)].map(({ path, fn }) => [
      patternOf(path),
      fn.authorize !== undefined,
    ]),
  )
}

/** The route rules with `isr: false` where a handler with `authorize` answers: a prerender function's answer is stored unchecked. */
function checkedRules(hamur: HamurContext): RuleKey[] {
  const routes = answeringRoutes(hamur)
  const rules = hamur.routeRules ?? {}
  const lifted = [...routes]
    .filter(([, checks]) => checks)
    .map(([pattern]) => [pattern, { ...unconditionalRule(rules[pattern] ?? {}), isr: false }] as const)
  const keys = routeRuleKeys({ ...rules, ...Object.fromEntries(lifted) })
  if (!lifted.length) return keys
  const table = createRouteRules(
    Object.fromEntries([...routes.keys()].map((pattern) => [pattern, {}])),
    hamur.options.app.caseSensitive,
  )
  return keys.map((key) => {
    if (!key.rule) return key
    const deeper = ruleSegments(key.pattern).at(-1)?.kind === "rest" ? "/_/_" : ""
    const answering = table.match(`${samplePath(key.pattern)}${deeper}`).matches.at(-1)?.pattern
    return answering !== undefined && routes.get(answering) ? { ...key, rule: { ...key.rule, isr: false } } : key
  })
}

/**
 * The patterns Vercel routes for `isr`, most specific first: each pattern with an active `isr`, and each pattern under a broader one
 * whose own rule lifts it (`isr: false`, or a `swr` or `cache` that drops it in the merge). A regex constraint only the server can match.
 * Before them all come the patterns `isrAccess` keeps from the platform's cache, since two patterns that overlap have no other safe order.
 */
export function isrPatterns(hamur: HamurContext): IsrPattern[] {
  const { caseSensitive } = hamur.options.app
  const keys = checkedRules(hamur).filter(
    ({ method, pattern, rule }) => method === undefined && rule !== undefined && !hasConstraint(pattern),
  )
  const { first, guarded } = isrAccess(
    hamur,
    keys.flatMap(({ pattern, rule }) => (isrSeconds(rule!) === undefined ? [] : [pattern])),
  )
  const found: IsrPattern[] = []
  for (const [at, { pattern, rule }] of keys.entries()) {
    if (isrSeconds(rule!) !== undefined) {
      if (guarded(pattern)) {
        found.push({ pattern, rule: rule! })
        continue
      }
      const allowQuery = isrAllowQuery(keys, at, caseSensitive)
      found.push({ pattern, rule: rule!, dest: isrDest(pattern), ...(allowQuery ? { allowQuery } : {}) })
      continue
    }
    if (rule!.isr !== false && rule!.swr === undefined && rule!.cache === undefined) continue
    const broader = keys.slice(0, at).filter((key) => isrSeconds(key.rule!) !== undefined)
    if (
      broader.length &&
      createRouteRules(Object.fromEntries(broader.map((key) => [key.pattern, key.rule!])), caseSensitive).match(
        samplePath(pattern),
      ).matches.length
    )
      found.push({ pattern, rule: rule! })
  }
  return [
    ...first.map((pattern) => ({ pattern, rule: {} })),
    ...found.reverse().filter(({ pattern, dest }) => dest !== undefined || !first.includes(pattern)),
  ]
}

const SIGNED = ["signature", "expires"]

/**
 * The `config.json` routes after `{ handle: "filesystem" }` that send `isr` paths to their prerender function. Vercel stores what
 * that function answers whatever its `cache-control`, so where the function sees the query of `signURL`, a request with it goes to
 * `__hamur`, whose `private, no-store` holds.
 */
export function vercelIsrRoutes(hamur: HamurContext, source: (pattern: string) => string): object[] {
  return isrPatterns(hamur).flatMap(({ pattern, dest, allowQuery }) => {
    const body = source(pattern).replace(/^\^/, "").replace(/\$$/, "")
    const direct = { src: `^${body}$`, dest: "/__hamur" }
    if (dest === undefined) return [direct]
    const signed = SIGNED.every((name) => allowQuery?.includes(name) ?? true)
    return [
      ...(signed ? [{ ...direct, has: SIGNED.map((key) => ({ type: "query", key })) }] : []),
      { src: `^(?<${ISR_ROUTE_PARAM}>${body})$`, dest: `/${dest}-isr?${ISR_ROUTE_PARAM}=$${ISR_ROUTE_PARAM}` },
    ]
  })
}

/** The prerendered HTML of a pattern without wildcards, from the answer the prerender stored below `.output/server/isr/`. */
async function fallbackHtml(hamur: HamurContext, pattern: string): Promise<string | undefined> {
  const segments = ruleSegments(pattern)
  if (segments.some((segment) => segment.kind !== "static")) return undefined
  const dir = join(hamur.options.outputDir, "server", isrSeedDir(samplePath(pattern)))
  try {
    const stored = JSON.parse(await readFile(join(dir, "index.json"), "utf8")) as {
      status?: unknown
      headers?: unknown
    }
    const headers = new Headers(Array.isArray(stored.headers) ? (stored.headers as [string, string][]) : [])
    if (stored.status !== 200 || !headers.get("content-type")?.startsWith("text/html")) return undefined
    return await readFile(join(dir, "index.html"), "utf8")
  } catch {
    return undefined
  }
}

/**
 * Per `isr` pattern, `<dest>-isr.func` linked to `__hamur-isr.func` and `<dest>-isr.prerender-config.json`, with a fallback when the path
 * was prerendered. `__hamur-isr.func` is `__hamur.func` with an environment that tells the entry Vercel keeps what it answers.
 */
export async function writeVercelIsr(hamur: HamurContext, functions: string, func: string): Promise<void> {
  const bypassToken = isrBypassToken(hamur)
  if (bypassToken === undefined) return
  const patterns = isrPatterns(hamur)
  if (!patterns.some(({ dest }) => dest !== undefined)) return
  const isrFunc = join(functions, `${VERCEL_ISR_FUNCTION}.func`)
  await cp(func, isrFunc, { recursive: true })
  const settings = JSON.parse(await readFile(join(func, ".vc-config.json"), "utf8")) as { environment?: object }
  const environment = { ...settings.environment, [ISR_FUNCTION_ENV]: "1" }
  await Bun.write(join(isrFunc, ".vc-config.json"), `${JSON.stringify({ ...settings, environment }, null, 2)}\n`)
  for (const { pattern, rule, dest, allowQuery } of patterns) {
    if (dest === undefined) continue
    const base = join(functions, `${dest}-isr`)
    await mkdir(dirname(base), { recursive: true })
    await symlink(relative(dirname(base), isrFunc), `${base}.func`, "dir")
    const html = await fallbackHtml(hamur, pattern)
    const fallback = `${basename(base)}.prerender-fallback.html`
    if (html !== undefined) await Bun.write(join(dirname(base), fallback), html)
    const config = {
      expiration: rule.isr === true ? false : isrSeconds(rule),
      bypassToken,
      ...(allowQuery ? { allowQuery } : {}),
      passQuery: true,
      ...(html === undefined ? {} : { fallback }),
    }
    await Bun.write(`${base}.prerender-config.json`, `${JSON.stringify(config, null, 2)}\n`)
  }
}
