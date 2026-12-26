import { afterEach, expect, spyOn, test } from "bun:test"
import { createError, type HamurError } from "../app/error.ts"
import { isLiveQuery, type LiveQuery } from "../app/live-query.ts"
import { serverLiveStub } from "../app/server-function-live.ts"
import { type Handler, type LiveHandler } from "../app/server-function.ts"
import { createEvent } from "../server/event.ts"
import { addPublisher, setTopicRelay, subscribe } from "../server/websocket.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { stringify } from "../shared/serialize.ts"
import { defineHandler, lazyFunction, nameServerFunction, runServerFunction, streamAnswer } from "./function.ts"
import { createAppHandler } from "./handler.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const ID = "0123456789abcdef"
const URL_OF = `/_hamur/fn/${ID}`
const REFUSED = diagnostic(
  "HAMUR_E2092",
  "live cannot be used with route, raw, websocket, jsonRpc, batch, cache, prerender, output or form: a live handler answers its own stream",
)

const restores: Array<() => void> = []
afterEach(() => restores.splice(0).forEach((restore) => restore()))

const text: StandardSchemaV1<unknown, string> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) => (typeof value === "string" ? { value } : { issues: [{ message: "Expected a string" }] }),
  },
}

function app(fns: Record<string, Handler<never, unknown>>) {
  const serverFunctions = new Map(
    Object.entries(fns).map(([id, fn]) => [
      id,
      { name: `ticks.${id}`, label: `ticks.ts#${id}`, method: fn.method, load: async () => fn },
    ]),
  )
  return createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverFunctions,
    server: { logLevel: "silent" },
  })
}

function throughHandler(fns: Record<string, Handler<never, unknown>>) {
  const handler = app(fns)
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((input: string, init?: RequestInit) =>
    handler.fetch(new Request(new URL(input, "http://localhost"), init))) as typeof fetch)
  restores.push(() => fetchSpy.mockRestore())
  return fetchSpy
}

/** The waits of a live query (1 s and longer) are kept to run by hand; shorter timers run as usual. */
function backoffs() {
  const real = globalThis.setTimeout
  const waits: Array<{ ms: number; run: () => void }> = []
  const spy = spyOn(globalThis, "setTimeout").mockImplementation(((
    run: () => void,
    ms?: number,
    ...rest: unknown[]
  ) => {
    if ((ms ?? 0) < 1000) return real(run, ms, ...rest)
    waits.push({ ms: ms!, run })
    return 0
  }) as typeof setTimeout)
  restores.push(() => spy.mockRestore())
  return waits
}

function gate<T = void>() {
  let open!: (value: T) => void
  const promise = new Promise<T>((resolve) => (open = resolve))
  return { promise, open }
}

