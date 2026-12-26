import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { createError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { createEvent, eventInternals } from "./event.ts"
import { createEventStream, createStream, openEventStream } from "./stream.ts"

const decoder = new TextDecoder()

async function readFor(body: ReadableStream<Uint8Array>, ms: number, until?: string): Promise<string> {
  const reader = body.getReader()
  let text = ""
  const end = Date.now() + ms
  while (Date.now() < end && !(until && text.includes(until))) {
    const step = await Promise.race([reader.read(), Bun.sleep(end - Date.now()).then(() => undefined)])
    if (!step || step.done) break
    text += decoder.decode(step.value)
  }
  reader.releaseLock()
  return text
}

describe("heartbeat", () => {
  test("a reader sees : ping lines between pushed frames", async () => {
    const stream = createEventStream(createEvent(new Request("http://localhost/")), { heartbeat: 20 })
    const body = stream.send().body!
    stream.push("one")
    setTimeout(() => stream.push("two"), 90)
    const text = await readFor(body, 5_000, "data: two\n\n")
    stream.close()
    const one = text.indexOf("data: one\n\n")
    const two = text.indexOf("data: two\n\n")
    expect(one).toBe(0)
    expect(two).toBeGreaterThan(one)
    expect(text.slice(one, two)).toContain(": ping\n\n")
    expect(text.replaceAll(": ping\n\n", "")).toStartWith("data: one\n\ndata: two\n\n")
  })

  test("heartbeat: false and 0 send no ping", async () => {
    for (const heartbeat of [false, 0] as const) {
      const stream = createEventStream(createEvent(new Request("http://localhost/")), { heartbeat })
      const body = stream.send().body!
      stream.push("one")
      const text = await readFor(body, 100)
      stream.close()
      expect(text).toBe("data: one\n\n")
    }
  })
})

describe("heartbeat values", () => {
  test("a value outside false, 0 and 1 to 2147483647 throws", () => {
    const event = createEvent(new Request("http://localhost/"))
    for (const heartbeat of [-1, 1.5, 2147483648, Infinity, NaN, "10"]) {
      expect(() => createEventStream(event, { heartbeat: heartbeat as number })).toThrow(
        new DiagnosticError(
          "HAMUR_E2355",
          `heartbeat must be false, 0 or an integer from 1 to 2147483647 milliseconds; got ${String(heartbeat)}`,
        ),
      )
    }
    expect(() => createEventStream(event, { heartbeat: 2147483647 }).close()).not.toThrow()
  })

  test("the timer starts with send(), so a stream never returned leaves no interval", () => {
    const intervals = spyOn(globalThis, "setInterval")
    try {
      createEventStream(createEvent(new Request("http://localhost/")), { heartbeat: 5 })
      expect(intervals).not.toHaveBeenCalled()
      const stream = createEventStream(createEvent(new Request("http://localhost/")), { heartbeat: 5 })
      stream.send()
      stream.send()
      expect(intervals).toHaveBeenCalledTimes(1)
      stream.close()
    } finally {
      intervals.mockRestore()
    }
  })
})

describe("the heartbeat timer and backpressure", () => {
  const original = globalThis.ReadableStream
  afterEach(() => {
    globalThis.ReadableStream = original
  })

  function stub() {
    const state = {
      enqueued: 0,
      closed: 0,
      desiredSize: 1,
      source: undefined as UnderlyingDefaultSource<Uint8Array> | undefined,
    }
    const controller = {
      enqueue: () => void state.enqueued++,
      close: () => void state.closed++,
      error: () => {},
      get desiredSize() {
        return state.desiredSize
      },
    }
    globalThis.ReadableStream = class {
      constructor(source: UnderlyingDefaultSource<Uint8Array>) {
        state.source = source
        source.start?.(controller as unknown as ReadableStreamDefaultController<Uint8Array>)
      }
    } as unknown as typeof ReadableStream
    return state
  }

  test("no ping while the queue is full", async () => {
    const state = stub()
    const stream = openEventStream(createEvent(new Request("http://localhost/")), undefined, { heartbeat: 5 })
    stream.send()
    state.desiredSize = 0
    await Bun.sleep(40)
    expect(state.enqueued).toBe(0)
    state.desiredSize = 1
    await Bun.sleep(20)
    expect(state.enqueued).toBeGreaterThan(0)
    stream.close()
  })

  test("nothing is enqueued after close()", async () => {
    const state = stub()
    const stream = openEventStream(createEvent(new Request("http://localhost/")), undefined, { heartbeat: 5 })
    stream.send()
    await Bun.sleep(20)
    stream.close()
    const count = state.enqueued
    await Bun.sleep(40)
    expect(state.enqueued).toBe(count)
  })

  test("nothing is enqueued after the body is cancelled", async () => {
    const state = stub()
    let gone = 0
    openEventStream(createEvent(new Request("http://localhost/")), () => void gone++, { heartbeat: 5 }).send()
    await Bun.sleep(20)
    expect(state.enqueued).toBeGreaterThan(0)
    await state.source!.cancel?.(undefined)
    const count = state.enqueued
    await Bun.sleep(40)
    expect(state.enqueued).toBe(count)
    expect(gone).toBe(1)
  })

  test("nothing is enqueued after the request aborts", async () => {
    const state = stub()
    const abort = new AbortController()
    openEventStream(createEvent(new Request("http://localhost/", { signal: abort.signal })), undefined, {
      heartbeat: 5,
    }).send()
    await Bun.sleep(20)
    abort.abort()
    expect(state.closed).toBe(1)
    const count = state.enqueued
    await Bun.sleep(40)
    expect(state.enqueued).toBe(count)
  })
})

describe("push fields, backpressure and onClosed", () => {
  const open = (init?: RequestInit) =>
    createEventStream(createEvent(new Request("http://localhost/", init)), { heartbeat: false })
  const readAll = async (body: ReadableStream<Uint8Array>, until: string) => {
    const reader = body.getReader()
    let text = ""
    while (!text.includes(until)) text += decoder.decode((await reader.read()).value)
    reader.releaseLock()
    return text
  }
  const pending = async (promise: Promise<void>) =>
    (await Promise.race([promise.then(() => false), Bun.sleep(20).then(() => true)])) as boolean

  test("id, event, retry and data are written in that order", async () => {
    const stream = open()
    const body = stream.send().body!
    void stream.push("x", { retry: 3000, event: "tick", id: "7" })
    expect(await readAll(body, "data: x\n\n")).toBe("id: 7\nevent: tick\nretry: 3000\ndata: x\n\n")
    stream.close()
  })

  test("an object as data stays data: push({ id: 1 }) sends the JSON", async () => {
    const stream = open()
    const body = stream.send().body!
    void stream.push({ id: 1 })
    expect(await readAll(body, "\n\n")).toBe('data: {"id":1}\n\n')
    stream.close()
  })

  test("an id or event with CR, LF or NUL and a bad retry throw a coded error and write nothing", async () => {
    const stream = open()
    const body = stream.send().body!
    expect(() => stream.push("x", { id: "a\nb" })).toThrow(
      new DiagnosticError("HAMUR_E2353", "The event stream id must be a string without CR, LF or NUL"),
    )
    expect(() => stream.push("x", { retry: -1 })).toThrow(
      new DiagnosticError(
        "HAMUR_E2354",
        "The event stream retry must be a non-negative integer of milliseconds; got -1",
      ),
    )
    for (const options of [
      { id: "a\nb" },
      { id: "a\rb" },
      { id: "a\0b" },
      { event: "a\nb" },
      { retry: -1 },
      { retry: 1.5 },
      { retry: Number.NaN },
      { retry: "5" as unknown as number },
    ]) {
      expect(() => stream.push("x", options)).toThrow(DiagnosticError)
    }
    void stream.push("ok")
    expect(await readAll(body, "\n\n")).toBe("data: ok\n\n")
    stream.close()
  })

  test("await push stays pending while the queue is full and resolves after one read", async () => {
    const stream = open()
    const body = stream.send().body!
    const first = stream.push("a")
    expect(await pending(first)).toBe(true)
    const reader = body.getReader()
    expect(decoder.decode((await reader.read()).value)).toBe("data: a\n\n")
    await first
    const second = stream.push("b")
    const third = stream.push("c")
    expect(await pending(second)).toBe(true)
    expect(decoder.decode((await reader.read()).value)).toBe("data: b\n\n")
    expect(decoder.decode((await reader.read()).value)).toBe("data: c\n\n")
    await Promise.all([second, third])
    stream.close()
  })

  test("a push after close resolves at once and writes nothing", async () => {
    const stream = open()
    const body = stream.send().body!
    stream.close()
    await stream.push("late")
    expect(await readFor(body, 20)).toBe("")
  })

  test("a push after close does not look at what it was given", async () => {
    const stream = open()
    stream.close()
    await stream.push(1n)
    await stream.push("late", { id: "a\nb" })
  })

  test("a pending push resolves when the stream ends", async () => {
    const stream = open()
    stream.send()
    const pushed = stream.push("a")
    expect(await pending(pushed)).toBe(true)
    stream.close()
    await pushed
  })

  test("onClosed runs once after close()", () => {
    const stream = open()
    stream.send()
    let calls = 0
    stream.onClosed(() => void calls++)
    expect(calls).toBe(0)
    stream.close()
    stream.close()
    expect(calls).toBe(1)
  })

  test("onClosed runs once after a body cancel", async () => {
    const stream = open()
    const body = stream.send().body!
    let calls = 0
    stream.onClosed(() => void calls++)
    await body.cancel()
    stream.close()
    expect(calls).toBe(1)
  })

  test("onClosed runs once after a request abort", () => {
    const abort = new AbortController()
    const stream = open({ signal: abort.signal })
    stream.send()
    let calls = 0
    stream.onClosed(() => void calls++)
    abort.abort()
    abort.abort()
    stream.close()
    expect(calls).toBe(1)
  })

  test("a stream created after the request aborted closes on the next microtask: onClosed once, push enqueues nothing, no interval", async () => {
    const abort = new AbortController()
    abort.abort()
    const intervals = spyOn(globalThis, "setInterval")
    try {
      let gone = 0
      const stream = openEventStream(
        createEvent(new Request("http://localhost/", { signal: abort.signal })),
        () => void gone++,
        { heartbeat: 5 },
      )
      let before = 0
      stream.onClosed(() => void before++)
      const body = stream.send().body!
      let pushed = false
      void stream.push("early").then(() => (pushed = true))
      await Promise.resolve()
      expect(pushed).toBe(true)
      expect([before, gone]).toEqual([1, 1])
      let after = 0
      stream.onClosed(() => void after++)
      await Promise.resolve()
      expect(after).toBe(1)
      await stream.push("late")
      stream.close()
      expect([before, after, gone]).toEqual([1, 1, 1])
      expect(intervals).not.toHaveBeenCalled()
      expect(await body.getReader().read()).toEqual({ done: true, value: undefined })
    } finally {
      intervals.mockRestore()
    }
  })

  test("onClosed registered after the end runs on the next microtask, once; a throwing callback does not stop the others", async () => {
    const stream = open()
    stream.send()
    const seen: string[] = []
    const error = spyOn(console, "error").mockImplementation(() => {})
    try {
      stream.onClosed(() => {
        throw new Error("boom")
      })
      stream.onClosed(() => void seen.push("second"))
      stream.close()
      expect(seen).toEqual(["second"])
      stream.onClosed(() => void seen.push("late"))
      expect(seen).toEqual(["second"])
      await Promise.resolve()
      expect(seen).toEqual(["second", "late"])
      expect(error).toHaveBeenCalledTimes(1)
    } finally {
      error.mockRestore()
    }
  })
})

describe("createStream", () => {
  const eventOf = (init?: RequestInit) => createEvent(new Request("http://localhost/", init))
  const textOf = async (response: Response) => decoder.decode(await response.arrayBuffer())

  test("the type is options.type, else the handler's, else application/octet-stream, with the no-buffering headers", () => {
    const plain = createStream(eventOf(), () => {})
    expect([
      plain.headers.get("content-type"),
      plain.headers.get("cache-control"),
      plain.headers.get("x-accel-buffering"),
    ]).toEqual(["application/octet-stream", "no-cache", "no"])
    const set = eventOf()
    set.response.headers.set("content-type", "application/x-ndjson")
    expect(createStream(set, () => {}).headers.get("content-type")).toBe("application/x-ndjson")
    expect(createStream(set, () => {}, { type: "text/plain" }).headers.get("content-type")).toBe("text/plain")
    expect(() => createStream(eventOf(), () => {}, { type: 5 as unknown as string })).toThrow(
      new DiagnosticError("HAMUR_E2357", "createStream type must be a content type string"),
    )
  })

  test("write, pipe and the end of the write function end the body", async () => {
    const source = new ReadableStream<string>({
      start(controller) {
        controller.enqueue("b")
        controller.enqueue("c")
        controller.close()
      },
    })
    const response = createStream(eventOf(), async (s) => {
      await s.write("a")
      await s.pipe(source)
      await s.write(new Uint8Array([100]))
    })
    expect(await textOf(response)).toBe("abcd")
  })

  test("write refuses a value that is not a string or a Uint8Array", async () => {
    const response = createStream(eventOf(), async (s) => {
      s.write(5 as unknown as string)
    })
    await expect(response.body!.getReader().read()).rejects.toThrow(
      new DiagnosticError("HAMUR_E2358", "createStream write takes a string or a Uint8Array"),
    )
  })

  test("write waits while the body's desiredSize is not positive", async () => {
    let second = false
    const response = createStream(eventOf(), async (s) => {
      await s.write("a")
      second = true
      await s.write("b")
    })
    await Bun.sleep(30)
    expect(second).toBe(false)
    const reader = response.body!.getReader()
    expect(decoder.decode((await reader.read()).value)).toBe("a")
    expect(decoder.decode((await reader.read()).value)).toBe("b")
    expect(second).toBe(true)
    expect((await reader.read()).done).toBe(true)
  })

  test("an abort runs onAbort once, resolves sleep, cancels pipe and turns later writes into no-ops", async () => {
    const controller = new AbortController()
    let calls = 0
    let cancelled = 0
    let after: { aborted: boolean; slept: boolean } | undefined
    const source = new ReadableStream<string>({ pull: () => new Promise(() => {}), cancel: () => void cancelled++ })
    const response = createStream(
      createEvent(new Request("http://localhost/", { signal: controller.signal })),
      async (s) => {
        s.onAbort(() => void calls++)
        await s.write("first")
        const piping = s.pipe(source)
        await s.sleep(30000)
        await piping
        await s.write("late")
        after = { aborted: s.aborted, slept: true }
      },
    )
    const reader = response.body!.getReader()
    expect(decoder.decode((await reader.read()).value)).toBe("first")
    await Bun.sleep(10)
    controller.abort()
    await Bun.sleep(30)
    expect(after).toEqual({ aborted: true, slept: true })
    expect([calls, cancelled]).toEqual([1, 1])
    expect((await reader.read()).done).toBe(true)
  })

  test("onAbort after the abort runs on the next microtask, once", async () => {
    const controller = new AbortController()
    let calls = 0
    createStream(createEvent(new Request("http://localhost/", { signal: controller.signal })), async (s) => {
      controller.abort()
      await Bun.sleep(5)
      s.onAbort(() => void calls++)
      await Bun.sleep(5)
    })
    await Bun.sleep(30)
    expect(calls).toBe(1)
  })

  test("a throw errors the body and is logged, with no unhandled rejection", async () => {
    const unhandled: unknown[] = []
    const listener = (reason: unknown) => void unhandled.push(reason)
    process.on("unhandledRejection", listener)
    const logged = spyOn(console, "error").mockImplementation(() => {})
    const logs = spyOn(console, "log").mockImplementation(() => {})
    try {
      const response = createStream(eventOf(), async (s) => {
        await s.write("a")
        throw new Error("boom")
      })
      const reader = response.body!.getReader()
      expect(decoder.decode((await reader.read()).value)).toBe("a")
      await expect(reader.read()).rejects.toThrow("boom")
      await Bun.sleep(20)
      expect(unhandled).toEqual([])
      expect(JSON.stringify([...logged.mock.calls, ...logs.mock.calls])).toContain("boom")
    } finally {
      process.off("unhandledRejection", listener)
      logged.mockRestore()
      logs.mockRestore()
    }
  })
})

describe("the generator form of createEventStream", () => {
  const textOf = async (response: Response) => decoder.decode(await response.arrayBuffer())

  test("yielded events arrive in order with their fields, then event: end", async () => {
    const response = createEventStream(createEvent(new Request("http://localhost/")), async function* () {
      yield { data: { n: 1 }, id: "1", retry: 50 }
      yield { data: "two", event: "named" }
      yield { data: { n: 3 }, id: "3" }
    })
    expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
    expect(await textOf(response)).toBe(
      'id: 1\nretry: 50\ndata: {"n":1}\n\nevent: named\ndata: two\n\nid: 3\ndata: {"n":3}\n\nevent: end\ndata: \n\n',
    )
  })

  test("the next value is pulled only once the body read the last one", async () => {
    let pulled = 0
    const response = createEventStream(
      createEvent(new Request("http://localhost/")),
      async function* () {
        for (;;) {
          pulled++
          yield { data: pulled }
        }
      },
      { heartbeat: false },
    )
    const reader = response.body!.getReader()
    await reader.read()
    await Bun.sleep(20)
    const before = pulled
    await Bun.sleep(20)
    expect(pulled).toBe(before)
    expect(before).toBeLessThanOrEqual(3)
    await reader.cancel()
  })

  test("a client that goes calls return(), so finally runs once, and the source's signal aborts", async () => {
    const controller = new AbortController()
    let finallyRuns = 0
    let signal: AbortSignal | undefined
    let ended!: () => void
    const done = new Promise<void>((resolve) => (ended = resolve))
    const response = createEventStream(
      createEvent(new Request("http://localhost/", { signal: controller.signal })),
      async function* (given) {
        signal = given
        try {
          for (let n = 1; ; n++) yield { data: n }
        } finally {
          finallyRuns++
          ended()
        }
      },
      { heartbeat: false },
    )
    const reader = response.body!.getReader()
    expect(decoder.decode((await reader.read()).value)).toBe("data: 1\n\n")
    controller.abort()
    await done
    await Bun.sleep(10)
    expect([finallyRuns, signal?.aborted]).toEqual([1, true])
  })

  test("a cancelled body runs finally once", async () => {
    let finallyRuns = 0
    let ended!: () => void
    const done = new Promise<void>((resolve) => (ended = resolve))
    const response = createEventStream(
      createEvent(new Request("http://localhost/")),
      async function* () {
        try {
          for (let n = 1; ; n++) yield { data: n }
        } finally {
          finallyRuns++
          ended()
        }
      },
      { heartbeat: false },
    )
    const reader = response.body!.getReader()
    await reader.read()
    await reader.cancel()
    await done
    await Bun.sleep(10)
    expect(finallyRuns).toBe(1)
  })

  test("a throw in finally on a disconnect reaches the error hook", async () => {
    const reports: { error: unknown; phase: string; handled?: boolean }[] = []
    const event = createEvent(new Request("http://localhost/"))
    let reported!: () => void
    const done = new Promise<void>((resolve) => (reported = resolve))
    eventInternals(event).settings.telemetry = {
      report: async (error: unknown, _event: unknown, phase: string, options?: { handled?: boolean }) => {
        reports.push({ error, phase, ...options })
        reported()
      },
    } as never
    const response = createEventStream(
      event,
      async function* () {
        try {
          for (let n = 1; ; n++) yield { data: n }
        } finally {
          // oxlint-disable-next-line no-unsafe-finally -- the test is a generator whose cleanup throws
          throw new Error("cleanup failed")
        }
      },
      { heartbeat: false },
    )
    const reader = response.body!.getReader()
    await reader.read()
    await reader.cancel()
    await done
    expect(reports.map(({ error, phase, handled }) => [(error as Error).message, phase, handled])).toEqual([
      ["cleanup failed", "stream", false],
    ])
  })

  test("a stream made on an aborted request closes at once and never starts the source", async () => {
    const controller = new AbortController()
    controller.abort()
    let started = false
    const response = createEventStream(
      createEvent(new Request("http://localhost/", { signal: controller.signal })),
      async function* () {
        started = true
        yield { data: 1 }
      },
    )
    expect(await textOf(response)).toBe("")
    expect(started).toBe(false)
  })

  test("a throw writes the masked event: error, closes and reaches the error hook", async () => {
    const reports: { error: unknown; phase: string; handled?: boolean; masked?: unknown }[] = []
    const eventOf = () => {
      const event = createEvent(new Request("http://localhost/"))
      eventInternals(event).settings.telemetry = {
        report: async (
          error: unknown,
          _event: unknown,
          phase: string,
          options?: { handled?: boolean; masked?: unknown },
        ) => void reports.push({ error, phase, ...options }),
      } as never
      return event
    }
    const plain = await textOf(
      createEventStream(eventOf(), async function* () {
        yield { data: 1 }
        throw new Error("secret detail")
      }),
    )
    expect(plain).toBe('data: 1\n\nevent: error\ndata: {"status":500,"message":"Internal Server Error"}\n\n')
    const shown = await textOf(
      // oxlint-disable-next-line require-yield -- the test is a generator that throws before its first value
      createEventStream(eventOf(), async function* () {
        throw createError({ status: 409, message: "Taken", data: { field: "name" } })
      }),
    )
    expect(shown).toBe('event: error\ndata: {"status":409,"message":"Taken","data":{"field":"name"}}\n\n')
    expect(reports.map(({ phase, handled, masked }) => ({ phase, handled, masked }))).toEqual([
      { phase: "stream", handled: false, masked: { status: 500, message: "Internal Server Error" } },
      { phase: "stream", handled: false, masked: { status: 409, message: "Taken" } },
    ])
    expect((reports[0]!.error as Error).message).toBe("secret detail")
  })

  test("a value without data reaches the error hook as HAMUR_E2356", async () => {
    const reports: unknown[] = []
    const event = createEvent(new Request("http://localhost/"))
    eventInternals(event).settings.telemetry = { report: async (error: unknown) => void reports.push(error) } as never
    await textOf(
      createEventStream(event, async function* () {
        yield { value: 2 } as never
      }),
    )
    expect(reports[0]).toEqual(
      new DiagnosticError("HAMUR_E2356", "createEventStream source must yield objects with data"),
    )
  })

  test("a value without data, or a bad id, writes event: error and runs finally", async () => {
    const report = spyOn(console, "error").mockImplementation(() => {})
    const logs = spyOn(console, "log").mockImplementation(() => {})
    try {
      let finallyRuns = 0
      const missing = await textOf(
        createEventStream(createEvent(new Request("http://localhost/")), async function* () {
          try {
            yield { data: 1 }
            yield { value: 2 } as never
          } finally {
            finallyRuns++
          }
        }),
      )
      expect(missing).toBe('data: 1\n\nevent: error\ndata: {"status":500,"message":"Internal Server Error"}\n\n')
      const badId = await textOf(
        createEventStream(createEvent(new Request("http://localhost/")), async function* () {
          try {
            yield { data: 1, id: "a\nb" }
          } finally {
            finallyRuns++
          }
        }),
      )
      expect(badId).toBe('event: error\ndata: {"status":500,"message":"Internal Server Error"}\n\n')
      expect(finallyRuns).toBe(2)
    } finally {
      report.mockRestore()
      logs.mockRestore()
    }
  })
})
