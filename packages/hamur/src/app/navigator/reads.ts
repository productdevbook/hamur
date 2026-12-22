import type { Payload, ResolvedRoute } from "../../adapter/types.ts"
import { runsInBrowser } from "../../shared/page-reads.ts"
import type { ReadFunction } from "../async-data.ts"
import type { ClientRuntimeConfig } from "../app.ts"
import { ownReads, searchAt } from "../built-reads.ts"
import { isPrerenderedData, type DataResult } from "../data.ts"
import { earlyTargets, isGuarded, layoutBefore } from "../early-reads.ts"
import { keepAliveKey, keepsAlive } from "../keepalive-key.ts"
import { DATA_PREFETCH_TTL } from "../prefetch.ts"
import { servedAt, type GivenRead } from "./component-reads.ts"
import {
  createPageReads,
  isNamed,
  leavesPage,
  passing,
  readRounds,
  type EarlyRuns,
  type LazyRead,
  type PageReads,
} from "../reads.ts"
import { readPlace } from "../read-place.ts"
import { renderTree, type LazyRoute, type PageModule, type SlotErrors, type TableMatch } from "../routes.ts"
import type { PayloadSource } from "./payload.ts"
import type { NavigatorOptions } from "./types.ts"
import { startedReads } from "../start-reads.ts"
import type { HookChain } from "./index.ts"
import type { NavigatorHost } from "./host.ts"

export { redirectHold, statusNote } from "../reads.ts"
export { readUnread, startEarly, startReads } from "../start-reads.ts"

/** What the reads of the navigator take of its closure. */
export type NavigatorReadsContext = Pick<
  NavigatorHost,
  | "app"
  | "named"
  | "baseURL"
  | "base"
  | "now"
  | "layouts"
  | "askPage"
  | "cacheTimes"
  | "slotLoads"
  | "slotInput"
  | "state"
  | "toResolvedRoute"
  | "loadLayout"
  | "loadModules"
  | "loadSlots"
  | "resolveSearch"
  | "slotFailure"
  | "slotKey"
  | "startBoundaries"
  | "appPathname"
> & {
  readonly adapter: Pick<NavigatorOptions["adapter"], "installKeepAlive">
  readonly keepalive: NavigatorOptions["keepalive"]
  readonly payload: Payload
  readonly runtimeConfig: () => ClientRuntimeConfig
  readonly hydrated: boolean
  /** When the navigator started, on the clock `now`. */
  readonly startedAt: number
  /** The page the server rendered; `undefined` for an error page or a boundary. */
  readonly initial: { match: TableMatch; chain: HookChain; url: URL } | undefined
  layoutOf(route: ResolvedRoute): string | undefined
  readonly shownPages: WeakMap<LazyRoute, PageModule>
  /** The app has a search codec of its own. */
  codec(): boolean
  /** Whether route middleware, a guard, a blocker or a hook that may cancel is registered or runs now: any may change who asks. */
  asksApp(): boolean
  /** How many of those the app has registered so far, the removed ones too, and how often one started or ended. */
  registered(): number
  /** The payload file of the page; `middleware`: the route table says it has route middleware, which its code tells once it is there. */
  payloadFile(
    url: URL,
    match: TableMatch,
    middleware: boolean,
  ): PayloadSource | undefined | Promise<PayloadSource | undefined>
  /** The query the build rendered the payload file of the page at `url` for. */
  fileQuery(url: URL, match: TableMatch): string
}

export interface EarlyRequest {
  match: TableMatch
  url: URL
  /** The link has a hook of its own that runs first. */
  hooked: boolean
  /** An intercepting page, shown without a layout, slots or a payload file. */
  alone: boolean
  /** False when every read is sent again. */
  reuse: boolean
  /** Every request goes past the browser's HTTP cache. */
  fresh: boolean
  /** Each ends the navigation, and with it the runs no page took. */
  signals: AbortSignal[]
}

/** The reads a navigation or a prefetch sent beside the chunks. */
export interface EarlyReads {
  runs: EarlyRuns
  /** Code that may change who asks was registered, started or ended since, also when it has removed itself. */
  changed(): boolean
  /** The page asked for its reads: nothing is sent early any more. */
  closed: boolean
  /** Lets go of the runs no part of the page took; from then on no read takes any of them. */
  end(): void
}

