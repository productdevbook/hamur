import type { PageMeta, ResolvedRoute } from "../adapter/types.ts"
import type { AppContext } from "./app.ts"
import { visitOnceNavigation } from "./once-context.ts"
import type { OnceNavigation } from "./once.ts"
import { deciding } from "./deciding.ts"
import { createError, type CreateErrorOptions, type HamurError } from "./error.ts"
import { inMiddleware, isRedirect, isRewrite, type HamurRedirect, type HamurRewrite } from "./redirect.ts"
import { folderConfigsOf, pageNameOf, type BoundaryCatch, type PageModule } from "./routes.ts"
import { getClientApp } from "./client-app.ts"
import { choosingLayout } from "./page-layout.ts"
import type { HamurEvent } from "../server/event.ts"
import type { State } from "./state.ts"
import type { RouteContext } from "./route-context.ts"
import { watchSlow } from "./dev-warn.ts"
import { timed } from "./timing.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3019 } from "../shared/diagnostics/client/HAMUR_E3019.ts"
import { HAMUR_E3041 } from "../shared/diagnostics/client/HAMUR_E3041.ts"

export interface MiddlewareContext {
  state: State
  app: AppContext
  event?: HamurEvent
  /** Values one middleware of this navigation hands to the next ones. */
  context: RouteContext
}

export type Middleware = (to: ResolvedRoute, from: ResolvedRoute | undefined, ctx: MiddlewareContext) => unknown

export interface MiddlewareModule {
  default?: unknown
  meta?: unknown
}

/**
 * A `#hamur/middleware` entry: a module's middleware for every route (kit `addRouteMiddleware({ path, global: true })`), or with
 * `meta` the root `_meta.ts` of the app's or a layer's pages, whose `meta.middleware` runs on every route. `name` labels its
 * timing and trace span; for a root `_meta.ts` it is the file, as the routes' `folderConfigFiles` name it.
 */
export interface MiddlewareRecord {
  name: string
  load: () => Promise<MiddlewareModule>
  meta?: true
  /** The build read `{ readsWait: false }` in the module's middleware; what runs is asked again, so a wrong one only wastes requests. */
  readsWait?: false
}

export interface RouteMiddlewareOptions {
  /** `false`: the reads of the page may be sent before this middleware has run. Default `true`. */
  readsWait?: boolean
}

/** The middleware of `{ readsWait: false }`. */
const declared = new WeakSet<Middleware>()

/** A middleware whose `readsWait` changes is a function of its own: the one given may run elsewhere without the option. */
export function defineRouteMiddleware(middleware: Middleware, options?: RouteMiddlewareOptions): Middleware {
  const free = options?.readsWait === false
  if (typeof middleware !== "function" || declared.has(middleware) === free) return middleware
  const own: Middleware = (to, from, ctx) => middleware(to, from, ctx)
  if (free) declared.add(own)
  return Object.defineProperty(own, "name", { value: middleware.name })
}

/** Cancels the navigation when returned; with an argument it throws `createError(error)` instead. */
export function abortNavigation(error?: string | CreateErrorOptions): false {
  if (error !== undefined) throw createError(error)
  return false
}

/** What a cancelled navigation is where there is no page to stay on: the server and the first load of an SPA route. */
export function abortedError(pathname: string): HamurError {
  return createError({ status: 404, message: `Page Not Found: ${pathname}` })
}

const added = new WeakMap<object, Array<{ fn: Middleware }>>()
let additions = 0

/** How many middleware that hold the reads back `addRouteMiddleware` has added so far, the removed ones too. */
export const middlewareAdditions = (): number => additions

/**
 * Adds a middleware for every route to the plugin's app context, on the server the request it runs for; it runs after the
 * modules' middleware. Returns the function that removes it.
 */
export function addRouteMiddleware(fn: Middleware, options: { app?: AppContext } = {}): () => void {
  if (typeof fn !== "function") throw new DiagnosticError(HAMUR_E3041, { name: "The argument of addRouteMiddleware()" })
  const app = options.app ?? getClientApp()
  if (!app) throw new DiagnosticError(HAMUR_E3019, { name: "addRouteMiddleware()" })
  let list = added.get(app)
  if (!list) added.set(app, (list = []))
  const entry = { fn }
  list.push(entry)
  if (!declared.has(fn)) additions++
  return () => {
    const at = list.indexOf(entry)
    if (at >= 0) list.splice(at, 1)
  }
}

/** Whether `app` has middleware for every route that the reads wait for: a module's of `records`, or one added at run time. A root `_meta.ts` of `records` counts for none, as only its text says whether it sets one. */
export const hasRouteMiddleware = (records: readonly MiddlewareRecord[], app?: object): boolean =>
  records.some(({ meta, readsWait }) => !meta && readsWait !== false) ||
  !!(app && added.get(app)?.some(({ fn }) => !declared.has(fn)))

