import { isHamurError } from "../app/error.ts"
import { createEvent, type RequestIPOptions } from "../server/event.ts"
import { requireBasicAuth } from "../server/crypto/basic-auth.ts"
import { restrictByRule } from "../server/ip-restriction.ts"
import { ruleRequest } from "../runtime/rule-request.ts"
import { createAccessRules, createRouteRules, type RouteRuleTable } from "../shared/route-rules.ts"
import { stripBase } from "../shared/url.ts"

/**
 * `hamur dev`: the dev server answers `public/` files itself, before the app handler, so the `ipRestriction` and
 * `basicAuth` rules are checked here for them, by the same exact path the built server uses. Returns the 403 or 401 (or the error)
 * to send instead of the file, `undefined` when the file may go out. An `env("NAME")` password reads the values the runner read
 * from `app/env.ts`; `address` is the socket's, read through `server.requestIP` as the built bun server reads it.
 */
export function publicFileGuard(
  routeRules: RouteRuleTable,
  baseURL: string,
  requestIP?: RequestIPOptions,
): (request: Request, address?: string) => Promise<Response | undefined> {
  const restrictions = createAccessRules(routeRules, "ipRestriction")
  const guards = createAccessRules(routeRules, "basicAuth")
  return async (request, address) => {
    const url = new URL(request.url)
    const below = stripBase(url.pathname, baseURL)
    const asked = ruleRequest(request, url, () => url.hostname)
    const restriction = below === undefined ? undefined : restrictions.match(below, asked).file
    const guard = below === undefined ? undefined : guards.match(below, asked).file
    if (!restriction && !guard) return undefined
    const event = createEvent(request, {
      ...(address === undefined ? {} : { address }),
      ...(requestIP ? { requestIP } : {}),
    })
    try {
      if (restriction) restrictByRule(event, restriction)
      if (guard) await requireBasicAuth(event, guard)
      return undefined
    } catch (error) {
      const status = isHamurError(error) ? error.status : 500
      return new Response(error instanceof Error ? error.message : "Internal Server Error", {
        status,
        headers: event.response.headers,
      })
    }
  }
}

/**
 * The `headers` of the route rule that matches a `public/` file or an imported asset the runner answers itself,
 * as a production build sends them from disk; a `false` value removes the header.
 */
export function publicFileHeaders(
  routeRules: RouteRuleTable,
  baseURL: string,
): (request: Request, response: Response) => Response {
  const rules = createRouteRules(routeRules)
  return (request, response) => {
    const url = new URL(request.url)
    const below = stripBase(url.pathname, baseURL)
    if (below === undefined) return response
    const headers = rules.match(
      below,
      ruleRequest(request, url, () => url.hostname),
    ).rule.headers
    if (!headers || !Object.keys(headers).length) return response
    const merged = new Headers(response.headers)
    for (const [name, value] of Object.entries(headers)) {
      if (value === false) merged.delete(name)
      else merged.set(name, value)
    }
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers: merged })
  }
}
