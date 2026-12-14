import { createError, isHamurError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2353 } from "../shared/diagnostics/server/HAMUR_E2353.ts"
import { HAMUR_E2354 } from "../shared/diagnostics/server/HAMUR_E2354.ts"
import { HAMUR_E2355 } from "../shared/diagnostics/server/HAMUR_E2355.ts"
import { HAMUR_E2356 } from "../shared/diagnostics/server/HAMUR_E2356.ts"
import { HAMUR_E2357 } from "../shared/diagnostics/server/HAMUR_E2357.ts"
import { HAMUR_E2358 } from "../shared/diagnostics/server/HAMUR_E2358.ts"
import { eventInternals, reportError, type HamurEvent } from "./event.ts"
import { markStreamBody } from "./telemetry/trace.ts"

const isDev = (import.meta as { dev?: boolean }).dev === true

export interface EventPushOptions {
  /** The `id:` field; the client sends it back as `Last-Event-ID` when it reconnects. */
  id?: string
  /** The `event:` field. */
  event?: string
  /** The `retry:` field: milliseconds before the client reconnects. */
  retry?: number
}

export interface EventStream {
  /**
   * Sends one server-sent event; non-strings are sent as JSON. The promise resolves when the body's queue has room
   * again, so `await push(...)` is backpressure. After the stream ended nothing is written and it resolves at once.
   * Throws `TypeError` for an `id` or `event` with CR, LF or NUL and for a `retry` that is not a non-negative integer.
   */
  push(data: unknown, options?: EventPushOptions): Promise<void>
  close(): void
  /** Calls `callback` once when the stream ends by `close()`, a cancelled body or an aborted request; after the end, on the next microtask. */
  onClosed(callback: () => void): void
  /** The response to return from the handler. */
  send(): Response
}

/** `EventStream` with the `event:` field as a string and a callback for a client that goes away; used by the GraphQL subscription endpoint. */
export interface NamedEventStream extends EventStream {
  push(data: unknown, nameOrOptions?: string | EventPushOptions): Promise<void>
  /** Resolves once the body wants more (its queue is under the high-water mark of one event) or the stream ended. */
  ready(): Promise<void>
}

const UNSAFE_FIELD = /[\r\n\0]/

function field(name: string, value: unknown): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== "string" || UNSAFE_FIELD.test(value)) throw new DiagnosticError(HAMUR_E2353, { name })
  return value
}

function frame(data: unknown, { id, event, retry }: EventPushOptions): string {
  const idValue = field("id", id)
  const eventValue = field("event", event)
  if (retry !== undefined && !(Number.isInteger(retry) && retry >= 0)) {
    throw new DiagnosticError(HAMUR_E2354, { value: String(retry) })
  }
  const text = typeof data === "string" ? data : JSON.stringify(data)
  const lines = text
    .split(/\r\n|\r|\n/)
    .map((line) => `data: ${line}`)
    .join("\n")
  const fields = [
    idValue === undefined ? "" : `id: ${idValue}\n`,
    eventValue === undefined ? "" : `event: ${eventValue}\n`,
    retry === undefined ? "" : `retry: ${retry}\n`,
  ]
  return `${fields.join("")}${lines}\n\n`
}

export interface EventStreamOptions {
  /** Milliseconds between `: ping` comments while the stream is open; `false` or `0` turns them off. Default 15000. */
  heartbeat?: number | false
}

const PING = new TextEncoder().encode(": ping\n\n")
const MAX_DELAY = 2147483647

function heartbeatOf(value: unknown): number {
  if (value === false || value === 0) return 0
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_DELAY) return value
  throw new DiagnosticError(HAMUR_E2355, { max: MAX_DELAY, value: String(value) })
}

/** One event of the generator form, written as `push(data, { id, event, retry })` is. */
export interface EventStreamMessage {
  data: unknown
  event?: string
  id?: string
  retry?: number
}

