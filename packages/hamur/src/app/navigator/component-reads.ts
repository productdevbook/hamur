import { settledOf } from "../../shared/deferred.ts"
import { hasSource, missingParam, readInput, type ReadRecord } from "../../shared/page-reads.ts"
import { asyncDataKey, type PageValue, type PageValues } from "../async-data.ts"
import { isPrerenderedData } from "../data.ts"
import { decided } from "../deciding.ts"
import { readPlace } from "../read-place.ts"
import type { NavigatorHost } from "./host.ts"
import type { NavigatorReads, NavigatorReadsContext } from "./reads.ts"

/** What the call of a component gave for the key of a read on screen. */
export interface GivenRead {
  key: string
  data: unknown
  sent: number
  /** Whether nothing since the call may have changed whose value it is. */
  fits(): boolean
}

export interface PageValuesContext
  extends
    Pick<NavigatorHost, "state" | "now" | "layouts" | "slotLoads" | "loadReads">,
    Pick<NavigatorReadsContext, "payload" | "hydrated" | "initial" | "layoutOf" | "startedAt"> {
  /** The reads of the navigator when their code is there and something asked for them. */
  made(): NavigatorReads | undefined
  /** A refresh named a function before the reads were there. */
  named(): boolean
  /** The read on screen shows the value too. */
  give(given: GivenRead): void
}

/** When the values of the first page were asked for, on the clock `now`: before the navigator started, also where the clock of the server is ahead. */
export const servedAt = ({
  payload: { loadedAt },
  now,
  startedAt,
}: Pick<PageValuesContext, "payload" | "now" | "startedAt">): number =>
  typeof loadedAt === "number" ? Math.min(startedAt, now() - (Date.now() - loadedAt)) : Number.NEGATIVE_INFINITY

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

/**
 * The reads of the page on screen for the entries of its components. Until the navigator has the values of the first page, those its
 * payload holds under the key are taken from there, so a page that never navigates loads no more code for them.
 */
export function createPageValues(context: PageValuesContext): PageValues {
  const { state, now, layouts, layoutOf, slotLoads, payload, hydrated, initial, loadReads, made } = context
  /** The keys a component's own call failed for since. */
  const failed = new Set<string>()

  const ready = (): NavigatorReads | undefined => {
    const reads = made()
    return reads?.ready() ? reads : undefined
  }

  async function seeded(): Promise<NavigatorReads | undefined> {
    const reads = await loadReads()
    await reads?.seeded()
    return reads
  }

  const calls = ({ h }: ReadRecord, key: string): boolean => h !== undefined && key.startsWith(`$fn:${h}:`)

  /** The values the first page has under `key`, also one still on its way. */
  function valuesAt(key: string): unknown[] {
    if (!initial || !isRecord(payload.reads)) return []
    const { match, chain, url } = initial
    const place = readPlace(match, chain.route)
    const layout = layoutOf(chain.route)
    // The build made the values of a prerendered document without the query of the URL.
    const built = hydrated && url.search !== "" && (payload.prerendered === true || isPrerenderedData())
    const levels = [
      ...(layout === undefined ? [] : [[`layout:${layout}`, layouts[layout]?.reads] as const]),
      ...match.chain.map(({ name, reads }) => [name, reads] as const),
    ]
    return levels.flatMap(([level, records]) => {
      const values = (payload.reads as Record<string, unknown>)[level]
      return Object.entries(records ?? {}).flatMap(([name, record]) =>
        calls(record, key) &&
        isRecord(values) &&
        Object.hasOwn(values, name) &&
        !(built && hasSource(record.i, "~s")) &&
        missingParam(record.i, place.params) === undefined &&
        asyncDataKey({ id: record.h! }, readInput(record.i, place)) === key
          ? [values[name]]
          : [],
      )
    })
  }

  /** Whether a slot page of the first page calls the handler of `key`: only its code tells with what. */
  const inSlot = (key: string): boolean =>
    initial !== undefined &&
    payload.reads !== undefined &&
    slotLoads(initial.match, undefined, true).some((slot) =>
      slot.match.chain.some(({ reads }) => Object.values(reads ?? {}).some((record) => calls(record, key))),
    )

  function takeFirst(key: string): PageValue | undefined {
    if (state.drops > 0 || context.named() || failed.has(key)) return undefined
    const sent = servedAt(context)
    const values = valuesAt(key)
    for (const value of values) {
      if (!(value instanceof Promise)) return { sent, data: value }
      const settled = settledOf(value)
      if (settled?.status === "fulfilled") return { sent, data: settled.value }
    }
    if (!values.some((value) => !settledOf(value as Promise<unknown>)) && !inSlot(key)) return undefined
    return {
      sent,
      async join(signal) {
        const reads = await seeded()
        const value = signal.aborted ? undefined : reads?.take(key)
        return value?.join ? value.join(signal) : value
      },
    }
  }

  return {
    take(key) {
      if (state.errorPageRendered || state.resumePending) return undefined
      const reads = ready()
      return reads ? reads.take(key) : takeFirst(key)
    },
    asks(key) {
      if (state.errorPageRendered || state.resumePending) return undefined
      const reads = ready()
      if (!(reads ? reads.has(key) : valuesAt(key).length > 0 || inSlot(key))) return undefined
      const { drops } = state
      const order = decided()
      const sent = now()
      const fits = () => state.drops === drops && decided() === order
      return {
        gave: (data) => (fits() ? context.give({ key, data, sent, fits }) : undefined),
        failed(error) {
          if (!fits()) return
          failed.add(key)
          void seeded()
            .then((reads) => reads?.failed(key, sent, error))
            .catch(() => {})
            .finally(() => failed.delete(key))
        },
      }
    },
  }
}