/** Resolves with the first `count` values `query` delivers to a subscriber. */
function values<T>(query: LiveQuery<T>, count: number): { done: Promise<T[]>; stop: () => void } {
  const seen: T[] = []
  let finish!: (list: T[]) => void
  const done = new Promise<T[]>((resolve) => (finish = resolve))
  const stop = query.subscribe((value) => {
    seen.push(value)
    if (seen.length === count) finish(seen)
  })
  return { done, stop }
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

async function until(check: () => boolean): Promise<void> {
  for (const start = Date.now(); !check();) {
    if (Date.now() - start > 1000) throw new Error("timed out")
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
}

const liveStub = <I, T>(id = ID) =>
  serverLiveStub<I, T>(id, {
    method: "GET",
    url: `/_hamur/fn/${id}`,
    label: "ticks.ts#ticks",
    live: true,
  }) as unknown as LiveHandler<I, T>

let cases = 0
/** Each test of the client stub has its own handler id, so the shared table never hands it another test's query. */
const caseId = () => (0xc663000 + ++cases).toString(16).padStart(16, "0")

test("defineHandler refuses a live handler that is no async generator, has another method, or takes the keys of another answer", () => {
  const define = (options: object) => () =>
    defineHandler({
      live: true,
      async *handler() {
        yield 1
      },
      ...options,
    } as never)
  expect(define({ handler: () => 1 })).toThrow(
    diagnostic("HAMUR_E2100", "live needs handler to be an async generator function (async function*)"),
  )
  expect(
    define({
      async handler() {
        return 1
      },
    }),
  ).toThrow(diagnostic("HAMUR_E2100", "live needs handler to be an async generator function (async function*)"))
  expect(define({ method: "POST" })).toThrow(diagnostic("HAMUR_E2091", 'live needs method "GET"'))
  for (const extra of [
    { route: "/ticks" },
    { raw: true },
    { websocket: {} },
    { batch: true },
    { cache: { maxAge: 1 } },
    { prerender: true },
    { output: text },
    { form: { maxFiles: 1 } },
  ]) {
    expect(define(extra), JSON.stringify(Object.keys(extra))).toThrow(REFUSED)
  }
  const fn = defineHandler({
    live: true,
    method: "GET",
    input: text,
    timeout: 5,
    async *handler(room) {
      yield room
    },
  })
  expect(fn.method).toBe("GET")
})

test("the endpoint answers GET with the stream and cache-control: no-store; a POST answers 405", async () => {
  const handler = app({
    [ID]: defineHandler({
      live: true,
      async *handler(input: { room: string }) {
        yield `${input.room}:1`
        yield `${input.room}:2`
      },
    }),
  })
  const response = await handler.fetch(
    new Request(`http://localhost${URL_OF}?input=${encodeURIComponent(stringify({ room: "a" }, "input"))}`),
  )
  expect([
    response.status,
    response.headers.get("content-type"),
    response.headers.get("x-hamur-fn"),
    response.headers.get("cache-control"),
  ]).toEqual([200, "text/event-stream; charset=utf-8", "stream", "no-store"])
  expect(await response.text()).toBe(
    `data: ${stringify("a:1", "chunk")}\n\ndata: ${stringify("a:2", "chunk")}\n\nevent: end\ndata: \n\n`,
  )
  const posted = await handler.fetch(
    new Request(`http://localhost${URL_OF}`, {
      method: "POST",
      body: "{}",
      headers: { "content-type": "application/json" },
    }),
  )
  expect([posted.status, posted.headers.get("allow")]).toEqual([405, "GET, HEAD"])
})

test("in process the call is a LiveQuery that runs nothing until read, awaits the first value and closes the generator; one request runs it once per input", async () => {
  const log: string[] = []
  const ticks = defineHandler({
    live: true,
    async *handler(input: { room: string }) {
      try {
        log.push(`start ${input.room}`)
        yield `${input.room}:1`
        log.push("after the first value")
        yield `${input.room}:2`
      } finally {
        log.push("finally")
      }
    },
  })
  nameServerFunction(ticks, { id: ID, label: "ticks.ts#ticks", url: URL_OF })
  const event = createEvent(new Request("http://localhost/page"))
  const query = ticks({ room: "a" }, { event })
  expect(isLiveQuery(query)).toBe(true)
  await flush()
  expect(log).toEqual([])
  expect(await query).toBe("a:1")
  await flush()
  expect(log).toEqual(["start a", "finally"])
  expect([query.current, query.connected, query.error]).toEqual(["a:1", false, undefined])
  expect(await ticks({ room: "a" }, { event })).toBe("a:1")
  const heard: string[] = []
  ticks({ room: "a" }, { event }).subscribe((value) => heard.push(value))
  await flush()
  expect(heard).toEqual(["a:1"])
  expect(log).toEqual(["start a", "finally"])
})

test("the door's lazy reference of a live handler returns a LiveQuery at once and loads the definition at the first read", async () => {
  let loads = 0
  const ticks = defineHandler({
    live: true,
    async *handler(input: { room: string }) {
      yield `${input.room}:1`
    },
  })
  nameServerFunction(ticks, { id: ID, label: "ticks.ts#ticks", url: URL_OF })
  const lazy = lazyFunction(
    { id: ID, method: "GET", label: "ticks.ts#ticks", url: URL_OF, live: true },
    async () => (loads++, ticks),
  ) as unknown as LiveHandler<{ room: string }, string>
  const query = lazy({ room: "b" }, { event: createEvent(new Request("http://localhost/page")) })
  expect([isLiveQuery(query), loads]).toEqual([true, 0])
  expect(await query).toBe("b:1")
  expect(loads).toBe(1)
})

test("in process a generator that returns before a value rejects with a 500 naming it", async () => {
  const nothing = { yet: true }
  const empty = defineHandler({
    live: true,
    async *handler() {
      if (nothing.yet) return
      yield 1
    },
  })
  nameServerFunction(empty, { id: ID, label: "ticks.ts#empty", url: URL_OF })
  const error = (await empty(undefined, { event: createEvent(new Request("http://localhost/")) }).then(
    () => undefined,
    (reason: unknown) => reason,
  )) as HamurError
  expect([error.status, error.message]).toEqual([500, "ticks.ts#empty ended before its first value"])
})

test("two calls with one input share one LiveQuery and one request; a later yield reaches both subscribers; it closes a microtask after the last unsubscribe", async () => {
  const next = gate<number>()
  const own = caseId()
  const fetchSpy = throughHandler({
    [own]: defineHandler({
      live: true,
      async *handler(input: { room: string }, { signal }) {
        yield `${input.room}:1`
        yield `${input.room}:${await next.promise}`
        await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }))
      },
    }),
  })
  const ticks = liveStub<{ room: string }, string>(own)
  const first = ticks({ room: "a" })
  expect(ticks({ room: "a" })).toBe(first)
  expect(ticks({ room: "b" })).not.toBe(first)
  const one = values(first, 2)
  const two = values(ticks({ room: "a" }), 2)
  expect(await first).toBe("a:1")
  expect(first.connected).toBe(true)
  next.open(2)
  expect(await one.done).toEqual(["a:1", "a:2"])
  expect(await two.done).toEqual(["a:1", "a:2"])
  expect(first.current).toBe("a:2")
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(String(fetchSpy.mock.calls[0]![0])).toBe(
    `/_hamur/fn/${own}?input=${encodeURIComponent(stringify({ room: "a" }, "input"))}`,
  )
  one.stop()
  await flush()
  expect(first.connected).toBe(true)
  two.stop()
  await Promise.resolve()
  expect(first.connected).toBe(false)
  expect(ticks({ room: "a" })).toBe(first)
  const again = values(ticks({ room: "a" }), 1)
  expect(await again.done).toEqual(["a:1"])
  expect(fetchSpy).toHaveBeenCalledTimes(2)
  again.stop()
})