/** `owner`: the index of the route whose error a throw is; a global step's is the leaf, and it runs whatever a boundary caught. */
type Step = { name: string; owner: number; global?: true; load: () => Promise<Middleware> }

/** `where` names the file that holds the meta: the page, or the folder config. */
function metaMiddleware(meta: unknown, where: () => string): Middleware[] {
  const value: unknown = (meta as PageMeta | undefined)?.middleware
  if (value === undefined) return []
  const list: unknown[] = Array.isArray(value) ? value : [value]
  const named = list.find((item) => typeof item === "string")
  if (named !== undefined)
    throw createError({
      status: 500,
      message: `meta.middleware of ${where()} is the name ${JSON.stringify(named)}; import the middleware and pass the function`,
    })
  if (list.every((item) => typeof item === "function")) return list as Middleware[]
  throw createError({
    status: 500,
    message: `Invalid meta.middleware in ${where()}: expected a function or an array of functions`,
  })
}

/**
 * The modules' middleware, those added at run time, the root `_meta.ts` files' (every route, as the modules' run, so
 * they are global steps), then per matched page its other folder configs' outermost first and its own.
 */
async function steps(
  records: MiddlewareRecord[],
  modules: PageModule[],
  to: ResolvedRoute,
  app?: object,
): Promise<Step[]> {
  const leaf = modules.length - 1
  const global = (name: string, load: () => Promise<Middleware>): Step => ({ name, owner: leaf, global: true, load })
  const list: Step[] = []
  const roots: Step[] = []
  const rootFiles = new Set<string>()
  for (const record of records) {
    if (record.meta) {
      rootFiles.add(record.name)
      for (const fn of metaMiddleware((await record.load()).meta, () => record.name))
        roots.push(global(fn.name || record.name, async () => fn))
      continue
    }
    list.push(
      global(record.name, async () => {
        const fn = (await record.load()).default
        if (typeof fn !== "function")
          throw new DiagnosticError(HAMUR_E3041, { name: `The default export of ${record.name}` })
        return fn as Middleware
      }),
    )
  }
  for (const { fn } of (app && added.get(app)) || []) list.push(global(fn.name || "inline", async () => fn))
  list.push(...roots)
  for (const [index, mod] of modules.entries()) {
    const match = to.matched[index]
    const page = () => pageNameOf(mod) ?? (match ? `route "${match.name}" (${match.path})` : "a page")
    const append = (meta: unknown, where: () => string) => {
      for (const fn of metaMiddleware(meta, where))
        list.push({ name: fn.name || "inline", owner: index, load: async () => fn })
    }
    const configs = folderConfigsOf(mod)
    const pageMeta = mod.meta
    for (const config of configs) {
      if (config.file === undefined || !rootFiles.has(config.file)) append(config.meta, () => config.file ?? page())
    }
    append(pageMeta, page)
  }
  return list
}

/**
 * Runs the modules' middleware, then those added at run time, then the root `_meta.ts` files', then each matched page's folder configs' and own `meta.middleware`,
 * parent first, each array in the order written. `false` cancels the navigation. A throw that `caught` takes does
 * not stop the run: the global steps and the steps of the routes above the failing route still run, since those routes render. A
 * `setPageLayout` call in a step sets `to.meta.layout`.
 */
export async function runMiddleware(
  records: MiddlewareRecord[],
  modules: PageModule[],
  to: ResolvedRoute,
  from: ResolvedRoute | undefined,
  ctx: MiddlewareContext,
  caught?: BoundaryCatch,
  once?: OnceNavigation,
): Promise<HamurRedirect | HamurRewrite | false | undefined> {
  const leave = once && visitOnceNavigation(ctx.app, once)
  return choosingLayout(ctx, to.meta, async () => {
    for (const step of await steps(records, modules, to, ctx.app)) {
      if (caught?.failure && !step.global && step.owner >= caught.failure.index) continue
      const fn = await step.load()
      const run = () => fn(to, from, ctx)
      let result: unknown
      try {
        result = await watchSlow("middleware", step.name, to.path, () =>
          timed("middleware", step.name, () => inMiddleware(async () => (declared.has(fn) ? run() : deciding(run)))),
        )
      } catch (error) {
        if (isRedirect(error) || isRewrite(error)) return error
        if (caught?.take(step.owner, error)) continue
        throw error
      }
      if (isRedirect(result) || isRewrite(result) || result === false) return result
    }
    return undefined
  }).finally(leave)
}
