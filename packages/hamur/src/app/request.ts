import type { HamurEvent } from "../server/event.ts"
import type { AppContext } from "./app.ts"
import { peekServerSide, serverSide } from "./server-side.ts"
import { $fetch } from "./fetch.ts"
import type { $Fetch } from "../shared/fetch.ts"
import { withOrigin } from "../shared/public-url.ts"

/** The request's event on the server, `undefined` on the client. */
export function useRequestEvent(app: AppContext): HamurEvent | undefined {
  return app.event
}

/** The request's headers by lower-case name, only `names` when given; `{}` on the client. */
export function useRequestHeaders(app: AppContext, names?: readonly string[]): Record<string, string> {
  const { event } = app
  if (!event) return {}
  const headers: Record<string, string> = {}
  if (names) {
    for (const name of names) {
      const value = event.request.headers.get(name)
      if (value !== null) headers[name.toLowerCase()] = value
    }
    return headers
  }
  for (const [name, value] of event.request.headers) headers[name] = value
  return headers
}

export function useRequestHeader(app: AppContext, name: string): string | undefined {
  return app.event?.request.headers.get(name) ?? undefined
}

let publicOrigin: string | undefined

/** The public origin the payload carries; the client's `useRequestURL()` takes its scheme, host and port. */
export function setPublicOrigin(origin: string | undefined): void {
  publicOrigin = origin
}

/** `getRequestURL(event)` on the server; on the client `location.href`, on the public origin when the payload names one. */
export function useRequestURL(app: AppContext): URL {
  const { event } = app
  if (!event) {
    const url = new URL(location.href)
    return publicOrigin ? withOrigin(url, publicOrigin) : url
  }
  const side = import.meta.server ? serverSide("useRequestURL()") : peekServerSide()
  // Without a build and a handler the event has no proxy settings, so its own URL is what getRequestURL would give.
  return side ? side.requestURL(event) : new URL(event.url)
}

/** The request-bound `$fetch` on the server (it forwards the request's cookies to in-process calls only), `$fetch` on the client. */
export function useRequestFetch(app: AppContext): $Fetch {
  return app.fetch ?? $fetch
}
