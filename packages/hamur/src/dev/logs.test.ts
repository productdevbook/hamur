import { expect, test } from "bun:test"
import { formatPretty } from "../log/index.ts"
import { fromWire, logLine, toWire, type WireLogRecord } from "../log/wire.ts"
import { createLogBuffer, createLogWriter, isRequestLine, LOG_BUFFER, logsResponse, REPLAY } from "./logs.ts"

const record = (msg: string, reqId?: string, extra: Partial<WireLogRecord> = {}): WireLogRecord => ({
  time: 1,
  level: "info",
  msg,
  bindings: reqId ? { reqId } : {},
  ...extra,
})

async function read(response: Response, until: (text: string) => boolean, ms = 2000): Promise<string> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let text = ""
  const end = Date.now() + ms
  while (Date.now() < end && !until(text)) {
    const chunk = await Promise.race([reader.read(), Bun.sleep(end - Date.now()).then(() => undefined)])
    if (!chunk || chunk.done) break
    text += decoder.decode(chunk.value)
  }
  await reader.cancel()
  return text
}

const events = (text: string) =>
  text
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)) as WireLogRecord)

test("the ring buffer keeps the last 1000 records, oldest first", () => {
  const buffer = createLogBuffer()
  for (let i = 0; i < LOG_BUFFER + 50; i++) buffer.add(record(`line ${i}`))
  const kept = buffer.records()
  expect(kept).toHaveLength(LOG_BUFFER)
  expect(kept[0]!.msg).toBe("line 50")
  expect(kept.at(-1)!.msg).toBe(`line ${LOG_BUFFER + 49}`)
})

test("a record from the worker is printed once and kept", () => {
  const lines: string[] = []
  const buffer = createLogBuffer()
  createLogWriter(buffer, { write: (r) => void lines.push(`${r.level}:${r.msg}`) }, true)(record("hello"))
  expect(lines).toEqual(["info:hello"])
  expect(buffer.records().map((r) => r.msg)).toEqual(["hello"])
})

test("the request log prints as the bare line, without its fields", () => {
  const wire = record("GET /about 200 3.1ms", "r1", {
    bindings: { reqId: "r1", name: "hamur" },
    fields: { method: "GET", path: "/about", status: 200, duration: 3.1, route: "/about" },
  })
  expect(isRequestLine(wire)).toBe(true)
  const lines: string[] = []
  createLogWriter(createLogBuffer(), { write: (r) => void lines.push(formatPretty(r)) }, true)(wire)
  expect(lines).toEqual(["[hamur] GET /about 200 3.1ms"])
  expect(isRequestLine({ ...wire, fields: { ...wire.fields, extra: 1 } })).toBe(false)
})

test("an Error crosses as { type, message, stack } and comes back as an Error", () => {
  const error = Object.assign(new RangeError("too far"), { status: 500 })
  const wire = toWire(
    { time: 1, level: "error", msg: "too far", bindings: {}, err: error },
    "RangeError: too far\n    at app.ts:1:1",
  )
  expect(wire.err).toEqual({
    type: "RangeError",
    message: "too far",
    stack: "RangeError: too far\n    at app.ts:1:1",
    status: 500,
  })
  const back = fromWire(JSON.parse(JSON.stringify(wire)))
  expect(back.err).toBeInstanceOf(Error)
  expect((back.err as Error).name).toBe("RangeError")
  expect((back.err as Error).stack).toBe("RangeError: too far\n    at app.ts:1:1")
})

test("an overlay line is time, level, [name], message and fields on one line", () => {
  const time = new Date(2026, 9, 25, 7, 8, 9, 45).getTime()
  const line = logLine({
    time,
    level: "warn",
    msg: "slow",
    bindings: { name: "db" },
    fields: { ms: 12, table: "a b" },
    err: { type: "Error", message: "timeout", stack: "Error: timeout\n    at x" },
  })
  expect(line).toBe('07:08:09.045 warn [db] slow ms=12 table="a b" err="timeout"')
})

test("/_hamur/logs?once=1 sends the buffered records and closes; reqId keeps one request", async () => {
  const buffer = createLogBuffer()
  buffer.add(record("a", "r1"))
  buffer.add(record("b", "r2"))
  buffer.add(record("c", "r1"))
  const all = logsResponse(buffer, new Request("http://x/_hamur/logs?once=1"))
  expect(all.headers.get("content-type")).toStartWith("text/event-stream")
  expect(events(await all.text()).map((r) => r.msg)).toEqual(["a", "b", "c"])
  const one = logsResponse(buffer, new Request("http://x/_hamur/logs?once=1&reqId=r1"))
  expect(events(await one.text()).map((r) => r.msg)).toEqual(["a", "c"])
})