/** The reads a link sent for the page it leads to. */
interface PrefetchedReads extends EarlyReads {
  /** Ends the prefetch, and with it the runs no page took. */
  signal: AbortSignal
  /** When they are too old for a page to show. */
  until: number
}

/** The rest of a prefetch, once the payload file is there; `covered`: the page has one. What it gives takes the answer of the load files. */
export type PrefetchReads = (
  file: DataResult | undefined,
  covered: boolean,
) => Promise<((load: DataResult) => Promise<DataResult>) | undefined>

/** The reads on screen a refresh sends again. */
export interface ReadsRefresh {
  /** The lazy ones, each sent and shown apart: none keeps another from the screen. */
  readonly lazy: readonly LazyRead[]
  /** The keys of all the others. */
  readonly keys: readonly string[]
  /** Sends `lazy`, or without it all the others, past the browser's HTTP cache; `undefined` when there is none. */
  send(request: {
    shown: URL
    signal: AbortSignal
    file?: DataResult | undefined
    lazy?: LazyRead | undefined
  }): RefreshedReads | undefined
}

/** The reads on screen, on their way again. */
export interface RefreshedReads {
  /** What the page shows of `load` and of the reads; a slot shows its own failure. */
  join(load: DataResult): Promise<DataResult>
  outdated(): boolean
  /** `shown` with the values `join` gave over those it has, and their status; `loaded`: what the load files that ran answered. */
  payload(shown: Payload, loaded?: DataResult): Payload
  /** They are on screen, in `shown`. */
  commit(shown: Payload, meta: ResolvedRoute["meta"]): void
  /** The failures that left a value on screen, and those a slot shows. */
  failed(): readonly unknown[]
  /** The network failure or 5xx of a read of the layout this opens, which has no value on screen to keep. */
  missed(): { error: unknown } | undefined
  /** The keys that have a value of this refresh on screen, once `commit` ran. */
  given(): readonly string[]
}

type DataReads = Extract<DataResult, { type: "data" }>["reads"]

export interface PageReadsRequest {
  chain: LazyRoute[]
  modules: PageModule[]
  /** None for the pages of a slot. */
  layout?: string | undefined
  /** The page or the slot page of `route`; `chain` may end above a failed record of it. */
  match: TableMatch
  route: Pick<ResolvedRoute, "params" | "search">
  url: URL
  shown: URL
  signal: AbortSignal
  /** Ends the reads that follow the commit. */
  renews?: AbortSignal | undefined
  /** The answer of the page's payload file. */
  file?: DataResult | undefined
  /** The page has a payload file, also when `file` was not asked for. */
  covered?: boolean
  /** False when every read is sent again. */
  reuse: boolean
  /** Every request goes past the browser's HTTP cache. */
  fresh: boolean
  /** The history entry a step back or forward goes to. */
  historyKey?: string | undefined
  times: { staleTime: number; background: boolean }
  early?: EarlyReads | undefined
}

const noop = () => {}
const NO_DATA: DataResult = { type: "data", data: {} }

export type NavigatorReads = ReturnType<typeof createNavigatorReads>

