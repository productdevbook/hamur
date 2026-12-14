import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2452 } from "../shared/diagnostics/server/HAMUR_E2452.ts"
import { HAMUR_E2453 } from "../shared/diagnostics/server/HAMUR_E2453.ts"
import { HAMUR_E2454 } from "../shared/diagnostics/server/HAMUR_E2454.ts"
import { splitPath } from "../router/pattern.ts"
import { declaresMore, readBodyStream, tooLarge } from "./body.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

/** A Hono app or a Workers module: `fetch` takes the request, the platform env and `{ waitUntil }`. */
export interface WebFetchApp {
  // a method, so a fetch typed with the platform's own env and ExecutionContext is accepted
  fetch(
    request: Request,
    env: HamurEvent["runtime"]["env"],
    ctx: { waitUntil(promise: Promise<unknown>): void },
  ): Response | Promise<Response>
}

export type WebFetchHandler = WebFetchApp["fetch"]

export interface WebHandlerOptions {
  /** The path below `app.baseURL` the app is mounted at, cut from the URL it sees. Default: the request path without the route's catch-all remainder. */
  base?: string
}

const kind = (value: unknown) => (value === null ? "null" : typeof value)

function withoutPrefix(pathname: string, prefix: string): string {
  if (prefix === "" || prefix === "/") return pathname
  if (pathname === prefix) return "/"
  return pathname.startsWith(`${prefix}/`) ? pathname.slice(prefix.length) : pathname
}

/** The path up to the last catch-all param's segments, which the router puts last in `params` as an array. */
function staticPrefix(pathname: string, params: HamurEvent["params"]): string {
  const rest = Object.values(params).findLast((value): value is string[] => Array.isArray(value))
  if (!rest) throw new DiagnosticError(HAMUR_E2452, { pathname })
  const segments = splitPath(pathname)
  const kept = segments.slice(0, Math.max(0, segments.length - rest.length))
  return kept.length ? `/${kept.join("/")}` : ""
}

/** A handler body that hands the request to `fetchFn` (or `app.fetch`, called on its app) with `base` cut from its path; method, headers, query and the streamed body are kept. */
export function fromWebHandler(
  fetchFn: WebFetchHandler | WebFetchApp,
  options: WebHandlerOptions = {},
): (event: HamurEvent) => Promise<Response> {
  const app: WebFetchApp | undefined =
    typeof fetchFn === "function"
      ? { fetch: fetchFn }
      : typeof (fetchFn as WebFetchApp | null)?.fetch === "function"
        ? fetchFn
        : undefined
  if (!app) throw new DiagnosticError(HAMUR_E2453, { got: kind(fetchFn) })
  const { base } = options
  if (base !== undefined && (typeof base !== "string" || !base.startsWith("/")))
    throw new DiagnosticError(HAMUR_E2454, { got: typeof base === "string" ? JSON.stringify(base) : kind(base) })
  const mounted = base?.replace(/\/+$/, "")
  return async (event) => {
    const { request } = event
    const url = new URL(event.url)
    const appBase = (eventInternals(event).baseURL ?? "/").replace(/\/+$/, "")
    url.pathname = withoutPrefix(
      url.pathname,
      mounted === undefined ? staticPrefix(url.pathname, event.params) : `${appBase}${mounted}`,
    )
    const hasBody = request.body !== null && request.method !== "GET" && request.method !== "HEAD"
    if (hasBody && declaresMore(event, eventInternals(event).maxBodySize)) {
      void request.body?.cancel().catch(() => {})
      throw tooLarge()
    }
    const init = {
      method: request.method,
      headers: request.headers,
      signal: request.signal,
      redirect: request.redirect,
      ...(hasBody ? { body: readBodyStream(event), duplex: "half" } : {}),
    }
    return await app.fetch(new Request(url, init as RequestInit), event.runtime.env, {
      waitUntil: (promise) => event.waitUntil(promise),
    })
  }
}
