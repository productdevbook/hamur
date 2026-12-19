import { afterEach, expect, test } from "bun:test"
import { fail, isActionFailure } from "../app/action.ts"
import { createActionRunner } from "../app/action-runner.ts"
import { asyncDataKey, createAsyncData } from "../app/async-data.ts"
import { dropPrimedReads } from "../app/function-page.ts"
import { redirect } from "../app/redirect.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import { defineMiddleware, type Handler } from "../app/server-function.ts"
import { createError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { defineHandler, nameServerFunction } from "./function.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import { refresh } from "./refresh.ts"

const POST_ID = "0123456789abcdef"
const LIST_ID = "1123456789abcdef"
const ACT_ID = "fedcba9876543210"

const route: LazyRoute = { name: "posts", path: "/posts", children: [], component: async () => ({ default: "posts" }) }

function named<F extends Handler<never, unknown>>(id: string, fn: F): F {
  nameServerFunction(fn, { id, label: `posts.ts#${id}`, url: `/_hamur/fn/${id}` })
  return fn
}

function app(fns: Record<string, Handler<never, unknown>>) {
  const serverFunctions = new Map(
    Object.entries(fns).map(([id, fn]) => [
      id,
      { name: `posts.${id}`, label: `posts.ts#${id}`, method: fn.method, load: async () => fn },
    ]),
  )
  const handler = createAppHandler({
    routes: [route],
    adapter: { render: async () => ({ body: "<p>page</p>" }) } as never,
    rootId: "r",
    serverFunctions,
    server: { logLevel: "silent" },
  })
  const seen: Array<[string, string, string]> = []
  handler.hooks.hook(
    "error",
    (error, _event, context) => void seen.push([(error as Error).message, context.phase, context.masked.message]),
  )
  const original = globalThis.fetch
  const calls: string[] = []
  globalThis.fetch = ((input: string, init: RequestInit) => (
    calls.push(input.split("?")[0]!),
    handler.fetch(new Request(new URL(input, "http://localhost"), init))
  )) as typeof fetch
  restores.push(() => void (globalThis.fetch = original))
  const send = (id: string, input?: unknown) =>
    handler.fetch(
      new Request(`http://localhost/_hamur/fn/${id}`, {
        method: "POST",
        body: stringify(input),
        headers: { "content-type": "application/json" },
      }),
    )
  return { handler, calls, send, errors: seen }
}

const restores: Array<() => void> = []
afterEach(() => {
  restores.splice(0).forEach((restore) => restore())
  dropPrimedReads()
})

function posts() {
  const titles = new Map([[1, "old"]])
  let reads = 0
  const server = named(
    POST_ID,
    defineHandler({
      method: "GET",
      handler: ({ id }: { id: number }) => (reads++, { id, title: titles.get(id), n: reads }),
    }),
  )
  const stub = serverFunctionStub<{ id: number }, { id: number; title: string; n: number }>(POST_ID, {
    method: "GET",
    url: `/_hamur/fn/${POST_ID}`,
  })
  return { titles, server, stub, reads: () => reads }
}

const mutation = (stubId = ACT_ID) =>
  serverFunctionStub<unknown, unknown>(stubId, { method: "POST", url: `/_hamur/fn/${stubId}` })

test("one primed read costs the mutation's request; the next getPost costs 0 with the fresh value, the second 1", async () => {
  const { titles, server, stub } = posts()
  const rename = defineHandler({
    async handler(title: string, { event }) {
      titles.set(1, title)
      await refresh(event, server, { id: 1 })
      return "renamed"
    },
  })
  const { calls, send } = app({ [POST_ID]: server, [ACT_ID]: rename })
  const raw = await send(ACT_ID, "first")
  expect([raw.status, raw.headers.get("x-hamur-fn"), raw.headers.get("cache-control")]).toEqual([
    200,
    "value",
    "private, no-store",
  ])
  expect(parse(await raw.text())).toEqual({
    value: "renamed",
    reads: [[asyncDataKey(server, { id: 1 }), { id: 1, title: "first", n: 1 }]],
  })

  expect(await mutation()("fresh")).toBe("renamed")
  expect(calls).toEqual([`/_hamur/fn/${ACT_ID}`])
  expect(await stub({ id: 1 })).toEqual({ id: 1, title: "fresh", n: 2 })
  expect(calls).toHaveLength(1)
  expect(await stub({ id: 1 })).toEqual({ id: 1, title: "fresh", n: 3 })
  expect(calls).toEqual([`/_hamur/fn/${ACT_ID}`, `/_hamur/fn/${POST_ID}`])
})

test("another input is not primed, and a key named twice runs once", async () => {
  const { server, stub, reads } = posts()
  const act = defineHandler({
    async handler(_: unknown, { event }) {
      await refresh(event, server, { id: 1 })
      await refresh(event, server, { id: 1 })
    },
  })
  const { calls } = app({ [POST_ID]: server, [ACT_ID]: act })
  await mutation()()
  expect(reads()).toBe(1)
  await stub({ id: 2 })
  expect(calls).toEqual([`/_hamur/fn/${ACT_ID}`, `/_hamur/fn/${POST_ID}`])
  await stub({ id: 1 })
  expect(calls).toHaveLength(2)
})

test("a read with no input is primed under the key of no input", async () => {
  const list = named(LIST_ID, defineHandler({ method: "GET", handler: () => ["fresh"] }))
  const act = defineHandler({ handler: (_: unknown, { event }) => refresh(event, list) })
  const { calls } = app({ [LIST_ID]: list, [ACT_ID]: act })
  await mutation()()
  const stub = serverFunctionStub<void, string[]>(LIST_ID, { method: "GET", url: `/_hamur/fn/${LIST_ID}` })
  expect([await stub(), calls.length]).toEqual([["fresh"], 1])
})

test("useAsyncData and the refresh after useAction take the value and send nothing", async () => {
  const { titles, server, stub } = posts()
  const rename = defineHandler({
    async handler(title: string, { event }) {
      titles.set(1, title)
      await refresh(event, server, { id: 1 })
    },
  })
  const { calls } = app({ [POST_ID]: server, [ACT_ID]: rename })
  const store = createAsyncData()
  const key = asyncDataKey(stub, { id: 1 })
  const runner = createActionRunner(mutation() as Handler<string, unknown>, {
    options: () => ({}),
    refresh: () => store.fetch(key, () => stub({ id: 1 }), {}).promise ?? Promise.resolve(),
  })
  await runner.run("fresh")
  expect(store.get(key)?.data).toEqual({ id: 1, title: "fresh", n: 1 })
  expect(calls).toEqual([`/_hamur/fn/${ACT_ID}`])
})

test("a read that throws adds nothing and is logged; the answer stays cacheable and the client reads it itself", async () => {
  const { titles, server } = posts()
  const broken = named(
    LIST_ID,
    defineHandler({
      method: "GET",
      handler: (): string => {
        throw new Error("db password")
      },
    }),
  )
  const act = defineHandler({
    async handler(_: unknown, { event }) {
      await refresh(event, broken)
      return "ok"
    },
  })
  const both = defineHandler({
    async handler(_: unknown, { event }) {
      await refresh(event, broken)
      await refresh(event, server, { id: 1 })
      return "ok"
    },
  })
  const { calls, send, errors } = app({ [POST_ID]: server, [LIST_ID]: broken, [ACT_ID]: act, abcdefabcdefabcd: both })
  const answer = await send(ACT_ID)
  expect([answer.status, answer.headers.get("x-hamur-fn"), answer.headers.get("cache-control")]).toEqual([
    200,
    "value",
    null,
  ])
  expect(parse(await answer.text())).toEqual({ value: "ok" })
  expect(errors).toEqual([["db password", "function", "Internal Server Error"]])

  const mixed = await send("abcdefabcdefabcd")
  expect([mixed.headers.get("cache-control"), (parse(await mixed.text()) as { reads: unknown[] }).reads]).toEqual([
    "private, no-store",
    [[asyncDataKey(server, { id: 1 }), { id: 1, title: titles.get(1), n: 1 }]],
  ])

  await mutation()()
  const reader = serverFunctionStub<void, string>(LIST_ID, { method: "GET", url: `/_hamur/fn/${LIST_ID}` })
  await expect(reader()).rejects.toMatchObject({ status: 500 })
  await Bun.sleep(0)
  expect(calls).toEqual([`/_hamur/fn/${ACT_ID}`, `/_hamur/fn/${LIST_ID}`])
})

test("a read's own middleware runs, and its refusal adds nothing", async () => {
  const guarded = named(
    LIST_ID,
    defineHandler({
      method: "GET",
      middleware: [
        defineMiddleware(() => {
          throw createError({ status: 401, message: "Sign in" })
        }),
      ],
      handler: () => "secret",
    }),
  )
  const act = defineHandler({ handler: (_: unknown, { event }) => refresh(event, guarded) })
  const { send, errors } = app({ [LIST_ID]: guarded, [ACT_ID]: act })
  expect(parse(await (await send(ACT_ID)).text())).toEqual({ value: undefined })
  expect(errors).toEqual([["Sign in", "function", "Sign in"]])
})

test("a read that ends in a redirect, a fail(), a Response or a value the codec refuses adds nothing; the first three log nothing", async () => {
  const ends: Record<string, () => unknown> = {
    a123456789abcdef: () => redirect("/login"),
    b123456789abcdef: () => {
      throw redirect("/login")
    },
    c123456789abcdef: () => fail(404, "gone"),
    d123456789abcdef: () => new Response("x"),
  }
  const fns = Object.fromEntries(
    Object.entries(ends).map(([id, handler]) => [id, named(id, defineHandler({ method: "GET", handler }))]),
  )
  const odd = named("e123456789abcdef", defineHandler({ method: "GET", handler: () => () => "a function" }))
  const act = defineHandler({
    async handler(_: unknown, { event }) {
      for (const fn of Object.values(fns)) await refresh(event, fn)
      return "ok"
    },
  })
  const worse = defineHandler({ handler: async (_: unknown, { event }) => (await refresh(event, odd), "ok") })
  const { send, errors } = app({ ...fns, e123456789abcdef: odd, [ACT_ID]: act, abcdefabcdefabcd: worse })
  const answer = await send(ACT_ID)
  expect([answer.headers.get("cache-control"), parse(await answer.text()), errors]).toEqual([null, { value: "ok" }, []])
  const refused = await send("abcdefabcdefabcd")
  expect([refused.status, parse(await refused.text()), errors.length]).toEqual([200, { value: "ok" }, 1])
})

test("a fail() after refresh runs no read, primes nothing and is the plain failure answer", async () => {
  const { server, stub, reads } = posts()
  const act = defineHandler({
    async handler(_: unknown, { event }) {
      await refresh(event, server, { id: 1 })
      return fail(422, { field: "title" })
    },
  })
  const { calls, send } = app({ [POST_ID]: server, [ACT_ID]: act })
  const answer = await send(ACT_ID)
  expect([
    answer.status,
    answer.headers.get("x-hamur-fn"),
    answer.headers.get("cache-control"),
    parse(await answer.text()),
  ]).toEqual([422, "failure", null, { failure: { field: "title" } }])
  const result = await mutation()()
  expect([isActionFailure(result), reads()]).toEqual([true, 0])
  await stub({ id: 1 })
  expect([calls.length, reads()]).toEqual([2, 1])
})

test("a throw after refresh runs no read and primes nothing", async () => {
  const { server, stub, reads } = posts()
  const act = defineHandler({
    async handler(_: unknown, { event }) {
      await refresh(event, server, { id: 1 })
      throw createError({ status: 409, message: "Taken" })
    },
  })
  const { calls, send } = app({ [POST_ID]: server, [ACT_ID]: act })
  const answer = await send(ACT_ID)
  expect([
    answer.status,
    answer.headers.get("x-hamur-fn"),
    answer.headers.get("cache-control"),
    Object.keys(parse(await answer.text()) as object),
  ]).toEqual([409, "error", null, ["error"]])
  await expect(mutation()()).rejects.toMatchObject({ status: 409, message: "Taken" })
  await Bun.sleep(0)
  expect(reads()).toBe(0)
  calls.length = 0
  await stub({ id: 1 })
  expect([calls, reads()]).toEqual([[`/_hamur/fn/${POST_ID}`], 1])
})

test("a redirect after refresh runs no read, primes nothing and answers the redirect", async () => {
  const { server, stub, reads } = posts()
  const returned = defineHandler({
    async handler(_: unknown, { event }) {
      await refresh(event, server, { id: 1 })
      return redirect("/posts")
    },
  })
  const thrown = defineHandler({
    async handler(_: unknown, { event }) {
      await refresh(event, server, { id: 1 })
      throw redirect("/posts")
    },
  })
  const { calls, send } = app({ [POST_ID]: server, [ACT_ID]: returned, abcdefabcdefabcd: thrown })
  for (const id of [ACT_ID, "abcdefabcdefabcd"]) {
    const answer = await send(id)
    expect([
      answer.status,
      answer.headers.get("x-hamur-fn"),
      answer.headers.get("cache-control"),
      parse(await answer.text()),
    ]).toEqual([200, "redirect", null, { redirect: "/posts" }])
  }
  expect(reads()).toBe(0)
  calls.length = 0
  await stub({ id: 1 })
  expect([calls, reads()]).toEqual([[`/_hamur/fn/${POST_ID}`], 1])
})

test("a no-JS post runs no read: the render is the fresh read, and the document carries no reads", async () => {
  const { titles, server, reads } = posts()
  const rename = defineHandler({
    async handler({ title }: { title: string }, { event }) {
      titles.set(1, title)
      await refresh(event, server, { id: 1 })
      return "renamed"
    },
  })
  const { handler } = app({ [POST_ID]: server, [ACT_ID]: rename })
  const response = await handler.fetch(
    new Request(`http://localhost/posts?_fn=${ACT_ID}`, {
      method: "POST",
      body: "title=fresh",
      headers: { "content-type": "application/x-www-form-urlencoded" },
    }),
  )
  const html = await response.text()
  const payload = parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as Record<string, any>
  expect([
    response.status,
    response.headers.get("cache-control"),
    payload.handlerState,
    "reads" in payload,
    reads(),
  ]).toEqual([200, null, { id: ACT_ID, value: "renamed" }, false, 0])
})

test("an aborted read keeps the primed value for the next one", async () => {
  const { server, stub } = posts()
  const act = defineHandler({ handler: (_: unknown, { event }) => refresh(event, server, { id: 1 }) })
  const { calls } = app({ [POST_ID]: server, [ACT_ID]: act })
  await mutation()()
  const controller = new AbortController()
  controller.abort(new Error("gone"))
  await expect(stub({ id: 1 }, { signal: controller.signal })).rejects.toThrow("gone")
  await Bun.sleep(0)
  expect(await stub({ id: 1 })).toMatchObject({ id: 1 })
  expect(calls).toHaveLength(1)
})

test("refresh refuses a POST handler by name", async () => {
  const other = named(LIST_ID, defineHandler({ handler: () => "x" }))
  const seen: unknown[] = []
  const act = defineHandler({
    async handler(_: unknown, { event }) {
      await refresh(event, other).catch((error) => seen.push(error))
    },
  })
  const { send } = app({ [LIST_ID]: other, [ACT_ID]: act })
  await send(ACT_ID)
  expect(seen).toEqual([
    new DiagnosticError("HAMUR_E2117", `refresh() takes a GET handler; posts.ts#${LIST_ID} is POST`),
  ])
})

/** The stub's `fetch`, each answer sent when the test says. */
function held() {
  const original = globalThis.fetch
  const waiting = new Map<string, (response: Response) => void>()
  const sent: string[] = []
  globalThis.fetch = ((input: string) => (
    sent.push(input),
    new Promise<Response>((resolve) => waiting.set(input, resolve))
  )) as typeof fetch
  restores.push(() => void (globalThis.fetch = original))
  return {
    sent,
    answer: (url: string, reads: Array<[string, unknown]>) =>
      waiting.get(url)!(new Response(stringify({ value: "ok", reads }), { headers: { "x-hamur-fn": "value" } })),
  }
}

const A = "/_hamur/fn/aaaaaaaaaaaaaaaa"
const B = "/_hamur/fn/bbbbbbbbbbbbbbbb"
const READ = `/_hamur/fn/${POST_ID}`
const reader = () => serverFunctionStub<number, string>(POST_ID, { method: "GET", url: READ })
const entry = (value: string): [string, unknown] => [asyncDataKey({ id: POST_ID }, 1), value]
const stubAt = (url: string, batch?: true) =>
  serverFunctionStub<unknown, unknown>(url.slice(-16), { method: "POST", url, ...(batch ? { batch } : {}) })

test("a mutation drops a primed value nobody took, and the batch form does too", async () => {
  for (const batch of [undefined, true] as const) {
    const { sent, answer } = held()
    const first = stubAt(A)(1)
    answer(A, [entry("from A")])
    await first
    void stubAt(B, batch)(1)
    await Bun.sleep(1)
    const read = reader()(1)
    await Bun.sleep(0)
    expect(sent.at(-1)).toStartWith(`${READ}?input=`)
    answer(sent.at(-1)!, [])
    await read
    restores.splice(0).forEach((restore) => restore())
  }
})

test("of two overlapping mutations only the later-started one primes, whichever answers first", async () => {
  for (const order of [
    [A, B],
    [B, A],
  ]) {
    const { sent, answer } = held()
    const calls = [stubAt(A)(1), stubAt(B)(1)]
    await Bun.sleep(0)
    for (const url of order) {
      answer(url, [entry(url === A ? "older" : "newer")])
      await calls[url === A ? 0 : 1]
    }
    expect(await reader()(1)).toBe("newer")
    expect(sent).toEqual([A, B])
    restores.splice(0).forEach((restore) => restore())
    dropPrimedReads()
  }
})

test("a GET handler's own reads prime unless a mutation or a navigation started after it was sent", async () => {
  const { sent, answer } = held()
  const other = serverFunctionStub<void, unknown>(LIST_ID, { method: "GET", url: `/_hamur/fn/${LIST_ID}` })
  const url = `/_hamur/fn/${LIST_ID}?input=${encodeURIComponent(stringify(undefined))}`
  const alone = other()
  await Bun.sleep(0)
  answer(url, [entry("from a GET")])
  await alone
  expect(await reader()(1)).toBe("from a GET")

  const overtaken = other()
  await Bun.sleep(0)
  const mutated = stubAt(A)(1)
  await Bun.sleep(0)
  answer(url, [entry("older")])
  await overtaken
  answer(A, [])
  await mutated
  const count = sent.length
  void reader()(1)
  await Bun.sleep(0)
  expect(sent.length).toBe(count + 1)

  const late = stubAt(B)(1)
  await Bun.sleep(0)
  dropPrimedReads()
  answer(B, [entry("after the navigation")])
  await late
  const counted = sent.length
  void reader()(1)
  await Bun.sleep(0)
  expect(sent.length).toBe(counted + 1)
})
