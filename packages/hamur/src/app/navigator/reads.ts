import type { Payload, ResolvedRoute } from "../../adapter/types.ts"
import { runsInBrowser } from "../../shared/page-reads.ts"
import { isPrerenderedData, type DataResult } from "../data.ts"
import { createPageReads, readRounds, type PageReads } from "../reads.ts"
import type { LazyRoute, PageModule, TableMatch } from "../routes.ts"
import type { HookChain } from "./index.ts"
import type { NavigatorHost } from "./host.ts"

export { redirectHold, statusNote } from "../reads.ts"
export { startReads } from "../start-reads.ts"

/** What the reads of the navigator take of its closure. */
export type NavigatorReadsContext = Pick<
  NavigatorHost,
  "named" | "baseURL" | "base" | "now" | "layouts" | "askPage" | "cacheTimes" | "slotLoads" | "slotInput" | "state"
> & {
  readonly payload: Payload
  readonly hydrated: boolean
  /** The page the server rendered; `undefined` for an error page or a boundary. */
  readonly initial: { match: TableMatch; chain: HookChain; url: URL } | undefined
  layoutOf(route: ResolvedRoute): string | undefined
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
}

export type NavigatorReads = ReturnType<typeof createNavigatorReads>

export function createNavigatorReads(context: NavigatorReadsContext) {
  const { named, baseURL, base, now, layouts, askPage, cacheTimes, slotLoads, slotInput, layoutOf, payload, state } =
    context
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

  return {
    /** The values of the document are kept as those of a navigation, before the first one changes the page; `undefined` once they are, and when there are none. */
    seeded(): Promise<void> | undefined {
      if (asked) return taking
      asked = true
      if (!context.initial || !payload.reads || state.drops) return undefined
      return (taking = takeServed().finally(() => (taking = undefined)))
    },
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
