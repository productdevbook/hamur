import { cacheDrops, isPrerenderedData, type DataResult } from "./data.ts"
import { earlyTargets, layoutBefore, type EarlyPage } from "./early-reads.ts"
import { createPageReads, leavesPage, readRounds, type EarlyRuns, type ReadsRequest } from "./reads.ts"
import type { LayoutSetting, SlotLoad } from "./routes.ts"

const NONE: DataResult = { type: "data", data: {} }

type Place = Pick<ReadsRequest["place"], "params" | "search">

type Reading = ReturnType<typeof createPageReads>

/** The reads of the first page that were sent beside its chunks. */
export interface EarlyStart {
  reading: Reading
  runs: EarlyRuns
  loadedAt: number
  end(): void
}

/** Sends the reads of the first page that no code of the app or the page comes before; `undefined` when each waits for some. */
export function startEarly({
  rule,
  layoutOf,
  routes,
  baseURL,
  origin,
  ...page
}: Omit<EarlyPage, "layout"> & {
  rule: LayoutSetting | undefined
  layoutOf(meta: { layout?: LayoutSetting }): string | undefined
  routes: Parameters<typeof createPageReads>[0]["routes"]
  baseURL: string
  origin: string
}): EarlyStart | undefined {
  if (isPrerenderedData()) return undefined
  const set = layoutBefore(page.match.chain, rule)
  const layout = set === null ? undefined : layoutOf(set === undefined ? {} : { layout: set })
  const targets = earlyTargets({ ...page, layout })
  if (!targets.length) return undefined
  const reading = createPageReads({ routes, baseURL, origin })
  const runs: EarlyRuns = new Map()
  const controller = new AbortController()
  const loadedAt = Date.now()
  reading.early(targets, runs, controller.signal)
  return { reading, runs, loadedAt, end: () => controller.abort() }
}

/** The page the browser renders by itself, with what loads it. */
export interface StartReads
  extends Pick<ReadsRequest, "chain" | "layout" | "layouts" | "url" | "shown" | "signal">, Place {
  routes: Parameters<typeof createPageReads>[0]["routes"]
  baseURL: string
  path: string
  lost: boolean
  slots: SlotLoad[]
  /** What the load files give; `undefined` for a page without any. */
  loading: Promise<DataResult> | undefined
  /** The page's payload file, asked for when no load file reads it. */
  payloadFile(): Promise<DataResult>
  loadSlots(): Promise<Array<{ slot: SlotLoad; result: DataResult }>>
  slotInput(slot: SlotLoad): Promise<Place>
  early: EarlyStart | undefined
}

/** Runs the load files and the reads of the first page and its slots; `drops` is `cacheDrops()` of when they were asked for, unset when a drop came since. */
export async function startReads(page: StartReads): Promise<{
  result: DataResult
  slots: Array<{ slot: SlotLoad; result: DataResult }>
  loadedAt: number
  drops: number | undefined
}> {
  const { chain, layout, layouts, url, shown, signal, routes, baseURL, lost, loading, early } = page
  const reading = early?.reading ?? createPageReads({ routes, baseURL, origin: url.href })
  const file = isPrerenderedData() ? await (loading ?? page.payloadFile()) : undefined
  const open = (part: Pick<ReadsRequest, "chain" | "layout">, path: string, { params, search }: Place) =>
    reading.open({
      ...part,
      layouts,
      place: { params, search, path, lost },
      url,
      shown,
      signal,
      file,
      early: early?.runs,
    })
  const slotLoading = page.loadSlots()
  slotLoading.catch(() => {})
  const loadedAt = early?.loadedAt ?? Date.now()
  const slotParts = Promise.all(
    page.slots.map(async (slot) => {
      const reads = open({ chain: slot.match.chain }, slot.match.path, await page.slotInput(slot))
      const loaded = (await slotLoading).find(
        (entry) => entry.slot.owner === slot.owner && entry.slot.name === slot.name,
      )
      return { slot, reads, loaded: loaded?.result ?? NONE }
    }),
  )
  slotParts.catch(() => {})
  const reads = open({ chain, layout }, page.path, page)
  const loaded = file?.type === "data" ? file : ((await loading) ?? NONE)
  const parts = await slotParts
  const rounds = readRounds(() => reads?.outdated() || parts.some((part) => part.reads?.outdated()))
  let result: DataResult
  let slots: Array<{ slot: SlotLoad; result: DataResult }> = []
  let drops: number
  do {
    drops = cacheDrops()
    result = reads ? await reads.join(loaded) : loaded
    if (leavesPage(result)) break
    slots = await Promise.all(
      parts.map(async (part) => ({
        slot: part.slot,
        result: part.reads ? await part.reads.join(part.loaded) : part.loaded,
      })),
    )
    if (result.type === "data" && slots.some((slot) => leavesPage(slot.result))) break
  } while (rounds.again())
  early?.end()
  return { result, slots, loadedAt, drops: drops === cacheDrops() ? drops : undefined }
}
