import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2402 } from "../shared/diagnostics/server/HAMUR_E2402.ts"
import { HAMUR_E2403 } from "../shared/diagnostics/server/HAMUR_E2403.ts"
import { HAMUR_E2404 } from "../shared/diagnostics/server/HAMUR_E2404.ts"
import { HAMUR_E2400 } from "../shared/diagnostics/server/HAMUR_E2400.ts"
import { HAMUR_E2399 } from "../shared/diagnostics/server/HAMUR_E2399.ts"
import type { CacheOptions } from "./cache.ts"
import { parseCookies } from "../shared/cookie.ts"

const COOKIE_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/

/** The sorted, de-duplicated names a cache keys on; `query` is absent for `allowQuery: true`. */
export interface KeyAllow {
  query?: string[]
  cookies?: string[]
}

const sorted = (names: string[]) => [...new Set(names)].sort()

export const isQueryAllowList = (value: unknown): value is true | string[] =>
  value === true || (Array.isArray(value) && value.every((name) => typeof name === "string" && name !== ""))
export const isCookieAllowList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((name) => typeof name === "string" && COOKIE_NAME.test(name))

/** A cache that lists cookies keys on them itself, so it cannot also vary on the whole `cookie` header. */
export const cookieVaryConflict = (allowCookies: unknown, varies: unknown): boolean =>
  allowCookies !== undefined &&
  Array.isArray(varies) &&
  varies.some((name) => typeof name === "string" && name.toLowerCase() === "cookie")

/** The query names a list keeps, sorted; `undefined` for `true` or no option. */
export function allowedQueryNames(value: true | string[] | undefined): string[] | undefined {
  return Array.isArray(value) ? sorted(value) : undefined
}

/** Only the listed parameters, by sorted name, each name's values in request order. */
export function allowedSearch(search: string, names: string[]): string {
  const from = new URLSearchParams(search)
  const kept = new URLSearchParams()
  for (const name of names) for (const value of from.getAll(name)) kept.append(name, value)
  return kept.toString()
}

/** A `cookie` header of only the listed cookies, by sorted name; the first pair of a name wins. */
export function allowedCookieHeader(header: string | null, names: string[]): string {
  const cookies = parseCookies(header)
  return names
    .filter((name) => Object.hasOwn(cookies, name))
    .map((name) => `${name}=${encodeURIComponent(cookies[name]!)}`)
    .join("; ")
}

/** `event.context.cacheVariant` when it is a non-empty string, which a module's middleware sets (`locale:fr`). */
export function cacheVariantOf(context: { cacheVariant?: unknown }): string | undefined {
  const variant = context.cacheVariant
  return typeof variant === "string" && variant !== "" ? variant : undefined
}

/** The key segment of `cacheVariantOf(context)`, as a `varies` value is one; empty without a variant. */
export function variantKey(context: { cacheVariant?: unknown }): string {
  const variant = cacheVariantOf(context)
  return variant === undefined ? "" : "\nvariant: " + variant
}

/** A `base` is one mount name or a non-empty list of distinct ones, the tiers of a multi-tier cache. */
export const isCacheBase = (value: unknown): value is string | string[] =>
  (typeof value === "string" && value !== "") ||
  (Array.isArray(value) &&
    value.length > 0 &&
    value.every((name) => typeof name === "string" && name !== "") &&
    new Set(value).size === value.length)

/** The mounts of `base`, fastest first; `cache` without one. */
export function cacheBases(base: unknown, owner: string): string[] {
  if (base === undefined) return ["cache"]
  if (!isCacheBase(base)) throw new DiagnosticError(HAMUR_E2402, { owner, got: shown(base) })
  return typeof base === "string" ? [base] : base
}

export const shown = (value: unknown) =>
  typeof value === "string" || (typeof value === "object" && value !== null) ? JSON.stringify(value) : String(value)

/** Validates `allowQuery` and `allowCookies` of a cache option set; `who` names the caller in the error. */
export function keyAllow(
  options: { allowQuery?: unknown; allowCookies?: unknown; varies?: unknown },
  who: string,
): KeyAllow | undefined {
  const { allowQuery, allowCookies } = options
  if (allowQuery !== undefined && !isQueryAllowList(allowQuery))
    throw new DiagnosticError(HAMUR_E2403, {
      who,
      option: "allowQuery",
      rule: "true or an array of query names",
      got: shown(allowQuery),
    })
  if (allowCookies !== undefined && !isCookieAllowList(allowCookies))
    throw new DiagnosticError(HAMUR_E2403, {
      who,
      option: "allowCookies",
      rule: "an array of cookie names",
      got: shown(allowCookies),
    })
  if (cookieVaryConflict(allowCookies, options.varies)) throw new DiagnosticError(HAMUR_E2404, {})
  const query = allowedQueryNames(allowQuery as true | string[] | undefined)
  if (!query && allowCookies === undefined) return undefined
  return {
    ...(query ? { query } : {}),
    ...(allowCookies !== undefined ? { cookies: sorted(allowCookies as string[]) } : {}),
  }
}

/** The hook options of `owner`'s options, checked where they are set (`more` names the ones only this owner takes); `shouldBypassCache` and `shouldInvalidateCache` throw when they give no boolean. */
export function cacheHooks<Args extends unknown[], T>(
  options: Pick<CacheOptions<Args, T>, "getMaxAge" | "shouldBypassCache" | "shouldInvalidateCache" | "validate">,
  owner: string,
  more: string[] = [],
) {
  for (const name of ["getMaxAge", "shouldBypassCache", "shouldInvalidateCache", "validate", ...more]) {
    const hook = (options as Record<string, unknown>)[name]
    if (hook !== undefined && typeof hook !== "function")
      throw new DiagnosticError(HAMUR_E2400, { owner, hook: name, got: shown(hook) })
  }
  const ask = async (name: "shouldBypassCache" | "shouldInvalidateCache", args: Args): Promise<boolean> => {
    const hook = options[name]
    if (!hook) return false
    const answer: unknown = await Reflect.apply(hook, undefined, args)
    if (typeof answer !== "boolean") throw new DiagnosticError(HAMUR_E2399, { owner, hook: name, got: shown(answer) })
    return answer
  }
  return {
    bypass: (args: Args) => ask("shouldBypassCache", args),
    invalidate: (args: Args) => ask("shouldInvalidateCache", args),
  }
}
