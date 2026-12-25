import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { createError } from "../../app/error.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { resolveGraphQL, type GraphQLConfig, type ResolvedGraphQLConfig } from "../../config/graphql.ts"
import { createEvent } from "../event.ts"
import { createPlanStore } from "./execute.ts"
import { createGraphQL, createTrustedGraphQL, type CreateGraphQLOptions } from "./http.ts"
import { parse } from "./parser.ts"
import { defineResolvers } from "./resolvers.ts"
import { buildSchema } from "./schema.ts"
import * as subscriptions from "./subscribe.ts"
import { validate } from "./validate.ts"

const sdl = `
scalar Raw
type Query { ok: Boolean }
type Subscription {
  tick(from: Int = 0): Int!
  feed: Item
  broken: Int
  invalid: Raw
  denied: Int
  plain: Int
  stuck: Int
  waits: Int
  fast: Int
}
type Item { name: String! }
`
const compact = buildSchema([{ file: "schema.graphql", document: parse(sdl) }]).compact!

interface Channel extends AsyncIterableIterator<unknown> {
  push(value: unknown): void
  returned: number
}

function channel(): Channel {
  const queue: unknown[] = []
  const waiting: Array<(step: IteratorResult<unknown>) => void> = []
  let done = false
  const self: Channel = {
    returned: 0,
    [Symbol.asyncIterator]() {
      return self
    },
    next() {
      if (done) return Promise.resolve({ done: true, value: undefined })
      if (queue.length) return Promise.resolve({ done: false, value: queue.shift() })
      return new Promise((resolve) => waiting.push(resolve))
    },
    async return() {
      self.returned++
      done = true
      for (const resolve of waiting.splice(0)) resolve({ done: true, value: undefined })
      return { done: true, value: undefined }
    },
    push(value) {
      const resolve = waiting.shift()
      if (resolve) resolve({ done: false, value })
      else queue.push(value)
    },
  }
  return self
}

let sources: Channel[] = []
let signals: AbortSignal[] = []
let log: string[] = []
let pulls = 0

function resolvers() {
  return defineResolvers({
    Query: { ok: () => true },
    Subscription: {
      tick: {
        subscribe: async function* (_parent: unknown, { from }: { from: number }) {
          for (let n = from + 1; n <= from + 2; n++) yield { tick: n }
        },
      },
      feed: {
        subscribe: () => {
          const source = channel()
          sources.push(source)
          return source
        },
        resolve: (event: { name: string }) => event,
      },
      invalid: {
        subscribe: async function* (
          _parent: unknown,
          _args: unknown,
          _context: unknown,
          info: { signal: AbortSignal },
        ) {
          signals.push(info.signal)
          try {
            yield { invalid: 1n }
          } finally {
            log.push("returned")
          }
        },
      },
      broken: {
        subscribe: async function* () {
          yield { broken: 1 }
          throw new Error("password=hunter2")
        },
      },
      denied: {
        subscribe: () => {
          throw createError({ status: 403, message: "Not allowed" })
        },
      },
      plain: { subscribe: () => [1, 2] as never },
      stuck: {
        subscribe: async function* (
          _parent: unknown,
          _args: unknown,
          _context: unknown,
          info: { signal: AbortSignal },
        ) {
          signals.push(info.signal)
          yield { stuck: 1 }
          await new Promise(() => {})
        },
      },
      waits: {
        subscribe: async function* (
          _parent: unknown,
          _args: unknown,
          _context: unknown,
          info: { signal: AbortSignal },
        ) {
          try {
            yield { waits: 1 }
            await new Promise((resolve) => info.signal.addEventListener("abort", resolve))
          } finally {
            log.push("finally")
          }
        },
      },
      fast: {
        subscribe: () => {
          const source: AsyncIterableIterator<{ fast: number }> = {
            [Symbol.asyncIterator]: () => source,
            next: async () => ({ done: false, value: { fast: ++pulls } }),
            return: async () => {
              log.push("fast returned")
              return { done: true, value: undefined }
            },
          }
          return source
        },
      },
    },
  })
}

