/** `app.baseURL` as the client entry sets it, which the browser `$fetch` puts before URLs starting with `/`. */
export let fetchBase: string | undefined

export function setFetchBaseURL(baseURL: string): void {
  fetchBase = baseURL
}

/** The base `resolveRoute` and `matchRoute` work under: the server's at start, the payload's in the browser. */
export let routeBase = "/"

export function setRouteBase(baseURL: string): void {
  routeBase = baseURL
}

/** `app.caseSensitive` and `app.trailingSlash: "strict"`. */
export interface RouteMatching {
  caseSensitive: boolean
  strict: boolean
}

export let matching: RouteMatching = { caseSensitive: true, strict: false }

/** Set by `createAppHandler` and the client `start` before they build a table; every page table built after it matches so. */
export function setRouteMatching({
  caseSensitive = true,
  trailingSlash,
}: { caseSensitive?: boolean; trailingSlash?: string } = {}): void {
  matching = { caseSensitive, strict: trailingSlash === "strict" }
}

export const strictMismatch = (path: string, strict: boolean) => strict && path.length > 1 && path.endsWith("/")
