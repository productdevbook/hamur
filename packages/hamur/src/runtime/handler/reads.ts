import { watchSlowRead } from "../../app/dev-warn.ts"
import { createError } from "../../app/error.ts"
import type { ReadContext, Reads } from "../../app/read.ts"
import { isRedirect, isRewrite, type HamurRedirect, type HamurRewrite } from "../../app/redirect.ts"
import type { LazyRoute, LayoutMap } from "../../app/routes.ts"
import { endRun, startRun, withinPageRead } from "../../server/context.ts"
import { eventInternals, type HamurEvent } from "../../server/event.ts"
import { guardReadHeaders } from "../../server/read-headers.ts"
import { addServerTiming } from "../../server/telemetry/server-timing.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E3084 } from "../../shared/diagnostics/client/HAMUR_E3084.ts"
import { missingParam, readInput, type ReadPlace, type ReadRecord } from "../../shared/page-reads.ts"
import { slashPath } from "../../shared/slash-path.ts"
import { stringify } from "../../shared/serialize.ts"
import type { Logger } from "../../log/logger.ts"
import type { RequestStore } from "../../server/context.ts"
import type { AsyncContext } from "../../server/telemetry/trace.ts"
import { guardLazyRead, guardStatic } from "./static-window.ts"
import type { tracedRead } from "./tracing.ts"

/** What running a page's reads takes of the handler; it keeps the static reads already warned of. */
export interface ReadsContext {
  dev: boolean
  readonly requestContext: AsyncContext<RequestStore> | undefined
  log: { hamur: Pick<Logger, "warn"> }
  warnedStatic: Set<string>
  /** Dev only: told of each read that ended. */
  devReads: ((run: ReadRun) => void) | undefined
  /** What a function of `app/` a page reads gets beside its input. */
  readContext: (event: HamurEvent) => ReadContext
  tracedRead: typeof tracedRead
}

/** A page or a layout whose reads the server runs. */
export interface ReadOwner {
  /** The key of its values in `payload.reads`. */
  name: string
  /** The page file from `app/` on, or the layout, for messages. */
  file: string
  reads: Readonly<Record<string, ReadRecord>>
  /** What each read calls, by its name. */
  calls: Readonly<Record<string, () => Promise<unknown>>>
  /** The name of the layout, when it is one. */
  layout?: string
}

/** What the reads of one owner came to: its values by name, or the first of them that ends the page. */
export type ReadOutcome =
  | { name: string; type: "reads"; data: Record<string, unknown> }
  | { name: string; type: "error"; error: unknown }
  | { name: string; type: "redirect"; redirect: HamurRedirect }
  | { name: string; type: "rewrite"; rewrite: HamurRewrite }

/** Dev only: one read that ended in a server render. */
export interface ReadRun {
  /** The key of its values in `payload.reads`. */
  level: string
  name: string
  /** Its input at the URL, after the schemas of the page. */
  input?: unknown
  /** `"hit"`: an equal call of the same request had its value. */
  cache: "hit" | "miss"
  ms: number
}

/** The runs of one request by what a read calls and its input, so equal reads of a page, its layout and its slots are one. */
export type ReadRuns = Map<string, Promise<unknown>>

type InProcess = ((input: unknown, init: { event: HamurEvent } | ReadContext) => unknown) & { label?: string }

function pageFileOf(route: LazyRoute): string {
  if (route.file === undefined) return route.name
  const path = slashPath(route.file)
  return path.slice(path.lastIndexOf("/app/") + 1)
}

/** What each of `reads` calls: the handler the table gives, or a function of `app/` from `module`, which declares it. */
const callsOf = (
  reads: ReadOwner["reads"],
  handlers: ReadOwner["calls"] | undefined,
  module: () => Promise<unknown>,
): ReadOwner["calls"] => {
  const calls: Record<string, () => Promise<unknown>> = Object.create(null)
  for (const [name, { h }] of Object.entries(reads)) {
    const call = h === undefined ? async () => ((await module()) as { reads: Reads }).reads[name]!.fn : handlers?.[name]
    if (call) calls[name] = call
  }
  return calls
}

/** The layout, then the chain outermost first: each with reads. */
export function readOwners(chain: LazyRoute[], layout: string | undefined, layouts: LayoutMap): ReadOwner[] {
  const found: ReadOwner[] = []
  const shown = layout === undefined ? undefined : layouts[layout]
  if (shown?.reads)
    found.push({
      name: `layout:${layout}`,
      file: `layout ${JSON.stringify(layout)}`,
      reads: shown.reads,
      calls: callsOf(shown.reads, shown.readHandlers, shown),
      layout: layout!,
    })
  for (const route of chain)
    if (route.reads)
      found.push({
        name: route.name,
        file: pageFileOf(route),
        reads: route.reads,
        calls: callsOf(route.reads, route.readHandlers, route.component),
      })
  return found.filter(({ calls }) => Object.keys(calls).length > 0)
}

