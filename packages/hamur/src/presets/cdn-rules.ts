import type { HamurContext } from "../build/context.ts"
import { redirectEntries } from "../config/redirects.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2482 } from "../shared/diagnostics/server/HAMUR_E2482.ts"
import { envTargetName, fillEnvTarget } from "../shared/env-ref.ts"
import {
  hasConstraint,
  keepsQuery,
  patternParams,
  routeRuleKeys,
  ruleSegments,
  targetParams,
  type RouteRule,
  type RuleEntry,
  type RuleKey,
  type RuleSegment,
} from "../shared/route-rules.ts"
import { overlaps } from "./vercel-proxy.ts"

export type TargetKind = "redirect" | "rewrite" | "proxy"

/** The order the function tries them in: a redirect before the reroute file and a rewrite, a rewrite before a proxy. */
export const TARGET_KINDS: readonly TargetKind[] = ["redirect", "rewrite", "proxy"]

/** The platforms whose own files can answer a redirect, rewrite or proxy rule in place of the function. */
export type CdnPlatform = "vercel" | "netlify" | "cloudflare"

/** Keys the function applies before it reaches a redirect, rewrite or proxy, or that change that answer; a platform route skips them. */
const BEFORE = ["basicAuth", "ipRestriction", "rateLimit", "cors", "originCheck", "bodyLimit", "timeout"] as const

const ACCESS = ["basicAuth", "ipRestriction"] as const

/** What the function puts on a proxied answer that a platform proxy does not. */
const PROXY_ANSWER = ["headers", "noindex"] as const

export interface CdnEntry {
  entry: RuleEntry
  /** The target, a static `env()` value filled in. */
  to: string
  status: number
  has?: unknown[]
  missing?: unknown[]
}

export interface CdnRule {
  key: RuleKey
  kind: TargetKind
  written: CdnEntry[]
}

/** The `redirect`, `rewrite` or `proxy` an entry sets, as `{ to, status }`; 200 for a rewrite or a proxy. */
export function entryTarget(entry: RouteRule, kind: TargetKind): { to: string; status: number } | undefined {
  if (kind === "redirect") {
    const { redirect } = entry
    if (!redirect) return undefined
    return typeof redirect === "string"
      ? { to: redirect, status: 307 }
      : { to: redirect.to, status: redirect.status ?? 307 }
  }
  const to = entry[kind]
  return typeof to === "string" ? { to, status: 200 } : undefined
}

/**
 * A target as the build knows it: a leading `env("NAME")` of a `static` entry is filled with the value the build read, and the target
 * is `undefined` when the entry is read at server start, which only the function can do.
 */
export function buildTarget(hamur: HamurContext, key: string, kind: TargetKind, to: string): string | undefined {
  const name = envTargetName(to)
  if (name === undefined) return to
  const values = hamur.env?.staticValues ?? {}
  if (!Object.hasOwn(values, name)) return undefined
  return fillEnvTarget(
    to,
    (one) => values[one],
    (one, reason) =>
      new DiagnosticError(HAMUR_E2482, { key: JSON.stringify(key), kind, name: JSON.stringify(one), reason }),
  )
}

