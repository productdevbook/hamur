import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import type { AppContext } from "../app/app.ts"
import type { LoaderModule } from "../app/loader.ts"
import type { AppPluginRecord } from "../app/plugin.ts"
import {
  createRouteTable,
  layoutName,
  loadModules,
  PAGE_PROPS,
  toResolvedRoute,
  type LayoutMap,
  type LazyRoute,
  type PageModule,
  type TableMatch,
} from "../app/routes.ts"
import { eventInternals } from "../server/event.ts"
import type { ServerPlugin } from "../server/plugin.ts"
import { endpointStep } from "./endpoints.ts"
import { merged } from "./event.ts"
import { renders, type GivenReads } from "./render-store.ts"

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

/** The page `pathname` renders, last in its chain, with its slots; none for a path no page matches. */
export function matchedPage(routes: LazyRoute[], pathname: string, baseURL: string): TableMatch | undefined {
  return createRouteTable(routes, baseURL).match(pathname)
}

const badData = (problem: string) =>
  new DiagnosticError("HAMUR_E1344", diagnostic("HAMUR_E1344", { subject: "renderPage data", problem }))

const quoted = (names: Iterable<string>): string => [...names].map((name) => JSON.stringify(name)).join(", ")

function unknownReads(names: string[], known: Set<string>, path: string): Error {
  if (!known.size)
    return badData(`replaces the loader or the reads of a page; ${path} has no load and no read ${quoted(names)}`)
  return badData(`replaces reads by name; ${path} has no read ${quoted(names)}, its reads are ${quoted(known)}`)
}

/** The layout the `meta` of the page sets; none when its code does not load, which the render then answers. */
async function layoutOf(match: TableMatch, url: URL, layouts: LayoutMap): Promise<string | undefined> {
  try {
    return layoutName(toResolvedRoute(url, match, await loadModules(match.chain)).meta, layouts)
  } catch {
    return undefined
  }
}

/** `data` as the values of reads; a name neither the page, its slots nor any layout has a read of throws. */
export async function givenReads(
  match: TableMatch,
  url: URL,
  layouts: LayoutMap,
  data: unknown,
  path: string,
): Promise<GivenReads> {
  const pages = [...match.chain, ...(match.slots ?? []).flatMap((slot) => slot.match?.chain ?? [])]
  const layout = await layoutOf(match, url, layouts)
  const known = new Set(
    [...pages, ...(layout === undefined ? [] : [layouts[layout]!])].flatMap(({ reads }) => Object.keys(reads ?? {})),
  )
  if (!isRecord(data))
    throw known.size
      ? badData(`must be an object of the values of reads by name (got ${data === null ? "null" : typeof data})`)
      : badData(`replaces the loader or the reads of a page; ${path} has no load and no reads`)
  const elsewhere = new Set(Object.values(layouts).flatMap(({ reads }) => Object.keys(reads ?? {})))
  const unknown = Object.keys(data).filter((name) => !known.has(name) && !elsewhere.has(name))
  if (unknown.length) throw unknownReads(unknown, known, path)
  return { values: data, levels: new Set(pages.map(({ name }) => name)), known, taken: new Set() }
}

/** After the render: throws for a name only a layout has that the page did not render in. */
export function checkTaken({ values, known, taken }: GivenReads, path: string): void {
  const unknown = Object.keys(values).filter((name) => !known.has(name) && !taken.has(name))
  if (unknown.length) throw unknownReads(unknown, known, path)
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

/** The reads a render's `data` names give its values, in every level with a read of that name. */
const givenReadsPlugin: ServerPlugin = (server) => {
  server.hooks.hook("request", (event) => {
    const given = renders.getStore()?.reads
    if (!given) return
    eventInternals(event).givenRead = (level, name) => {
      if (!level.startsWith("layout:") && !given.levels.has(level)) return undefined
      if (!Object.hasOwn(given.values, name)) return undefined
      given.taken.add(name)
      return { value: given.values[name] }
    }
  })
}

/** The first door of the test preload's server entry: a render's `runtimeConfig` and reads, and the registered endpoints, the first request step. */
export const testServerRoot = {
  door: "hamur/test",
  server: { plugins: [runtimeConfigPlugin, givenReadsPlugin], middleware: [endpointStep] },
}