/** The owners with the reads `picks` names alone; one left with none gives an empty outcome. */
export const pickReads = (
  owners: ReadOwner[],
  picks: (owner: ReadOwner, name: string, record: ReadRecord) => boolean,
): ReadOwner[] =>
  owners.map((owner) => ({
    ...owner,
    calls: Object.fromEntries(Object.entries(owner.calls).filter(([name]) => picks(owner, name, owner.reads[name]!))),
  }))

/** The names of the reads of `owners` a page waits for. */
const holdingNames = (owners: ReadOwner[]): string[] =>
  owners.flatMap(({ calls, reads }) => Object.keys(calls).filter((name) => !reads[name]!.lazy))

/** With `server.serverTiming`: how long one document waits for its reads, those of its slots too. */
export function createReadClock() {
  let start: number | undefined
  let end = 0
  return {
    async wait<T>(owners: ReadOwner[], work: () => Promise<T>): Promise<T> {
      if (!holdingNames(owners).length) return work()
      start ??= performance.now()
      try {
        return await work()
      } finally {
        end = performance.now()
      }
    },
    /** The `read` entry, once each `wait` ended; none for a document that waited for no read. */
    add(event: HamurEvent, owners: ReadOwner[]): void {
      if (start !== undefined) addServerTiming(event, "read", end - start, holdingNames(owners).join(","))
    },
  }
}

/** Dev only: starts the clock of a read, and reports it once its run ended. */
function watchRead(report: (run: ReadRun) => void, level: string, name: string, input: unknown) {
  const start = performance.now()
  return (cache: ReadRun["cache"], run: Promise<unknown>): void => {
    const ended = () =>
      report({ level, name, ...(input === undefined ? {} : { input }), cache, ms: performance.now() - start })
    run.then(ended, ended)
  }
}

/**
 * Runs the reads of `owners` at once, each as a call of its handler in process on the request's event, so its middleware, its
 * `input` schema and its `authorize` run as in any other call, or of its function of `app/` with `readContext`. It waits for all but the lazy ones, whatever each answers.
 * What a read writes on the event goes through `guardReadHeaders`. `lost` is a URL no page matches.
 */
export async function readsOf(
  context: ReadsContext,
  event: HamurEvent,
  owners: ReadOwner[],
  place: ReadPlace & { path: string; lost?: boolean },
  runs: ReadRuns,
): Promise<ReadOutcome[]> {
  const internals = eventInternals(event)
  const run = (owner: ReadOwner, name: string, record: ReadRecord): Promise<unknown> => {
    const given = internals.givenRead?.(owner.name, name)
    if (given) return Promise.resolve(given.value)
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
    const called = stringify(input, "input")
    const key = `${record.h ?? `${owner.file}#${name}`}\0${called}`
    let pending = runs.get(key)
    const watch = context.devReads && watchRead(context.devReads, owner.name, name, input)
    const memoized = () => record.h !== undefined && internals.memo?.get(record.h)?.has(called) === true
    const cache = pending || memoized() ? "hit" : "miss"
    if (!pending) {
      const init = record.h === undefined ? context.readContext(event) : { event }
      pending = watchSlowRead(name, owner.name, place.path, () =>
        owner.calls[name]!().then((fn) => {
          const call = () => (fn as InProcess)(input, init)
          if (memoized()) return call()
          return context.tracedRead(event, { name, owner: owner.name, handler: (fn as InProcess).label }, call)
        }),
      )
      runs.set(key, pending)
    }
    watch?.(cache, pending)
    return pending
  }
  const calls: { owner: ReadOwner; name: string; record: ReadRecord; value?: Promise<unknown> }[] = []
  for (const owner of owners)
    for (const [name, record] of Object.entries(owner.reads))
      if (Object.hasOwn(owner.calls, name)) calls.push({ owner, name, record })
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
    const finished = Promise.allSettled(calls.map(({ value }) => value))
    void finished.then(() => endRun(reading))
    // Without lazy reads the page and the read guard wait for the same set of calls.
    await (calls.some(({ record }) => record.lazy)
      ? Promise.allSettled(calls.filter(({ record }) => !record.lazy).map(({ value }) => value))
      : finished)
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