function setup(config: GraphQLConfig = {}, options: Partial<CreateGraphQLOptions> = {}, trusted = false) {
  const seen: unknown[] = []
  const resolved = resolveGraphQL(
    { maskErrors: true, ...config },
    { dev: false, maxBodySize: 1048576 },
  ) as ResolvedGraphQLConfig
  const server = (trusted ? createTrustedGraphQL : createGraphQL)({
    config: resolved,
    schema: compact,
    resolvers: { resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: resolvers() }) }] },
    parse,
    validate,
    subscriptions,
    onError: (error) => void seen.push(error),
    dev: false,
    ...options,
  })
  const request = (
    body: unknown,
    headers: Record<string, string> = { accept: "text/event-stream" },
    signal?: AbortSignal,
  ) =>
    new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal,
    })
  const serve = (input: Request) => server.serve(createEvent(input, {}))
  return { serve, request, seen }
}

const SSE = { accept: "text/event-stream" }

let errorLog: ReturnType<typeof spyOn>
beforeEach(() => {
  sources = []
  signals = []
  log = []
  pulls = 0
  errorLog = spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => errorLog.mockRestore())

async function until(check: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !check(); i++) await Bun.sleep(5)
  expect(check()).toBe(true)
}

describe("the SSE answer (graphql-sse distinct connections)", () => {
  test("one event: next per source event and event: complete at the end", async () => {
    const { serve, request } = setup()
    const response = await serve(request({ query: "subscription { tick(from: 4) }" }))
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
    expect(response.headers.get("cache-control")).toBe("no-cache")
    expect(await response.text()).toBe(
      'event: next\ndata: {"data":{"tick":5}}\n\nevent: next\ndata: {"data":{"tick":6}}\n\nevent: complete\ndata: \n\n',
    )
  })

  test("GET with accept: text/event-stream, as an EventSource sends it", async () => {
    const { serve } = setup()
    const url = `http://localhost/api/graphql?query=${encodeURIComponent("subscription { tick }")}`
    const response = await serve(new Request(url, { headers: { accept: "text/event-stream" } }))
    expect(await response.text()).toBe(
      'event: next\ndata: {"data":{"tick":1}}\n\nevent: next\ndata: {"data":{"tick":2}}\n\nevent: complete\ndata: \n\n',
    )
  })

  test("a persisted subscription document is answered by documentId, also by the trusted endpoint", async () => {
    const document = parse("subscription Ticks { tick(from: 1) }")
    const documents = { "sha256:abc": { document, depth: 1, aliases: 0 } }
    for (const trusted of [false, true]) {
      const { serve, request } = setup({ documents: trusted ? "trusted" : "any" }, { documents }, trusted)
      const text = await (await serve(request({ documentId: "sha256:abc" }))).text()
      expect(text).toBe(
        'event: next\ndata: {"data":{"tick":2}}\n\nevent: next\ndata: {"data":{"tick":3}}\n\nevent: complete\ndata: \n\n',
      )
    }
  })

  test("a subscription without accept: text/event-stream is 406; a wildcard does not count", async () => {
    const { serve, request } = setup()
    for (const accept of [
      "application/json",
      "application/graphql-response+json",
      "*/*",
      "text/event-stream;q=0, application/json",
    ]) {
      const response = await serve(request({ query: "subscription { tick }" }, { accept }))
      expect(response.status).toBe(406)
      expect(((await response.json()) as { message: string }).message).toBe(
        "A subscription needs accept: text/event-stream",
      )
    }
    const none = await serve(
      new Request("http://localhost/api/graphql", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: '{"query":"subscription { tick }"}',
      }),
    )
    expect(none.status).toBe(406)
  })

  test("a query with accept: text/event-stream alone is 406; a request error before the operation is JSON", async () => {
    const { serve, request } = setup()
    expect((await serve(request({ query: "{ ok }" }))).status).toBe(406)
    expect(
      await (await serve(request({ query: "{ ok }" }, { accept: "text/event-stream, application/json" }))).json(),
    ).toEqual({ data: { ok: true } })
    const broken = await serve(request({ query: "subscription {" }))
    expect(broken.status).toBe(400)
    expect(broken.headers.get("content-type")).toBe("application/graphql-response+json; charset=utf-8")
    const invalid = await serve(request({ query: "subscription { tick feed { name } }" }))
    expect(invalid.status).toBe(422)
  })

  test("a request error of the source stream is one next event without data, then complete", async () => {
    const { serve, request, seen } = setup()
    const denied = await (await serve(request({ query: "subscription { denied }" }))).text()
    expect(denied).toBe(
      'event: next\ndata: {"errors":[{"message":"Not allowed","locations":[{"line":1,"column":16}],"path":["denied"],"extensions":{"status":403}}]}\n\nevent: complete\ndata: \n\n',
    )
    const plain = await (await serve(request({ query: "subscription { plain }" }))).text()
    expect(plain).toBe(
      'event: next\ndata: {"errors":[{"message":"Subscription field must return Async Iterable. Received: [1,2].","locations":[{"line":1,"column":16}],"path":["plain"]}]}\n\nevent: complete\ndata: \n\n',
    )
    expect(seen).toEqual([])
  })

  test("an event that cannot be serialized stops the source and still sends the error and completion", async () => {
    const { serve, request, seen } = setup()
    const response = await serve(request({ query: "subscription { invalid }" }))
    expect(await response.text()).toBe(
      'event: next\ndata: {"errors":[{"message":"Internal server error","extensions":{"code":"INTERNAL_SERVER_ERROR"}}]}\n\nevent: complete\ndata: \n\n',
    )
    expect(seen).toHaveLength(1)
    expect(signals[0]!.aborted).toBe(true)
    await until(() => log.includes("returned"))
    expect(log).toEqual(["returned"])
  })

  test("a failing source stream ends with a masked error result and complete; the error reaches the error hook", async () => {
    const { serve, request, seen } = setup()
    const text = await (await serve(request({ query: "subscription { broken }" }))).text()
    expect(text).toBe(
      'event: next\ndata: {"data":{"broken":1}}\n\nevent: next\ndata: {"errors":[{"message":"Internal server error","extensions":{"code":"INTERNAL_SERVER_ERROR"}}]}\n\nevent: complete\ndata: \n\n',
    )
    expect(seen.map((error) => (error as Error).message)).toEqual(["password=hunter2"])
  })

  test("field errors of an event are masked in that event's result", async () => {
    const { serve, request } = setup()
    const response = await serve(request({ query: "subscription { feed { name } }" }))
    const reader = response.body!.getReader()
    await until(() => sources.length === 1)
    sources[0]!.push({ name: null })
    sources[0]!.push({ name: "b" })
    const decoder = new TextDecoder()
    let text = ""
    while (text.split("\n\n").length < 3) text += decoder.decode((await reader.read()).value)
    expect(text).toBe(
      'event: next\ndata: {"errors":[{"message":"Cannot return null for non-nullable field Item.name.","locations":[{"line":1,"column":23}],"path":["feed","name"]}],"data":{"feed":null}}\n\nevent: next\ndata: {"data":{"feed":{"name":"b"}}}\n\n',
    )
    await reader.cancel()
    await until(() => sources[0]!.returned === 1)
  })
})

