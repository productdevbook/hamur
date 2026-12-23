type Output = (href: string, baseURL: string, origin: string) => string

let output: Output | undefined

/** Set by `setReroute` for an app whose `app/reroute.ts` has an `output`. */
export function setRerouteOutput(next: Output | undefined): void {
  output = next
}

/** `href` as the app's `output` wants it shown; `href` as it is without one. */
export const shownByReroute: Output = (href, baseURL, origin) => (output ? output(href, baseURL, origin) : href)

/** The origin `output` sees when its caller names none: the page's on the client, a stand-in elsewhere. A server render names its request's. */
export function rerouteOrigin(): string {
  const origin = (globalThis as { location?: { origin?: string } }).location?.origin
  return origin && origin !== "null" ? origin : "http://localhost"
}
