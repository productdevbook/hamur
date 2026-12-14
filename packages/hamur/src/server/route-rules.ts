import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2432 } from "../shared/diagnostics/server/HAMUR_E2432.ts"
import { isPlainObject } from "../shared/merge.ts"
import { resolveRouteRules, type RouteRule, type RouteRuleQuery, type RouteRules } from "../shared/route-rules.ts"
import { parseCookies } from "../shared/cookie.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

const NONE: Readonly<RouteRule> = Object.freeze({})

function frozenCopy<T>(value: T): T {
  if (Array.isArray(value)) return Object.freeze(value.map(frozenCopy)) as T
  if (isPlainObject(value))
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, frozenCopy(entry)]))) as T
  return value
}

let app: { rules: RouteRules } | undefined

/** Called by the app handler so `getRouteRules({ path })` matches the table the running app was given. */
export function setAppRouteRules(rules: RouteRules | undefined): void {
  app = rules && { rules }
}

/**
 * The merged route rule the app handler matched for the request, its plain objects and arrays frozen; `{}` outside `app.baseURL` and for an event it did not route.
 * Given `{ method, path, headers? }`, the rule the running app's table gives that request, `path` below `app.baseURL`.
 */
export function getRouteRules(event: HamurEvent): Readonly<RouteRule>
export function getRouteRules(request: Pick<RouteRuleQuery, "method" | "path" | "headers">): Readonly<RouteRule>
export function getRouteRules(
  input: HamurEvent | Pick<RouteRuleQuery, "method" | "path" | "headers">,
): Readonly<RouteRule> {
  if (!("request" in input)) {
    if (!app)
      throw new DiagnosticError(HAMUR_E2432, {
        call: "getRouteRules({ path })",
        hint: "; in a test, call matchRouteRules(routeRules, { path })",
      })
    const headers = new Headers(input.headers)
    return frozenCopy(
      resolveRouteRules(app.rules, { ...input, cookies: parseCookies(headers.get("cookie")), headers }).rule,
    )
  }
  const state = eventInternals(input)
  if (!state.routeRule) return NONE
  return (state.frozenRouteRule ??= frozenCopy(state.routeRule))
}
