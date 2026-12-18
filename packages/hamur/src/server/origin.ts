import { createError } from "../app/error.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import { eventInternals, type HamurEvent } from "./event.ts"
import { getRequestURL, pinnedOrigin } from "./utils.ts"

export const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])
const FORM_TYPES = new Set(["application/x-www-form-urlencoded", "multipart/form-data", "text/plain"])

function formStyle(contentType: string | null): boolean {
  if (contentType === null) return true
  return FORM_TYPES.has(contentType.split(";")[0]!.trim().toLowerCase())
}

export function sameHost(origin: string, host: string): boolean {
  try {
    const url = new URL(origin)
    return url.origin !== "null" && url.host === host
  } catch {
    return false
  }
}

/** With a public origin (a tenant's `url` for a tenant's request) `origin` must be that origin, scheme and port included; without one its host must be the request's. */
export function sameRequestOrigin(event: HamurEvent, origin: string): boolean {
  const pinned = pinnedOrigin(event)
  if (!pinned) return sameHost(origin, getRequestURL(event).host)
  try {
    return new URL(origin).origin === new URL(pinned).origin
  } catch {
    return false
  }
}

/** `server.originCheck.allow` or the rule's `originCheck.allow` names `origin`. */
function listed(rule: RouteRule, allow: readonly string[], origin: string): boolean {
  return allow.includes(origin) || (rule.originCheck?.allow ?? []).includes(origin)
}

/** Whether a cross-site form `POST` from `origin` to the route of `event` under `rule` passes the origin check: the check is off, the rule has `cors`, or `server.originCheck.allow` or the rule's `originCheck.allow` lists it. */
export function originCheckPasses(event: HamurEvent, rule: RouteRule, origin: string): boolean {
  const allow = eventInternals(event).originAllow
  return allow === undefined || Boolean(rule.cors) || listed(rule, allow, origin)
}

/** Throws a 403 for a cross-origin browser request with an unsafe method and a body a form can send, unless the rule has `cors` or `allow` or the rule's `originCheck.allow` names its origin. */
export function originCheck(event: HamurEvent, rule: RouteRule, options: { allow: string[] }): void {
  const { request } = event
  if (SAFE_METHODS.has(request.method)) return
  if (!formStyle(request.headers.get("content-type"))) return
  if (rule.cors) return
  const site = request.headers.get("sec-fetch-site")
  const origin = request.headers.get("origin")
  if (site !== null) {
    if (site === "same-origin" || site === "none") return
  } else if (origin === null || sameRequestOrigin(event, origin)) return
  if (origin !== null && listed(rule, options.allow, origin)) return
  throw createError({ status: 403, message: "Cross-origin request blocked" })
}