export function createEventStream(event: HamurEvent, options?: EventStreamOptions): EventStream
/** Each value `source` yields is one event; its end writes `event: end`, a throw `event: error`, and a client that goes calls the iterator's `return()`. */
export function createEventStream(
  event: HamurEvent,
  source: (signal: AbortSignal) => AsyncIterable<EventStreamMessage>,
  options?: EventStreamOptions,
): Response
export function createEventStream(
  event: HamurEvent,
  sourceOrOptions?: ((signal: AbortSignal) => AsyncIterable<EventStreamMessage>) | EventStreamOptions,
  options?: EventStreamOptions,
): EventStream | Response {
  if (typeof sourceOrOptions !== "function") return openEventStream(event, undefined, sourceOrOptions)
  const source = sourceOrOptions
  const controller = new AbortController()
  return pumpEventStream(event, () => source(controller.signal), {
    message: messageOf,
    fail: (error) => shownStreamError(event, error),
    onGone: () => controller.abort(),
    options,
  })
}

function messageOf(value: unknown): { data: unknown; options: EventPushOptions } {
  if (typeof value !== "object" || value === null || !("data" in value)) throw new DiagnosticError(HAMUR_E2356, {})
  const { data, id, event, retry } = value as EventStreamMessage
  return { data, options: { id, event, retry } }
}

/** A `HamurError` keeps status, message and data; anything else is a 500, its message shown in dev only. */
async function shownStreamError(event: HamurEvent, raw: unknown): Promise<unknown> {
  const shown = isHamurError(raw)
    ? createError({ status: raw.status, statusText: raw.statusText, message: raw.message, data: raw.data })
    : createError({ status: 500, message: isDev ? (raw instanceof Error ? raw.message : String(raw)) : undefined })
  await reportError(event, raw, "stream", {
    handled: false,
    masked: { status: shown.status, message: shown.message },
  }).catch(() => {})
  return shown
}

export interface EventPump {
  /** The `data` and fields of one value the source gave; a throw ends the stream as the source's own throw does. */
  message(value: unknown): { data: unknown; options?: EventPushOptions }
  /** The `data` of the `event: error` written for a throw; it reports the original. */
  fail(error: unknown): Promise<unknown>
  /** Runs once when the client goes, before the source is released. */
  onGone?: () => void
  options?: EventStreamOptions
}

/**
 * One event per value of `source`, then `event: end`; a throw writes `event: error` with what `fail` gives
 * and closes. The next value is pulled only once the body wants more; a client that goes cancels the reader or calls the
 * iterator's `return()`.
 */
export function pumpEventStream(
  event: HamurEvent,
  open: () => ReadableStream<unknown> | AsyncIterable<unknown>,
  pump: EventPump,
): Response {
  let reader: ReadableStreamDefaultReader<unknown> | undefined
  let iterator: AsyncIterator<unknown> | undefined
  let gone = false
  let finished = false
  const release = () => {
    if (finished || (!reader && !iterator)) return
    finished = true
    if (reader) void reader.cancel().catch(() => {})
    else
      void Promise.resolve()
        .then(() => iterator!.return?.())
        .catch((error: unknown) => reportError(event, error, "stream", { handled: false }))
        .catch(() => {})
  }
  const stream = openEventStream(
    event,
    () => {
      gone = true
      pump.onGone?.()
      release()
    },
    pump.options,
  )
  void (async () => {
    try {
      const source = open()
      if (source instanceof ReadableStream) reader = source.getReader()
      else iterator = source[Symbol.asyncIterator]()
      const next = () => (reader ? reader.read() : iterator!.next()) as Promise<IteratorResult<unknown>>
      for (;;) {
        await stream.ready()
        if (gone) return
        const step = await next()
        if (gone) return
        if (step.done) {
          finished = true
          reader?.releaseLock()
          break
        }
        const { data, options } = pump.message(step.value)
        void stream.push(data, options)
      }
      void stream.push("", { event: "end" })
      stream.close()
    } catch (error) {
      release()
      if (gone) return
      const shown = await pump.fail(error)
      try {
        void stream.push(shown, { event: "error" })
      } catch {
        void stream.push(createError({ status: 500 }), { event: "error" })
      }
      stream.close()
    }
  })()
  return stream.send()
}

