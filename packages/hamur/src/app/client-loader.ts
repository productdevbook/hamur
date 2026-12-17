import type { HamurEvent } from "../server/event.ts"
import { loadChunk } from "./chunk.ts"
import type { DataResult } from "./data.ts"
import type { NamedRoute } from "./location.ts"
import { loadHeadInput, type Head, type HeadEntry, type HeadInput, type SeoMetaInput } from "./head.ts"
import {
  narrowedContext,
  primedEntries,
  runLoaders,
  type BaseLoaderContext,
  type LoaderContext,
  type LoaderModule,
  type LoaderRoute,
  type RunLoadersOptions,
} from "./loader.ts"
import { assertSameOrigin, onPage, redirectFlags, resolveRedirect, rewriteAppPath } from "./redirect.ts"
import type { LazyRoute } from "./routes.ts"
import type { UrlReads } from "./url-reads.ts"

/** A shared `load`'s context; `event` is `undefined` in the browser. */
export interface SharedLoaderContext extends Omit<LoaderContext, "event"> {
  event: HamurEvent | undefined
  signal: AbortSignal
}

/** What a `load` of `x.load.ts` gets. */
export type LoadContext = SharedLoaderContext

/** `export const load: Load = …` in `x.load.ts`. */
export type Load<T = unknown> = (ctx: LoadContext) => T | Promise<T>

type LoadHeadContext<L extends (ctx: never) => unknown> = [NonNullable<Parameters<L>[0]>] extends [never]
  ? LoadContext
  : NonNullable<Parameters<L>[0]>

/** `export const head = (({ data }) => …) satisfies LoadHead<typeof load>` in `x.load.ts`; `data` is `undefined` without a `load`. */
export type LoadHead<L extends (ctx: never) => unknown = Load> = (
  ctx: LoadHeadContext<L> & { data: Awaited<ReturnType<L>> },
) => (HeadInput & { seo?: SeoMetaInput }) | Promise<HeadInput & { seo?: SeoMetaInput }>

interface HeldRun {
  signal: AbortSignal
  redirect?: string
  status?: number
}

const runs = new Set<HeldRun>()
let starting: HeldRun | undefined

/**
 * The redirect hold of a stub call made now with `signal`. A call belongs to a run when the run's load made it
 * before its first `await`, or passed the run's `signal`; its redirect is then held for the run to follow under the loop
 * guard, or dropped once the run was aborted. `undefined` for any other call, which navigates itself.
 */
export function redirectHold(signal?: AbortSignal): ((to: string) => boolean) | undefined {
  const run = runOf(signal)
  if (!run) return undefined
  return (to) => {
    if (run.signal.aborted) return true
    if (!runs.has(run)) return false
    run.redirect ??= to
    return true
  }
}

const runOf = (signal?: AbortSignal): HeldRun | undefined =>
  starting ?? (signal ? [...runs].find((entry) => entry.signal === signal) : undefined)

/**
 * The status note of a stub call made now with `signal`, which belongs to a run as `redirectHold` says. The stub
 * hands it the status of a value answer; the run keeps the last one other than 200 for the navigation it belongs to, so a
 * status never reaches another navigation. `undefined` for a call that belongs to no run.
 */
export function statusNote(signal?: AbortSignal): ((status: number) => void) | undefined {
  const run = runOf(signal)
  if (!run) return undefined
  return (status) => {
    if (status !== 200 && runs.has(run) && !run.signal.aborted) run.status = status
  }
}

function within<T>(run: HeldRun, start: () => T): T {
  const before = starting
  starting = run
  try {
    return start()
  } finally {
    starting = before
  }
}

/** The routes of `chain` that run in the browser, unless kept. */
export function localRoutes(chain: LazyRoute[], kept: ReadonlySet<string>): Set<string> {
  return new Set(chain.filter((record) => !kept.has(record.name) && record.sharedLoader).map((record) => record.name))
}

export interface ChainDataOptions {
  chain: LazyRoute[]
  /** The routes whose data the screen (or the cache) holds: `held(name)` gives it. */
  kept: ReadonlySet<string>
  held(name: string): unknown
  context: Omit<BaseLoaderContext, "event"> & { signal: AbortSignal }
  /** The named routes a `redirect` to a route location resolves against. */
  routes: NamedRoute[]
  baseURL: string
  /** The page origin or URL: a load's redirect elsewhere needs `{ external: true }`. */
  origin: string
  /** The URL the browser shows when the page at `context.url` is a rewrite of it. */
  shown?: URL
  fetchDependency?: RunLoadersOptions["fetchDependency"]
}

/**
 * The data of `chain` with its `load`s run here; `parent()` resolves from the screen for a kept route or from the
 * run here. A redirect a stub called during the run is followed when the run ends, even when the load caught it.
 */