export function createNavigatorReads(context: NavigatorReadsContext) {
  const { named, baseURL, base, now, layouts, askPage, cacheTimes, slotLoads, slotInput, layoutOf, payload, state } =
    context
  const { toResolvedRoute, loadLayout, loadModules, shownPages, codec, asksApp, registered, payloadFile } = context
  const { fileQuery, runtimeConfig } = context
  const { loadSlots, resolveSearch, slotFailure, slotKey, startBoundaries, appPathname, adapter, keepalive } = context
  const started = startedReads(payload.reads)
  if (state.drops > 0) started?.drop()
  const reads =
    started ?? createPageReads({ routes: named, baseURL, origin: base, runtimeConfig, dropped: state.drops > 0, now })
  reads.offers((key, value) => context.app.asyncData?.offer(key, value))

  /** The pages of `route` that stay in memory once they are left, by level; those in a slot stay with the page they are in. */
  function instancesOf(
    match: TableMatch,
    modules: PageModule[],
    route: ResolvedRoute,
  ): Map<string, string> | undefined {
    if (!adapter.installKeepAlive || !keepsAlive(route.meta, keepalive) || !modules.length) return undefined
    const { components } = renderTree(match, modules, undefined, undefined, [], [], route)
    const instances = new Map(components.map((entry) => [entry.id, keepAliveKey(entry, route)]))
    for (const slot of match.slots ?? [])
      for (const { name } of slot.match?.chain ?? []) instances.set(name, instances.get(match.chain[slot.owner]!.name)!)
    return instances
  }

  /** `file`, the payload file of the page at `url`, without the reads that are another URL's. */
  const own = (file: DataResult, match: TableMatch, url: URL, route: ResolvedRoute): Promise<DataResult> =>
    ownReads(file, {
      url,
      query: fileQuery(url, match),
      match,
      layout: layoutOf(route),
      layouts,
      modulesOf: (chain) => loadModules(chain, false),
    })

  async function takeServed(): Promise<void> {
    const { hydrated } = context
    const { match, chain, url } = context.initial!
    const { route } = chain
    const file = isPrerenderedData() || (hydrated && payload.prerendered === true)
    const sent = servedAt(context)
    /** A prerendered document was rendered without the query of the URL it is served for. */
    const builtFor = async (part: TableMatch) =>
      hydrated && file && url.search ? { built: await searchAt(url, "", part, loadModules) } : {}
    const slots = await Promise.all(
      slotLoads(match, undefined, true).map(async (slot) => {
        const { chain, path } = slot.match
        try {
          const place = { ...readPlace(slot.match, await slotInput(url, slot.match)), path }
          return [{ chain, layouts, place, ...(await builtFor(slot.match)) }]
        } catch {
          return []
        }
      }),
    )
    if (keepsAlive(route.meta, keepalive)) await chain.loading
    const old = state.drops > 0
    const page = { chain: match.chain, layout: layoutOf(route), layouts, ...(await builtFor(match)) }
    const place = { ...readPlace(match, route), path: match.path }
    reads.show(
      [
        reads.served({ ...page, place }, payload.reads, {
          sent,
          file,
          old,
          ...(typeof payload.status === "number" &&
          payload.status !== 200 &&
          !match.chain.some((entry) => entry.hasLoader)
            ? { status: payload.status }
            : {}),
        }),
        ...slots.flat().map((slot) => reads.served(slot, payload.reads, { sent, file, old })),
      ],
      payload.reads,
      state.screenKey,
      cacheTimes(route.meta).gcTime,
      instancesOf(match, chain.modules, route),
    )
  }
  let asked = false
  let taking: Promise<void> | undefined

  function seeded(): Promise<void> | undefined {
    if (asked) return taking
    asked = true
    if (!context.initial || !payload.reads) return undefined
    return (taking = takeServed().finally(() => (taking = undefined)))
  }

  const askOf = (page: PageModule, currentUrl: URL, nextUrl: URL, defaultShouldRefresh: boolean) =>
    askPage(page, { currentUrl, nextUrl, defaultShouldRefresh })

  function newEarly(signals: AbortSignal[]): EarlyReads & { signal: AbortSignal } {
    const controller = new AbortController()
    const before = registered()
    const early = {
      runs: new Map() as EarlyRuns,
      signal: controller.signal,
      changed: () => asksApp() || registered() !== before,
      closed: false,
      end() {
        reads.disown(early.runs)
        early.runs.clear()
        controller.abort()
      },
    }
    for (const signal of signals) signal.addEventListener("abort", early.end, { once: true })
    return early
  }

  const prefetches = new Set<PrefetchedReads>()

  /** Lets go of what the links sent, or of those `which` names; no page takes it from then on. */
  function forget(which: (each: PrefetchedReads) => boolean = () => true): void {
    for (const each of [...prefetches]) {
      if (!which(each)) continue
      prefetches.delete(each)
      each.end()
    }
  }

  /** Whether `chain` may show what a link sent: not where its own middleware or `meta.validate` runs first and may change who asks. */
  const takesPrefetched = (chain: LazyRoute[]): boolean => !isGuarded(chain)

  /** What the links sent that a page may show: nothing sent before code that may change who asks was registered, started or ended. */
  function prefetched(): EarlyRuns {
    forget((each) => each.changed() || each.until <= now())
    return new Map([...prefetches].flatMap(({ runs }) => [...runs].filter(([, run]) => !run.ended)))
  }

  /** Sends what no code of the app or the page comes before into `early`, beside the page's chunks. */
  function sendEarly(
    { match, url, alone, reuse, fresh }: Pick<EarlyRequest, "match" | "url" | "alone" | "reuse" | "fresh">,
    early: EarlyReads & { signal: AbortSignal },
    ahead = false,
  ): boolean {
    if (state.resumePending || state.unpainted || isPrerenderedData()) return false
    if (match.rule?.scripts === false) return false
    const route = toResolvedRoute(url, match, [])
    const set = alone ? null : layoutBefore(match.chain, route.meta.layout)
    const meta = {
      ...route.meta,
      ...(set === null || set === undefined ? {} : { layout: set }),
    } as ResolvedRoute["meta"]
    const layout = set === null ? undefined : layoutOf({ ...route, meta })
    const slots = alone ? [] : slotLoads(match, undefined, true)
    const around = layout === undefined ? undefined : layouts[layout]
    if (
      ![around, ...match.chain, ...slots.flatMap((slot) => slot.match.chain)].some((entry) =>
        runsInBrowser(entry?.reads),
      )
    )
      return false
    const targets = earlyTargets({
      match,
      slots,
      layouts,
      layout,
      placeOf: (part) => (part === match ? route : toResolvedRoute(url, part, [])),
      codec: codec(),
    })
    if (!targets.length) return false
    if (layout !== undefined) loadLayout(meta, layouts, false).catch(noop)
    for (const slot of slots) loadModules(slot.match.chain, false).catch(noop)
    const asks = (record: LazyRoute): boolean => {
      const page = shownPages.get(record)
      return !page || page.shouldRefresh !== undefined
    }
    const send = (file: PayloadSource | undefined) => {
      if (file !== undefined || early.closed || early.signal.aborted || early.changed()) return
      const taken = reuse ? prefetched() : undefined
      reads.early(targets, early.runs, early.signal, reuse ? asks : undefined, { taken, ahead, fresh })
    }
    const seeding = seeded()
    const middleware = match.chain.some(({ known }) => known?.middleware)
    const file = reuse && !alone ? payloadFile(url, match, middleware) : undefined
    if (seeding || file instanceof Promise) Promise.all([file, seeding]).then(([found]) => send(found), noop)
    else send(file)
    return true
  }

  /** Sends, beside the page's chunks, the reads no code of the app or the page comes before; `open` takes them. */
  function start(request: EarlyRequest): EarlyReads | undefined {
    if (request.hooked || asksApp() || isGuarded(request.match.chain)) return undefined
    const early = newEarly(request.signals)
    return sendEarly(request, early) ? early : undefined
  }

  /**
   * Sends the reads of the page a link leads to, those that wait for its code once that is there; a click takes them. None for a
   * page that may not show them, nor while the app has code that a navigation runs first: that code may change who asks, so the
   * click would have to ask again. None from a resumed page before its first navigation: its values are not known to be on screen.
   */
  function prefetch(match: TableMatch, url: URL, alone: boolean): PrefetchReads | undefined {
    if (state.resumePending || asksApp() || !takesPrefetched(match.chain)) return undefined
    if (!alone && match.chain.at(-1)!.islands) return undefined
    const around = alone
      ? []
      : [...Object.values(layouts), ...slotLoads(match, undefined, true).flatMap((slot) => slot.match.chain)]
    if (![...match.chain, ...around].some((entry) => runsInBrowser(entry.reads))) return undefined
    const early = newEarly([])
    const mine: PrefetchedReads = Object.assign(early, { until: now() + DATA_PREFETCH_TTL })
    prefetches.add(mine)
    sendEarly({ match, url, alone, reuse: true, fresh: false }, early, true)
    return async (file, covered) => {
      const modules = await loadModules(match.chain, false)
      const resolved = toResolvedRoute(url, match, modules)
      if (resolved.meta.scripts === false) return undefined
      const route = await resolveSearch(resolved, modules)
      await seeded()
      const given = file && (await own(file, match, url, route))
      const { staleTime } = cacheTimes(route.meta)
      mine.until = Math.max(mine.until, mine.until - DATA_PREFETCH_TTL + staleTime)
      mine.closed = true
      const openPart = (
        part: TableMatch,
        pages: PageModule[],
        input: Pick<ResolvedRoute, "params" | "search">,
        layout?: string,
      ): PageReads | undefined => {
        const early = new Map([...prefetched(), ...mine.runs])
        if (mine.signal.aborted) return undefined
        const opened = reads.open({
          chain: part.chain,
          layout,
          layouts,
          place: { ...readPlace(part, input), path: part.path },
          url,
          shown: url,
          signal: mine.signal,
          file: given,
          covered,
          early,
          ahead: true,
          reuse: {
            screen: !state.errorPageRendered,
            staleTime,
            background: false,
            modules: pages,
            ask: (page, same) => askOf(page, new URL(state.rendered, base), url, !same),
          },
        })
        for (const { key, run } of opened?.wanted ?? []) if (run) mine.runs.set(key, run)
        return opened
      }
      const main = openPart(match, modules, route, alone ? undefined : layoutOf(route))
      const slots = await Promise.all(
        (alone ? [] : slotLoads(match, undefined, true))
          .filter((slot) => takesPrefetched(slot.match.chain))
          .map(async (slot) => {
            try {
              const input = await slotInput(url, slot.match, false)
              return openPart(slot.match, await loadModules(slot.match.chain, false), input)
            } catch {
              return undefined
            }
          }),
      )
      const parts = slots.flatMap((part) => part ?? [])
      if (!main && !parts.length) return undefined
      return async (load) => {
        const result = main ? await main.join(load) : load
        if (result.type !== "data") return result
        for (const part of parts) {
          const answer = await part.join(NO_DATA)
          if (leavesPage(answer)) return answer
        }
        return result
      }
    }
  }

  /** What `start` sent, unless code that may change who asks was registered since: then it is let go and sent after that code. */
  function sentBefore(early: EarlyReads | undefined): EarlyRuns {
    if (!early) return new Map()
    early.closed = true
    if (early.changed()) {
      reads.disown(early.runs, true)
      early.end()
    }
    return early.runs
  }

  /** The levels whose reads give the page its status: those of its slots do not. */
  function statusLevels({ chain }: TableMatch): (level: string) => boolean {
    const own = new Set(chain.map(({ name }) => name))
    return (level) => level.startsWith("layout:") || own.has(level)
  }

  const gaveStatus = (match: TableMatch): boolean => reads.gaveStatus(statusLevels(match))

  /** The status of the page `shown` once `group` shows on it; `loaded`: what the load files that ran answered. */
  function statusWith(
    group: PageReads | undefined,
    match: TableMatch,
    shown: Payload,
    loaded?: DataResult,
    { opened, isGone = () => false }: { opened?: PageReads | undefined; isGone?(level: string): boolean } = {},
  ): unknown {
    const before = loaded?.type === "data" ? loaded.status : gaveStatus(match) ? undefined : shown.status
    const own = opened?.given().findLast(({ lazy, held }) => !lazy && held?.status !== undefined)?.held?.status
    const of = statusLevels(match)
    return reads.statusWith(group, (level) => of(level) && !isGone(level), own ?? before)
  }

  /** The layout of `route` when it has reads and the page on screen does not show them. */
  function layoutToOpen(route: ResolvedRoute): string | undefined {
    const layout = layoutOf(route)
    if (layout === undefined || !runsInBrowser(layouts[layout]?.reads)) return undefined
    return Object.hasOwn((state.shownPayload.reads ?? {}) as object, `layout:${layout}`) ? undefined : layout
  }

  /**
   * The reads on screen of what `functions` names or, with `given`, of its key, which then take its value; else every one whose page
   * does not keep it: `ask` gives the answer of its `shouldRefresh`. `route` is the page as it shows after the refresh: the reads of
   * a layout it does not have are left out, and those of one that is not on screen yet are opened.
   */
  async function refresh({
    match,
    url,
    functions,
    input,
    given,
    route,
    ask,
  }: {
    match: TableMatch
    url: URL
    route?: ResolvedRoute | undefined
    functions?: readonly ReadFunction[] | undefined
    input?: unknown
    given?: GivenRead | undefined
    ask(page: PageModule): boolean | undefined
  }): Promise<ReadsRefresh> {
    await seeded()
    if (functions) await reads.noted()
    const names = functions && reads.namesOf(functions, input)
    const slots = slotLoads(match, undefined, true)
    const pages = [...match.chain, ...slots.flatMap((slot) => slot.match.chain)]
    const modules = names || given ? [] : await loadModules(pages)
    const keeps = new Set(modules.flatMap((page, at) => (ask(page) === false ? [pages[at]!.name] : [])))
    const around = route && layoutOf(route)
    const isGone = (level: string) => !!route && level.startsWith("layout:") && level !== `layout:${around}`
    const runs = (level: string, keys: readonly string[]) =>
      given
        ? keys[0] === given.key
        : names
          ? keys.some((key) => isNamed(names, key))
          : !keeps.has(level) && !isGone(level)
    const slotOf = new Map(slots.flatMap((slot) => slot.match.chain.map(({ name }) => [name, slot] as const)))
    const send: ReadsRefresh["send"] = (request) => {
      if (request.signal.aborted) return undefined
      const group = (chain: LazyRoute[], slot?: (typeof slots)[number]) =>
        reads.refresh({
          ...request,
          chain,
          runs,
          given: given && { data: given.data, sent: given.sent },
          covers: (level) => slotOf.get(level) === slot,
        })
      const layout = route && !request.lazy ? layoutToOpen(route) : undefined
      const opened =
        layout === undefined
          ? undefined
          : reads.open({
              ...request,
              chain: match.chain,
              layout,
              layouts,
              place: { ...readPlace(match, route!), path: match.path },
              url,
              fresh: true,
              covers: (level) => level === `layout:${layout}`,
            })
      const main = group(match.chain)
      const beside = slots.flatMap((slot) => {
        const part = group(slot.match.chain, slot)
        return part ? [{ slot, part }] : []
      })
      const parts = [...(opened ? [opened] : []), ...(main ? [main] : []), ...beside.map(({ part }) => part)]
      const leaves = !request.lazy && Object.keys((state.shownPayload.reads ?? {}) as object).some(isGone)
      if (!parts.length && !leaves) return undefined
      let missed: { error: unknown } | undefined
      let failures: Array<{ key: string; chain: LazyRoute[]; error: unknown; shown: SlotErrors[string] }> = []
      return {
        outdated: () => parts.some((part) => part.outdated()),
        given: () =>
          parts.flatMap((part) => part.given().flatMap(({ key, lazy }) => (part === opened && lazy ? [] : [key]))),
        failed: () => [...parts.flatMap((part) => part.failed()), ...failures.map(({ error }) => error)],
        missed: () => missed,
        async join(load) {
          failures = []
          missed = undefined
          const above = opened ? await opened.join(load) : load
          if (load.type === "data" && above.type === "error" && passing(above.error)) missed = { error: above.error }
          const result = main ? await main.join(above) : above
          if (result.type !== "data") return result
          for (const { slot, part } of beside) {
            const answer = await part.join(NO_DATA)
            if (leavesPage(answer)) return answer
            if (answer.type === "error") {
              const { chain } = slot.match
              const loaded = (await loadSlots(match, true, startBoundaries)).find((entry) => entry.slot === slot)!
              const index = chain.findIndex(({ name }) => name === answer.route)
              const shown = await slotFailure(loaded, index, answer.error, appPathname(url))
              if (!shown) return answer
              failures.push({
                key: slotKey(match, slot),
                chain: chain.slice(Math.max(0, index)),
                error: answer.error,
                shown,
              })
            }
          }
          return result
        },
        payload(shown, loaded) {
          let values: Record<string, unknown> = { ...(shown.reads as DataReads), ...state.interception?.reads }
          for (const { chain } of failures) for (const { name } of chain) delete values[name]
          if (!request.lazy) for (const level of Object.keys(values)) if (isGone(level)) delete values[level]
          for (const part of parts) values = part.onto(values)
          return {
            ...shown,
            reads: values,
            status: statusWith(main, match, shown, loaded, request.lazy ? {} : { opened, isGone }),
            ...(failures.length
              ? {
                  slotErrors: {
                    ...(shown.slotErrors as SlotErrors | undefined),
                    ...Object.fromEntries(failures.map(({ key, shown }) => [key, shown])),
                  },
                }
              : {}),
          }
        },
        commit(shown, meta) {
          const values = shown.reads as Record<string, unknown>
          const over = state.interception
          if (over?.reads)
            state.interception = {
              ...over,
              reads: Object.fromEntries(
                Object.entries(over.reads).map(([level, own]) => [level, values[level] ?? own]),
              ),
            }
          reads.show(parts, values, state.screenKey, cacheTimes(meta).gcTime)
        },
      }
    }
    return { lazy: reads.lazyOf(runs), keys: reads.keysOf(runs), send }
  }

  return {
    /** The values of the document are kept as those of a navigation, before the first one changes the page; `undefined` once they are, and when there are none. */
    seeded,
    /** Whether they are, and nothing is under way there. */
    ready: (): boolean => asked && !taking,
    take: reads.valueFor,
    has: reads.has,
    gives: reads.gives,
    failed: reads.refuse,
    start,
    prefetch,
    refresh,
    own,
    /** `refresh` was asked for these functions: none of their values is taken from here on. */
    dropFunctions: reads.dropNamed,
    /** Whether a refresh that ends with `route` may send reads: some are on screen, or its layout has some that are not. */
    async shows(route: ResolvedRoute | undefined): Promise<boolean> {
      await seeded()
      return reads.shows() || (route !== undefined && layoutToOpen(route) !== undefined)
    },
    /** Whether a value on screen is of before the last drop. */
    due: reads.due,
    statusWith,
    /** Another page is about to show, and code of the app may run from here on: no read takes what `early` or a link sent. */
    leave(early: EarlyReads | undefined): void {
      early?.end()
      forget()
    },
    /** Whether the browser runs reads of `chain`. */
    needs: (chain: LazyRoute[]): boolean => chain.some((record) => runsInBrowser(record.reads)),
    open({
      chain,
      modules,
      layout,
      match,
      route,
      url,
      shown,
      signal,
      renews,
      file,
      covered = false,
      reuse,
      fresh,
      historyKey,
      times,
      early,
    }: PageReadsRequest) {
      const sent = sentBefore(early)
      return reads.open({
        chain,
        layout,
        layouts,
        place: { ...readPlace(match, route), path: match.path },
        url,
        shown,
        signal,
        renews,
        file,
        covered,
        fresh,
        early: new Map([...(reuse && takesPrefetched(chain) ? prefetched() : []), ...sent]),
        ...(reuse
          ? {
              reuse: {
                screen: !state.errorPageRendered,
                historyKey,
                ...times,
                modules,
                ask: (page: PageModule, same: boolean) => askOf(page, new URL(state.rendered, base), url, !same),
              },
            }
          : {}),
      })
    },
    /** `groups` are on screen with the page `payload` shows; `page`: what a navigation opened, not an intercepting page. */
    show(
      groups: PageReads[],
      shown: Payload,
      meta: ResolvedRoute["meta"],
      page?: { match: TableMatch; modules: PageModule[]; route: ResolvedRoute },
    ): void {
      const instances = page && instancesOf(page.match, page.modules, page.route)
      reads.show(groups, shown.reads, state.screenKey, cacheTimes(meta).gcTime, instances)
    },
    /** The intercepting page closes, and what it still waits for ends; the payload on screen has its values too. */
    uncovered(): void {
      const over = state.interception?.reads ?? {}
      const left = Object.entries((state.shownPayload.reads as DataReads) ?? {}).filter(
        ([level]) => !Object.hasOwn(over, level),
      )
      reads.show([], Object.fromEntries(left), state.screenKey, cacheTimes(state.currentRoute?.meta).gcTime)
    },
    /** The error page is on screen: what the page before it still waits for ends. */
    async leaveToError(): Promise<void> {
      await seeded()
      if (state.errorPageRendered) reads.show([], undefined, state.screenKey, 0)
    },
    readRounds,
    gaveStatus,
    drop(): void {
      forget()
      reads.drop()
    },
  }
}