/** `onGone` runs once when the response is cancelled or the request aborts, never after `close()`. */
export function openEventStream(
  event: HamurEvent,
  onGone?: () => void,
  options: EventStreamOptions = {},
): NamedEventStream {
  const heartbeat = heartbeatOf(options.heartbeat ?? 15000)
  const encoder = new TextEncoder()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  let closed = false
  let timer: ReturnType<typeof setInterval> | undefined
  const stop = () => {
    if (timer !== undefined) clearInterval(timer)
    timer = undefined
  }
  let waiting: Array<() => void> = []
  const wake = () => {
    const resolvers = waiting
    waiting = []
    for (const resolve of resolvers) resolve()
  }
  const closedCallbacks: Array<() => void> = []
  const runClosed = (callback: () => void) => {
    try {
      callback()
    } catch (error) {
      void reportError(event, error, "stream", { handled: false })
    }
  }
  const signal = event.request.signal
  const gone = () => {
    if (closed) return
    closed = true
    stop()
    signal?.removeEventListener("abort", aborted)
    wake()
    onGone?.()
    for (const callback of closedCallbacks.splice(0)) runClosed(callback)
  }
  const aborted = () => {
    if (closed) return
    gone()
    controller.close()
  }
  const readable = new ReadableStream<Uint8Array>({
    start: (c) => void (controller = c),
    pull: wake,
    cancel: gone,
  })
  const close = () => {
    if (closed) return
    closed = true
    stop()
    signal?.removeEventListener("abort", aborted)
    wake()
    controller.close()
    for (const callback of closedCallbacks.splice(0)) runClosed(callback)
  }
  if (signal?.aborted) queueMicrotask(aborted)
  else signal?.addEventListener("abort", aborted, { once: true })
  let started = false
  const beat = () => {
    if (started || closed || heartbeat === 0 || signal?.aborted) return
    started = true
    timer = setInterval(() => {
      if (!closed && (controller.desiredSize ?? 0) > 0) controller.enqueue(PING)
    }, heartbeat)
    timer.unref?.()
  }
  const ready = () =>
    closed || signal?.aborted || (controller.desiredSize ?? 0) > 0
      ? Promise.resolve()
      : new Promise<void>((resolve) => waiting.push(resolve))

  return {
    push(data, nameOrOptions) {
      const options = typeof nameOrOptions === "string" ? { event: nameOrOptions } : (nameOrOptions ?? {})
      const text = frame(data, options)
      if (closed || signal?.aborted) return Promise.resolve()
      controller.enqueue(encoder.encode(text))
      return ready()
    },
    close,
    onClosed(callback) {
      if (closed) queueMicrotask(() => runClosed(callback))
      else closedCallbacks.push(callback)
    },
    ready,
    send() {
      const headers = new Headers()
      headers.set("content-type", "text/event-stream; charset=utf-8")
      headers.set("cache-control", "no-cache")
      headers.set("x-accel-buffering", "no")
      beat()
      return markStreamBody(new Response(readable, { status: 200, headers }))
    },
  }
}

export interface StreamWriter {
  /** Writes a chunk (a string as UTF-8) and resolves when the body wants more. After an abort or the end nothing is written. */
  write(chunk: string | Uint8Array): Promise<void>
  /** Writes every chunk of `stream` with backpressure; resolves when the source ended, and cancels it on an abort. */
  pipe(stream: ReadableStream<string | Uint8Array>): Promise<void>
  /** Resolves after `ms`, or at once when the client goes. */
  sleep(ms: number): Promise<void>
  /** Runs `callback` once when the client goes; after it, on the next microtask. */
  onAbort(callback: () => void): void
  readonly aborted: boolean
}

export interface CreateStreamOptions {
  /** The `content-type` of the answer; default the type the handler set on `event.response`, else `application/octet-stream`. */
  type?: string
}