test("an event: error below 500 before any value rejects the thenable, sets error and does not reconnect", async () => {
  const waits = backoffs()
  const own = caseId()
  const fetchSpy = throughHandler({
    [own]: defineHandler({
      live: true,
      async *handler() {
        const refused = true
        if (refused) throw createError({ status: 401, message: "Sign in" })
        yield 1
      },
    }),
  })
  const query = liveStub<undefined, number>(own)()
  const error = (await query.then(
    () => undefined,
    (reason: unknown) => reason,
  )) as HamurError
  expect([error.status, error.message]).toEqual([401, "Sign in"])
  await flush()
  expect([query.error?.status, query.connected, waits.length]).toEqual([401, false, 0])
  expect(fetchSpy).toHaveBeenCalledTimes(1)
})

test("a 503 sets error and reconnects after 1 s; the generator starts again and its first value clears the error", async () => {
  const waits = backoffs()
  let runs = 0
  const own = caseId()
  const fetchSpy = throughHandler({
    [own]: defineHandler({
      live: true,
      async *handler(_: unknown, { signal }) {
        if (++runs === 1) throw createError({ status: 503, message: "Busy" })
        yield "back"
        await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }))
      },
    }),
  })
  const query = liveStub<undefined, string>(own)()
  const heard = values(query, 1)
  const error = (await query.then(
    () => undefined,
    (reason: unknown) => reason,
  )) as HamurError
  expect(error.status).toBe(503)
  await flush()
  expect(waits.map(({ ms }) => ms)).toEqual([1000])
  expect(query.error?.status).toBe(503)
  waits.shift()!.run()
  expect(await heard.done).toEqual(["back"])
  expect([query.current, query.error, fetchSpy.mock.calls.length]).toEqual(["back", undefined, 2])
  heard.stop()
})

