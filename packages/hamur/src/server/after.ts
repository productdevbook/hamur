import { ask } from "./answer-mask.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2394 } from "../shared/diagnostics/texts/server.ts"
import { currentRequestContext, requestStore, type RequestStore } from "./context.ts"
import type { CacheFill } from "./cache.ts"
import { eventInternals, inputOf, reportError, type HamurEvent } from "./event.ts"
import { keepIdentity } from "./identity.ts"
import { callerOf, runningFor } from "./telemetry/request-id.ts"

interface AfterState {
  queue: Array<() => unknown>
  disposers: Array<(reason?: unknown) => unknown>
  chain: Promise<void>
  store: RequestStore
  ended: boolean
  sent?: PromiseWithResolvers<void>
  /** The handler watches the end; `done` joins the drain only once the request has work. */
  held: boolean
  kept: boolean
  reason: unknown
  done: Promise<void>
  finish: () => void
}

const states = new WeakMap<HamurEvent, AfterState>()
const pending = new Set<Promise<unknown>>()

function stateOf(event: HamurEvent): AfterState {
  const known = states.get(event)
  if (known) return known
  let finish!: () => void
  const done = new Promise<void>((resolve) => (finish = resolve))
  const store = requestStore()
  const state: AfterState = {
    queue: [],
    disposers: [],
    chain: Promise.resolve(),
    // The first call decides the store of all the work, and may come from a part of the request that marks its own code.
    store: store?.reason ? store : { ...store, event, authz: undefined, run: undefined, lazyRead: undefined },
    ended: eventInternals(event).handedOver === true,
    held: false,
    kept: false,
    reason: undefined,
    done,
    finish,
  }
  states.set(event, state)
  ask(event, "after work")
  if (eventInternals(event).cacheFork) followRequest(event, state)
  return state
}

/** The event whose end the running code's work on `event` waits for: its cache fork, where a cache runs it for `event`. */
function workEvent(event: HamurEvent): HamurEvent {
  return runningFor(event).find((at) => eventInternals(at).cacheFork) ?? event
}

/** The state of the request `fork` was made for; none when nothing reports the end of that request. */
function callerState(fork: HamurEvent): AfterState | undefined {
  const caller = callerOf(inputOf(fork))
  if (!caller) return
  const { masks, cacheFork } = eventInternals(caller)
  if (!masks && !cacheFork) return
  const state = stateOf(caller)
  return masks || state.held || state.ended ? state : undefined
}

/** Ends the cache fork `fork` with the request it was made for, and not before the fill it runs has settled. */
function followRequest(fork: HamurEvent, state: AfterState): void {
  const { cacheFill: fill } = eventInternals(fork)
  const caller = callerState(fork)
  if (!fill && !caller) return
  state.held = true
  const follow = () => {
    if (!caller || caller.ended) return endRequest(fork, fill?.settled?.reason ?? caller?.reason)
    caller.disposers.push((reason) => endRequest(fork, reason))
  }
  if (!fill || fill.settled) follow()
  else (fill.onSettled ??= []).push(follow)
}

/** Called once by the cache when `fill` gave its value or failed with `reason`; code of a fill past its deadline may still run. */
export function settleForks(fill: CacheFill, reason?: unknown): void {
  fill.settled = { reason }
  for (const follow of fill.onSettled?.splice(0) ?? []) follow()
}

function inRequest<R>(state: AfterState, fn: () => R): R {
  const context = currentRequestContext()
  return context ? context.run(state.store, fn) : fn()
}

/** Work that outlives the answer: the platform's `waitUntil` where the event has one, else the process's set the drain awaits. */
function keep(event: HamurEvent, promise: Promise<unknown>): void {
  if (eventInternals(event).platformWaitUntil) return event.waitUntil(promise)
  pending.add(promise)
  const drop = () => void pending.delete(promise)
  void promise.then(drop, drop)
}

function run(state: AfterState, event: HamurEvent, fn: () => unknown): Promise<void> {
  return (state.chain = state.chain
    .then(async () => {
      try {
        await inRequest(state, fn)
      } catch (error) {
        await reportError(event, error, "after", { handled: false })
      }
    })
    .catch(() => {}))
}

