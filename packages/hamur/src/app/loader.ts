import type { ResolvedRoute } from "../adapter/types.ts"
import type { HamurEvent } from "../server/event.ts"
import type { $Fetch, FetchOptions } from "../shared/fetch.ts"
import { keepsImports } from "../shared/memo-import.ts"
import { asyncDataKey, type HandlerReference } from "./async-data.ts"
import { loadHeadInput, type HeadInput, type SeoMetaInput } from "./head.ts"
import type { ErrorPageProps } from "./error.ts"
import { isRedirect, isRewrite, type HamurRedirect, type HamurRewrite } from "./redirect.ts"
import type { ConfigShape, HamurRuntimeConfig } from "./registry.ts"
import type { RouteContext } from "./route-context.ts"
import { isHandlerReference } from "./server-function.ts"
import { watchSlow } from "./dev-warn.ts"
import { timedLoader } from "./timing.ts"
import { trackUrlReads, type UrlReads } from "./url-reads.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"

export interface LoaderContext {
  params: Record<string, string | string[]>
  query: Record<string, string | string[]>
  search: Record<string, unknown>
  url: URL
  route: ResolvedRoute
  event: HamurEvent
  fetch: $Fetch
  parent<T = unknown>(): Promise<T>
  setHeaders(headers: Record<string, string>): void
  runtimeConfig: ConfigShape<HamurRuntimeConfig>
  /** The values the route middleware of this navigation set, on this side. */
  context: RouteContext
  /** True on the server for a draft request, and in the browser while the first payload said `draft`. */
  draft: boolean
  /** Declares keys that `router.refresh(key)` re-runs this `load` for. */
  depends(...keys: string[]): void
  /** Runs `fn`; what it calls synchronously (`depends`, `fetch`) records no dependency. */
  untrack<T>(fn: () => T): T
  /** Seeds the async-data entry `key` with `{ data: value }`, so `useAsyncData(key, …)` reuses it. */
  prime(key: string, value: unknown): void
  /** Seeds the entry of `fn` and `input`, so `useAsyncData(fn, input)` reuses it. */
  prime(fn: HandlerReference, input: unknown, value: unknown): void
}

export type Loader<T = unknown> = (ctx: LoaderContext) => T | Promise<T>

export type Serialization = "always" | "never" | "auto"

export interface LoaderModule {
  load?: Loader
  /** The route's head from `data`, what its `load` returned; a method, so a `head` typed for its own data fits. */
  head?(
    ctx: LoaderContext & { data: any },
  ): (HeadInput & { seo?: SeoMetaInput }) | Promise<HeadInput & { seo?: SeoMetaInput }>
  /** The headers of a document answer from this route's data; the server build only. */
  headers?(ctx: {
    data: any
    parentHeaders: Headers
    error?: ErrorPageProps
    params: Record<string, string | string[]>
  }): HeadersInit | Promise<HeadersInit>
  /** The param sets the prerender writes; the build only. */
  entries?(ctx: { parent?: Record<string, string | string[] | undefined> }): unknown
  /** Whether the route's data goes into the page payload; read from the module at run time. */
  serialization?: Serialization
  /** `false` makes the whole result one deferred value; the scan allows only the literal `false`. */
  blocking?: boolean
}

export interface LoaderRoute {
  name: string
  loader?: () => Promise<LoaderModule>
  /** The loader is the page's `x.load.ts`. */
  sharedLoader?: unknown
  /** The loader sees only these query keys. */
  searchKeys?: readonly string[]
}