test("a reconnect sends the input the key was made from, to the client middleware too, not the object as it is now", async () => {
  const waits = backoffs()
  let runs = 0
  const own = caseId()
  const fetchSpy = throughHandler({
    [own]: defineHandler({
      live: true,
      async *handler(_: unknown, { signal }) {
        if (++runs === 1) throw createError({ status: 503, message: "Busy" })
        yield "back"
        await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }))
      },
    }),
  })
  const seen: unknown[] = []
  const stub = serverLiveStub<{ page: number }, string>(own, {
    method: "GET",
    url: `/_hamur/fn/${own}`,
    live: true,
    middleware: [
      {
        client: ({ input, next }) => {
          seen.push(input)
          return next()
        },
      },
    ],
  }) as unknown as LiveHandler<{ page: number }, string>
  const input = { page: 1 }
  const query = stub(input)
  const heard = values(query, 1)
  await query.then(
    () => undefined,
    () => undefined,
  )
  await flush()
  input.page = 2
  waits.shift()!.run()
  expect(await heard.done).toEqual(["back"])
  const sent = fetchSpy.mock.calls.map(([url]) => new URL(String(url), "http://localhost").searchParams.get("input"))
  expect(sent).toEqual([stringify({ page: 1 }, "input"), stringify({ page: 1 }, "input")])
  expect(seen).toEqual([{ page: 1 }, { page: 1 }])
  heard.stop()
})

test("event: end sets connected to false, keeps current and does not reconnect", async () => {
  const waits = backoffs()
  const own = caseId()
  const fetchSpy = throughHandler({
    [own]: defineHandler({
      live: true,
      async *handler() {
        yield "only"
      },
    }),
  })
  const query = liveStub<undefined, string>(own)()
  const heard = values(query, 1)
  expect(await heard.done).toEqual(["only"])
  await until(() => !query.connected)
  await flush()
  expect([query.current, query.connected, waits.length, fetchSpy.mock.calls.length]).toEqual(["only", false, 0, 1])
  heard.stop()
})

test("a live handler's timeout bounds the time to its first value: the deadline is cleared once it is sent", async () => {
  const next = gate()
  const handler = app({
    [ID]: defineHandler({
      live: true,
      timeout: 5,
      async *handler() {
        yield 1
        await next.promise
        yield 2
      },
    }),
  })
  const set = spyOn(globalThis, "setTimeout")
  const clear = spyOn(globalThis, "clearTimeout")
  restores.push(() => (set.mockRestore(), clear.mockRestore()))
  const response = await handler.fetch(new Request(`http://localhost${URL_OF}`))
  const deadline = set.mock.results[set.mock.calls.findIndex(([, ms]) => ms === 5000)]?.value
  expect(deadline).toBeDefined()
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
  let received = ""
  while (!received.includes(`data: ${stringify(1, "chunk")}\n\n`)) received += (await reader.read()).value ?? ""
  expect(clear.mock.calls.some(([id]) => id === deadline)).toBe(true)
  next.open()
  for (let step = await reader.read(); !step.done; step = await reader.read()) received += step.value
  expect(received).toContain(`data: ${stringify(2, "chunk")}\n\nevent: end`)
})

test("a first value later than the live handler's timeout answers the 504 as event: error, even when the generator ignores its signal", async () => {
  const waits = backoffs()
  const late = gate()
  const own = caseId()
  throughHandler({
    [own]: defineHandler({
      live: true,
      timeout: 0.01,
      async *handler() {
        await late.promise
        yield 1
      },
    }),
  })
  const query = liveStub<undefined, number>(own)()
  const status = await query.then(
    () => 0,
    (reason: HamurError) => reason.status,
  )
  late.open()
  expect([status, query.error?.status]).toEqual([504, 504])
  await flush()
  expect(waits.length).toBeLessThanOrEqual(1)
})

test("types: the call is a LiveQuery of the serialized yield, awaiting gives the value, and as a Handler it feeds useAsyncData's inference", () => {
  const types = async () => {
    const ticks = defineHandler({
      live: true,
      async *handler(input: { room: string }) {
        yield { at: new Date(), n: 1 }
      },
    })
    const query: LiveQuery<{ at: Date; n: number }> = ticks({ room: "a" })
    const first: { at: Date; n: number } = await ticks({ room: "a" })
    const read = <I, R>(fn: Handler<I, R>, input: NoInfer<I>): R => [fn, input] as never
    const data: { at: Date; n: number } = read(ticks, { room: "a" })
    // @ts-expect-error room is a string
    read(ticks, { room: 1 })
    // @ts-expect-error the input is required
    ticks()
    defineHandler({
      // @ts-expect-error a live handler is an async generator
      live: true,
      async handler() {
        return 1
      },
    })
    return [query, first, data]
  }
  expect(typeof types).toBe("function")
})