describe("heartbeat", () => {
  test("a slow source gets : ping lines between next events; the next/complete framing is unchanged", async () => {
    const { serve, request } = setup({ heartbeat: 20 })
    const response = await serve(request({ query: "subscription { feed { name } }" }))
    const reader = response.body!.getReader()
    await until(() => sources.length === 1)
    sources[0]!.push({ name: "a" })
    setTimeout(() => {
      sources[0]!.push({ name: "b" })
      void sources[0]!.return!()
    }, 90)
    const decoder = new TextDecoder()
    let text = ""
    for (;;) {
      const step = await reader.read()
      if (step.done) break
      text += decoder.decode(step.value)
    }
    const a = text.indexOf('event: next\ndata: {"data":{"feed":{"name":"a"}}}\n\n')
    const b = text.indexOf('event: next\ndata: {"data":{"feed":{"name":"b"}}}\n\n')
    expect(a).toBe(0)
    expect(text.slice(a, b)).toContain(": ping\n\n")
    expect(text.replaceAll(": ping\n\n", "")).toBe(
      'event: next\ndata: {"data":{"feed":{"name":"a"}}}\n\nevent: next\ndata: {"data":{"feed":{"name":"b"}}}\n\nevent: complete\ndata: \n\n',
    )
  })
})

describe("cleanup", () => {
  test("a client disconnect (request abort) calls the source's return() once", async () => {
    const { serve, request } = setup()
    const controller = new AbortController()
    const response = await serve(request({ query: "subscription { feed { name } }" }, SSE, controller.signal))
    const reader = response.body!.getReader()
    await until(() => sources.length === 1)
    sources[0]!.push({ name: "a" })
    expect(new TextDecoder().decode((await reader.read()).value)).toBe(
      'event: next\ndata: {"data":{"feed":{"name":"a"}}}\n\n',
    )
    controller.abort()
    await until(() => sources[0]!.returned === 1)
    expect((await reader.read()).done).toBe(true)
    sources[0]!.push({ name: "late" })
    await Bun.sleep(10)
    expect(sources[0]!.returned).toBe(1)
  })

  test("cancelling the response body calls the source's return()", async () => {
    const { serve, request } = setup()
    const response = await serve(request({ query: "subscription { feed { name } }" }))
    await until(() => sources.length === 1)
    await response.body!.cancel()
    await until(() => sources[0]!.returned === 1)
  })

  test("a disconnect aborts info.signal and ends the loop while the generator waits on a promise that never settles", async () => {
    const { serve, request } = setup()
    const controller = new AbortController()
    const response = await serve(request({ query: "subscription { stuck }" }, SSE, controller.signal))
    const reader = response.body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe('event: next\ndata: {"data":{"stuck":1}}\n\n')
    expect(signals[0]!.aborted).toBe(false)
    controller.abort()
    expect(signals[0]!.aborted).toBe(true)
    expect((await reader.read()).done).toBe(true)
  })

  test("a generator that waits on info.signal runs its finally block on disconnect, also when the body is cancelled", async () => {
    const { serve, request } = setup()
    const response = await serve(request({ query: "subscription { waits }" }))
    const reader = response.body!.getReader()
    await reader.read()
    await reader.cancel()
    await until(() => log.includes("finally"))
  })

  test("the source is pulled only while the body wants more", async () => {
    const { serve, request } = setup()
    const response = await serve(request({ query: "subscription { fast }" }))
    await Bun.sleep(30)
    expect(pulls).toBeLessThanOrEqual(2)
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    let text = ""
    while (text.split("\n\n").length < 4) text += decoder.decode((await reader.read()).value)
    expect(text).toStartWith(
      'event: next\ndata: {"data":{"fast":1}}\n\nevent: next\ndata: {"data":{"fast":2}}\n\nevent: next\ndata: {"data":{"fast":3}}\n\n',
    )
    await Bun.sleep(30)
    expect(pulls).toBeLessThanOrEqual(6)
    await reader.cancel()
    await until(() => log.includes("fast returned"))
  })

  test("a throw before the source stream exists ends the stream with an error result and complete", async () => {
    const schema = buildSchema([{ file: "q.graphql", document: parse("type Query { ok: Boolean }") }]).schema!
    const document = parse("subscription { tick }")
    const operation = document.definitions[0] as never
    const event = createEvent(new Request("http://localhost/api/graphql", { headers: SSE }), {})
    const seen: unknown[] = []
    const response = await subscriptions.serveSubscription({
      event,
      args: {
        schema,
        resolvers: { fields: new Map(), abstract: new Map(), scalars: new Map() },
        document,
        operation,
        plans: createPlanStore(),
        variables: {},
        context: { event },
      },
      maskErrors: true,
      onError: (error) => void seen.push(error),
    })
    expect(await response.text()).toBe(
      'event: next\ndata: {"errors":[{"message":"Internal server error","extensions":{"code":"INTERNAL_SERVER_ERROR"}}]}\n\nevent: complete\ndata: \n\n',
    )
    expect(seen.map((error) => (error as Error).message)).toEqual(["The schema has no subscription root type."])
  })

  test("a subscription field without a subscribe resolver ends the stream with HAMUR_E2383", async () => {
    const schema = buildSchema([
      { file: "q.graphql", document: parse("type Query { ok: Boolean } type Subscription { tick: Int }") },
    ]).schema!
    const document = parse("subscription { tick }")
    const operation = document.definitions[0] as never
    const event = createEvent(new Request("http://localhost/api/graphql", { headers: SSE }), {})
    const seen: unknown[] = []
    const response = await subscriptions.serveSubscription({
      event,
      args: {
        schema,
        resolvers: { fields: new Map(), abstract: new Map(), scalars: new Map() },
        document,
        operation,
        plans: createPlanStore(),
        variables: {},
        context: { event },
      },
      maskErrors: true,
      onError: (error) => void seen.push(error),
    })
    await response.text()
    expect(seen).toEqual([
      new DiagnosticError("HAMUR_E2383", "The subscription field Subscription.tick has no subscribe resolver."),
    ])
  })

  test("a request aborted before the source stream exists still returns it", async () => {
    const { serve, request } = setup()
    const controller = new AbortController()
    controller.abort()
    const response = await serve(request({ query: "subscription { feed { name } }" }, SSE, controller.signal))
    await until(() => sources.length === 1 && sources[0]!.returned === 1)
    expect(await response.text()).toBe("")
  })
})

