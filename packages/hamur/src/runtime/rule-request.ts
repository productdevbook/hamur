import { requestOf, type RequestInput } from "../shared/request-input.ts"
import { parseCookies } from "../shared/cookie.ts"
import type { RuleRequest } from "../shared/route-rules.ts"

/** An object literal with getters is built through the runtime on every call; a class keeps its getters on the prototype. */
class LazyRuleRequest implements RuleRequest {
  readonly method: string
  private readonly input: RequestInput
  private readonly url: URL
  private readonly hostOf: () => string
  private parsedCookies: Record<string, string> | undefined
  private hostname: string | undefined

  constructor(request: RequestInput, url: URL, host: () => string) {
    this.method = request.method
    this.input = request
    this.url = url
    this.hostOf = host
  }

  get headers(): Headers {
    return requestOf(this.input).headers
  }

  get query(): URLSearchParams {
    return this.url.searchParams
  }

  get cookies(): Record<string, string> {
    return (this.parsedCookies ??= parseCookies(this.input.headers.get("cookie")))
  }

  get host(): string {
    return (this.hostname ??= this.hostOf())
  }
}

/** What the method keys and conditions of the route rules read from `request`; the query, the cookies and the host only once a condition asks. */
export function ruleRequest(request: RequestInput, url: URL, host: () => string): RuleRequest {
  return new LazyRuleRequest(request, url, host)
}
