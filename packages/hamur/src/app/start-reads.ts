import type { ResolvedRoute } from "../adapter/types.ts"
import { ownReads, searchAt } from "./built-reads.ts"
import { cacheDrops, isPrerenderedData, type DataResult, type ReadValues } from "./data.ts"
import { earlyTargets, layoutBefore, type EarlyPage } from "./early-reads.ts"
import { deferredEntries } from "../shared/deferred.ts"
import { createPageReads, leavesPage, readRounds, type EarlyRuns, type ReadsRequest } from "./reads.ts"
import { readPlace } from "./read-place.ts"
import { loadModules, slotInput, type LayoutSetting, type SlotPage, type TableMatch } from "./routes.ts"

type Place = Pick<ResolvedRoute, "params" | "search">

type Reading = ReturnType<typeof createPageReads>

/** What a function of `app/` gets beside its signal. */
type RuntimeConfig = NonNullable<Parameters<typeof createPageReads>[0]["runtimeConfig"]>

/** The reads of the first page that were sent beside its chunks. */
export interface EarlyStart {
  reading: Reading
  runs: EarlyRuns
  loadedAt: number
}

/** Sends the reads of the first page that no code of the app or the page comes before; `undefined` when each waits for some. */
export function startEarly({
  rule,
  layoutOf,
  routes,
  baseURL,
  origin,
  runtimeConfig,
  signal,
  ...page
}: Omit<EarlyPage, "layout"> & {
  rule: LayoutSetting | undefined
  layoutOf(meta: { layout?: LayoutSetting }): string | undefined
  routes: Parameters<typeof createPageReads>[0]["routes"]
  baseURL: string
  origin: string
  runtimeConfig: RuntimeConfig
  /** Ends the start, and with it the runs no page took. */
  signal: AbortSignal
}): EarlyStart | undefined {
  if (signal.aborted || isPrerenderedData()) return undefined
  const set = layoutBefore(page.match.chain, rule)
  const layout = set === null ? undefined : layoutOf(set === undefined ? {} : { layout: set })
  const targets = earlyTargets({ ...page, layout })
  if (!targets.length) return undefined
  const reading = createPageReads({ routes, baseURL, origin, runtimeConfig })
  const runs: EarlyRuns = new Map()
  const loadedAt = Date.now()
  reading.early(targets, runs, signal)
  return { reading, runs, loadedAt }
}

/** What sent the lazy reads of a first page, by the promises the page shows. */
const starts = new WeakMap<Promise<unknown>, Reading>()

/** The reads of a first page the browser rendered whose lazy ones `values` has: what asks for the next page goes on with them, so it can end those that are still on their way. */
export function startedReads(values: unknown): Reading | undefined {
  for (const { promise } of deferredEntries((values ?? {}) as Record<string, unknown>)) {
    const reading = starts.get(promise)
    if (reading) return reading
  }
  return undefined
}

/** The page the browser renders by itself, with what loads it. */
export interface StartReads
  extends Pick<ReadsRequest, "chain" | "layout" | "layouts" | "url" | "shown" | "signal">, Place {
  routes: Parameters<typeof createPageReads>[0]["routes"]
  baseURL: string
  runtimeConfig: RuntimeConfig
  /** The page of `url`, whose `chain` ends above a failed route. */
  match: TableMatch
  lost: boolean
  slots: SlotPage[]
  /** The page's payload file, asked for on a static build. */
  payloadFile(): Promise<DataResult>
  slotInput(slot: SlotPage): Promise<Place>
  early: EarlyStart | undefined
  /** Code that may change who asks came after `early`: its reads are sent again. */
  changed: boolean
}

