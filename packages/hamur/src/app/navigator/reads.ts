import type { Payload, ResolvedRoute } from "../../adapter/types.ts"
import { runsInBrowser } from "../../shared/page-reads.ts"
import { isPrerenderedData, type DataResult } from "../data.ts"
import { earlyTargets, layoutBefore } from "../early-reads.ts"
import { createPageReads, readRounds, type EarlyRuns, type PageReads } from "../reads.ts"
import type { LazyRoute, PageModule, TableMatch } from "../routes.ts"
import type { PayloadSource } from "./payload.ts"
import type { HookChain } from "./index.ts"
import type { NavigatorHost } from "./host.ts"

export { redirectHold, statusNote } from "../reads.ts"
export { startEarly, startReads } from "../start-reads.ts"

/** What the reads of the navigator take of its closure. */
export type NavigatorReadsContext = Pick<
  NavigatorHost,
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
> & {
  readonly payload: Payload
  readonly hydrated: boolean
  /** The page the server rendered; `undefined` for an error page or a boundary. */
  readonly initial: { match: TableMatch; chain: HookChain; url: URL } | undefined
  layoutOf(route: ResolvedRoute): string | undefined
  readonly shownPages: WeakMap<LazyRoute, PageModule>
  /** The app has a search codec of its own. */
  codec(): boolean
  /** Whether route middleware, a guard, a blocker or a hook that may cancel is registered now: any may change who asks. */
  asksApp(): boolean
  /** How many of those the app has registered so far, the removed ones too. */
  registered(): number
  /** The payload file of the page, whose code sets no middleware. */
  payloadFile(url: URL, match: TableMatch): PayloadSource | undefined | Promise<PayloadSource | undefined>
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
  /** Each ends the navigation, and with it the runs no page took. */
  signals: AbortSignal[]
}

/** The reads a navigation sent beside the chunks. */
export interface EarlyReads {
  runs: EarlyRuns
  controller: AbortController
  /** Code that may change who asks was registered since the click, also when it has removed itself. */
  changed(): boolean
  /** The page asked for its reads: nothing is sent early any more. */
  closed: boolean
  /** The slots that outlive the navigation and have not asked for their reads. */
  waiting: number
  ended: boolean
}

export interface PageReadsRequest {
  chain: LazyRoute[]
  modules: PageModule[]
  /** None for the pages of a slot. */
  layout?: string | undefined
  route: Pick<ResolvedRoute, "params" | "search">
  path: string
  url: URL
  shown: URL
  signal: AbortSignal
  /** The answer of the page's payload file. */
  file?: DataResult | undefined
  /** The page has a payload file, also when `file` was not asked for. */
  covered?: boolean
  /** False when every read is sent again. */
  reuse: boolean
  /** The history entry a step back or forward goes to. */
  historyKey?: string | undefined
  times: { staleTime: number; background: boolean }
  early?: EarlyReads | undefined
}

const noop = () => {}

export type NavigatorReads = ReturnType<typeof createNavigatorReads>