describe("resolvers", () => {
  const load = (entry: unknown) =>
    createGraphQL({
      config: resolveGraphQL({}, { dev: true, maxBodySize: 1048576 }) as ResolvedGraphQLConfig,
      schema: compact,
      resolvers: { resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: entry }) }] },
      parse,
      validate,
      subscriptions,
      dev: true,
    }).serve(createEvent(new Request("http://localhost/api/graphql?query=%7Bok%7D"), {}))

  test("a subscription field needs { subscribe, resolve? }, and every one needs one", async () => {
    const response = await load({
      Query: { ok: () => true },
      Subscription: {
        tick: () => 1,
        feed: { subscribe: () => channel(), resolve: 1 },
        plain: { subscribe: () => channel() },
      },
    })
    expect(response.status).toBe(500)
    const { errors } = (await response.json()) as { errors: { message: string }[] }
    expect(errors[0]!.message).toBe(
      new DiagnosticError(
        "HAMUR_E2382",
        [
          "Invalid GraphQL resolvers:",
          '  a.resolver.ts: "Subscription.tick" is a subscription field; define it as { subscribe, resolve? }',
          '  a.resolver.ts: "Subscription.feed" is a subscription field; define it as { subscribe, resolve? }',
          "  The root field Subscription.tick has no resolver",
          "  The root field Subscription.feed has no resolver",
          "  The root field Subscription.broken has no resolver",
          "  The root field Subscription.invalid has no resolver",
          "  The root field Subscription.denied has no resolver",
          "  The root field Subscription.stuck has no resolver",
          "  The root field Subscription.waits has no resolver",
          "  The root field Subscription.fast has no resolver",
        ].join("\n"),
      ).message,
    )
  })
})
