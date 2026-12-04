import type { LogSink } from "../log/logger.ts"
import { fromWire, type WireLogRecord } from "../log/wire.ts"

/** The runner keeps this many records, replays at most `REPLAY` of them on a new stream. */
export const LOG_BUFFER = 1000
export const REPLAY = 200
export const HEARTBEAT_MS = 15_000

export interface LogBuffer {
  add(record: WireLogRecord): void
  /** Oldest first; `reqId` keeps one request's records; `limit` the newest ones. */
  records(options?: { reqId?: string; limit?: number }): WireLogRecord[]
  subscribe(listener: (record: WireLogRecord) => void): () => void
}

export function createLogBuffer(size = LOG_BUFFER): LogBuffer {
  const kept: WireLogRecord[] = []
  const listeners = new Set<(record: WireLogRecord) => void>()
  return {
    add(record) {
      kept.push(record)
      if (kept.length > size) kept.splice(0, kept.length - size)
      for (const listener of listeners) listener(record)
    },
    records({ reqId, limit } = {}) {
      const matching = reqId === undefined ? kept : kept.filter((record) => record.bindings.reqId === reqId)
      return limit === undefined ? matching.slice() : matching.slice(-limit)
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

const REQUEST_FIELDS = new Set(["method", "path", "status", "duration", "route"])

/** The request log's record: the dev terminal prints its message without the fields (`[hamur] GET /about 200 3.1ms`). */
export function isRequestLine(record: WireLogRecord): boolean {
  const { fields } = record
  return (
    record.bindings.name === "hamur" &&
    !!fields &&
    "method" in fields &&
    "status" in fields &&
    Object.keys(fields).every((key) => REQUEST_FIELDS.has(key))
  )
}

export const FETCH_HOLD_MS = 10_000
export const RELEASED_IDS = 500

const fetchOf = (record: WireLogRecord): string | undefined =>
  typeof record.fields?.fetch === "string" ? record.fields.fetch : undefined

/** `  ↳ GET /api/me 200 4ms (in-process, cache hit)`, a record of `devServer.logFetches` as its own indented line. */
function fetchLine(record: WireLogRecord): WireLogRecord {
  const cache = record.fields?.cache
  const how = `${fetchOf(record)}${typeof cache === "string" ? `, cache ${cache}` : ""}`
  return { time: record.time, level: record.level, msg: `  ↳ ${record.msg} (${how})`, bindings: {} }
}

/** A fetch that ends after its request line was printed: a full line, since no line is left to indent it under. */
function lateFetchLine(record: WireLogRecord, reqId: string): WireLogRecord {
  const cache = record.fields?.cache
  const how = `${fetchOf(record)}${typeof cache === "string" ? `, cache ${cache}` : ""}`
  return {
    time: record.time,
    level: record.level,
    msg: `[hamur] fetch ${record.msg} (${how}) after request ${reqId}`,
    bindings: {},
  }
}

/** What the runner does with a record from the worker: keep it, and print it once through `sink` (none when `HAMUR_LOG_FORMAT=false`); in pretty mode a fetch record waits for its request's line and prints indented under it. */
export function createLogWriter(
  buffer: LogBuffer,
  sink: LogSink | undefined,
  pretty: boolean,
  holdMs = FETCH_HOLD_MS,
): (record: WireLogRecord) => void {
  const released = new Set<string>()
  const held = new Map<string, { records: WireLogRecord[]; timer: ReturnType<typeof setTimeout> }>()
  const remember = (reqId: string) => {
    released.delete(reqId)
    released.add(reqId)
    if (released.size > RELEASED_IDS) released.delete(released.values().next().value!)
  }
  const release = (reqId: string, late = false) => {
    const entry = held.get(reqId)
    if (!entry) return
    held.delete(reqId)
    clearTimeout(entry.timer)
    remember(reqId)
    for (const fetched of entry.records)
      sink?.write(fromWire(late ? lateFetchLine(fetched, reqId) : fetchLine(fetched)))
  }
  return (record) => {
    buffer.add(record)
    const reqId = record.bindings.reqId
    if (pretty && fetchOf(record) !== undefined && typeof reqId === "string") {
      if (released.has(reqId)) return void sink?.write(fromWire(lateFetchLine(record, reqId)))
      const entry = held.get(reqId)
      if (entry) entry.records.push(record)
      else held.set(reqId, { records: [record], timer: setTimeout(() => release(reqId, true), holdMs).unref() })
      return
    }
    const request = pretty && isRequestLine(record)
    sink?.write(fromWire(request ? { ...record, fields: undefined } : record))
    if (request && typeof reqId === "string") {
      release(reqId)
      remember(reqId)
    }
  }
}

const encoder = new TextEncoder()
const frame = (record: WireLogRecord) => encoder.encode(`data: ${JSON.stringify(record)}\n\n`)

/** `GET /_hamur/logs`: the buffered records, then each new one; `?reqId=` filters, `?once=1` closes after the buffered ones. */
export function logsResponse(buffer: LogBuffer, request: Request, heartbeat = HEARTBEAT_MS): Response {
  const url = new URL(request.url)
  const reqId = url.searchParams.get("reqId") ?? undefined
  const once = url.searchParams.get("once") === "1"
  let stop = () => {}
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const record of buffer.records({ reqId, limit: REPLAY })) controller.enqueue(frame(record))
      if (once) return controller.close()
      const unsubscribe = buffer.subscribe((record) => {
        if (reqId === undefined || record.bindings.reqId === reqId) controller.enqueue(frame(record))
      })
      const timer = setInterval(() => controller.enqueue(encoder.encode(": ping\n\n")), heartbeat)
      stop = () => {
        unsubscribe()
        clearInterval(timer)
      }
      request.signal.addEventListener("abort", () => {
        stop()
        try {
          controller.close()
        } catch {}
      })
    },
    cancel: () => stop(),
  })
  return new Response(body, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache",
      "x-accel-buffering": "no",
    },
  })
}