const VERCEL_PROXY = /^https:\/\/[^/?#\\@\s$*{}:]+(?:\/[^?#\\\s$]*)?$/

const FILE_PROXY = /^https?:\/\/[^/?#\\@\s$*{}:]+(?:\/[^?#\\\s$]*)?$/

const APP_PATH = /^\/(?![\\/])[^?#\\\s$]*$/

/** Whether the platform can write `to` for a key of these segments; a key with an optional segment fills its params only in the function on vercel. */
function fits(platform: CdnPlatform, kind: TargetKind, to: string, segments: RuleSegment[], pattern: string): boolean {
  const rests = segments.filter((segment) => segment.kind === "rest").length
  if (rests > 1 || (rests === 1 && segments.at(-1)?.kind !== "rest")) return false
  if (to.split("**").length > 2 || (to.includes("**") && rests === 0)) return false
  if (to.replaceAll("**", "").includes("*")) return false
  const defined = patternParams(pattern)
  if (!targetParams(to).every((name) => defined.includes(name))) return false
  const fills = to.includes("**") || targetParams(to).length > 0
  if (platform === "vercel" && fills && segments.some((segment) => segment.kind === "optional")) return false
  if (kind === "redirect") return platform !== "vercel" || (keepsQuery(to) && !to.includes("?"))
  if (kind === "rewrite") return APP_PATH.test(to)
  if (platform === "cloudflare") return false
  return (platform === "vercel" ? VERCEL_PROXY : FILE_PROXY).test(to)
}

/** The paths a rewrite target can name, as a pattern: each `:name` any one segment; a target that is no pattern can be any path. */
function targetSegments(to: string): RuleSegment[] {
  try {
    return ruleSegments(to.replace(/(^|\/):[A-Za-z_]\w*/g, "$1*"))
  } catch {
    return [{ kind: "rest" }]
  }
}

/** The redirects file's entries as keys of one exact path, after every rule key: the function answers them before any rule. Two of them never overlap. */
function listedKeys(hamur: HamurContext): RuleKey[] {
  return redirectEntries(hamur.options).flatMap(({ from, to, status }) => {
    try {
      ruleSegments(from)
    } catch {
      return []
    }
    return [{ key: from, pattern: from, entries: [{ redirect: { to, status } }], rule: { redirect: { to, status } } }]
  })
}

/**
 * The `redirect`, `rewrite` and `proxy` rules the platform's own files can answer as the function would, redirects first, then
 * rewrites, then proxies, each most specific first: the order in which the platform must try them. A rule stays in the function when
 * its key has a method or a regex constraint, its conditions cannot be written (`conditions`, vercel only), its target is read from an
 * env entry at server start or has a form the platform cannot fill, a key that can match the same paths sets a key the function applies
 * first (`basicAuth`, `ipRestriction`, `rateLimit`, `cors`, `originCheck`, `bodyLimit`, `timeout`; for a proxy also `headers` and
 * `noindex`), or such a key sets a redirect, rewrite or proxy of the same or an earlier kind that stays in the function. A rewrite also
 * stays when its target may fall under `basicAuth` or `ipRestriction`. On netlify and cloudflare a redirect is held back by access rules
 * only, as the redirect lines of `_redirects` are.
 */
export function cdnRules(
  hamur: HamurContext,
  platform: CdnPlatform,
  conditions?: (entries: RuleEntry[]) => Array<{ entry: RuleEntry; has?: unknown[]; missing?: unknown[] }> | undefined,
): CdnRule[] {
  const ruled = routeRuleKeys(hamur.routeRules)
  const keys = [...ruled, ...listedKeys(hamur)]
  const segments = keys.map(({ pattern }) => ruleSegments(pattern))
  const sets = (key: RuleKey, kind: TargetKind) => key.entries.some((entry) => entry[kind] !== undefined)
  const { caseSensitive } = hamur.options.app
  const near = (a: number, b: number) => a === b || overlaps(segments[a]!, segments[b]!, caseSensitive)
  const nearSome = (index: number, test: (other: RuleKey, at: number) => boolean): boolean => {
    for (let at = 0; at < ruled.length; at++) if (near(at, index) && test(keys[at]!, at)) return true
    if (index >= ruled.length) return test(keys[index]!, index)
    for (let at = ruled.length; at < keys.length; at++) if (near(at, index) && test(keys[at]!, at)) return true
    return false
  }
  const setsAny = (key: RuleKey, names: readonly string[]) =>
    key.entries.some((entry) => names.some((name) => entry[name as keyof RuleEntry] !== undefined))
  const guards = (at: RuleSegment[]) =>
    ruled.some((other, index) => setsAny(other, ACCESS) && overlaps(segments[index]!, at, caseSensitive))
  const candidates = new Map<string, CdnRule & { index: number }>()
  for (const [index, key] of keys.entries()) {
    if (key.method !== undefined || hasConstraint(key.pattern)) continue
    for (const kind of TARGET_KINDS) {
      if (!sets(key, kind)) continue
      const listed = key.rule ? [{ entry: key.rule as RuleEntry }] : conditions?.(key.entries)
      if (!listed) continue
      const written: CdnEntry[] = []
      let writable = true
      for (const { entry, ...when } of listed) {
        const target = entryTarget(entry, kind)
        if (!target) continue
        const to = buildTarget(hamur, key.key, kind, target.to)
        if (to === undefined || !fits(platform, kind, to, segments[index]!, key.pattern)) {
          writable = false
          break
        }
        written.push({ entry, to, status: target.status, ...when })
      }
      if (!writable || !written.length) continue
      const before = kind === "redirect" && platform !== "vercel" ? ACCESS : BEFORE
      if (nearSome(index, (other) => setsAny(other, before))) continue
      if (kind === "proxy" && nearSome(index, (other) => setsAny(other, PROXY_ANSWER))) continue
      if (kind === "rewrite" && written.some(({ to }) => guards(targetSegments(to)))) continue
      candidates.set(`${index}|${kind}`, { key, kind, written, index })
    }
  }
  for (let changed = true; changed;) {
    changed = false
    for (const [id, { index, kind }] of candidates) {
      const earlier = TARGET_KINDS.slice(0, TARGET_KINDS.indexOf(kind) + 1)
      const held = nearSome(index, (other, at) =>
        earlier.some((one) => sets(other, one) && !candidates.has(`${at}|${one}`)),
      )
      if (!held) continue
      candidates.delete(id)
      changed = true
    }
  }
  return TARGET_KINDS.flatMap((kind) =>
    [...candidates.values()]
      .filter((candidate) => candidate.kind === kind)
      .sort((a, b) => b.index - a.index)
      .map(({ key, written }) => ({ key, kind, written })),
  )
}