export function createNavigatorReads(context: NavigatorReadsContext) {
  const { named, baseURL, base, now, layouts, askPage, cacheTimes, slotLoads, slotInput, layoutOf, payload, state } =
    context
  const { toResolvedRoute, loadLayout, loadModules, shownPages, codec, asksApp, registered, payloadFile } = context
  const reads = createPageReads({ routes: named, baseURL, origin: base, now })

  async function takeServed(): Promise<void> {
    const { hydrated } = context
    const { match, chain, url } = context.initial!
    const { route } = chain
    const file = isPrerenderedData() || (hydrated && payload.prerendered === true)
    const sent =
      typeof payload.loadedAt === "number"
        ? now() - Math.max(0, Date.now() - payload.loadedAt)
        : Number.NEGATIVE_INFINITY
    const slots = await Promise.all(
      slotLoads(match, undefined, true).map(async (slot) => {
        const { chain, path } = slot.match
        try {
          return [{ chain, layouts, place: { ...(await slotInput(url, slot.match)), path } }]
        } catch {
          return []
        }
      }),
    )
    if (state.drops) return
    const page = { chain: match.chain, layout: layoutOf(route), layouts }
    const place = { params: route.params, search: route.search, path: match.path }
    reads.show(
      [
        reads.served({ ...page, place }, payload.reads, {
          sent,
          file,
          ...(typeof payload.status === "number" &&
          payload.status !== 200 &&
          !match.chain.some((entry) => entry.hasLoader)
            ? { status: payload.status }
            : {}),
        }),
        ...slots.flat().map((slot) => reads.served(slot, payload.reads, { sent, file })),
      ],
      payload.reads,
      state.screenKey,
      cacheTimes(route.meta).gcTime,
    )
  }
  let asked = false
  let taking: Promise<void> | undefined

  function seeded(): Promise<void> | undefined {
    if (asked) return taking
    asked = true
    if (!context.initial || !payload.reads || state.drops) return undefined
    return (taking = takeServed().finally(() => (taking = undefined)))
  }

  /** Sends, beside the page's chunks, the reads no code of the app or the page comes before; `open` takes them. */
  function start({ match, url, hooked, alone, reuse, signals }: EarlyRequest): EarlyReads | undefined {
    if (hooked || asksApp() || state.resumePending || state.unpainted || isPrerenderedData()) return undefined
    if (match.rule?.scripts === false) return undefined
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
      return undefined
    const targets = earlyTargets({
      match,
      slots,
      layouts,
      layout,
      placeOf: (part) => (part === match ? route : toResolvedRoute(url, part, [])),
      codec: codec(),
    })
    if (!targets.length) return undefined
    if (layout !== undefined) loadLayout(meta, layouts, false).catch(noop)
    for (const slot of slots) loadModules(slot.match.chain, false).catch(noop)
    const controller = new AbortController()
    const before = registered()
    const early: EarlyReads = {
      runs: new Map(),
      controller,
      changed: () => asksApp() || registered() !== before,
      closed: false,
      waiting: 0,
      ended: false,
    }
    const end = () => {
      early.ended = true
      if (!early.waiting) controller.abort()
    }
    for (const signal of signals) signal.addEventListener("abort", end, { once: true })
    const asks = (record: LazyRoute): boolean => {
      const page = shownPages.get(record)
      return !page || page.shouldRefresh !== undefined
    }
    const send = (file: PayloadSource | undefined) => {
      if (file !== undefined || early.closed || early.ended || early.changed()) return
      reads.early(targets, early.runs, controller.signal, reuse ? asks : undefined)
    }
    const seeding = seeded()
    const file = reuse && !alone ? payloadFile(url, match) : undefined
    if (seeding || file instanceof Promise) Promise.all([file, seeding]).then(([found]) => send(found), noop)
    else send(file)
    return early
  }

  /** Keeps what `start` sent for a slot that may still wait when the navigation ends, until its `result` is there or `signal` ends it. */
  function keep(early: EarlyReads | undefined, signal: AbortSignal, result: Promise<unknown>): void {
    if (!early) return
    early.waiting++
    const done = () => {
      if (!--early.waiting && early.ended) early.controller.abort()
    }
    result.then(done, done)
    signal.addEventListener("abort", () => early.controller.abort(), { once: true })
  }

  /**
   * What `start` sent, unless code that may change who asks was registered since: then it is let go and sent after that code. Asked by
   * each part as it opens, as a slot may open long after the page shows; a part that took its run before holds it on its own.
   */
  function sentBefore(early: EarlyReads | undefined): EarlyRuns | undefined {
    if (!early) return undefined
    early.closed = true
    if (!early.changed()) return early.runs
    reads.disown(early.runs)
    early.runs.clear()
    early.controller.abort()
    return undefined
  }

  return {
    /** The values of the document are kept as those of a navigation, before the first one changes the page; `undefined` once they are, and when there are none. */
    seeded,
    start,
    keep,
    /** Whether the browser runs reads of `chain`. */
    needs: (chain: LazyRoute[]): boolean => chain.some((record) => runsInBrowser(record.reads)),
    open({
      chain,
      modules,
      layout,
      route,
      path,
      url,
      shown,
      signal,
      file,
      covered = false,
      reuse,
      historyKey,
      times,
      early,
    }: PageReadsRequest) {
      return reads.open({
        chain,
        layout,
        layouts,
        place: { params: route.params, search: route.search, path },
        url,
        shown,
        signal,
        file,
        covered,
        early: sentBefore(early),
        ...(reuse
          ? {
              reuse: {
                screen: !state.errorPageRendered,
                historyKey,
                ...times,
                modules,
                ask: (page: PageModule, same: boolean) =>
                  askPage(page, {
                    currentUrl: new URL(state.rendered, base),
                    nextUrl: url,
                    defaultShouldRefresh: !same,
                  }),
              },
            }
          : {}),
      })
    },
    /** `groups` are on screen with the page `payload` shows. */
    show(groups: PageReads[], shown: Payload, meta: ResolvedRoute["meta"]): void {
      reads.show(groups, shown.reads, state.screenKey, cacheTimes(meta).gcTime)
    },
    readRounds,
    gaveStatus: reads.gaveStatus,
    drop: reads.drop,
  }
}
