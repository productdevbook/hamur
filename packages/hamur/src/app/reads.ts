import { asyncDataKey, type PageValue, type ReadFunction } from "./async-data.ts"
import { loadChunk } from "./chunk.ts"
import { cacheDrops, isPrerenderedData, type DataResult } from "./data.ts"
import { decided } from "./deciding.ts"
import { devReadTime, setDevReads, timeDevRead } from "./dev-reads.ts"
import { watchSlowRead } from "./dev-warn.ts"
import { createError } from "./error.ts"
import { createLoaderCache, type LoaderCacheEntry } from "./loader-cache.ts"
import { pastCache } from "./function-page.ts"
import type { ReadContext, Reads } from "./read.ts"
import {
  assertSameOrigin,
  isRedirect,
  isRewrite,
  onPage,
  redirectFlags,
  resolveRedirect,
  rewriteAppPath,
} from "./redirect.ts"
import type { LayoutMap, LazyRoute, PageModule } from "./routes.ts"
import { serverFunctionStub } from "./server-function-call.ts"
import { timedRead } from "./timing.ts"
import { markSettled, settledOf, type Settled } from "../shared/deferred.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3084 } from "../shared/diagnostics/client/HAMUR_E3084.ts"
import { functionInputHash } from "../shared/function-hash.ts"
import { functionURL } from "../shared/function-url.ts"
import { missingParam, readInput, runsInBrowser, type ReadPlace, type ReadRecord } from "../shared/page-reads.ts"
import { takePending } from "../shared/serialize.ts"

type Values = Record<string, Record<string, unknown>>

/** How many times a drop of the client data may send the reads of one page again. */
const MAX_RESENDS = 5

/** The `drops` of a value no page takes any more. */
const OLD = -1

/** Whether `result` leaves the page, which then shows nothing a drop could make old. */
export const leavesPage = (
  result: DataResult,
): result is Extract<DataResult, { type: "redirect" | "rewrite" | "reload" }> =>
  result.type !== "data" && result.type !== "error"

/**
 * Bounds the loops that read a page again while `outdated` says a drop made its values old: `again` is true `MAX_RESENDS`
 * times at most, and never for a `result` that leaves the page; `due` tells whether it would be.
 */
export function readRounds(outdated: () => boolean | undefined): {
  due(): boolean
  again(result?: DataResult): boolean
} {
  let left = MAX_RESENDS
  const due = () => left > 0 && outdated() === true
  return { due, again: (result) => !(result && leavesPage(result)) && due() && left-- > 0 }
}

/** The value of a read, on screen or in the cache. */
interface Held {
  key: string
  data: unknown
  /** The status its answer carried, when not 200. */
  status?: number
  /** When its request was sent, and the drops of the cache before that. */
  sent: number
  drops: number
  /** The build's value, from a payload file or a prerendered document, which no request of this page gave. */
  file?: true
  /** Older than the page accepts: it is read again once it shows. */
  old?: true
  entry?: LoaderCacheEntry
  /** What a lazy read shows of it; `data` is there once it ended with a value. */
  later?: Later
}

/**
 * The deferred value of a lazy read: its promise stays the same through what a drop sends again. `handOver` says what settles it
 * once nobody reads it.
 */
interface Later {
  promise: Promise<unknown>
  ended?: "given" | "failed"
  /** The pages that asked for it and the screen; the last one that lets go ends its request. */
  readers: number
  end(reason: unknown): void
  settle(settled: Settled): void
  /** Its request, or that of the document; none when it was made settled. */
  run?: Run
  /** Where it was on screen: the components there may still hold its promise. */
  places: Place[]
  /** The value whose answer it gives instead of its own. */
  next?: Held
}

/** A lazy read on screen. */
export type LazyRead = Pick<Wanted, "level" | "name" | "key">

/** One call of a handler or of a function of `app/`, shared by the reads with its key; aborted when the last of them lets go. */
interface Run {
  key: string
  value: Promise<unknown>
  controller: AbortController
  readers: number
  sent: number
  drops: number
  /** `decided()` of when it was sent: once code that may change who asks started or ended, no other read joins it. */
  decided: number
  /** Its place among the runs. */
  order: number
  /** Sent past the browser's HTTP cache. */
  fresh?: true
  /** Sent by a prefetch: what is wrong with it is not shown, so a page that waits for it asks once more. */
  ahead?: true
  /** The server answered it, not a value that was primed. */
  answered?: true
  /** It gave no value: it failed, or it leaves the page. */
  ended?: "failed" | "left"
  /** It gave its value. */
  given?: true
  redirect?: string
  status?: number
  held?: Held
}

type Call = (input: unknown, init: { signal: AbortSignal; headers?: Record<string, string> } | ReadContext) => unknown

interface Wanted {
  level: string
  name: string
  key: string
  input: unknown
  /** The path of its page, for messages. */
  path: string
  module(): Promise<unknown>
  /** Calls the handler by its id, without the module. */
  call?: Call
  held?: Held
  /** `held` is of the page's own payload file, which no drop of the cache changes, or a component's call gave it. */
  built?: true
  /** Asked past the browser's HTTP cache, and never with a run that was not. */
  fresh?: true
  /** Of a prefetch. */
  ahead?: true
  /** Shows a deferred value, which holds no page. */
  lazy?: true
  run?: Run
  /** The prefetch's run still on its way, which reads the old value of `held` again; `release` lets it go. */
  renewal?: { run: Run; release: () => void }
  failure?: { error: unknown }
  /** Its page no longer reads the pending value itself: the screen does. */
  release?: () => void
}

/** A read on screen, with what sends it again; `instance` names the page it is on when that stays in memory once it is left. */
type Shown = Pick<Wanted, "level" | "name" | "key" | "input" | "path" | "module" | "lazy"> & {
  held: Held
  instance?: string
}

type Place = Pick<Shown, "level" | "name" | "instance">

interface Level {
  id: string
  /** What declares the reads, the same for every route of one page file. */
  from: string
  reads: Readonly<Record<string, ReadRecord>>
  layout?: string
  page?: PageModule
  module(): Promise<unknown>
}

/** Where the reads of a page, or of a slot page, run. */
export interface ReadsTarget {
  chain: LazyRoute[]
  /** The name of the layout around `chain`. */
  layout?: string | undefined
  layouts: LayoutMap
  /** The params and the search after the schemas, and the path for messages; `lost`: no page matches the URL. */
  place: ReadPlace & { path: string; lost?: boolean }
}

export interface ReadsRequest extends ReadsTarget {
  url: URL
  /** The URL the browser shows when `url` is a rewrite of it. */
  shown: URL
  signal: AbortSignal
  /** Ends what `renew` sends, and before that the run it will take; `signal` when not given. */
  renews?: AbortSignal | undefined
  /** The answer of the page's payload file, with the reads that are the page's own at `url` (`ownReads`). */
  file?: DataResult | undefined
  /** The page has a payload file, also when `file` was not asked for: the build's values on screen are its own. */
  covered?: boolean
  /** What `early` sent for the page. */
  early?: EarlyRuns | undefined
  /** For a prefetch, which shows nothing. */
  ahead?: true
  /** Every request goes past the browser's HTTP cache. */
  fresh?: boolean
  /** Whether the reads of a level are among those it opens; every level without it. */
  covers?(level: string): boolean
  /** What may be taken from the screen and the cache; without it every read is sent. */
  reuse?: {
    /** Whether the values on screen may be kept; not when an error page covers them. */
    screen: boolean
    /** The history entry a step back or forward goes to. */
    historyKey?: string | undefined
    staleTime: number
    /** An older value shows, and is read again after the commit. */
    background: boolean
    modules?: PageModule[]
    /** The page's `shouldRefresh`; `same`: nothing of its level would be sent. */
    ask?(page: PageModule, same: boolean): boolean | undefined
  }
}