/** Runs the reads of the first page and its slots; `drops` is `cacheDrops()` of when they were asked for, unset when a drop came since. */
export async function startReads(page: StartReads): Promise<{
  result: DataResult
  slots: Array<{ slot: SlotPage; result: DataResult }>
  loadedAt: number
  drops: number | undefined
}> {
  const { chain, layout, layouts, url, shown, signal, routes, baseURL, match, lost, early, changed } = page
  const { runtimeConfig } = page
  if (changed) early?.reading.disown(early.runs, true)
  const sent = changed ? undefined : early
  const reading = early?.reading ?? createPageReads({ routes, baseURL, origin: url.href, runtimeConfig })
  const file = isPrerenderedData()
    ? await ownReads(await page.payloadFile(), {
        url,
        query: "",
        match,
        layout,
        layouts,
        modulesOf: loadModules,
      })
    : undefined
  const open = (part: Pick<ReadsRequest, "chain" | "layout">, at: TableMatch, place: Place) =>
    reading.open({
      ...part,
      layouts,
      place: { ...readPlace(at, place), path: at.path, lost },
      url,
      shown,
      signal,
      file,
      early: sent?.runs,
    })
  const loadedAt = sent?.loadedAt ?? Date.now()
  const slotParts = Promise.all(
    page.slots.map(async (slot) => ({
      slot,
      reads: open({ chain: slot.match.chain }, slot.match, await page.slotInput(slot)),
    })),
  )
  slotParts.catch(() => {})
  const reads = open({ chain, layout }, match, page)
  const answer = file?.type === "data" ? file : undefined
  const parts = await slotParts
  const rounds = readRounds(() => reads?.outdated() || parts.some((part) => part.reads?.outdated()))
  let result: DataResult
  let slots: Array<{ slot: SlotPage; result: DataResult }> = []
  let drops: number
  do {
    drops = cacheDrops()
    result = reads ? await reads.join(answer) : (answer ?? { type: "data" })
    if (leavesPage(result)) break
    slots = await Promise.all(
      parts.map(async (part) => ({ slot: part.slot, result: (await part.reads?.join()) ?? { type: "data" } })),
    )
    if (result.type === "data" && slots.some((slot) => leavesPage(slot.result))) break
  } while (rounds.again())
  for (const shown of [result, ...slots.map((slot) => slot.result)])
    if (shown.type === "data" || shown.type === "error")
      for (const { promise } of deferredEntries((shown.reads ?? {}) as Record<string, unknown>))
        starts.set(promise, reading)
  return { result, slots, loadedAt, drops: drops === cacheDrops() ? drops : undefined }
}

/** A prerendered page whose document lacks reads: `reads` are the values it has, and `levels` those with one missing. */
export interface UnreadReads extends Pick<
  StartReads,
  | "chain"
  | "layout"
  | "layouts"
  | "url"
  | "shown"
  | "signal"
  | "params"
  | "search"
  | "routes"
  | "baseURL"
  | "runtimeConfig"
  | "match"
  | "slots"
> {
  reads: ReadValues
  levels: ReadonlySet<string>
}

/** Asks for the reads a prerendered document lacks, with the input the build gave them: that of the URL without its query. */
export async function readUnread({
  reads,
  levels,
  layouts,
  url,
  shown,
  signal,
  routes,
  baseURL,
  runtimeConfig,
  ...page
}: UnreadReads): Promise<{ result: DataResult; slots: Array<{ slot: SlotPage; result: DataResult }> }> {
  const reading = createPageReads({ routes, baseURL, origin: url.href, runtimeConfig })
  const file: DataResult = { type: "data", reads }
  const built = new URL(url)
  built.search = ""
  const open = (part: Pick<ReadsRequest, "chain" | "layout">, at: TableMatch, place: Place) =>
    reading.open({
      ...part,
      layouts,
      place: { ...readPlace(at, place), path: at.path },
      url,
      shown,
      signal,
      file,
      covers: (level) => levels.has(level),
    })
  const pagePlace = async (): Promise<Place> =>
    url.search ? { params: page.params, search: await searchAt(url, "", page.match, loadModules) } : page
  const lacking = page.slots.filter(({ match }) => match.chain.some(({ name }) => levels.has(name)))
  const [main, ...beside] = await Promise.all([
    pagePlace().then((place) => open({ chain: page.chain, layout: page.layout }, page.match, place)),
    ...lacking.map(async ({ match }) => open({ chain: match.chain }, match, await slotInput(built, match))),
  ])
  const rounds = readRounds(() => [main, ...beside].some((part) => part?.outdated()))
  let result: DataResult
  let slots: Array<{ slot: SlotPage; result: DataResult }>
  do {
    const [own, ...others] = await Promise.all(
      [main, ...beside].map(async (part): Promise<DataResult> => (await part?.join()) ?? { type: "data" }),
    )
    result = own!
    slots = lacking.map((slot, at) => ({ slot, result: others[at]! }))
  } while (rounds.again(result))
  return { result, slots }
}
