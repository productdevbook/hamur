import type { ResolvedRoute } from "../adapter/types.ts"
import type { Navigator } from "./navigator/index.ts"

/** What the islands runtime of a fully hydrated page reads from the page's client: the route on screen and the navigator. */
export interface IslandHost {
  route(): ResolvedRoute
  navigator: Pick<Navigator, "navigate">
}

let host: IslandHost | undefined

/** Set by the client entry once its navigator exists. */
export function setIslandHost(next: IslandHost | undefined): void {
  host = next
}

export const islandHost = (): IslandHost | undefined => host

/** The route an island reads, on the server and in the browser alike: `meta` and `matched` stay with the page, and the server never sees the hash. */
export function islandRouteOf(route: ResolvedRoute | undefined): ResolvedRoute {
  if (!route) {
    const url = new URL(location.href)
    return {
      name: "",
      path: url.pathname,
      fullPath: `${url.pathname}${url.search}`,
      params: {},
      query: Object.fromEntries(url.searchParams),
      search: {},
      hash: "",
      meta: {},
      matched: [],
    } as unknown as ResolvedRoute
  }
  const { name, path, fullPath, params, query, search } = route
  return { name, path, fullPath, params, query, search, hash: "", meta: {}, matched: [] } as ResolvedRoute
}