/** The runs sent before the page's code was there, by key. */
export type EarlyRuns = Map<string, Run>

/** Where the reads of a page, or of a slot page, run, as the route table says it. */
export interface EarlyTarget extends ReadsTarget {
  /** Whether the page's code decides a value `input` takes from the URL. */
  waits(input: unknown): boolean
}

/** Which reads on screen are sent again, and with what. */
export interface RefreshRequest {
  chain: LazyRoute[]
  shown: URL
  signal: AbortSignal
  /** The answer of the page's payload file, whose values need no request. */
  file?: DataResult | undefined
  /** Whether the reads of a level belong to this group. */
  covers(level: string): boolean
  /** What a component's call gave for a key: the reads `runs` names take it and send nothing. */
  given?: Pick<Held, "data" | "sent"> | undefined
  /** This lazy read alone, or without it the reads that are not lazy and what `file` gives: a slow lazy read keeps no other value from the screen. */
  lazy?: LazyRead | undefined
  /** Whether a read is sent again; the value of any other stays. */
  runs(level: string, keys: readonly string[]): boolean
}

/** The reads of one page, or of one slot page, on their way. */
export interface PageReads {
  /** What the page shows of `load`, the answer of its load files, and the reads: level by level, the load of a level before its reads. */
  join(load: DataResult): Promise<DataResult>
  readonly wanted: readonly Wanted[]
  /** A refresh or a renewal: its values replace those on screen one by one, and what it fails to get stays as the screen has it. */
  readonly over: boolean
  /** The reads whose values `join` gave and the screen takes; of `over` none that is older than what shows by now. */
  given(): readonly Wanted[]
  /** `shown`, the reads the page shows now, with what `join` gave. */
  onto(shown: unknown): Values
  /** Whether the cache was dropped since `join` gave its values, which another `join` reads again. */
  outdated(): boolean
  /**
   * Sends the reads with an old value, or one of before the last drop of the cache, again, and gives them to `renewed`: those that
   * hold a page together, each lazy one apart. One still on its way follows when it ends with a value of before.
   */
  renew(signal: AbortSignal, renewed: (again: PageReads) => void): void
  /** Why the reads of a renewal that keep the value on screen failed. */
  failed(): readonly unknown[]
}

/** What the reads give the entries of the components on screen. */
type Offer = (key: string, value: PageValue) => void

const runs = new WeakMap<AbortSignal, Run>()

/** The redirect hold of a call a read made: the navigation follows the redirect, the call only rejects. */
export function redirectHold(signal?: AbortSignal): ((to: string) => boolean) | undefined {
  const run = signal && runs.get(signal)
  return (
    run &&
    ((to) => {
      run.redirect ??= to
      return true
    })
  )
}

/** Where the status of the answer to a call a read made goes. */
export function statusNote(signal?: AbortSignal): ((status: number) => void) | undefined {
  const run = signal && runs.get(signal)
  return (
    run &&
    ((status) => {
      run.answered = true
      if (status !== 200) run.status = status
    })
  )
}

/** The layout, then the chain outermost first: each with reads the browser runs. */
function levelsOf({ chain, layout, layouts }: Omit<ReadsTarget, "place">, modules?: PageModule[]): Level[] {
  const around = layout === undefined ? undefined : layouts[layout]
  return [
    ...(around && runsInBrowser(around.reads)
      ? [
          {
            id: `layout:${layout}`,
            from: `layout:${layout}`,
            reads: around.reads!,
            layout: layout!,
            module: () => loadChunk(around),
          },
        ]
      : []),
    ...chain.flatMap((record, at): Level[] => {
      if (!runsInBrowser(record.reads)) return []
      const page = modules?.[at]
      return [
        {
          id: record.name,
          from: record.file ?? record.name,
          reads: record.reads!,
          ...(page ? { page } : {}),
          module: () => loadChunk(record.component),
        },
      ]
    }),
  ]
}

/** What the keys of the functions of `app/` start with; the declaration follows, as a function has no id. */
const FUNCTION = "$read:"

const isFunctionKey = (key: string): boolean => key.startsWith(FUNCTION)

const keyOf = ({ from }: Pick<Level, "from">, name: string, record: ReadRecord, place: ReadPlace): string => {
  const input = readInput(record.i, place)
  return record.h === undefined
    ? `${FUNCTION}${from}#${name}:${functionInputHash(input)}`
    : asyncDataKey({ id: record.h }, input)
}

function wantedOf(level: Level, name: string, record: ReadRecord, place: ReadsTarget["place"]): Wanted {
  const wanted = {
    level: level.id,
    name,
    path: place.path,
    module: level.module,
    ...(record.lazy ? { lazy: true as const } : {}),
  }
  const missing = level.layout === undefined ? undefined : missingParam(record.i, place.params)
  if (missing === undefined)
    return { ...wanted, key: keyOf(level, name, record, place), input: readInput(record.i, place) }
  const error = place.lost
    ? createError({ status: 404 })
    : new DiagnosticError(HAMUR_E3084, {
        layout: JSON.stringify(level.layout),
        param: JSON.stringify(missing),
        path: place.path,
      })
  return { ...wanted, key: "", input: undefined, failure: { error } }
}

/** What the keys of all inputs of the function of `key` start with. */
const prefixOf = (key: string): string => key.slice(0, key.lastIndexOf(":") + 1)

/** The two names a key goes by in what `refresh` names. */
const namesOfKey = (key: string): string[] => [key, prefixOf(key)]

/** Whether `names` has `key`. */
export const isNamed = (names: readonly string[], key: string): boolean =>
  namesOfKey(key).some((name) => names.includes(name))

/** The function a read calls, from the module that declares it. */
const functionOf = async ({ module, name }: Pick<Wanted, "module" | "name">): Promise<Call> =>
  ((await module()) as { reads: Reads }).reads[name]!.fn as Call

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

/** A failure of the network or a 5xx, which says nothing of the value the read gave before. */
export const passing = (error: unknown): boolean =>
  !isRedirect(error) &&
  !isRewrite(error) &&
  !(isRecord(error) && typeof error.status === "number" && error.status < 500)

const leaves = (given: unknown): boolean => isRedirect(given) || isRewrite(given)

/** What the deferred value of a lazy read rejects with: a redirect cannot leave a page that shows, so there it is an error, as in the document. */
const reasonOf = (error: unknown): unknown => (leaves(error) ? createError({ status: 500, cause: error }) : error)

const noop = () => {}

function settledLater(settled: Settled): Later {
  const given = settled.status === "fulfilled"
  const promise = given ? Promise.resolve(settled.value) : Promise.reject(settled.reason)
  promise.catch(noop)
  markSettled(promise, settled)
  return { promise, readers: 0, places: [], end: noop, settle: noop, ended: given ? "given" : "failed" }
}