/** `ctx` with `query`, `url.search`, `search` and the same views of `ctx.route` narrowed to `keys`. */
export function narrowedContext(ctx: BaseLoaderContext, keys: readonly string[]): BaseLoaderContext {
  const narrowed = (search: string) => {
    const query = new URLSearchParams(search)
    for (const key of [...new Set(query.keys())]) if (!keys.includes(key)) query.delete(key)
    const text = query.toString()
    return text ? `?${text}` : ""
  }
  const url = new URL(ctx.url)
  url.search = narrowed(url.search)
  const pick = <T>(record: Record<string, T>) =>
    Object.fromEntries(Object.entries(record).filter(([key]) => keys.includes(key)))
  const [, path = "", search = ""] = /^([^?#]*)(\?[^#]*)?/.exec(ctx.route.fullPath) ?? []
  const route = {
    ...ctx.route,
    query: pick(ctx.route.query),
    search: pick(ctx.route.search),
    fullPath: `${path}${narrowed(search)}${ctx.route.hash}`,
  }
  return { ...ctx, url, route, query: pick(ctx.query), search: pick(ctx.search) }
}

export type LoaderOutcome = (
  | {
      name: string
      type: "data"
      data: unknown
      serialization?: Serialization
      primed?: Map<string, unknown>
      head?: HeadInput
      /** What the run read from its URL parts, once its promise settled; absent for a `blocking = false` load. */
      urlReads?: UrlReads
    }
  | { name: string; type: "error"; error: unknown }
  | { name: string; type: "redirect"; redirect: HamurRedirect }
  | { name: string; type: "rewrite"; rewrite: HamurRewrite }
  | { name: string; type: "kept"; primed?: Map<string, unknown> }
) & { deps?: string[] }

export interface RunLoadersOptions {
  /** Routes whose data the client keeps; such a loader still runs, so its redirect or error stands, but its data is not given. */
  keep?: ReadonlySet<string>
  /** The dependency a `ctx.fetch(input, options)` call records; without it a fetch records none. */
  fetchDependency?: (input: string, options?: FetchOptions) => string
  /** What a shared `load` sees in place of the server's own context fields: the client runtime config and the request's signal. */
  shared?: Partial<BaseLoaderContext> & { signal?: AbortSignal }
  /** How the server runs a `blocking = false` load; without it the load runs on the chain's context. */
  detached?: (route: LoaderRoute) => DetachedLoad
}

/** A `blocking = false` load's run on the server, whose redirect, status and header writes never reach the answer. */
export interface DetachedLoad {
  /** Replaces the fields of the load's context, so its writes go to a response of its own. */
  context: Partial<BaseLoaderContext>
  /** Starts the load, so what it calls sees that response's event. */
  run<T>(start: () => T): T
  /** Once the load settled; `redirected` when it returned or threw a redirect or a rewrite, which is dropped. */
  end(redirected: boolean): void
}

/** The run of a `blocking = false` load, kept apart so an async function does not adopt its promise. */
class Detached {
  constructor(readonly promise: Promise<unknown>) {}
}

const lateDeps = new WeakMap<Promise<unknown>, Promise<readonly string[]>>()

/**
 * For the data of a `blocking = false` load that `runLoaders` gave, every dependency the load recorded,
 * once it settled (an outcome's `deps` holds only those recorded before it returned); rejects when the load rejected.
 */
export function settledDeps(data: unknown): Promise<readonly string[]> | undefined {
  return data instanceof Promise ? lateDeps.get(data) : undefined
}

export type BaseLoaderContext = Omit<LoaderContext, "parent" | "depends" | "untrack" | "prime" | "draft"> & {
  draft?: boolean
}

/**
 * The async-data entries the data outcomes primed, in chain order so the innermost route wins a key; a key a
 * kept route primed is left out, since the client holds that route's value already. Each key several routes primed is
 * reported as `[hamur] ctx.prime("user") was called by dash and dash-id; dash-id wins`.
 */
export function primedEntries(
  outcomes: LoaderOutcome[],
  report?: (message: string) => void,
): Record<string, { data: unknown }> {
  const entries: Record<string, { data: unknown }> = {}
  const callers = new Map<string, string[]>()
  for (const outcome of outcomes) {
    if ((outcome.type !== "data" && outcome.type !== "kept") || !outcome.primed) continue
    for (const [key, value] of outcome.primed) {
      if (outcome.type === "kept") delete entries[key]
      else
        Object.defineProperty(entries, key, {
          value: { data: value },
          enumerable: true,
          writable: true,
          configurable: true,
        })
      callers.set(key, [...(callers.get(key) ?? []), outcome.name])
    }
  }
  for (const [key, names] of callers) {
    if (names.length < 2) continue
    const listed = `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
    report?.(`ctx.prime(${JSON.stringify(key)}) was called by ${listed}; ${names.at(-1)} wins`)
  }
  return entries
}

const loadedLoaders = new WeakMap<LoaderRoute, LoaderModule>()

const NO_LOAD = Symbol("no load")
const SERIALIZATIONS: unknown[] = ["always", "never", "auto"]

let currentNote: ((key: string) => void) | undefined

function noting<T>(note: (key: string) => void, run: () => T): T {
  const outer = currentNote
  currentNote = note
  try {
    return run()
  } finally {
    currentNote = outer
  }
}

/**
 * Records `key` as a dependency of the `load` whose synchronous part is running, as `ctx.depends(key)` would,
 * for code that has no `ctx` (a module's query helper); after the load's first `await`, or outside a load, it does nothing.
 */
export function noteDependency(key: string): void {
  currentNote?.(String(key))
}

function trackedFetch(fetch: $Fetch, note: (input: string, options?: FetchOptions) => void): $Fetch {
  const call = (input: string, options?: FetchOptions) => (note(input, options), fetch(input, options))
  const raw = (input: string, options?: FetchOptions) => (note(input, options), fetch.raw(input, options))
  return Object.assign(call, fetch, { raw }) as $Fetch
}

/**
 * Starts every loader of the chain at once; `parent()` resolves to the nearest ancestor loader's data. A module without
 * `load` (an action-only file) gives no outcome, and a kept one (`options.keep`) gives only a redirect or an
 * error. Each outcome carries the dependencies its loader recorded.
 */
export async function runLoaders(
  chain: LoaderRoute[],
  ctx: BaseLoaderContext,
  options: RunLoadersOptions = {},
): Promise<LoaderOutcome[]> {
  const { keep, fetchDependency, shared, detached } = options
  const runs: Array<Promise<unknown> | undefined> = []
  const starts: Array<(() => Promise<unknown>) | undefined> = []
  const deps: Array<Set<string>> = []
  const modes: Array<Serialization | undefined> = []
  const primed: Array<Map<string, unknown>> = []
  const heads: Array<HeadInput | undefined> = []
  const reads: Array<UrlReads | undefined> = []
  const started = (index: number) => (runs[index] ??= starts[index]!())
  const above = (index: number): Promise<unknown> => {
    for (let i = index - 1; i >= 0; i--)
      if (starts[i])
        return started(i).then((value) =>
          value === NO_LOAD ? above(i) : value instanceof Detached ? value.promise : value,
        )
    return Promise.resolve(undefined)
  }
  chain.forEach((route, index) => {
    const { loader } = route
    if (!loader) return
    const recorded = (deps[index] = new Set())
    const primes = (primed[index] = new Map())
    let untracked = 0
    const note = (key: string) => void (untracked === 0 && recorded.add(key))
    const tracked = (fetch: $Fetch) =>
      fetchDependency ? trackedFetch(fetch, (input, init) => note(fetchDependency(input, init))) : fetch
    const base = route.searchKeys ? narrowedContext(ctx, route.searchKeys) : ctx
    const urlReads = trackUrlReads(() => untracked > 0)
    const routeContext: LoaderContext = {
      ...urlReads.view(base),
      ...(route.sharedLoader && shared ? shared : {}),
      draft: ctx.draft === true,
      fetch: tracked(ctx.fetch),
      parent: <T>() => above(index) as Promise<T>,
      depends: (...keys) => keys.forEach((key) => note(String(key))),
      prime: (target: string | HandlerReference, ...rest: unknown[]) =>
        void (isHandlerReference(target)
          ? primes.set(asyncDataKey(target as HandlerReference, rest[0]), rest[1])
          : primes.set(String(target), rest[0])),
      untrack<T>(fn: () => T): T {
        untracked++
        try {
          return fn()
        } finally {
          untracked--
        }
      },
    }
    const run = async (mod: LoaderModule) => {
      const hasHead = typeof mod.head === "function"
      if (typeof mod.load !== "function" && !hasHead) return NO_LOAD
      const mode = mod.serialization
      if (mode !== undefined && !SERIALIZATIONS.includes(mode))
        throw new DiagnosticError(
          "HAMUR_E3039",
          `serialization of route "${route.name}" must be "always", "never" or "auto", got ${JSON.stringify(mode)}`,
        )
      modes[index] = mode
      if (mod.blocking === false && typeof mod.load === "function") return new Detached(detachedRun(mod.load))
      let value: unknown
      if (typeof mod.load === "function") {
        try {
          value = await watchSlow("loader", route.name, base.url?.pathname, () =>
            timedLoader(route.name, routeContext.fetch, (fetch) =>
              noting(note, () => mod.load!(fetch === routeContext.fetch ? routeContext : { ...routeContext, fetch })),
            ),
          )
        } finally {
          urlReads.stop()
        }
        reads[index] = urlReads.reads()
      }
      if (hasHead && !isRedirect(value) && !isRewrite(value))
        heads[index] = loadHeadInput(await mod.head!({ ...routeContext, data: value }))
      return value
    }
    const detachedRun = (load: Loader): Promise<unknown> => {
      const job = detached?.(route)
      const own = job
        ? {
            ...routeContext,
            ...job.context,
            fetch: job.context.fetch ? tracked(job.context.fetch) : routeContext.fetch,
          }
        : routeContext
      const start = () =>
        new Promise<unknown>((resolve) =>
          resolve(watchSlow("loader", route.name, base.url?.pathname, () => noting(note, () => load(own)))),
        )
      const dropped = (outcome: unknown) => {
        const redirected = isRedirect(outcome) || isRewrite(outcome)
        job?.end(redirected)
        return redirected
      }
      const value = (job ? job.run(start) : start()).then(
        (outcome) => (dropped(outcome) ? undefined : outcome),
        (error) => {
          if (dropped(error)) return undefined
          throw error
        },
      )
      value.catch(() => {})
      const deps = value.then(() => [...recorded])
      deps.catch(() => {})
      lateDeps.set(value, deps)
      return value
    }
    starts[index] = () => {
      const loaded = keepsImports() ? loadedLoaders.get(route) : undefined
      if (loaded) {
        try {
          return Promise.resolve(run(loaded))
        } catch (error) {
          return Promise.reject(error)
        }
      }
      return loader().then((mod) => {
        if (keepsImports() && mod) loadedLoaders.set(route, mod)
        return run(mod)
      })
    }
  })
  const sent = chain.flatMap((route, index) => (route.loader ? [index] : []))
  for (const index of sent) started(index)
  const settled = await Promise.allSettled(sent.map((index) => runs[index]!))
  return settled.flatMap((result, at): LoaderOutcome[] => {
    const index = sent[at]!
    const name = chain[index]!.name
    const recorded = deps[index]!
    const kept = keep?.has(name) === true
    const withDeps = (outcome: LoaderOutcome): LoaderOutcome =>
      recorded.size && !kept ? { ...outcome, deps: [...recorded] } : outcome
    if (result.status === "rejected") {
      const { reason } = result
      if (isRedirect(reason)) return [withDeps({ name, type: "redirect", redirect: reason })]
      if (isRewrite(reason)) return [withDeps({ name, type: "rewrite", rewrite: reason })]
      return [withDeps({ name, type: "error", error: reason })]
    }
    const { value } = result
    if (value === NO_LOAD) return []
    if (value instanceof Detached) {
      if (kept) return []
      const serialization = modes[index]
      return [withDeps({ name, type: "data", data: value.promise, ...(serialization ? { serialization } : {}) })]
    }
    if (kept && !isRedirect(value) && !isRewrite(value)) {
      return primed[index]!.size ? [{ name, type: "kept", primed: primed[index]! }] : []
    }
    if (isRedirect(value)) return [withDeps({ name, type: "redirect", redirect: value })]
    if (isRewrite(value)) return [withDeps({ name, type: "rewrite", rewrite: value })]
    const serialization = modes[index]
    const mode = {
      ...(serialization ? { serialization } : {}),
      ...(primed[index]!.size ? { primed: primed[index]! } : {}),
      ...(heads[index] ? { head: heads[index]! } : {}),
      ...(reads[index] ? { urlReads: reads[index]! } : {}),
    }
    return [withDeps({ name, type: "data", data: value, ...mode })]
  })
}
