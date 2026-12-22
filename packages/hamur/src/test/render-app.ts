import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import type { AppContext } from "../app/app.ts"
import type { LoaderModule } from "../app/loader.ts"
import type { AppPluginRecord } from "../app/plugin.ts"
import { createRouteTable, PAGE_PROPS, type LazyRoute, type PageModule } from "../app/routes.ts"
import { eventInternals } from "../server/event.ts"
import type { ServerPlugin } from "../server/plugin.ts"
import { endpointStep } from "./endpoints.ts"
import { merged } from "./event.ts"
import { renders } from "./render-store.ts"

/** The name of `renderComponent`'s one route; a page file name never holds `:`. */
export const COMPONENT_ROUTE = "hamur-test:component"

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function withData(route: LazyRoute, loader: () => Promise<LoaderModule>): () => Promise<LoaderModule> {
  return async () => {
    const module = await loader()
    const load = module.load
    if (typeof load !== "function") return module
    return {
      ...module,
      load(ctx) {
        const data = renders.getStore()?.data
        return data?.route === route.name ? data.value : load(ctx)
      },
    }
  }
}

/** The app's route table with each page's lazy `load` import wrapped, so a render's `data` answers for the matched page. */
export function pageRoutes(routes: LazyRoute[]): LazyRoute[] {
  return routes.map((route) => ({
    ...route,
    ...(route.loader ? { loader: withData(route, route.loader) } : {}),
    ...(route.sharedLoader ? { sharedLoader: withData(route, route.sharedLoader) } : {}),
    children: pageRoutes(route.children),
  }))
}

/** The page `pathname` renders, the last route of its chain; none for a path no page matches. */
export function matchedPage(routes: LazyRoute[], pathname: string, baseURL: string): LazyRoute | undefined {
  return createRouteTable(routes, baseURL).match(pathname)?.chain.at(-1)
}

/** Whether the page's `x.load.ts` exports a `load`. */
export async function hasLoad(route: LazyRoute): Promise<boolean> {
  const loader = route.loader ?? route.sharedLoader
  return typeof (loader ? await loader() : undefined)?.load === "function"
}

/** The one-record route table of `renderComponent`: the render's component as the page of `path`, with no layout and no app root. */
export function componentRoutes(path: string, file: string): LazyRoute[] {
  const component = async (): Promise<PageModule> => {
    const current = renders.getStore()?.component
    if (!current)
      throw new DiagnosticError(
        "HAMUR_E1344",
        diagnostic("HAMUR_E1344", { subject: "this route table", problem: "renders only inside renderComponent" }),
      )
    const value = await current.load()
    return {
      default: value,
      meta: { layout: false, appRoot: false },
      ...(current.props ? { [PAGE_PROPS]: current.props } : {}),
    }
  }
  return [{ name: COMPONENT_ROUTE, path, file, component, children: [] }]
}

/** The first app plugin of the test preload's server entry: a render's `state` and public `runtimeConfig` before the app's plugins run. */
export const testPlugin: AppPluginRecord = {
  name: "hamur-test",
  load: async () => ({
    default(app: AppContext) {
      const current = renders.getStore()
      if (!current) return
      for (const [key, value] of Object.entries(current.state ?? {})) app.state.set(key, value)
      const override = current.runtimeConfig?.public
      if (isRecord(override)) app.config = { ...app.config, public: merged(app.config.public, override) }
    },
  }),
}

/** A render's `runtimeConfig` over the event's, on every request of the render (the page's and its in-process fetches), before the app's `request` hooks. */
const runtimeConfigPlugin: ServerPlugin = (server) => {
  server.hooks.hook("request", (event) => {
    const override = renders.getStore()?.runtimeConfig
    if (!override) return
    const internals = eventInternals(event)
    internals.settings = {
      ...internals.settings,
      runtimeConfig: merged(internals.settings.runtimeConfig ?? { public: {} }, override),
    }
  })
}

/** The first door of the test preload's server entry: `runtimeConfigPlugin` and the registered endpoints, the first request step. */
export const testServerRoot = {
  door: "hamur/test",
  server: { plugins: [runtimeConfigPlugin], middleware: [endpointStep] },
}
