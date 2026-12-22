import { createError } from "../../app/error.ts"
import type { LoaderOutcome } from "../../app/loader.ts"
import { isRedirect, isRewrite, type HamurRedirect, type HamurRewrite } from "../../app/redirect.ts"
import type { LazyRoute, LayoutMap } from "../../app/routes.ts"
import { endRun, startRun, withinPageRead } from "../../server/context.ts"
import type { HamurEvent } from "../../server/event.ts"
import { guardReadHeaders } from "../../server/read-headers.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E3084 } from "../../shared/diagnostics/client/HAMUR_E3084.ts"
import { missingParam, readInput, type ReadPlace, type ReadRecord } from "../../shared/page-reads.ts"
import { slashPath } from "../../shared/slash-path.ts"
import { stringify } from "../../shared/serialize.ts"
import { guardLazyRead, guardStatic, type LoadersContext } from "./loaders.ts"

/** A page or a layout whose reads the server runs. */
export interface ReadOwner {
  /** The key of its values in `payload.reads`. */
  name: string
  /** The page file from `app/` on, or the layout, for messages. */
  file: string
  reads: Readonly<Record<string, ReadRecord>>
  readHandlers: Readonly<Record<string, () => Promise<unknown>>>
  /** The name of the layout, when it is one. */
  layout?: string
}

/** What the reads of one owner came to: its values by name, or the first of them that ends the page. */
export type ReadOutcome =
  | { name: string; type: "reads"; data: Record<string, unknown> }
  | { name: string; type: "error"; error: unknown }
  | { name: string; type: "redirect"; redirect: HamurRedirect }
  | { name: string; type: "rewrite"; rewrite: HamurRewrite }

/** The runs of one request by handler and input, so equal reads of a page, its layout and its slots are one. */
export type ReadRuns = Map<string, Promise<unknown>>

type InProcess = (input: unknown, init: { event: HamurEvent }) => Promise<unknown>

function pageFileOf(route: LazyRoute): string {
  if (route.file === undefined) return route.name
  const path = slashPath(route.file)
  return path.slice(path.lastIndexOf("/app/") + 1)
}

/** The layout, then the chain outermost first: each with a read that calls a handler. */
export function readOwners(chain: LazyRoute[], layout: string | undefined, layouts: LayoutMap): ReadOwner[] {
  const found: ReadOwner[] = []
  const shown = layout === undefined ? undefined : layouts[layout]
  if (shown?.reads && shown.readHandlers)
    found.push({
      name: `layout:${layout}`,
      file: `layout ${JSON.stringify(layout)}`,
      reads: shown.reads,
      readHandlers: shown.readHandlers,
      layout: layout!,
    })
  for (const route of chain)
    if (route.reads && route.readHandlers)
      found.push({ name: route.name, file: pageFileOf(route), reads: route.reads, readHandlers: route.readHandlers })
  return found.filter(({ readHandlers }) => Object.keys(readHandlers).length > 0)
}

/** The owners with the reads `picks` names alone; one left with none gives an empty outcome. */
export const pickReads = (
  owners: ReadOwner[],
  picks: (owner: ReadOwner, name: string, record: ReadRecord) => boolean,
): ReadOwner[] =>
  owners.map((owner) => ({
    ...owner,
    readHandlers: Object.fromEntries(
      Object.entries(owner.readHandlers).filter(([name]) => picks(owner, name, owner.reads[name]!)),
    ),
  }))

/**
 * Runs the reads of `owners` at once, each as a call of its handler in process on the request's event, so its middleware, its
 * `input` schema and its `authorize` run as in any other call. It waits for all but the lazy ones, whatever each answers.
 * What a read writes on the event goes through `guardReadHeaders`. `lost` is a URL no page matches.
 */
export async function readsOf(
  context: LoadersContext,
  event: HamurEvent,
  owners: ReadOwner[],
  place: ReadPlace & { path: string; lost?: boolean },
  runs: ReadRuns,
): Promise<ReadOutcome[]> {
  const run = (owner: ReadOwner, name: string, record: ReadRecord): Promise<unknown> => {
    const missing = owner.layout === undefined ? undefined : missingParam(record.i, place.params)
    if (missing !== undefined)
      throw place.lost
        ? createError({ status: 404 })
        : new DiagnosticError(HAMUR_E3084, {
            layout: JSON.stringify(owner.layout),
            param: JSON.stringify(missing),
            path: place.path,
          })
    const input = readInput(record.i, place)
    const key = `${record.h}\0${stringify(input, "input")}`
    let pending = runs.get(key)
    if (!pending) {
      pending = owner.readHandlers[name]!().then((handler) => (handler as InProcess)(input, { event }))
      runs.set(key, pending)
    }
    return pending
  }
  const calls = owners.flatMap((owner) =>
    Object.entries(owner.reads).flatMap(([name, record]) =>
      Object.hasOwn(owner.readHandlers, name)
        ? [{ owner, name, record, value: Promise.resolve<unknown>(undefined) }]
        : [],
    ),
  )
  const release = guardStatic(context, event, () => owners.map(({ file }) => file))
  guardReadHeaders(event)
  const reading = startRun(event, true)
  try {
    for (const call of calls) {
      if (call.record.lazy) continue
      call.value = withinPageRead(reading, false, async () => run(call.owner, call.name, call.record))
      call.value.catch(() => {})
    }
    for (const call of calls) {
      if (!call.record.lazy) continue
      const done = guardLazyRead(context, event, () => call.owner.file)
      call.value = withinPageRead(reading, true, async () => run(call.owner, call.name, call.record))
      call.value.then(done, done)
    }
    void Promise.allSettled(calls.map(({ value }) => value)).then(() => endRun(reading))
    await Promise.allSettled(calls.flatMap(({ record, value }) => (record.lazy ? [] : [value])))
  } finally {
    release()
  }
  return Promise.all(
    owners.map(async (owner): Promise<ReadOutcome> => {
      const { name } = owner
      const data: Record<string, unknown> = {}
      for (const call of calls) {
        if (call.owner !== owner) continue
        let value: unknown = call.value
        if (!call.record.lazy) {
          try {
            value = await call.value
          } catch (error) {
            if (!isRedirect(error) && !isRewrite(error)) return { name, type: "error", error }
            value = error
          }
          if (isRedirect(value)) return { name, type: "redirect", redirect: value }
          if (isRewrite(value)) return { name, type: "rewrite", rewrite: value }
        }
        data[call.name] = value
      }
      return { name, type: "reads", data }
    }),
  )
}

/** Outcomes of one chain level by level, the load of a level before its reads; the data of a load whose level a read ends is dropped. */
export function byLevel(
  names: string[],
  loads: LoaderOutcome[],
  reads: ReadOutcome[],
): Array<LoaderOutcome | ReadOutcome> {
  if (!reads.length) return loads
  return names.flatMap((name) => {
    const load = loads.find((outcome) => outcome.name === name)
    const read = reads.find((outcome) => outcome.name === name)
    if (!read || !load) return read ? [read] : load ? [load] : []
    return load.type === "data" && read.type !== "reads" ? [read] : [load, read]
  })
}