test("a new stream replays at most 200 records", async () => {
  const buffer = createLogBuffer()
  for (let i = 0; i < 300; i++) buffer.add(record(`line ${i}`))
  const sent = events(await logsResponse(buffer, new Request("http://x/_hamur/logs?once=1")).text())
  expect(sent).toHaveLength(REPLAY)
  expect(sent[0]!.msg).toBe("line 100")
})

test("an open stream gets each new record of its filter and a : ping heartbeat", async () => {
  const buffer = createLogBuffer()
  const abort = new AbortController()
  const response = logsResponse(buffer, new Request("http://x/_hamur/logs?reqId=r1", { signal: abort.signal }), 30)
  setTimeout(() => {
    buffer.add(record("other", "r2"))
    buffer.add(record("live", "r1"))
  }, 10)
  const text = await read(response, (seen) => seen.includes("live") && seen.includes(": ping"))
  abort.abort()
  expect(events(text).map((r) => r.msg)).toEqual(["live"])
  expect(text).toContain(": ping")
})

test("fetch records wait for their request line and print indented under it, in call order", () => {
  const lines: string[] = []
  const write = createLogWriter(createLogBuffer(), { write: (r) => void lines.push(formatPretty(r)) }, true)
  const fetched = (msg: string, fields: Record<string, unknown>): WireLogRecord =>
    record(msg, "r1", { bindings: { reqId: "r1", name: "hamur" }, fields })
  write(fetched("GET /api/me 200 4ms", { fetch: "in-process" }))
  write(fetched("GET /api/me 200 1ms", { fetch: "in-process", cache: "hit" }))
  expect(lines).toEqual([])
  write(
    record("GET /me 200 12ms", "r1", {
      bindings: { reqId: "r1", name: "hamur" },
      fields: { method: "GET", path: "/me", status: 200, duration: 12 },
    }),
  )
  expect(lines).toEqual([
    "[hamur] GET /me 200 12ms",
    "  ↳ GET /api/me 200 4ms (in-process)",
    "  ↳ GET /api/me 200 1ms (in-process, cache hit)",
  ])
})

test("fetch records of a request that never logs print on their own as full lines naming the request, and every record stays in the buffer", async () => {
  const lines: string[] = []
  const buffer = createLogBuffer()
  const write = createLogWriter(buffer, { write: (r) => void lines.push(formatPretty(r)) }, true, 5)
  write(record("GET /x 200 1ms", "r2", { fields: { fetch: "network", cache: "miss" } }))
  expect(buffer.records()).toHaveLength(1)
  await Bun.sleep(30)
  expect(lines).toEqual(["[hamur] fetch GET /x 200 1ms (network, cache miss) after request r2"])
})

test("the JSON format prints each fetch record as it comes", () => {
  const lines: string[] = []
  createLogWriter(
    createLogBuffer(),
    { write: (r) => void lines.push(r.msg) },
    false,
  )(record("GET /x 200 1ms", "r3", { fields: { fetch: "in-process" } }))
  expect(lines).toEqual(["GET /x 200 1ms"])
})

test("a fetch that ends after its request line printed is a full line naming the request, not an indented child", () => {
  const lines: string[] = []
  const write = createLogWriter(createLogBuffer(), { write: (r) => void lines.push(formatPretty(r)) }, true)
  write(
    record("GET /me 200 12ms", "r4", {
      bindings: { reqId: "r4", name: "hamur" },
      fields: { method: "GET", path: "/me", status: 200, duration: 12 },
    }),
  )
  write(
    record("GET /other 200 1ms", "r5", {
      bindings: { reqId: "r5", name: "hamur" },
      fields: { method: "GET", path: "/other", status: 200, duration: 1 },
    }),
  )
  write(
    record("GET /api/me 200 30ms", "r4", {
      bindings: { reqId: "r4", name: "hamur" },
      fields: { fetch: "in-process", cache: "stale" },
    }),
  )
  expect(lines.at(-1)).toBe("[hamur] fetch GET /api/me 200 30ms (in-process, cache stale) after request r4")
  expect(lines).toHaveLength(3)
})
