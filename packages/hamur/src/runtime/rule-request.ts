import { parseCookies } from "../shared/cookie.ts"
import type { RuleRequest } from "../shared/route-rules.ts"

/** What the method keys and conditions of the route rules read from `request`; the query, the cookies and the host only once a condition asks. */
export function ruleRequest(request: Request, url: URL, host: () => string): RuleRequest {
  let cookies: Record<string, string> | undefined
  let hostname: string | undefined
  return {
    method: request.method,
    headers: request.headers,
    get query() {
      return url.searchParams
    },
    get cookies() {
      return (cookies ??= parseCookies(request.headers.get("cookie")))
    },
    get host() {
      return (hostname ??= host())
    },
  }
}
