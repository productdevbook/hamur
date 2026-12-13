import type { ResolvedRoute } from "../adapter/types.ts"
import { createAppContext, normalizeRuntimeApp, type AppContext } from "../app/app.ts"
import { mergeDecisions } from "../app/authz.ts"
import { callAppError, reportClientError } from "../app/client-error.ts"
import { toPageError } from "../app/error.ts"
import { setFetchBaseURL } from "../app/fetch.ts"
import { createHead, type HeadDocument } from "../app/head.ts"
import { runAppPlugins, type AppPluginRecord } from "../app/plugin.ts"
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
  const { authz, ...modulePayload } = payload.modules ?? {}
  if (authz) mergeDecisions(authz)
  const app = createAppContext({
    state: createState(payload.state),
    config: {
      ...(payload.config ?? { public: {} }),
      runtimeApp: normalizeRuntimeApp({ baseURL, ...(buildAssetsDir ? { buildAssetsDir } : {}) }),
    },
    head: createHead({ ...(document ? { document } : {}), baseURL }),
    modulePayload,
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
 * kept, the route of the new payload, the new payload's state only for keys the store does not hold, which the kept islands own,
 * and the new payload's module data in place of the old.
 */
export function swappedIslandContext(
  shared: SharedIslandContext,
  payload: IslandPayload,
  sent?: number,
): SharedIslandContext {
  const { authz, ...modulePayload } = payload.modules ?? {}
  if (authz) mergeDecisions(authz, sent)
  for (const [key, value] of Object.entries(payload.state ?? {}))
    if (!shared.app.state.has(key)) shared.app.state.set(key, value)
  const held = shared.app.modulePayload
  for (const key of Object.keys(held)) delete held[key]
  Object.assign(held, modulePayload)
  return { ...shared, route: routeOf(payload) }
}

/** Runs the client plugins on the islands' app; a plugin that throws is `app:error` with source `plugin`, and the islands still hydrate. */
export function runIslandPlugins(plugins: AppPluginRecord[], app: AppContext): Promise<void> {
  return runAppPlugins(plugins, app).catch((raw: unknown) => callAppError(app, toPageError(raw), "plugin"))
}

/** `app:mounted` once the plugins ran, and a swap's `page:start` and `page:finish`; a hook that throws is a client error, never the islands'. */
export function callIslandHook(
  app: AppContext,
  name: "app:mounted" | "page:start" | "page:finish",
  route: ResolvedRoute,
): Promise<void> {
  const called =
    name === "app:mounted" ? app.hooks.callHook(name, app) : app.hooks.callHook(name, route, { action: "push" })
  return called.catch((error: unknown) => reportClientError(app, error, { render: false }))
}