const isPending = ({ later }: Held): boolean => later !== undefined && later.ended === undefined

/** Whether `held` may stand for a read: a value for every one, a value on its way for a lazy one, unless code that may change who asks came after it. */
const stands = (held: Held, lazy: boolean | undefined): boolean =>
  isPending(held) ? lazy === true && held.later!.run!.decided === decided() : held.later?.ended !== "failed"

/** `held`, or the newer value of its key that took its place on screen since. */
const current = (held: Held): Held => {
  const next = held.later?.next
  return next?.key === held.key ? current(next) : held
}

/** `held` shows at `places`. */
function placeAt({ later }: Held, places: Place[]): void {
  for (const { level, name, instance } of places)
    if (!later!.places.some((each) => each.level === level && each.name === name && each.instance === instance))
      later!.places.push({ level, name, ...(instance === undefined ? {} : { instance }) })
}

/** What a page shows of `held`. */
const shownValue = ({ lazy, held }: Pick<Wanted, "lazy" | "held">): unknown =>
  lazy ? (held!.later ??= settledLater({ status: "fulfilled", value: held!.data })).promise : held!.data

/** Runs the reads of the pages of one app and holds their values by handler and input. */
export function createPageReads({
  routes,
  baseURL,
  origin,
  runtimeConfig,
  dropped: isOld = false,
  now = () => performance.now(),
}: {
  /** The named routes a `redirect` to a route location resolves against. */
  routes: Parameters<typeof resolveRedirect>[1]
  baseURL: string
  /** The page origin or URL: a redirect elsewhere needs `{ external: true }`. */
  origin: string
  /** What a function of `app/` gets beside its signal. */
  runtimeConfig?: () => ReadContext["runtimeConfig"]
  /** The client data was dropped before. */
  dropped?: boolean
  now?: () => number
}) {
  const cache = createLoaderCache({ longest: true })
  const running = new Map<string, Run>()
  let screen = new Map<string, Map<string, Shown>>()
  let dropped = 0
  let sends = 0
  /** The last run sent before a refresh named its key: what that run gives is old. */
  const passed = new Map<string, number>()
  const isPassed = ({ key, order }: Pick<Run, "key" | "order">) =>
    namesOfKey(key).some((name) => order <= (passed.get(name) ?? -1))
  /** When the last refused read of a key was sent: a value of before it is not shown again. */
  const refused = new Map<string, number>()
  /** Where the data of the page stands; every drop moves it on. */
  const epoch = () => dropped + cacheDrops()
  /** Whether `run` was sent before the last drop of the cache, a refresh of its key or a read of it that was refused. */
  const isBefore = (run: Run) =>
    run.drops !== epoch() || isPassed(run) || run.sent < (refused.get(run.key) ?? Number.NEGATIVE_INFINITY)
  /** The entries that hold a value of the build. */
  const files = new WeakSet<LoaderCacheEntry>()

  if (import.meta.dev !== false) {
    const stateOf = (held: Held, staleTime: number) => {
      if (isPending(held)) return "pending"
      if (held.later?.ended === "failed") return "failed"
      if (held.file) return "build"
      return held.old || held.drops !== epoch() || now() - held.sent > staleTime ? "stale" : "fresh"
    }
    setDevReads((staleTime) =>
      [...screen].flatMap(([level, values]) =>
        [...values].map(([name, { key, input, lazy, held }]) => {
          const ms = held.file ? undefined : devReadTime(key)
          return {
            level,
            name,
            ...(input === undefined ? {} : { input }),
            ...(lazy ? { lazy } : {}),
            cache: stateOf(held, staleTime),
            ...(ms === undefined ? {} : { ms }),
          }
        }),
      ),
    )
  }

  /** The last run of each key the server answered. */
  const answered = new Map<string, Pick<Run, "key" | "drops" | "order">>()
  /** The drops of what the browser's HTTP cache holds of the other keys. */
  let unasked = isOld ? OLD : epoch()
  /** Whether the browser's HTTP cache may hold an answer to `key` of before the last drop, or of before a refresh named it. */
  const isPastDue = (key: string) => {
    const last = answered.get(key) ?? { key, drops: unasked, order: 0 }
    return last.drops !== epoch() || isPassed(last)
  }

  /** Whether the value of `held` may stand for `name` of `level`: the screen still has that read, and no later value of it. */
  function replaces({ level, name, key, held }: Wanted): boolean {
    const shown = screen.get(level)?.get(name)
    return (
      held !== undefined &&
      shown?.key === key &&
      (held.file === true ||
        (held.drops >= shown.held.drops &&
          held.sent >= shown.held.sent &&
          held.sent >= (refused.get(held.key) ?? Number.NEGATIVE_INFINITY)))
    )
  }

  /** The keys whose last run was let go because code that may change who asks came after it: the browser's HTTP cache may hold its answer. */
  const superseded = new Set<string>()

  function send({ key, level, name, path, input, module, call, ahead, ...wanted }: Wanted): Run {
    const past = superseded.delete(key)
    const fresh = wanted.fresh || past || isPastDue(key)
    const controller = new AbortController()
    const { signal } = controller
    const ofApp = isFunctionKey(key)
    const ask = async (traceparent?: string) => {
      // The await comes first also with `call`: the call looks its run up by the signal.
      const fn = await (call ?? functionOf({ module, name }))
      signal.throwIfAborted()
      if (ofApp) note(fn, key)
      const context = ofApp
        ? ({ signal, runtimeConfig: runtimeConfig?.() } as ReadContext)
        : { signal, ...(traceparent === undefined ? {} : { headers: { traceparent } }) }
      return fresh ? pastCache(() => fn(input, context)) : fn(input, context)
    }
    const run: Run = {
      key,
      controller,
      readers: 0,
      sent: now(),
      drops: epoch(),
      decided: decided(),
      order: ++sends,
      ...(fresh ? { fresh } : {}),
      ...(ahead ? { ahead } : {}),
      value: watchSlowRead(name, level, path, () => timedRead(name, level, !ofApp, ask)),
    }
    runs.set(signal, run)
    running.set(key, run)
    if (import.meta.dev !== false) timeDevRead(key, run.value)
    const ended = (how?: Run["ended"]) => {
      if (how) run.ended = how
      if (running.get(key) === run) running.delete(key)
    }
    run.value.then(
      (data) => {
        if (run.answered && (answered.get(key)?.order ?? 0) < run.order)
          answered.set(key, { key, drops: run.drops, order: run.order })
        if (!leaves(data)) run.given = true
        ended(leaves(data) ? "left" : undefined)
      },
      (error: unknown) => ended(leaves(error) ? "left" : "failed"),
    )
    return run
  }

  /** Whether another read may take what `run` gives. */
  const isShared = (run: Run): boolean =>
    run.readers > 0 && run.drops === epoch() && run.decided === decided() && !isPassed(run)

  const joins = (wanted: Wanted, run: Run | undefined): boolean =>
    run !== undefined &&
    isShared(run) &&
    (!wanted.fresh || run.fresh === true) &&
    (!(run.ahead && run.ended) || wanted.ahead === true)

  /** Reads `run` until it ends, `signal` ends or what this returns is called; the last reader that lets go of a run on its way aborts it. */
  function readRun(run: Run, signal: AbortSignal): () => void {
    let reads = true
    const ended = () => {
      reads = false
      signal.removeEventListener("abort", letGo)
    }
    const letGo = () => {
      if (!reads) return
      ended()
      if (--run.readers > 0) return
      if (running.get(run.key) === run) running.delete(run.key)
      run.controller.abort(signal.reason)
    }
    run.readers++
    if (signal.aborted) letGo()
    else {
      signal.addEventListener("abort", letGo, { once: true })
      run.value.then(ended, ended)
    }
    return letGo
  }

  function take(wanted: Wanted, signal: AbortSignal, early?: EarlyRuns): void {
    const { key, renewal } = wanted
    const under = [early?.get(key), renewal?.run, running.get(key)]
    const past = under.some((run) => run !== undefined && run.decided !== decided())
    const run = under.find((each) => joins(wanted, each)) ?? send(past ? { ...wanted, fresh: true } : wanted)
    wanted.run = run
    delete wanted.held
    delete wanted.renewal
    readRun(run, signal)
    renewal?.release()
  }

  /** The lazy reads on their way or ended, by the promise the page shows. */
  const sentLazy = new WeakMap<object, Held>()

  /**
   * Holds `wanted` under `promise` until `first`, or the run it sends, ends. A run of before is sent again under the same promise, and
   * so is a prefetch's that failed; the last one's answer shows, is not kept, and is read once more after the page shows. What it
   * ends with is never the page's: a failure rejects the promise.
   */
  function hold(
    wanted: Wanted,
    { promise, settle, resends = MAX_RESENDS }: Pick<Later, "promise" | "settle"> & { resends?: number },
    first: { run: Run; file?: true | undefined } | { early: EarlyRuns | undefined },
  ): Held {
    const controller = new AbortController()
    const later: Later = { promise, settle, readers: 0, places: [], end: (reason) => controller.abort(reason) }
    const held: Held = { key: wanted.key, data: undefined, sent: 0, drops: 0, later }
    const ask: Wanted = { ...wanted }
    const under = (run: Run): Run => {
      held.sent = run.sent
      held.drops = run.drops
      return (later.run = run)
    }
    const send = (early?: EarlyRuns): Run => {
      delete held.file
      take(ask, controller.signal, early)
      return under(ask.run!)
    }
    const follow = async (sent: Run) => {
      let run = sent
      let failure: { error: unknown } | undefined
      for (let left = resends; ; left--) {
        failure = undefined
        try {
          held.data = await run.value
          if (leaves(held.data)) failure = { error: held.data }
        } catch (error) {
          failure = { error }
        }
        if (controller.signal.aborted) return
        const before = isBefore(run)
        if (left > 0 && (before || (run.ahead && run.ended === "failed"))) {
          run = send()
          continue
        }
        if (before) held.old = true
        if (before || run.decided !== decided()) {
          held.drops = OLD
          superseded.add(run.key)
        }
        break
      }
      if (failure) {
        held.data = undefined
        if (!passing(failure.error)) forget(run)
        later.ended = "failed"
        return settle({ status: "rejected", reason: reasonOf(failure.error) })
      }
      if (run.status !== undefined) held.status = run.status
      later.ended = "given"
      arrived(held)
      settle({ status: "fulfilled", value: held.data })
    }
    sentLazy.set(promise, held)
    if ("run" in first && first.file) held.file = true
    void follow("run" in first ? under(first.run) : send(first.early))
    return held
  }

  /** Sends a lazy read, or joins a run of its key. */
  function defer(wanted: Wanted, signal: AbortSignal, early?: EarlyRuns): void {
    const { promise, resolve, reject } = Promise.withResolvers<unknown>()
    promise.catch(noop)
    const settle = (settled: Settled) => {
      markSettled(promise, settled)
      if (settled.status === "fulfilled") resolve(settled.value)
      else reject(settled.reason)
    }
    wanted.held = hold(wanted, { promise, settle }, { early })
    share(wanted, signal)
  }

  /** `value`, which the document or a payload file gives `wanted`, a promise for a lazy one; `asked`: `decided()` of when it was asked for. */
  function heldFrom(wanted: Wanted, base: Omit<Held, "key" | "data">, value: unknown, asked = 0): Held {
    const { key } = wanted
    if (!(value instanceof Promise)) return { ...base, key, data: value }
    const known = settledOf(value)
    if (known) {
      const given = known.status === "fulfilled"
      const ended = given ? "given" : "failed"
      const later: Later = { promise: value, readers: 0, places: [], end: noop, settle: noop, ended }
      return { ...base, key, data: given ? known.value : undefined, later }
    }
    const answer = Promise.withResolvers<unknown>()
    const settle = takePending(value, (settled) =>
      settled.status === "fulfilled" ? answer.resolve(settled.value) : answer.reject(settled.reason),
    )
    const run: Run = {
      key,
      value: settle ? answer.promise : value,
      controller: new AbortController(),
      readers: 1,
      sent: base.sent,
      drops: base.drops,
      decided: asked,
      order: 0,
    }
    return hold(
      wanted,
      // A promise this page did not parse settles by itself, so no other answer can take its place.
      settle
        ? { promise: value, settle }
        : { promise: value, settle: (settled) => markSettled(value, settled), resends: 0 },
      { run, file: base.file },
    )
  }

  /** No read takes the runs of `early` any more, also those another page still waits for; `past`: code that may change who asks came after them. */
  function disown(early: EarlyRuns, past = false): void {
    for (const [key, run] of early) {
      if (running.get(key) === run) running.delete(key)
      if (past) superseded.add(key)
    }
  }

  const heldOf = (entry: LoaderCacheEntry): Held => ({
    key: entry.key,
    data: entry.data,
    ...(entry.status === undefined ? {} : { status: entry.status }),
    sent: entry.loadedAt,
    drops: epoch(),
    entry,
    ...(files.has(entry) ? { file: true as const } : {}),
  })

  /** No page takes a value of the keys `test` names any more; the screen shows it still. */
  function outdate(test: (key: string) => boolean): void {
    cache.drop(test)
    for (const values of screen.values())
      for (const [name, { held, ...each }] of values) {
        if (!test(held.key)) continue
        if (isPending(held)) continue
        const { entry: _, ...value } = held
        values.set(name, { ...each, held: { ...value, drops: OLD } })
      }
  }

  /** What the keys of each function of `app/` start with: a declaration names them, and `refresh` the function. */
  const declared = new WeakMap<object, Set<string>>()
  /** The functions of `app/` a refresh named: by the hash of the input, or `""` for every one, the last run sent before. */
  const named = new WeakMap<object, Map<string, number>>()
  const shownFunctions = new Set<string>()
  const noting = new Set<Promise<void>>()

  function note(fn: object, key: string): void {
    const prefix = prefixOf(key)
    const own = declared.get(fn) ?? new Set()
    if (own.has(prefix)) return
    declared.set(fn, own.add(prefix))
    const names = [...(named.get(fn) ?? [])].map(([input, order]) => {
      passed.set(prefix + input, order)
      return prefix + input
    })
    if (names.length) outdate((each) => isNamed(names, each))
  }

  /** Notes the function of a value the server gave, whose module the page on screen has. */
  function noteShown({ key, name, module }: Shown): void {
    const prefix = prefixOf(key)
    if (!isFunctionKey(key) || shownFunctions.has(prefix)) return
    shownFunctions.add(prefix)
    const noted: Promise<void> = functionOf({ module, name })
      .then(
        (fn) => note(fn, key),
        () => void shownFunctions.delete(prefix),
      )
      .finally(() => noting.delete(noted))
    noting.add(noted)
  }

  /** What `refresh` names of the keys: one key for a function and an input, and what the keys of all its inputs start with for a function alone. */
  const namesOf = (functions: readonly ReadFunction[], input: unknown): string[] => {
    const hash = input === undefined ? "" : functionInputHash(input)
    return functions.flatMap((fn) =>
      ("id" in fn ? [`$fn:${String(fn.id)}:`] : [...(declared.get(fn) ?? [])]).map((prefix) => prefix + hash),
    )
  }

  /** Forgets what the read of `run` gave before, on screen and in the cache: its handler no longer answers with it. */
  function forget({ key, sent }: Pick<Run, "key" | "sent">): void {
    refused.set(key, sent)
    outdate((dependency) => dependency === key)
  }

  /** The answer a read that ends the page stands for. */
  function ending(error: unknown, level: string, run: Run | undefined, reads: Values, shown: URL): DataResult {
    try {
      if (isRedirect(error)) {
        if (run?.redirect !== undefined)
          return { type: "redirect", to: onPage(run.redirect, shown), ...redirectFlags(error) }
        const target = assertSameOrigin(resolveRedirect(error, routes, baseURL, shown), origin)
        return { type: "redirect", to: target.to, ...redirectFlags(target) }
      }
      if (isRewrite(error)) return { type: "rewrite", to: rewriteAppPath(error, routes) }
    } catch (refused) {
      return { type: "error", error: refused }
    }
    return { type: "error", error, route: level, reads }
  }

  /** `over`: the values show already, and these replace them. `ahead`: a prefetch, which keeps a failure as its result. */
  function start(
    chain: LazyRoute[],
    wanted: Wanted[],
    signal: AbortSignal,
    shown: URL,
    { over = false, ahead = false } = {},
  ): PageReads {
    // A drop sends the runs under way again; after the last time the page opens with the last values, which are not kept and are read once more.
    let resends = 0
    let failed: unknown[] = []
    let joined: Values = {}
    const given = () => (over ? wanted.filter((each) => Object.hasOwn(joined, each.level) && replaces(each)) : wanted)
    const aborted = new Promise<void>((resolve) => {
      if (signal.aborted) resolve()
      else signal.addEventListener("abort", () => resolve(), { once: true })
    })
    /** Whether the run was sent, or the value was taken, before the last drop of the cache or the last refresh of its key. */
    const before = (each: Wanted) => {
      if (each.held) each.held = current(each.held)
      const { run, held, built, lazy } = each
      if (built || (held?.file && isPrerenderedData())) return false
      // A lazy read on its way has a run of its own, which is sent again by itself.
      if (lazy && !over && (!held || isPending(held))) return false
      const sent = run ?? held?.later?.run
      return ((run ?? held)?.drops ?? epoch()) !== epoch() || (sent !== undefined && isPassed(sent))
    }
    const lost = () => (resends === MAX_RESENDS ? [] : wanted.filter(before))
    /** The reads the page waits for; a renewal of lazy ones waits for them, as their old values show. */
    const holding = over ? wanted : wanted.filter(({ lazy }) => !lazy)

    async function settle(): Promise<void> {
      for (;;) {
        await Promise.race([Promise.allSettled(holding.map(({ run }) => run?.value)), aborted])
        signal.throwIfAborted()
        const old = lost()
        if (old.length) resends++
        const again = ahead
          ? old
          : wanted.filter((each) => old.includes(each) || (each.run?.ahead && each.run.ended === "failed"))
        if (!again.length) return
        for (const each of again) (each.lazy && !over ? defer : take)(each, signal)
      }
    }

    async function outcome(): Promise<{ result: DataResult; level: string; reads: Values }> {
      await settle()
      failed = []
      await Promise.all(
        holding.flatMap(({ run }) =>
          run
            ? run.value.then(
                (data) => void ((isRedirect(data) || isRewrite(data)) && forget(run)),
                (error: unknown) => void (!passing(error) && forget(run)),
              )
            : [],
        ),
      )
      const reads: Values = {}
      let status: number | undefined
      for (const each of wanted) {
        const { level, name, run, lazy } = each
        let { failure } = each
        // The run of a prefetched lazy read, which the click takes.
        if (lazy && !over && run) continue
        if (run) {
          try {
            const data = await run.value
            if (isRedirect(data) || isRewrite(data)) failure = { error: data }
            else
              each.held = run.held ??= {
                key: run.key,
                data,
                ...(run.status === undefined ? {} : { status: run.status }),
                sent: run.sent,
                drops: run.drops,
              }
          } catch (error) {
            failure = { error }
          }
          if (failure && over && passing(failure.error)) {
            failed.push(failure.error)
            continue
          }
          if (failure && lazy) {
            each.held = {
              key: run.key,
              data: undefined,
              sent: run.sent,
              drops: run.drops,
              later: settledLater({ status: "rejected", reason: reasonOf(failure.error) }),
            }
            failure = undefined
          }
        }
        if (failure) {
          const { [level]: _, ...above } = reads
          return { result: ending(failure.error, level, run, above, shown), level, reads: above }
        }
        ;(reads[level] ??= {})[name] = shownValue(each)
        if (!lazy) status = each.held!.status ?? status
      }
      const result: DataResult = { type: "data", data: {}, reads, ...(status === undefined ? {} : { status }) }
      return { result, level: "", reads }
    }

    return {
      wanted,
      over,
      given,
      onto(shown) {
        const now = (isRecord(shown) ? shown : {}) as Values
        if (!over) return { ...now, ...joined }
        const next = { ...now }
        for (const each of given())
          if (Object.hasOwn(now, each.level)) next[each.level] = { ...next[each.level], [each.name]: shownValue(each) }
        return next
      },
      outdated: () => lost().length > 0,
      async join(load) {
        if (load.type === "reload") return load
        const at = (name: string | undefined) => chain.findIndex((record) => record.name === name)
        const ended = load.type === "data" ? chain.length : at(load.route)
        const leaves = leavesPage(load)
        if (leaves && !wanted.some((each) => at(each.level) < ended)) return load
        const { result, level, reads } = await outcome()
        joined = reads
        if (result.type === "data" && load.type === "data") {
          if (isPrerenderedData()) joined = { ...(load.reads as Values | undefined), ...reads }
          return {
            ...load,
            reads: joined,
            ...(result.status === undefined ? {} : { status: result.status }),
          }
        }
        if (load.type !== "data" && (result.type === "data" || ended <= at(level))) {
          if (leaves) return load
          const below = new Set(chain.slice(Math.max(0, at(load.route))).map(({ name }) => name))
          joined = Object.fromEntries(Object.entries(reads).filter(([id]) => !below.has(id)))
          return { ...load, reads: joined }
        }
        return result.type === "error" && load.data ? { ...result, data: load.data } : result
      },
      renew(next, renewed) {
        if (wanted.some(({ held }) => !held) || (over && (resends === MAX_RESENDS || failed.length))) {
          for (const { renewal } of wanted) renewal?.release()
          return
        }
        const again = (old: Wanted[]) => {
          if (!old.length || next.aborted) return
          const sent = old.map(({ run: _, ...each }): Wanted => each)
          for (const each of sent) take(each, next)
          renewed(start(chain, sent, next, shown, { over: true }))
        }
        const isOld = (each: Wanted) => before(each) || each.held!.old === true
        again(wanted.filter((each) => !each.lazy && isOld(each)))
        for (const each of wanted) {
          if (!each.lazy) continue
          if (isOld(each)) again([each])
          else if (isPending(each.held!)) {
            const held = each.held!
            const ended = () => (held.old && !held.later!.next ? again([each]) : undefined)
            held.later!.promise.then(ended, ended)
          }
        }
      },
      failed: () => failed,
    }
  }

  const builtValue = (wanted: Wanted, value: unknown): Held =>
    heldFrom(wanted, { sent: Number.NEGATIVE_INFINITY, drops: epoch(), file: true }, value)

  /** The value of the page's payload file. */
  function fromFile(wanted: Wanted, { file }: ReadsRequest) {
    const { level, name } = wanted
    const values = file?.type === "data" ? file.reads?.[level] : undefined
    return values && Object.hasOwn(values, name) ? builtValue(wanted, values[name]) : undefined
  }

  /** Takes each read of the page from the screen, the history entry, the cache, its file or a run of the same key, and sends the others; `undefined` when the page has none. */
  function open(request: ReadsRequest): PageReads | undefined {
    const { chain, place, shown, signal, reuse } = request
    const levels = levelsOf(request, reuse?.modules).filter(({ id }) => request.covers?.(id) ?? true)
    if (!levels.length) return undefined
    const onScreen = reuse?.screen ? screen : new Map<string, Map<string, Shown>>()
    /** A value of the build is no other page's: there the visitor's own is read. */
    const usable = (held: Held) =>
      held.later?.ended !== "failed" &&
      held.drops === epoch() &&
      (!held.file || !!request.covered || isPrerenderedData())
    const visible = new Map<string, Held>()
    for (const values of onScreen.values())
      for (const { held } of values.values())
        if (usable(held) && !((held.file || isPending(held)) && visible.has(held.key))) visible.set(held.key, held)
    const historyKey = reuse?.historyKey
    const kept = ({ key, lazy }: Wanted): Held | undefined => {
      const held = visible.get(key)
      if (held && stands(held, lazy)) return held
      if (historyKey === undefined) return undefined
      const entry = cache.get(key, historyKey)
      return entry?.historyKeys.has(historyKey) ? heldOf(entry) : undefined
    }
    const wanted = levels.flatMap((level) => {
      const list = Object.entries(level.reads).map(([name, record]): Wanted => {
        const each = wantedOf(level, name, record, place)
        return {
          ...each,
          ...(request.ahead ? { ahead: true as const } : {}),
          ...(request.fresh ? { fresh: true as const } : {}),
        }
      })
      const shownNow = onScreen.get(level.id)
      const same = !!reuse && list.every(kept)
      const refresh = level.page && (shownNow || same) ? reuse?.ask?.(level.page, same) : undefined
      for (const each of list) {
        if (each.failure) {
          if (!each.lazy) continue
          const later = settledLater({ status: "rejected", reason: each.failure.error })
          each.held = { key: each.key, data: undefined, sent: now(), drops: epoch(), later }
          delete each.failure
          continue
        }
        const { key, name } = each
        const own = refresh === false ? shownNow?.get(name)?.held : undefined
        const latest = reuse && refresh !== true ? cache.get(key) : undefined
        const entry = latest && !files.has(latest) ? latest : undefined
        const held =
          refresh === true || !reuse
            ? undefined
            : own && usable(own) && stands(own, each.lazy)
              ? own
              : (kept(each) ?? (entry && now() - entry.loadedAt < reuse.staleTime ? heldOf(entry) : undefined))
        const old = entry && reuse!.background ? entry : undefined
        const ahead = request.early?.get(key)
        const newer = old && ahead && ahead.sent >= old.loadedAt && joins(each, ahead) ? ahead : undefined
        const built = held && !held.file ? undefined : fromFile(each, request)
        if (built) {
          each.held = built
          each.built = true
        } else if (held) {
          each.held = held
          if (isPending(held)) share(each, signal)
        } else if (old && !newer?.given) {
          each.held = { ...heldOf(old), old: true }
          if (newer) each.renewal = { run: newer, release: readRun(newer, request.renews ?? signal) }
        } else (each.lazy && !request.ahead ? defer : take)(each, signal, request.early)
      }
      return list
    })
    return start(chain, wanted, signal, shown, { ahead: request.ahead === true })
  }

  /**
   * Sends the reads on screen `runs` names again, past the browser's HTTP cache; `undefined` when it names none. A value stays
   * where its read fails on the network or with a 5xx.
   */
  function refresh({ chain, shown, signal, file, given, covers, lazy, runs }: RefreshRequest): PageReads | undefined {
    const built = file?.type === "data" ? file.reads : undefined
    const wanted = [...screen].flatMap(([level, values]) =>
      covers(level)
        ? [...values.values()].flatMap(({ held, ...each }): Wanted[] => {
            const { key, name } = each
            // A lazy read of a layout whose param the URL has not: nothing to ask for.
            if (!key || !runs(level, [key, held.key])) return []
            const own = built?.[level]
            const inFile = own !== undefined && Object.hasOwn(own, name)
            if (each.lazy === true && !inFile ? lazy?.level !== level || lazy.name !== name : lazy) return []
            if (inFile) return [{ ...each, held: builtValue(each, own[name]), built: true }]
            if (given) {
              const status = held.status === undefined ? {} : { status: held.status }
              return [{ ...each, held: { key, ...given, ...status, drops: epoch() }, built: true }]
            }
            const again: Wanted = { ...each, fresh: true }
            take(again, signal)
            return [again]
          })
        : [],
    )
    return wanted.length ? start(chain, wanted, signal, shown, { over: true }) : undefined
  }

  /**
   * Sends the reads of `targets` that wait for no code and that `open` will send whatever the page's code says, and puts their runs
   * in `into`. With `asks` a value on screen or in the cache leaves its read to `open`, as does a page on screen whose
   * `shouldRefresh` may keep its values. `taken` are runs it joins; `ahead`: for a prefetch; `fresh`: past the browser's HTTP cache.
   */
  function early(
    targets: EarlyTarget[],
    into: EarlyRuns,
    signal: AbortSignal,
    asks?: (record: LazyRoute) => boolean,
    { taken, ahead = false, fresh = false }: { taken?: EarlyRuns | undefined; ahead?: boolean; fresh?: boolean } = {},
  ): void {
    const held = new Set(
      asks && [...screen.values()].flatMap((values) => [...values.values()].map((each) => each.held.key)),
    )
    for (const target of targets) {
      for (const level of levelsOf(target)) {
        const record = target.chain.find(({ name }) => name === level.id)
        if (asks && record && screen.has(level.id) && asks(record)) continue
        for (const [name, read] of Object.entries(level.reads)) {
          if (read.code || target.waits(read.i)) continue
          const wanted = wantedOf(level, name, read, target.place)
          const { key } = wanted
          if (wanted.failure || into.has(key) || (asks && (held.has(key) || cache.get(key)))) continue
          const call = serverFunctionStub(read.h!, {
            method: "GET",
            url: functionURL(baseURL, read.h!),
            ...(read.prerender ? { prerender: true } : {}),
          }) as unknown as Call
          const sent: Wanted = { ...wanted, call, ...(ahead ? { ahead } : {}), ...(fresh ? { fresh } : {}) }
          take(sent, signal, taken)
          into.set(key, sent.run!)
        }
      }
    }
  }

  /** The pending values on screen, and how the page that shows them was shown. */
  let awaited = new Set<Held>()
  /** The pending values the pages that stay in memory were left with; what holds a promise there keeps its value. */
  const waiting: WeakRef<Held>[] = []
  let shownAs: { historyKey: string | undefined; gcTime: number } = { historyKey: undefined, gcTime: 0 }

  /** The cache takes the value of `held`, unless it is of before the last drop. */
  function store(held: Held): void {
    if (held.entry || held.drops !== epoch() || isPending(held) || held.later?.ended === "failed") return
    const entry = cache.set(held.key, held.data, [held.key], held.sent, held.status)
    if (!entry) return
    held.entry = entry
    if (held.file) files.add(entry)
  }

  function showEntries(): void {
    const entries = [...screen.values()].flatMap((values) =>
      [...values.values()].flatMap(({ held }) => held.entry ?? []),
    )
    cache.show(entries, shownAs.historyKey, shownAs.gcTime)
  }

  const onScreen = (): Shown[] => [...screen.values()].flatMap((values) => [...values.values()])

  /** A lazy read has its value, which the cache takes when the page shows it. */
  function arrived(held: Held): void {
    if (!onScreen().some((each) => each.held === held)) return
    store(held)
    showEntries()
    tell(held)
  }

  let offer: Offer | undefined
  /** Whether `held` is a value the components of the page may show: none of before a drop, and none that was refused. */
  const isGiven = (held: Held): boolean =>
    !isPending(held) &&
    held.later?.ended !== "failed" &&
    (held.drops === epoch() || (held.file === true && isPrerenderedData()))

  const tell = (held: Held, sent = held.sent): void => {
    if (isGiven(held)) offer?.(held.key, { sent, data: held.data })
  }

  /** `value` of `run` for a component, which reads on until `signal` ends it; `undefined` for one of before. */
  async function joined(run: Run, signal: AbortSignal): Promise<{ sent: number; data: unknown } | undefined> {
    const wanted: Wanted = { level: "", name: "", path: "", key: run.key, input: undefined, module: async () => ({}) }
    take(wanted, signal, new Map([[run.key, run]]))
    const data = await run.value
    return isBefore(run) || run.decided !== decided() || leaves(data) ? undefined : { sent: run.sent, data }
  }

  /** The value of the lazy read `held`, once it is there; `undefined` for one of before. It stays pending where `signal` ends the last reader. */
  async function waited(held: Held, signal: AbortSignal): Promise<{ sent: number; data: unknown } | undefined> {
    const wanted = { held } as Wanted
    share(wanted, signal)
    try {
      const data = await held.later!.promise
      const { sent, drops } = current(held)
      return drops === epoch() ? { sent, data } : undefined
    } finally {
      wanted.release!()
    }
  }

  /** What a component takes for `key`: the value on screen, or one on its way there. A value only the cache has is not one of the page. */
  function valueFor(key: string): PageValue | undefined {
    const shown = onScreen().flatMap((each) => (each.key === key && each.held.key === key ? each.held : []))
    const held = shown.find(isGiven)
    if (held) return { sent: held.sent, data: held.data }
    const waiting = shown.find((each) => isPending(each) && stands(each, true) && !isBefore(each.later!.run!))
    if (waiting) return { sent: waiting.sent, join: (signal) => waited(waiting, signal) }
    const run = running.get(key)
    return run && !run.ahead && isShared(run) ? { sent: run.sent, join: (signal) => joined(run, signal) } : undefined
  }

  /** The page of `wanted` reads its pending value until `signal` ends it or the value is on screen. */
  function share(wanted: Wanted, signal: AbortSignal): void {
    const held = wanted.held!
    let reads = true
    held.later!.readers++
    wanted.release = () => {
      if (reads) letGo(held, signal.reason)
      reads = false
    }
    if (signal.aborted) wanted.release()
    else signal.addEventListener("abort", wanted.release, { once: true })
  }

  function letGo(held: Held, reason?: unknown): void {
    const later = held.later!
    if (--later.readers > 0) return
    if (later.next) later.end(reason)
    else handOver(held, reason)
  }

  /**
   * What settles a pending value. The screen reads it, and so does each page or slot on its way that will show it: while one does
   * it gives its own answer. The components it was shown in only hold its promise. Once nobody reads it, its request ends and it gives
   * what they show now, those of a page that stays in memory once that page is back. Where they show different things its request goes
   * on for its own answer, and where they are gone it stays pending.
   */
  function handOver(held: Held, reason?: unknown): void {
    const later = held.later!
    if (later.ended) return
    const now = later.places.flatMap(({ level, name, instance }): Held[] => {
      const shown = screen.get(level)?.get(name)
      if (shown && shown.instance === instance) return [shown.held]
      return instance === undefined ? [] : [held]
    })
    const agreed = now.every(({ key }) => key === now[0]!.key)
    if (agreed) later.end(reason)
    const next = agreed ? now.find((each) => each !== held) : undefined
    if (next) succeed(held, next)
    else if (now.includes(held)) waiting.push(new WeakRef(held))
  }

  /** `held` gives what `next` gives from here on; who reads `held` reads `next`. */
  function succeed(held: Held, next: Held): void {
    const later = held.later!
    later.end(undefined)
    later.next = next
    const settle = (settled: Settled) => {
      later.ended = settled.status === "fulfilled" ? "given" : "failed"
      later.settle(settled)
    }
    const promise = shownValue({ lazy: true, held: next }) as Promise<unknown>
    const known = settledOf(promise)
    later.end = noop
    if (known) return settle(known)
    placeAt(next, later.places)
    if (later.readers > 0) {
      next.later!.readers++
      later.end = (reason) => letGo(next, reason)
    }
    promise.then(
      (value) => settle({ status: "fulfilled", value }),
      (reason: unknown) => settle({ status: "rejected", reason }),
    )
  }

  /**
   * The values of `groups` are now on screen, and those of the levels before them that `reads`, what the page shows, still has; a
   * value of before the last drop of the cache is not stored. `instances`: by level, the pages that stay in memory once they are left.
   */
  function show(
    groups: ReadonlyArray<Pick<PageReads, "over" | "given">>,
    reads: unknown,
    historyKey: string | undefined,
    gcTime: number,
    instances?: ReadonlyMap<string, string>,
  ): void {
    const has = (level: string) => isRecord(reads) && Object.hasOwn(reads, level)
    const next = new Map([...screen].filter(([level]) => has(level)))
    const opened = new Set<string>()
    const values = groups.flatMap((group) => group.given().map((each) => ({ ...each, over: group.over })))
    const released: Array<Wanted["release"]> = []
    for (const { level, name, key, input, path, module, lazy, held: given, release, over } of values) {
      if (!given || !has(level)) continue
      const held = current(given)
      if (!opened.has(level)) next.set(level, new Map(over ? next.get(level) : undefined))
      opened.add(level)
      if (!held.file && !isPending(held) && held.sent < (refused.get(held.key) ?? Number.NEGATIVE_INFINITY)) continue
      const instance = over ? screen.get(level)?.get(name)?.instance : instances?.get(level)
      const shown: Shown = { level, name, key, input, path, module, ...(lazy ? { lazy } : {}), held }
      if (instance !== undefined) shown.instance = instance
      next.get(level)!.set(name, shown)
      noteShown(shown)
      if (isPending(held)) placeAt(held, [shown])
      released.push(release)
      store(held)
    }
    const previous = screen
    screen = next
    shownAs = { historyKey, gcTime }
    showEntries()
    const before = awaited
    awaited = new Set(
      [...next.values()].flatMap((values) => [...values.values()].flatMap(({ held }) => (isPending(held) ? held : []))),
    )
    for (const held of awaited) if (!before.has(held)) held.later!.readers++
    // A newer value of the same key is right for whoever still reads the one it replaces.
    for (const [level, values] of previous)
      for (const [name, { held }] of values) {
        const taken = next.get(level)?.get(name)?.held
        if (taken?.key === held.key && isPending(held) && !awaited.has(held) && !held.later!.next) succeed(held, taken)
      }
    for (const release of released) release?.()
    for (const held of before) if (!awaited.has(held)) letGo(held)
    for (const left of waiting.splice(0)) {
      const held = left.deref()
      if (held) handOver(held)
    }
    for (const { level, name, over } of values) {
      const taken = next.get(level)?.get(name)?.held
      // The payload file is the answer of the refresh, however old its values are.
      if (taken) tell(taken, over && taken.file ? now() : taken.sent)
    }
  }

  /** The values the server gave the levels of `target`, or this page's own first reads, as `show` takes them; `old`: asked for before a drop, so no other page takes them. */
  function served(
    target: ReadsTarget & {
      /** The search the document was rendered for, when it is not that of the URL. */
      built?: ReadPlace["search"] | undefined
    },
    reads: unknown,
    { sent, status, file, old, asked }: { sent: number; status?: number; file: boolean; old: boolean; asked?: number },
  ): Pick<PageReads, "over" | "given"> {
    const wanted = levelsOf(target).flatMap((level) => {
      const values = isRecord(reads) ? reads[level.id] : undefined
      return Object.entries(level.reads).flatMap(([name, record]): Wanted[] => {
        const each = wantedOf(level, name, record, target.place)
        if (each.failure || !isRecord(values) || !Object.hasOwn(values, name)) return []
        const { key } = each
        const value = values[name]
        const past = old || isPassed({ key, order: 0 })
        const own = value instanceof Promise ? sentLazy.get(value) : undefined
        if (!own) {
          const base = { sent, drops: past ? OLD : epoch(), ...(file ? { file: true as const } : {}) }
          const from = target.built ? keyOf(level, name, record, { ...target.place, search: target.built }) : key
          return [{ ...each, held: heldFrom({ ...each, key: from }, base, value, asked) }]
        }
        // The start that sent it has no end of its own: the screen reads it from here on.
        own.later!.readers = 0
        if (past && !isPending(own)) own.drops = OLD
        return [{ ...each, held: own }]
      })
    })
    const last = wanted.findLast(({ lazy }) => !lazy)?.held
    if (last && status !== undefined) last.status = status
    return { over: false, given: () => wanted }
  }

  /** The status the reads on screen of the levels `of` give the page once `group` shows; `loaded` is that of its load files. */
  function statusWith(group: PageReads | undefined, of: (level: string) => boolean, loaded: unknown): unknown {
    const next = new Map(group?.given().map((each) => [`${each.level}\n${each.name}`, each.held!]))
    let status: unknown = loaded
    for (const [level, values] of screen)
      if (of(level))
        for (const [name, { held, lazy }] of values)
          if (!lazy) status = (next.get(`${level}\n${name}`) ?? held).status ?? status
    return status
  }

  return {
    open,
    refresh,
    early,
    disown,
    show,
    served,
    statusWith,
    /** Whether a read on screen of the levels `of` gave the page its status. */
    gaveStatus: (of: (level: string) => boolean) =>
      [...screen].some(
        ([level, values]) =>
          of(level) && [...values.values()].some(({ held, lazy }) => !lazy && held.status !== undefined),
      ),
    /** The lazy reads on screen `runs` names, each with a request of its own in `refresh`. */
    lazyOf: (runs: RefreshRequest["runs"]): LazyRead[] =>
      [...screen].flatMap(([level, values]) =>
        [...values.values()].flatMap(({ name, key, held, lazy }) =>
          lazy && key && runs(level, [key, held.key]) ? [{ level, name, key }] : [],
        ),
      ),
    /** The keys of the other reads on screen `runs` names. */
    keysOf: (runs: RefreshRequest["runs"]): string[] =>
      onScreen().flatMap(({ level, key, held, lazy }) => (!lazy && key && runs(level, [key, held.key]) ? [key] : [])),
    valueFor,
    /** Whether a read on screen has `key`. */
    has: (key: string): boolean => onScreen().some((each) => each.key === key),
    /** Whether the components on screen show the value of `key`. */
    gives: (key: string): boolean => onScreen().some((each) => each.key === key && isGiven(each.held)),
    /** A component's call for `key`, sent at `sent`, failed: what the reads gave before is not taken again where `error` says the handler no longer gives it. */
    refuse(key: string, sent: number, error: unknown): void {
      if (!passing(error) && !onScreen().some(({ held }) => held.key === key && held.sent > sent)) forget({ key, sent })
    },
    /** Every value that comes on screen goes to `to`. */
    offers(to: Offer): void {
      offer = to
    },
    /** Whether reads are on screen. */
    shows: () => screen.size > 0,
    /** Whether a value on screen is of before the last drop. */
    due: () => [...screen.values()].some((values) => [...values.values()].some(({ held }) => held.drops !== epoch())),
    namesOf,
    /** Once the functions of `app/` of the reads on screen are known to `namesOf`. */
    noted: async (): Promise<void> => void (await Promise.all(noting)),
    /** Forgets the values of `functions` and `input`: no page takes one, and none joins a run sent for one. */
    dropNamed(functions: readonly ReadFunction[], input: unknown): void {
      const hash = input === undefined ? "" : functionInputHash(input)
      for (const fn of functions) if (!("id" in fn)) named.set(fn, (named.get(fn) ?? new Map()).set(hash, sends))
      const names = namesOf(functions, input)
      for (const name of names) passed.set(name, sends)
      if (names.length) outdate((key) => isNamed(names, key))
    },
    /** Forgets every value; a run under way is no longer joined, and a page that waits for it sends it again. */
    drop(): void {
      dropped++
      unasked = OLD
      answered.clear()
      superseded.clear()
      refused.clear()
      passed.clear()
      running.clear()
      cache.drop()
    },
  }
}
