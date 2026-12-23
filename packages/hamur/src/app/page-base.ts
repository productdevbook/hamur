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
