import { afterEach, beforeEach, expect, jest, setSystemTime, test } from "bun:test"
import { createLogger, type LogRecord } from "../../log/index.ts"
import { createOtlpExporter } from "./otlp.ts"
import { createBatchProcessor } from "./processor.ts"
import type { ReadonlySpan, SpanExporter } from "./trace.ts"

const T0 = new Date("2026-10-25T09:00:00Z").getTime()

beforeEach(() => {
  jest.useFakeTimers()
  setSystemTime(T0)
})

afterEach(() => {
  jest.useRealTimers()
  setSystemTime()
})

const span = (n: number): ReadonlySpan => ({
  traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
  spanId: n.toString(16).padStart(16, "0"),
  name: `span ${n}`,
  kind: "internal",
  startTime: n,
  endTime: n + 1,
  attributes: {},
  events: [],
  status: { code: "unset" },
})

function setup(exporter: SpanExporter, interval: number | false = 5000) {
  const records: LogRecord[] = []
  const log = createLogger({ sink: { write: (record) => void records.push(record) } })
  const processor = createBatchProcessor({ resource: { "service.name": "test" }, log, interval })
  processor.addExporter(exporter)
  return { processor, warnings: () => records.filter((record) => record.level === "warn").map((record) => record.msg) }
}

const tick = () => new Promise((resolve) => queueMicrotask(() => resolve(undefined)))

test("the queue is flushed at 512 spans, every 5000 ms and on close()", async () => {
  const batches: number[] = []
  const resources: unknown[] = []
  const { processor } = setup({
    export: async (spans, resource) => {
      batches.push(spans.length)
      resources.push(resource)
    },
  })
  for (let i = 0; i < 511; i++) processor.onEnd(span(i))
  await tick()
  expect(batches).toEqual([])
  processor.onEnd(span(511))
  await tick()
  expect(batches).toEqual([512])
  expect(resources[0]).toEqual({ "service.name": "test" })

  for (let i = 0; i < 3; i++) processor.onEnd(span(i))
  jest.advanceTimersByTime(4999)
  await tick()
  expect(batches).toEqual([512])
  jest.advanceTimersByTime(1)
  await tick()
  expect(batches).toEqual([512, 3])

  processor.onEnd(span(1))
  await processor.close()
  expect(batches).toEqual([512, 3, 1])
  jest.advanceTimersByTime(10_000)
  await tick()
  expect(batches).toEqual([512, 3, 1])
})

test("a preset that flushes after each request runs no timer", async () => {
  const batches: number[] = []
  const { processor } = setup({ export: async (spans) => void batches.push(spans.length) }, false)
  processor.onEnd(span(1))
  jest.advanceTimersByTime(60_000)
  await tick()
  expect(batches).toEqual([])
  await processor.flush()
  expect(batches).toEqual([1])
})

test("2049 spans held drop one and log one warn per 60 s", async () => {
  const batches: number[] = []
  const { processor, warnings } = setup({ export: (spans) => (batches.push(spans.length), new Promise(() => {})) })
  for (let i = 0; i < 2049; i++) processor.onEnd(span(i))
  await tick()
  expect(batches).toEqual([512, 512, 512, 512])
  expect(warnings()).toEqual(["tracing: dropped 1 spans (queue full)"])
  for (let i = 0; i < 5; i++) processor.onEnd(span(i))
  setSystemTime(T0 + 59_999)
  processor.onEnd(span(0))
  expect(warnings()).toHaveLength(1)
  setSystemTime(T0 + 60_000)
  processor.onEnd(span(0))
  expect(warnings()).toEqual(["tracing: dropped 1 spans (queue full)", "tracing: dropped 7 spans (queue full)"])
})

test("an exporter that rejects logs one warn per 60 s, the spans are dropped and other exporters still get them", async () => {
  const good: number[] = []
  const { processor, warnings } = setup({ export: async () => Promise.reject(new Error("collector down")) })
  processor.addExporter({ export: async (spans) => void good.push(spans.length) })
  processor.onEnd(span(1))
  await processor.flush()
  processor.onEnd(span(2))
  await processor.flush()
  expect(warnings()).toEqual(["tracing: span export failed: collector down"])
  expect(good).toEqual([1, 1])
  setSystemTime(T0 + 60_000)
  processor.onEnd(span(3))
  await processor.flush()
  expect(warnings()).toHaveLength(2)
  for (let i = 0; i < 2048; i++) processor.onEnd(span(i))
  await tick()
  expect(warnings()).toHaveLength(2)
})