export async function chainData(options: ChainDataOptions): Promise<DataResult> {
  const { chain, kept, held, context } = options
  const local = localRoutes(chain, kept)
  const run: HeldRun = { signal: context.signal }
  const loaders: LoaderRoute[] = chain.flatMap((record): LoaderRoute[] => {
    if (!record.hasLoader) return []
    const { name } = record
    if (kept.has(name)) {
      const value = held(name)
      return [
        { name, loader: async () => ({ load: () => value, ...(value instanceof Promise ? { blocking: false } : {}) }) },
      ]
    }
    if (!local.has(name)) return []
    const shared = record.sharedLoader as () => Promise<LoaderModule>
    return [
      {
        name,
        ...(record.searchKeys ? { searchKeys: record.searchKeys } : {}),
        loader: async (): Promise<LoaderModule> => {
          const module = await loadChunk(shared)
          const { load } = module
          const { head: _head, ...rest } = module
          return typeof load === "function" ? { ...rest, load: (ctx) => within(run, () => load(ctx)) } : rest
        },
      },
    ]
  })
  if (local.size) runs.add(run)
  let outcomes
  try {
    outcomes = await runLoaders(
      loaders,
      { ...context, event: undefined as never },
      {
        keep: new Set([...chain.map((record) => record.name)].filter((name) => !local.has(name))),
        ...(options.fetchDependency ? { fetchDependency: options.fetchDependency } : {}),
      },
    )
  } finally {
    runs.delete(run)
  }
  const mine = outcomes.filter((outcome) => local.has(outcome.name))
  const shown = options.shown ?? context.url
  if (run.redirect !== undefined) return { type: "redirect", to: onPage(run.redirect, shown) }
  const before: Record<string, unknown> = {}
  for (const outcome of mine) {
    if (outcome.type === "redirect") {
      try {
        const target = assertSameOrigin(
          resolveRedirect(outcome.redirect, options.routes, options.baseURL, shown),
          options.origin,
        )
        return { type: "redirect", to: target.to, ...redirectFlags(target) }
      } catch (error) {
        return { type: "error", error }
      }
    }
    if (outcome.type === "rewrite") {
      try {
        return { type: "rewrite", to: rewriteAppPath(outcome.rewrite, options.routes) }
      } catch (error) {
        return { type: "error", error }
      }
    }
    if (outcome.type === "error") return { type: "error", error: outcome.error, route: outcome.name, data: before }
    if (outcome.type === "data") before[outcome.name] = outcome.data
  }
  const data: Record<string, unknown> = {}
  const deps: Record<string, string[]> = {}
  const urlReads: Record<string, UrlReads> = {}
  for (const outcome of mine) {
    if (outcome.type !== "data") continue
    data[outcome.name] = outcome.data
    if (outcome.deps) deps[outcome.name] = outcome.deps
    if (outcome.urlReads) urlReads[outcome.name] = outcome.urlReads
  }
  const async = primedEntries(mine)
  return {
    type: "data",
    data,
    ...(Object.keys(deps).length ? { deps } : {}),
    ...(Object.keys(urlReads).length ? { urlReads } : {}),
    ...(Object.keys(async).length ? { async } : {}),
    ...(run.status !== undefined ? { status: run.status } : {}),
  }
}

/**
 * The head entries of the `head` exports of `chain`'s load files, outermost route first, from `data` by route name.
 * The same context as the `load`, with `data`; the entries are the caller's to push.
 */
export async function chainHeads(
  chain: LazyRoute[],
  data: Record<string, unknown>,
  context: ChainDataOptions["context"],
): Promise<HeadInput[]> {
  const withLoad = chain.filter((record) => record.hasLoader && record.sharedLoader)
  const results = await Promise.all(
    withLoad.map(async (record, at) => {
      const module = await loadChunk(record.sharedLoader as () => Promise<LoaderModule>)
      if (typeof module.head !== "function" || (module.blocking === false && typeof module.load === "function"))
        return undefined
      const base = { ...context, event: undefined as never }
      const ctx = record.searchKeys ? narrowedContext(base, record.searchKeys) : base
      const above = withLoad
        .slice(0, at)
        .reverse()
        .find((parent) => Object.hasOwn(data, parent.name))
      const result = await module.head({
        ...ctx,
        parent: <T>() => Promise.resolve((above ? data[above.name] : undefined) as T),
        depends: () => {},
        untrack: <T>(fn: () => T) => fn(),
        prime: () => {},
        data: data[record.name],
      } as never)
      return loadHeadInput(result)
    }),
  )
  return results.filter((input): input is HeadInput => input !== undefined)
}

const routeHeads = new WeakMap<object, HeadEntry[]>()

/** Replaces the load-head entries of the screen in `head` with `inputs`; with none it only removes them. True when any entry was removed or pushed, so the caller applies the head. */
export function setRouteHeads(head: Partial<Head> | undefined, inputs: HeadInput[]): boolean {
  if (!head) return false
  const previous = routeHeads.get(head) ?? []
  for (const entry of previous) entry.dispose()
  routeHeads.delete(head)
  if (head.push && inputs.length)
    routeHeads.set(
      head,
      inputs.map((input) => head.push!(input, { layer: "route" })),
    )
  return previous.length > 0 || inputs.length > 0
}

const filesHeads = new WeakMap<object, { entry: HeadEntry; text: string }>()

/** The one `"files"` entry of the screen in `head`, the image tags of the page; true when the document needs `apply()`. */
export function setFilesHead(head: Partial<Head> | undefined, input: HeadInput | undefined): boolean {
  if (!head?.push) return false
  const known = filesHeads.get(head)
  if (!input) {
    if (!known) return false
    known.entry.dispose()
    filesHeads.delete(head)
    return true
  }
  const text = JSON.stringify(input)
  if (!known) {
    filesHeads.set(head, { entry: head.push(input, { layer: "files" }), text })
    return true
  }
  if (known.text === text) return false
  known.entry.patch(input)
  known.text = text
  return true
}