test("a client that cancels the answer aborts the live handler's ctx.signal, so a generator awaiting inside ends, and a signal read only then is aborted", async () => {
  const own = caseId()
  const left = gate()
  const seen: boolean[] = []
  const handler = app({
    [own]: defineHandler({
      live: true,
      async *handler(_: undefined, ctx) {
        try {
          yield 1
          await left.promise
          seen.push(ctx.signal.aborted)
        } finally {
          seen.push(true)
        }
      },
    }),
  })
  const response = await handler.fetch(new Request(`http://localhost/_hamur/fn/${own}`))
  const reader = response.body!.getReader()
  await reader.read()
  await new Promise((resolve) => setTimeout(resolve, 5))
  await reader.cancel()
  left.open()
  await until(() => seen.length === 2)
  expect(seen).toEqual([true, true])
})

test("two handlers on one event: a client that leaves one stream aborts that call's ctx.signal only, and a handler that returns another's stream both", async () => {
  const event = createEvent(new Request("http://localhost/"))
  const signals: Record<string, AbortSignal> = {}
  const stream = (name: string) =>
    defineHandler({
      handler: (_: undefined, { signal }) => {
        signals[name] = signal
        return (async function* () {
          yield name
        })()
      },
    }) as unknown as Handler<unknown, unknown>
  const inner = stream("inner")
  const outer = defineHandler({
    handler: (_: undefined, { signal }) => {
      signals.outer = signal
      return runServerFunction(inner, undefined, event)
    },
  }) as unknown as Handler<unknown, unknown>
  await runServerFunction(stream("other"), undefined, event)
  const source = (await runServerFunction(outer, undefined, event)) as AsyncIterable<unknown>
  const answer = streamAnswer(event, source, { fail: async () => createError({ status: 500 }) })
  await answer.body!.cancel()
  expect([signals.inner!.aborted, signals.outer!.aborted, signals.other!.aborted]).toEqual([true, true, false])
})

/** The topics the process reads from now on. */
function topicsInUse(): Set<string> {
  const used = new Set<string>()
  setTopicRelay({ send: async () => {}, use: (topic, on) => void (on ? used.add(topic) : used.delete(topic)) })
  used.clear()
  restores.push(
    () => setTopicRelay(undefined),
    addPublisher(() => {}),
  )
  return used
}

test("a server render that took the first value, or failed, leaves no subscription the generator had not read; the request and its other calls run on", async () => {
  const used = topicsInUse()
  const request = new AbortController()
  const event = createEvent(new Request("http://localhost/page", { signal: request.signal }))
  let other!: AbortSignal
  const plain = defineHandler({ handler: (_: undefined, { signal }) => void (other = signal) })
  await runServerFunction(plain as unknown as Handler<unknown, unknown>, undefined, event)
  const topics: string[] = []
  const live = defineHandler({
    live: true,
    async *handler(input: { fail: boolean }, { signal }) {
      const messages = subscribe(`render:${input.fail}`, { signal })
      topics.push(...used)
      if (input.fail) throw createError({ status: 409, message: "Taken" })
      yield "first"
      for await (const message of messages) yield String(message)
    },
  })
  expect(await live({ fail: false }, { event })).toBe("first")
  expect(used.size).toBe(0)
  const failed = live({ fail: true }, { event }).then(
    () => undefined,
    (reason: unknown) => (reason as HamurError).status,
  )
  expect(await failed).toBe(409)
  expect(used.size).toBe(0)
  expect(topics).toEqual(["render:false", "render:true"])
  expect([other.aborted, event.request.signal.aborted]).toEqual([false, false])
})

test("a live answer that its client left, that ended or that failed leaves no subscription the generator had not read", async () => {
  const used = topicsInUse()
  const own = caseId()
  const handler = app({
    [own]: defineHandler({
      live: true,
      async *handler(input: string, { signal }) {
        const messages = subscribe(`answer:${input}`, { signal })
        yield "first"
        if (input === "ended") return
        if (input === "failed") throw createError({ status: 409, message: "Taken" })
        for await (const message of messages) yield String(message)
      },
    }),
  })
  const open = (input: string) =>
    handler.fetch(
      new Request(`http://localhost/_hamur/fn/${own}?input=${encodeURIComponent(stringify(input, "input"))}`),
    )
  expect(await (await open("ended")).text()).toContain("event: end")
  expect(await (await open("failed")).text()).toContain("event: error")
  await until(() => used.size === 0)
  const reader = (await open("left")).body!.getReader()
  await reader.read()
  expect([...used]).toEqual(["answer:left"])
  await reader.cancel()
  await until(() => used.size === 0)
})