export function createStream(
  event: HamurEvent,
  write: (s: StreamWriter) => void | Promise<void>,
  options: CreateStreamOptions = {},
): Response {
  if (options.type !== undefined && typeof options.type !== "string") throw new DiagnosticError(HAMUR_E2357, {})
  const type = options.type ?? event.response.headers.get("content-type") ?? "application/octet-stream"
  const encoder = new TextEncoder()
  const signal = event.request.signal
  let controller!: ReadableStreamDefaultController<Uint8Array>
  let aborted = false
  let ended = false
  let waiting: Array<() => void> = []
  const wake = () => {
    const resolvers = waiting
    waiting = []
    for (const resolve of resolvers) resolve()
  }
  const abortCallbacks: Array<() => void> = []
  const sleepers = new Set<{ timer: ReturnType<typeof setTimeout>; resolve: () => void }>()
  const report = (error: unknown) => void reportError(event, error, "stream", { handled: false }).catch(() => {})
  const runAbort = (callback: () => void) => {
    try {
      callback()
    } catch (error) {
      report(error)
    }
  }
  const gone = () => {
    if (aborted || ended) return
    aborted = true
    signal?.removeEventListener("abort", onSignal)
    for (const sleeper of sleepers) {
      clearTimeout(sleeper.timer)
      sleeper.resolve()
    }
    sleepers.clear()
    wake()
    for (const callback of abortCallbacks.splice(0)) runAbort(callback)
  }
  const onSignal = () => {
    if (aborted || ended) return
    gone()
    try {
      controller.close()
    } catch {}
  }
  const body = new ReadableStream<Uint8Array>({
    start: (c) => void (controller = c),
    pull: wake,
    cancel: gone,
  })
  const ready = () =>
    aborted || ended || (controller.desiredSize ?? 0) > 0
      ? Promise.resolve()
      : new Promise<void>((resolve) => waiting.push(resolve))
  const writer: StreamWriter = {
    write(chunk) {
      if (typeof chunk !== "string" && !(chunk instanceof Uint8Array)) throw new DiagnosticError(HAMUR_E2358, {})
      if (aborted || ended) return Promise.resolve()
      controller.enqueue(typeof chunk === "string" ? encoder.encode(chunk) : chunk)
      return ready()
    },
    async pipe(stream) {
      if (aborted || ended) {
        await stream.cancel().catch(() => {})
        return
      }
      const reader = stream.getReader()
      const cancel = () => void reader.cancel().catch(() => {})
      abortCallbacks.push(cancel)
      try {
        for (;;) {
          const step = await reader.read()
          if (step.done || aborted) return
          await writer.write(step.value)
        }
      } finally {
        const index = abortCallbacks.indexOf(cancel)
        if (index >= 0) abortCallbacks.splice(index, 1)
        reader.releaseLock()
      }
    },
    sleep(ms) {
      if (aborted || ended) return Promise.resolve()
      return new Promise<void>((resolve) => {
        const sleeper = {
          resolve,
          timer: setTimeout(() => {
            sleepers.delete(sleeper)
            resolve()
          }, ms),
        }
        sleepers.add(sleeper)
      })
    },
    onAbort(callback) {
      if (aborted) queueMicrotask(() => runAbort(callback))
      else if (!ended) abortCallbacks.push(callback)
    },
    get aborted() {
      return aborted
    },
  }
  if (signal?.aborted) queueMicrotask(onSignal)
  else signal?.addEventListener("abort", onSignal, { once: true })
  const finish = (error?: unknown) => {
    if (ended) return
    const wasAborted = aborted
    ended = true
    signal?.removeEventListener("abort", onSignal)
    abortCallbacks.length = 0
    wake()
    if (error !== undefined) {
      report(error)
      controller.error(error)
    } else if (!wasAborted) {
      controller.close()
    }
  }
  eventInternals(event).disableTimeout?.()
  void Promise.resolve()
    .then(() => write(writer))
    .then(
      () => finish(),
      (error) => finish(error ?? new Error("createStream write rejected")),
    )
  return markStreamBody(
    new Response(body, {
      status: 200,
      headers: { "content-type": type, "cache-control": "no-cache", "x-accel-buffering": "no" },
    }),
  )
}