function dispose(state: AfterState, event: HamurEvent, fn: (reason?: unknown) => unknown): void {
  let result: unknown
  try {
    result = inRequest(state, () => (state.reason === undefined ? fn() : fn(state.reason)))
  } catch (error) {
    void reportError(event, error, "after", { handled: false }).catch(() => {})
    return
  }
  if (typeof (result as PromiseLike<unknown> | null)?.then === "function") {
    keep(
      event,
      Promise.resolve(result)
        .then(undefined, (error) => reportError(event, error, "after", { handled: false }))
        .catch(() => {}),
    )
  }
}

async function drained(state: AfterState): Promise<void> {
  let chain: Promise<void>
  do {
    chain = state.chain
    await chain
  } while (chain !== state.chain)
}

/** A background refresh already held by waitUntil needs only the signal, not another task on the after queue. */
export function answerSent(event: HamurEvent): Promise<void> | undefined {
  // A standalone handler has no app finish step to signal the end of the response.
  if (!eventInternals(event).masks) return
  const state = stateOf(event)
  if (!state.ended) return (state.sent ??= Promise.withResolvers<void>()).promise
}

/** Runs `fn` once the answer's body is fully sent, after the request's earlier after tasks; at once when it already was. */
export function after(event: HamurEvent, fn: () => unknown): void {
  if (typeof fn !== "function") throw new DiagnosticError(HAMUR_E2394, { call: "after", verb: "takes" })
  event = workEvent(event)
  const state = stateOf(event)
  const task = keepIdentity(fn)
  if (state.ended && !state.queue.length) return keep(event, run(state, event, task))
  state.queue.push(task)
  keepDone(event, state)
}

/** Runs `fn` once when the request ends: after the last chunk with no argument, or with the reason when the client left first. */
export function onDispose(event: HamurEvent, fn: (reason?: unknown) => unknown): void {
  if (typeof fn !== "function") throw new DiagnosticError(HAMUR_E2394, { call: "onDispose", verb: "takes" })
  event = workEvent(event)
  const state = stateOf(event)
  const disposer = keepIdentity(fn)
  if (state.ended) return dispose(state, event, disposer)
  state.disposers.push(disposer)
  keepDone(event, state)
}

function keepDone(event: HamurEvent, state: AfterState): void {
  if (!state.held || state.kept || (!state.queue.length && !state.disposers.length)) return
  state.kept = true
  keep(event, state.done)
}

/**
 * Called by the app handler with its answer: `true` when the request has after work or its body is a stream still to send, and the
 * handler then reports the end with `endRequest`; otherwise a call after `handedOver` runs at once.
 */
export function holdAfterWork(event: HamurEvent, streaming: boolean): boolean {
  const state = states.get(event) ?? (streaming ? stateOf(event) : undefined)
  if (!state) return false
  state.held = true
  keepDone(event, state)
  return true
}

/** The request ended: `reason` is set when it did not end with its last chunk. Runs the disposers, then the after tasks in order. */
export function endRequest(event: HamurEvent, reason?: unknown): void {
  const state = states.get(event)
  if (!state || state.ended) return
  state.ended = true
  state.sent?.resolve()
  state.reason = reason
  for (const fn of state.disposers.splice(0)) dispose(state, event, fn)
  for (const fn of state.queue.splice(0)) void run(state, event, fn)
  void drained(state).then(state.finish)
}

/** `body`, calling `ended` once its last chunk was read and `left` with the reason when it was cancelled or its source failed. */
export function watchedBody(
  body: ReadableStream<Uint8Array>,
  ended: () => void,
  left: (reason: unknown) => void,
): ReadableStream<Uint8Array> {
  const reader = body.getReader()
  return new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        let chunk: Awaited<ReturnType<typeof reader.read>>
        try {
          chunk = await reader.read()
        } catch (error) {
          left(error)
          throw error
        }
        if (!chunk.done) return controller.enqueue(chunk.value)
        controller.close()
        ended()
      },
      cancel(reason) {
        left(reason)
        return reader.cancel(reason)
      },
    },
    { highWaterMark: 0 },
  )
}

/** Half the drain's 10 s budget for the `close` step, so the `close` hook and the storage disposal keep the other half. */
const AFTER_DRAIN_TIMEOUT = 5_000

/** The drain awaits the after tasks and async disposers of the requests this process answered, up to `timeout` ms. */
export async function closeAfterTasks(timeout = AFTER_DRAIN_TIMEOUT): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const expired = new Promise<void>((resolve) => (timer = setTimeout(resolve, timeout)))
  const settled = (async () => {
    while (pending.size) await Promise.allSettled([...pending])
  })()
  try {
    await Promise.race([settled, expired])
  } finally {
    clearTimeout(timer)
  }
}