test("an exporter that throws synchronously is handled like a rejection; without an exporter nothing is held", async () => {
  const { processor, warnings } = setup({
    export: () => {
      throw new Error("sync")
    },
  })
  processor.onEnd(span(1))
  await expect(processor.flush()).resolves.toBeUndefined()
  expect(warnings()).toEqual(["tracing: span export failed: sync"])

  const records: LogRecord[] = []
  const bare = createBatchProcessor({
    resource: {},
    log: createLogger({ sink: { write: (record) => void records.push(record) } }),
    interval: 5000,
  })
  for (let i = 0; i < 3000; i++) bare.onEnd(span(i))
  expect(records).toEqual([])
})

test("close() and flush() wait for an export already in flight", async () => {
  const exported: number[] = []
  let release!: () => void
  const { processor } = setup({
    export: (spans) =>
      new Promise<void>((resolve) => {
        release = () => {
          exported.push(spans.length)
          resolve()
        }
      }),
  })
  for (let i = 0; i < 512; i++) processor.onEnd(span(i))
  let flushed = false
  let closed = false
  void processor.flush().then(() => (flushed = true))
  void processor.close().then(() => (closed = true))
  for (let i = 0; i < 5; i++) await tick()
  expect(flushed).toBe(false)
  expect(closed).toBe(false)
  release()
  for (let i = 0; i < 10; i++) await tick()
  expect(exported).toEqual([512])
  expect(flushed).toBe(true)
  expect(closed).toBe(true)
})

test("an export that has not settled after 10000 ms counts as dropped with the export warn", async () => {
  const { processor, warnings } = setup({ export: () => new Promise(() => {}) })
  for (let i = 0; i < 2048; i++) processor.onEnd(span(i))
  let closed = false
  void processor.close().then(() => (closed = true))
  jest.advanceTimersByTime(9999)
  for (let i = 0; i < 5; i++) await tick()
  expect(closed).toBe(false)
  jest.advanceTimersByTime(1)
  for (let i = 0; i < 10; i++) await tick()
  expect(closed).toBe(true)
  expect(warnings()).toEqual(["tracing: span export failed: export timed out after 10000 ms"])
  processor.onEnd(span(1))
  await tick()
  expect(warnings()).toHaveLength(1)
})

test("the OTLP exporter ends by its own timeout, which may be longer than 10000 ms and leaves room for the retry", async () => {
  const original = globalThis.fetch
  const statuses = [503, 200]
  globalThis.fetch = (() => {
    const status = statuses.shift()!
    return new Promise<Response>((resolve) => setTimeout(() => resolve(new Response(null, { status })), 15_000))
  }) as unknown as typeof fetch
  try {
    const log = createLogger({ sink: { write: () => {} } })
    const { processor, warnings } = setup(
      createOtlpExporter({ endpoint: "http://localhost/v1/traces", timeout: 30_000 }, {}, log)!,
    )
    processor.onEnd(span(1))
    let flushed = false
    const flush = processor.flush().then(() => (flushed = true))
    for (let second = 0; second < 30; second++) {
      jest.advanceTimersByTime(1000)
      for (let i = 0; i < 20; i++) await tick()
    }
    expect(flushed).toBe(false)
    for (let second = 0; second < 5; second++) {
      jest.advanceTimersByTime(1000)
      for (let i = 0; i < 20; i++) await tick()
    }
    await flush
    expect(statuses).toEqual([])
    expect(warnings()).toEqual([])
  } finally {
    globalThis.fetch = original
  }
})

test("the timer and every export run through detach, outside the request's async context", async () => {
  const calls: string[] = []
  let detached = false
  const processor = createBatchProcessor({
    resource: {},
    log: createLogger({ sink: { write: () => {} } }),
    interval: 5000,
    detach: (fn) => {
      detached = true
      try {
        return fn()
      } finally {
        detached = false
      }
    },
  })
  processor.addExporter({ export: async () => void calls.push(detached ? "export detached" : "export in context") })
  const original = globalThis.setInterval
  globalThis.setInterval = ((...args: Parameters<typeof original>) => (
    calls.push(detached ? "timer detached" : "timer in context"),
    original(...args)
  )) as typeof original
  try {
    processor.onEnd(span(1))
  } finally {
    globalThis.setInterval = original
  }
  jest.advanceTimersByTime(5000)
  await tick()
  for (let i = 0; i < 512; i++) processor.onEnd(span(i))
  processor.onEnd(span(1))
  await processor.flush()
  await processor.close()
  expect(calls).toEqual(["timer detached", "export detached", "export detached", "export detached"])
})
