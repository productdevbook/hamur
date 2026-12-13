import type { ResolvedRoute } from "../adapter/types.ts"
import { createAppContext, normalizeRuntimeApp } from "../app/app.ts"
import { mergeDecisions } from "../app/authz.ts"
import { setFetchBaseURL } from "../app/fetch.ts"
import { createHead, type HeadDocument } from "../app/head.ts"
import { setRouteBase } from "../app/route-paths.ts"
import { createState } from "../app/state.ts"
import { parse } from "../shared/serialize.ts"
import { frozen, type IslandPayload, type SharedIslandContext } from "./islands.ts"

/**
 * The app context and the frozen route every island of the page reads, from the payload's text; the route is the one the server
 * rendered the islands with, so `hash` is `""`. `$fetch` and the route paths take `baseURL` from here.
 */
export function islandContext(
  text: string | null | undefined,
  { baseURL = "/", buildAssetsDir, document }: { baseURL?: string; buildAssetsDir?: string; document?: HeadDocument },
): SharedIslandContext {
  setFetchBaseURL(baseURL)
  setRouteBase(baseURL)
  const payload = (text ? parse(text) : {}) as IslandPayload
  if (payload.modules?.authz) mergeDecisions(payload.modules.authz)
  const app = createAppContext({
    state: createState(payload.state),
    config: {
      ...(payload.config ?? { public: {} }),
      runtimeApp: normalizeRuntimeApp({ baseURL, ...(buildAssetsDir ? { buildAssetsDir } : {}) }),
    },
    head: createHead({ ...(document ? { document } : {}), baseURL }),
  })
  return { app, route: routeOf(payload), baseURL: `${baseURL.replace(/\/+$/, "")}/` }
}

function routeOf(payload: IslandPayload): ResolvedRoute {
  return frozen({
    name: "",
    path: "/",
    fullPath: "/",
    params: {},
    query: {},
    search: {},
    ...payload.route,
    hash: "",
    meta: {},
    matched: [],
  } as ResolvedRoute)
}

/**
 * The context of the islands a swap brings in: the page's one app, so they share its state store with the islands a swap
 * kept, the route of the new payload, and the new payload's state only for keys the store does not hold, which the kept islands own.
 */
export function swappedIslandContext(
  shared: SharedIslandContext,
  payload: IslandPayload,
  sent?: number,
): SharedIslandContext {
  if (payload.modules?.authz) mergeDecisions(payload.modules.authz, sent)
  for (const [key, value] of Object.entries(payload.state ?? {}))
    if (!shared.app.state.has(key)) shared.app.state.set(key, value)
  return { ...shared, route: routeOf(payload) }
}
