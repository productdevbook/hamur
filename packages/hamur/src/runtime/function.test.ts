import { afterEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { gunzipSync } from "node:zlib"
import { fail } from "../app/action.ts"
import type { HamurServer } from "../server/plugin.ts"
import type { ReadonlySpan } from "../server/telemetry/trace.ts"
import { createError, isHamurError, HamurError } from "../app/error.ts"
import { isRedirect, redirect, rewrite, type HamurRedirect } from "../app/redirect.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import { defineMiddleware, encodeSendContext, isHandlerReference, type Handler } from "../app/server-function.ts"
import { setBuildId } from "../app/data.ts"
import { bypassCache, noStore } from "../server/cache.ts"
import { armDeadline, clearDeadline } from "../server/deadline.ts"
import { createEvent, eventInternals, type HamurEvent } from "../server/event.ts"
import { eventHandler } from "../server/handler.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { memoryDriver } from "../server/storage/drivers/memory.ts"
import { mountStorage, useStorage } from "../server/storage/index.ts"
import { getRequestHeader, getRequestURL, sendRedirect, setHeader, setResponseStatus } from "../server/utils.ts"
import { setCookie } from "../server/cookie.ts"
import { useSession } from "../server/session.ts"
import { DiagnosticError, diagnostic } from "../shared/diagnostic-link.ts"
import { parse, stringify } from "../shared/serialize.ts"
import {
  abortCalls,
  callInProcess,
  defineHandler,
  entriesHandlerOf,
  getCallContext,
  lazyFunction,
  nameServerFunction,
  runServerFunction,
  serverFunctionValue,
} from "./function.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import type { RequestStore } from "../server/context.ts"
import { rootPlugins } from "../../../../tests/utils/route.ts"
import { compressing } from "../presets/encode.ts"

const ACCEPT_POST = "application/json, multipart/form-data"
const ID = "0123456789abcdef"

const text: StandardSchemaV1<unknown, string> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) => (typeof value === "string" ? { value } : { issues: [{ message: "Expected a string" }] }),
  },
}

const restores: Array<() => void> = []
afterEach(() => restores.splice(0).forEach((restore) => restore()))

function app(
  fns: Record<string, Handler<never, unknown>>,
  options: Partial<Parameters<typeof createAppHandler>[0]> = {},
) {
  const serverFunctions = new Map(
    Object.entries(fns).map(([id, fn]) => [
      id,
      { name: `todo.${id}`, label: `todo.ts#${id}`, method: fn.method, load: async () => fn },
    ]),
  )
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverFunctions,
    server: { logLevel: "silent" },
    ...options,
  })
  const call = (id: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost/_hamur/fn/${id}`, init))
  const post = (id: string, value: unknown, headers: Record<string, string> = {}) =>
    call(id, { method: "POST", body: stringify(value), headers: { "content-type": "application/json", ...headers } })
  return { handler, call, post }
}

async function body(response: Response): Promise<Record<string, unknown>> {
  return parse(await response.text()) as Record<string, unknown>
}

test("a value answers 200 with x-hamur-fn: value and stringify({ value }); a Date stays a Date; setResponseStatus sets the status", async () => {
  const { post } = app({
    [ID]: defineHandler({ handler: (at: Date) => ({ at, next: new Date(at.getTime() + 1) }) }),
    created: defineHandler({ handler: (_: unknown, { event }) => (setResponseStatus(event, 201), "made") }),
  })
  const response = await post(ID, new Date(5))
  expect([response.status, response.headers.get("x-hamur-fn"), response.headers.get("content-type")]).toEqual([
    200,
    "value",
    "application/json; charset=utf-8",
  ])
  const { value } = (await body(response)) as { value: { at: Date; next: Date } }
  expect(value.next).toBeInstanceOf(Date)
  expect(value.next.getTime()).toBe(6)
  const created = await post("created", undefined)
  expect([created.status, (await body(created)).value]).toEqual([201, "made"])
})

test("a text/plain POST, or one without a body type, answers 415 with accept-post and the handler does not run", async () => {
  const ran: unknown[] = []
  const { call } = app({ [ID]: defineHandler({ handler: (input: unknown) => ran.push(input) }) })
  for (const headers of [{ "content-type": "text/plain" }, {}, { "content-type": "application/xml" }] as Record<
    string,
    string
  >[]) {
    const response = await call(ID, { method: "POST", body: '"x"', headers })
    expect([response.status, response.headers.get("accept-post"), response.headers.get("x-hamur-fn")]).toEqual([
      415,
      ACCEPT_POST,
      "error",
    ])
    expect(((await body(response)).error as HamurError).status).toBe(415)
  }
  expect(ran).toEqual([])
})

test("the origin check applies: a cross-site form-style POST answers 403 before the function runs; JSON needs a preflight and passes", async () => {
  const ran: unknown[] = []
  const { call, post } = app({ [ID]: defineHandler({ handler: (input: unknown) => (ran.push(input), "ok") }) })
  const crossSite = { "sec-fetch-site": "cross-site", origin: "https://evil.example" }
  const form = new FormData()
  form.set("input", '"x"')
  for (const init of [
    { method: "POST", body: form, headers: crossSite },
    { method: "POST", body: "a=1", headers: { ...crossSite, "content-type": "application/x-www-form-urlencoded" } },
    { method: "POST", body: '"x"', headers: { ...crossSite, "content-type": "text/plain" } },
  ]) {
    const response = await call(ID, init)
    expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([403, null])
  }
  expect(ran).toEqual([])
  expect((await post(ID, "x", { "sec-fetch-site": "same-origin" })).status).toBe(200)
  expect(ran).toEqual(["x"])
})

test("an unknown id, a prototype key and a nested path answer 404 x-hamur-fn: error", async () => {
  const { post } = app({ [ID]: defineHandler({ handler: () => "ok" }) })
  for (const id of ["ffffffffffffffff", "__proto__", "constructor", "toString", "hasOwnProperty", `${ID}/x`, ""]) {
    const response = await post(id, null)
    expect([id, response.status, response.headers.get("x-hamur-fn")]).toEqual([id, 404, "error"])
  }
})

test("another method answers 405 with allow; a GET function reads ?input= and answers HEAD", async () => {
  const { call, post } = app({
    [ID]: defineHandler({ handler: () => "ok" }),
    get: defineHandler({ method: "GET", handler: (when: Date) => when.getTime() }),
  })
  const got405 = await call(ID, { method: "GET" })
  expect([got405.status, got405.headers.get("allow")]).toEqual([405, "POST"])
  const posted = await post("get", new Date(1))
  expect([posted.status, posted.headers.get("allow")]).toEqual([405, "GET, HEAD"])
  const got = await call(`get?input=${encodeURIComponent(stringify(new Date(7)))}`)
  expect([got.status, (await body(got)).value]).toEqual([200, 7])
  expect((await call(`get?input=${encodeURIComponent(stringify(new Date(7)))}`, { method: "HEAD" })).status).toBe(200)
  const bad = await call("get?input=%7B")
  expect([bad.status, ((await body(bad)).error as HamurError).message]).toEqual([400, "Invalid function input"])
})

test("an input deeper than 128, with a cycle, or that is one promise answers 400 Invalid function input before the handler runs", async () => {
  const ran: unknown[] = []
  const { call } = app({ [ID]: defineHandler({ handler: (input: unknown) => (ran.push(input), "ok") }) })
  const send = (text: string) =>
    call(ID, { method: "POST", body: text, headers: { "content-type": "application/json" } })
  const within = `${"[".repeat(128)}0${"]".repeat(128)}`
  expect((await send(within)).status).toBe(200)
  for (const text of [`${"[".repeat(129)}0${"]".repeat(129)}`, '{"a":{"b":["$R",0]}}', '["$Q",0,1,null]']) {
    const response = await send(text)
    expect([text.slice(0, 20), response.status, ((await body(response)).error as HamurError).message]).toEqual([
      text.slice(0, 20),
      400,
      "Invalid function input",
    ])
  }
  expect(ran.length).toBe(1)
})

test("a body above server.maxBodySize answers 413 and the handler does not run", async () => {
  const ran: unknown[] = []
  const { post, call } = app(
    { [ID]: defineHandler({ handler: (input: unknown) => (ran.push(input), "ok") }) },
    { server: { logLevel: "silent", maxBodySize: 64 } },
  )
  expect((await post(ID, "x".repeat(40))).status).toBe(200)
  const json = await post(ID, "x".repeat(100))
  expect([json.status, ((await body(json)).error as HamurError).message]).toEqual([413, "Request body is too large"])
  const form = new FormData()
  form.set("input", stringify("x".repeat(100)))
  expect((await call(ID, { method: "POST", body: form })).status).toBe(413)
  const chunked = new ReadableStream({
    start: (controller) => (
      controller.enqueue(new TextEncoder().encode(stringify("x".repeat(100)))),
      controller.close()
    ),
  })
  expect(
    (await call(ID, { method: "POST", body: chunked, headers: { "content-type": "application/json" } })).status,
  ).toBe(413)
  expect(ran).toEqual(["x".repeat(40)])
})

test("invalid input answers 400 Validation failed with the issues, as readValidatedBody does", async () => {
  const ran: unknown[] = []
  const { post } = app({ [ID]: defineHandler({ input: text, handler: (value) => ran.push(value) }) })
  const response = await post(ID, 1)
  const { error } = (await body(response)) as { error: HamurError<{ issues: unknown[] }> }
  expect([response.status, error.message, error.data?.issues]).toEqual([
    400,
    "Validation failed",
    [{ message: "Expected a string" }],
  ])
  expect(ran).toEqual([])
})

test("a thrown HamurError keeps its status and data; any other throw is masked to 500 without its message or a stack in production, and shown in dev", async () => {
  const fns = {
    [ID]: defineHandler({
      handler: () => {
        throw createError({ status: 409, message: "Taken", data: { field: "title" } })
      },
    }),
    leak: defineHandler({
      handler: () => {
        throw new Error("db password")
      },
    }),
  }
  const { post } = app(fns)
  const taken = await post(ID, null)
  expect([taken.status, taken.headers.get("x-hamur-fn")]).toEqual([409, "error"])
  expect((await body(taken)).error).toMatchObject({ status: 409, message: "Taken", data: { field: "title" } })
  const leak = await post("leak", null)
  const raw = await leak.text()
  expect(leak.status).toBe(500)
  expect(raw).not.toContain("db password")
  expect(raw).not.toContain("stack")
  expect(raw).not.toContain("function.test.ts")
  expect((parse(raw) as { error: HamurError }).error.message).toBe("Internal Server Error")
  const dev = app(fns, { dev: true })
  expect(((await body(await dev.post("leak", null))).error as HamurError).message).toBe("db password")
})

test("a returned or thrown redirect() answers 200 x-hamur-fn: redirect with the target; another origin is refused", async () => {
  const { post } = app({
    [ID]: defineHandler({ handler: () => redirect("/done") }),
    thrown: defineHandler({
      handler: () => {
        throw redirect("/thrown")
      },
    }),
    away: defineHandler({ handler: () => redirect("https://evil.example/") }),
    paid: defineHandler({ handler: () => redirect("https://pay.example/", { external: true }) }),
  })
  for (const [id, to] of [
    [ID, "/done"],
    ["thrown", "/thrown"],
  ]) {
    const response = await post(id!, null)
    expect([response.status, response.headers.get("x-hamur-fn"), (await body(response)).redirect]).toEqual([
      200,
      "redirect",
      to,
    ])
  }
  const logged = spyOn(console, "error").mockImplementation(() => {})
  restores.push(() => logged.mockRestore())
  expect((await post("away", null)).status).toBe(500)
  expect(await body(await post("paid", null))).toEqual({ redirect: "https://pay.example/", external: true })
})

test("a redirect to a { query } location is answered relative, for the page that called to resolve", async () => {
  const { post } = app({
    paged: defineHandler({ handler: () => redirect({ query: { page: 2 }, hash: "top" }) }),
  })
  expect(await body(await post("paged", null))).toEqual({ redirect: "?page=2#top" })
})

test("a redirect() with document or replace carries both in the answer, and the stub's redirect keeps them", async () => {
  const { post } = app({
    flagged: defineHandler({ handler: () => redirect("/done", { document: true, replace: true }) }),
    thrown: defineHandler({
      handler: () => {
        throw redirect("/thrown", { replace: true })
      },
    }),
    plain: defineHandler({ handler: () => redirect("/plain") }),
  })
  expect(await body(await post("flagged", null))).toEqual({ redirect: "/done", document: true, replace: true })
  expect(await body(await post("thrown", null))).toEqual({ redirect: "/thrown", replace: true })
  expect(await body(await post("plain", null))).toEqual({ redirect: "/plain" })
})

test("a batch result carries the flags of its redirect", async () => {
  const { post } = app({
    flaggedBatch: defineHandler({
      batch: true,
      handler: (inputs: number[]) =>
        inputs.map((n) => {
          if (n === 1) throw redirect("/a", { document: true })
          return n
        }),
    }),
  })
  const response = await post("flaggedBatch", [1, 2], { "x-hamur-batch": "2" })
  expect((await body(response)).results).toEqual([
    { redirect: "/a", document: true },
    { redirect: "/a", document: true },
  ])
})

test("on the server the import runs the function in process: no fetch, validation applies, and a call without { event } outside a request throws", async () => {
  const fetchSpy = spyOn(globalThis, "fetch")
  restores.push(() => fetchSpy.mockRestore())
  const addTodo = defineHandler({
    input: text,
    handler: (title, { event, signal }) => ({ title, method: event.method, aborted: signal.aborted }),
  })
  nameServerFunction(addTodo, { id: ID, label: "todo.ts#addTodo", url: `/_hamur/fn/${ID}` })
  const event = createEvent(new Request("http://localhost/x", { method: "POST" }))
  expect(await addTodo("milk", { event })).toEqual({ title: "milk", method: "POST", aborted: false })
  expect(await addTodo(1 as never, { event }).catch((error) => [error.status, error.message])).toEqual([
    400,
    "Validation failed",
  ])
  expect(await addTodo("milk").catch((error) => [error.constructor, error.message])).toEqual([
    DiagnosticError,
    diagnostic("HAMUR_E2097", "todo.ts#addTodo called on the server outside a request; pass { event }"),
  ])
  expect([addTodo.id, addTodo.url, addTodo.method]).toEqual([ID, `/_hamur/fn/${ID}`, "POST"])
  expect(fetchSpy).not.toHaveBeenCalled()
})

test("a method or a tool that a page names in entries does not run, while the build calls the handler itself", async () => {
  let ran = 0
  const list = defineHandler({ handler: () => (ran++, [{ id: "secret" }]) })
  const entries = { name: "listParams", path: "/posts/:id" }
  nameServerFunction(list, { id: ID, label: "posts.ts#listParams", url: "", entries })
  const event = createEvent(new Request("http://localhost/mcp", { method: "POST" }))
  const outcome = (await callInProcess(list as never, undefined, event)) as { raw: DiagnosticError }
  expect(outcome.raw).toBeInstanceOf(DiagnosticError)
  expect(outcome.raw.message).toStartWith("HAMUR_E3085 listParams is the entries of /posts/:id")
  expect(ran).toBe(0)
  expect(await list(undefined, { event })).toEqual([{ id: "secret" }])
  const lazy = lazyFunction({ id: ID, label: "posts.ts#listParams", url: "", method: "GET", entries }, async () => list)
  expect([entriesHandlerOf(list), entriesHandlerOf(lazy), entriesHandlerOf(() => 1)]).toEqual([
    entries,
    entries,
    undefined,
  ])
})

test("ctx.signal read first after the handler awaited follows the abort of the request, is one signal, and can be replaced", async () => {
  const gone = new AbortController()
  const seen: unknown[] = []
  const late = defineHandler({
    handler: async (_: void, ctx) => {
      gone.abort("left")
      await Promise.resolve()
      seen.push(ctx.signal.aborted, ctx.signal.reason, ctx.signal === ctx.signal, Object.keys(ctx).includes("signal"))
      ctx.signal = AbortSignal.abort("own")
      seen.push(ctx.signal.reason, { ...ctx }.signal.reason)
    },
  })
  nameServerFunction(late, { id: ID, label: "late.ts#late", url: `/_hamur/fn/${ID}` })
  const event = createEvent(new Request("http://localhost/x", { method: "POST", signal: gone.signal }))
  await late(undefined, { event })
  expect(seen).toEqual([true, "left", true, true, "own", "own"])
})

test("ctx.signal of a stream first read after its client left is aborted, and keeps that reason", async () => {
  const gone = new AbortController()
  let signal: (() => AbortSignal) | undefined
  const fn = defineHandler({
    handler: (_: unknown, ctx) => {
      signal = () => ctx.signal
      return new ReadableStream({ pull: () => {} })
    },
  })
  const event = createEvent(new Request("http://localhost/x", { method: "POST", signal: gone.signal }))
  abortCalls((await runServerFunction(fn as never, undefined, event)) as object)
  gone.abort("later")
  expect([signal!().aborted, (signal!().reason as Error).name]).toEqual([true, "AbortError"])
})

for (const first of ["deadline", "client"])
  test(`ctx.signal first read after the ${first} ended the request, and the other after it, has the first reason, and no AbortController is made before`, async () => {
    const real = globalThis.AbortController
    let made = 0
    globalThis.AbortController = new Proxy(real, {
      construct: (target, args) => (made++, Reflect.construct(target, args)),
    })
    restores.push(() => (globalThis.AbortController = real))
    const gone = new real()
    const seen: unknown[] = []
    const fn = defineHandler({
      handler: async (_: unknown, ctx) => {
        if (first === "client") gone.abort("left")
        await Bun.sleep(60)
        if (first === "deadline") gone.abort("left")
        seen.push(made, ctx.signal.aborted, ctx.signal.reason)
      },
    })
    const event = createEvent(new Request("http://localhost/x", { method: "POST", signal: gone.signal }))
    armDeadline(event, 0.01)
    await runServerFunction(fn as never, undefined, event)
    expect(seen).toEqual([0, true, first === "client" ? "left" : expect.objectContaining({ status: 504 })])
  })

test("a batch handler's ctx.signal first read after the batch was aborted has that reason", async () => {
  const gone = new AbortController()
  const seen: unknown[] = []
  const { call } = app({
    [ID]: defineHandler({
      batch: true,
      handler: async (inputs: number[], ctx) => {
        gone.abort("left")
        await Promise.resolve()
        seen.push(ctx.signal.aborted, ctx.signal.reason)
        return inputs
      },
    }),
  })
  await call(ID, {
    method: "POST",
    body: stringify([1, 2]),
    headers: { "content-type": "application/json", "x-hamur-batch": "2" },
    signal: gone.signal,
  }).catch(() => {})
  expect(seen).toEqual([true, "left"])
})

test("ctx.signal first read after the client of a served request left is aborted", async () => {
  const started = Promise.withResolvers<void>()
  const seen = Promise.withResolvers<boolean>()
  const { handler } = app({
    [ID]: defineHandler({
      handler: async (_: unknown, ctx) => {
        started.resolve()
        await Bun.sleep(100)
        seen.resolve(ctx.signal.aborted)
      },
    }),
  })
  const server = Bun.serve({ port: 0, fetch: (request) => handler.fetch(request) })
  try {
    const client = new AbortController()
    const asked = fetch(`${server.url}_hamur/fn/${ID}`, {
      method: "POST",
      body: stringify(null),
      headers: { "content-type": "application/json" },
      signal: client.signal,
    }).catch(() => {})
    await started.promise
    client.abort()
    await asked
    expect(await seen.promise).toBe(true)
  } finally {
    await server.stop(true)
  }
})

for (const read of [true, false])
  test(`a stream a middleware returns before the input is checked aborts ctx.signal when its client leaves ${read ? "after" : "before"} the handler starts`, async () => {
    const gone = new AbortController()
    const checked = Promise.withResolvers<void>()
    const started = Promise.withResolvers<AbortSignal>()
    const late: StandardSchemaV1<unknown, unknown> = {
      "~standard": { version: 1, vendor: "test", validate: (value) => checked.promise.then(() => ({ value })) },
    }
    const over = defineMiddleware({
      server: ({ next }) => {
        const result = next()
        return (async function* () {
          yield await result
        })()
      },
    })
    const fn = defineHandler({
      middleware: [over],
      input: late,
      handler: (_: unknown, ctx) => {
        started.resolve(ctx.signal)
        return 1
      },
    })
    const event = createEvent(new Request("http://localhost/x", { method: "POST", signal: gone.signal }))
    const stream = (await runServerFunction(fn as never, undefined, event)) as object
    if (!read) abortCalls(stream)
    checked.resolve()
    const signal = await started.promise
    expect(signal.aborted).toBe(!read)
    if (read) abortCalls(stream)
    gone.abort("later")
    expect([signal.aborted, (signal.reason as Error).name]).toEqual([true, "AbortError"])
  })

test("ctx.signal of a stream whose client left first keeps that reason when the request aborts after", async () => {
  const gone = new AbortController()
  let reason: unknown
  const live = defineHandler({
    handler: async function* (_: void, ctx) {
      reason = ctx.signal.reason
      yield 1
    },
  })
  nameServerFunction(live, { id: ID, label: "live.ts#live", url: `/_hamur/fn/${ID}` })
  const event = createEvent(new Request("http://localhost/x", { method: "POST", signal: gone.signal }))
  const stream = (await live(undefined, { event })) as AsyncIterable<number>
  abortCalls(stream)
  gone.abort("request")
  for await (const _ of stream) break
  expect(reason).toMatchObject({ name: "AbortError" })
})

function throughHandler(
  fns: Record<string, Handler<never, unknown>>,
  options?: Partial<Parameters<typeof createAppHandler>[0]>,
) {
  const { handler } = app(fns, options)
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((input: string, init?: RequestInit) =>
    handler.fetch(new Request(new URL(input, "http://localhost"), init))) as typeof fetch)
  restores.push(() => fetchSpy.mockRestore())
  return fetchSpy
}

test("the stub posts the serialized input and resolves the value; an error rejects as a HamurError with its status; a redirect rejects with it", async () => {
  throughHandler({
    [ID]: defineHandler({ handler: (at: Date) => new Date(at.getTime() * 2) }),
    fail: defineHandler({
      handler: () => {
        throw createError({ status: 422, message: "Nope", data: { x: 1 } })
      },
    }),
    go: defineHandler({ handler: () => redirect("/next") }),
    get: defineHandler({ method: "GET", handler: (input: { n: number }) => input.n + 1 }),
  })
  const stub = <I, O>(id: string, method: "GET" | "POST" = "POST") =>
    serverFunctionStub<I, O>(id, { method, url: `/_hamur/fn/${id}` })
  const twice = await stub<Date, Date>(ID)(new Date(21))
  expect(twice).toBeInstanceOf(Date)
  expect(twice.getTime()).toBe(42)
  const error = (await stub("fail")().catch((reason) => reason)) as HamurError
  expect(isHamurError(error)).toBe(true)
  expect([error.status, error.message, error.data]).toEqual([422, "Nope", { x: 1 }])
  const moved = (await stub("go")().catch((reason) => reason)) as HamurRedirect
  expect([isRedirect(moved), moved.to]).toEqual([true, "/next"])
  expect(await stub<{ n: number }, number>("get", "GET")({ n: 1 })).toBe(2)
})

test("the stub sends File, Blob and FormData values as multipart parts; the handler gets the same bytes", async () => {
  const fetchSpy = throughHandler({
    [ID]: defineHandler({
      handler: async (input: { name: string; file: File; blob: Blob; form: FormData }) => ({
        name: input.name,
        file: [input.file.name, await input.file.text()],
        blob: await input.blob.text(),
        form: [...input.form.entries()].map(([key, value]) => [
          key,
          typeof value === "string" ? value : (value as File).name,
        ]),
      }),
    }),
    whole: defineHandler({ handler: (form: FormData) => form.get("a") }),
  })
  const form = new FormData()
  form.append("a", "1")
  form.append("upload", new File(["x"], "u.txt"))
  const result = await serverFunctionStub(ID, { method: "POST", url: `/_hamur/fn/${ID}` })({
    name: "n",
    file: new File(["hello"], "a.txt"),
    blob: new Blob(["bytes"]),
    form,
  })
  expect(result).toEqual({
    name: "n",
    file: ["a.txt", "hello"],
    blob: "bytes",
    form: [
      ["a", "1"],
      ["upload", "u.txt"],
    ],
  })
  const sent = fetchSpy.mock.calls[0]![1]!.body
  expect(sent).toBeInstanceOf(FormData)
  const whole = new FormData()
  whole.set("a", "only")
  expect(await serverFunctionStub("whole", { method: "POST", url: "/_hamur/fn/whole" })(whole)).toBe("only")
  expect(new Headers(fetchSpy.mock.calls[1]![1]!.headers).get("x-hamur-input")).toBe("form-data")
})

test("an answer without x-hamur-fn (the origin check's 403) rejects with its JSON body and status", async () => {
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async () =>
    Response.json(
      { status: 403, message: "Cross-origin request blocked" },
      { status: 403 },
    )) as unknown as typeof fetch)
  restores.push(() => fetchSpy.mockRestore())
  const error = (await serverFunctionStub(ID, { method: "POST", url: "/x" })().catch((reason) => reason)) as HamurError
  expect([isHamurError(error), error.status, error.message]).toEqual([true, 403, "Cross-origin request blocked"])
  fetchSpy.mockImplementation((async () => new Response("bad gateway", { status: 502 })) as unknown as typeof fetch)
  const plain = (await serverFunctionStub(ID, { method: "POST", url: "/x" })().catch((reason) => reason)) as HamurError
  expect([plain.status]).toEqual([502])
})

const auth = defineMiddleware<{}, { user: { id: number } }>({
  server: ({ next }) => next({ context: { user: { id: 7 } } }),
})

test("server parts run in order, _middleware.ts's list first; next({ context }) merges shallowly; the handler gets the merged context", async () => {
  const order: string[] = []
  const tag = (name: string, context: Record<string, unknown>) =>
    defineMiddleware({
      server: async ({ context: seen, next }) => {
        order.push(`${name} in ${JSON.stringify(seen)}`)
        const result = await next({ context })
        order.push(`${name} out`)
        return result
      },
    })
  const shared = [tag("shared", { a: 1, b: 1 })]
  const fn = defineHandler({
    middleware: [tag("first", { b: 2 }), tag("second", { c: 3 })],
    handler: (_: unknown, { context }) => (order.push("handler"), context),
  })
  nameServerFunction(fn, { id: ID, label: "todo.ts#fn", url: "", shared: async () => shared })
  const { post } = app({ [ID]: fn })
  const response = await post(ID, null)
  expect((await body(response)).value).toEqual({ a: 1, b: 2, c: 3 })
  expect(order).toEqual([
    "shared in {}",
    'first in {"a":1,"b":1}',
    'second in {"a":1,"b":2}',
    "handler",
    "second out",
    "first out",
    "shared out",
  ])
})

test("the middleware of a function is composed once, for the endpoint, a batch and a call in process, and runs for each input", async () => {
  for (const batch of [false, true]) {
    let loads = 0
    let reads = 0
    const ran: unknown[] = []
    const own = defineMiddleware({ server: ({ input, next }) => (ran.push(input), next()) })
    const { server } = own
    Object.defineProperty(own, "server", { get: () => (reads++, server) })
    const fn = batch
      ? defineHandler({ batch: true, middleware: [own], handler: (inputs: number[]) => inputs.map((n) => n + 1) })
      : defineHandler({ middleware: [own], handler: (n: number) => n + 1 })
    nameServerFunction(fn, { id: ID, label: "todo.ts#fn", url: "", shared: async () => (loads++, []) })
    const { post } = app({ [ID]: fn })
    await Promise.all([post(ID, 1), post(ID, 1)])
    const composed = reads
    expect((await body(await post(ID, 2))).value).toBe(3)
    if (batch) await post(ID, [3, 4], { "x-hamur-batch": "2" })
    const event = createEvent(new Request("http://localhost/x", { method: "POST" }))
    expect(await fn(5, { event })).toBe(6)
    expect([loads, reads]).toEqual([1, composed])
    expect(ran).toEqual(batch ? [1, 1, 2, 3, 4, 5] : [1, 1, 2, 5])
  }
})

test("a handlerMiddleware list that does not load fails the calls that asked for it together, and the next call tries again", async () => {
  let loads = 0
  const fn = defineHandler({ handler: () => "ok" })
  nameServerFunction(fn, {
    id: ID,
    label: "todo.ts#fn",
    url: "",
    shared: async () => {
      if (++loads === 1) throw new Error("not there")
      return []
    },
  })
  const run = () => runServerFunction(fn as never, undefined, createEvent(new Request("http://localhost/x")))
  const first = await Promise.allSettled([run(), run()])
  expect([first.map(({ status }) => status), loads]).toEqual([["rejected", "rejected"], 1])
  expect([await run(), await run(), loads]).toEqual(["ok", "ok", 2])
})

test("a route's module is imported once by its first requests together, again after it failed, and then kept", async () => {
  let loads = 0
  const gate = Promise.withResolvers<void>()
  const { handler } = app(
    {},
    {
      serverRoutes: [
        {
          name: "late",
          path: "/late",
          method: "GET",
          fn: { id: "late", name: "late", file: "late.ts", export: "default", raw: false },
          handler: async () => {
            if (++loads === 1) {
              await gate.promise
              throw new Error("not there")
            }
            return { default: defineHandler({ method: "GET", route: "/late", handler: () => ({ ok: true }) }) }
          },
        },
      ],
    },
  )
  const get = async () => (await handler.fetch(new Request("http://localhost/late"))).status
  const first = [get(), get()]
  await Bun.sleep(10)
  gate.resolve()
  expect([await Promise.all(first), loads]).toEqual([[500, 500], 1])
  expect([await get(), await get(), loads]).toEqual([200, 200, 2])
  handler.hooks.hookOnce("beforeResponse", (_event, response) => {
    response.headers.set("x-late", "yes")
  })
  const marked = async () => (await handler.fetch(new Request("http://localhost/late"))).headers.get("x-late")
  expect([await marked(), await marked(), loads]).toEqual(["yes", null, 2])
})

test("a server part that returns without next answers with its value; a throw is the function's error; validation runs after the middleware", async () => {
  const ran: string[] = []
  const stop = defineMiddleware({ server: async () => "short" })
  const fail = defineMiddleware({
    server: async () => {
      throw createError({ status: 401, message: "Sign in" })
    },
  })
  const seen = defineMiddleware({
    server: async ({ input, next }) => (ran.push(`input ${JSON.stringify(input)}`), next()),
  })
  const { post } = app({
    [ID]: defineHandler({ middleware: [stop], handler: () => (ran.push("handler"), "long") }),
    fail: defineHandler({ middleware: [fail, seen], handler: () => ran.push("handler") }),
    valid: defineHandler({ middleware: [seen], input: text, handler: (value) => value }),
  })
  expect((await body(await post(ID, null))).value).toBe("short")
  const failed = await post("fail", null)
  expect([failed.status, ((await body(failed)).error as HamurError).message]).toEqual([401, "Sign in"])
  expect((await post("valid", 1)).status).toBe(400)
  expect(ran).toEqual(["input 1"])
})

test("ctx.context is typed from the middleware list; a value that is not defineMiddleware throws", () => {
  defineHandler({ middleware: [auth], handler: (_: unknown, { context }) => context.user.id })
  // @ts-expect-error user is not on the context without auth
  defineHandler({ handler: (_: unknown, { context }) => context.user.id })
  expect(() => defineHandler({ middleware: [{ server: async () => 1 }] as never, handler: () => 1 })).toThrow(
    diagnostic("HAMUR_E2089", "middleware[0] of a server function must be defineMiddleware(…)"),
  )
})

test("client parts add headers that reach getRequestHeader and sendContext that arrives as ctx.clientContext, never in context", async () => {
  const fetchSpy = throughHandler({
    [ID]: defineHandler({
      middleware: [auth],
      handler: (_: unknown, { event, context, clientContext }) => ({
        header: getRequestHeader(event, "x-tenant"),
        context,
        clientContext,
      }),
    }),
  })
  const order: string[] = []
  const tenant = defineMiddleware({
    client: ({ context, next }) => (
      order.push(`tenant ${JSON.stringify(context)}`),
      next({ headers: { "x-tenant": "t1" }, sendContext: { tz: "UTC" } })
    ),
  })
  const locale = defineMiddleware({
    client: ({ context, next }) => (
      order.push(`locale ${JSON.stringify(context)}`),
      next({ sendContext: { locale: "en", at: new Date(3) } })
    ),
  })
  const result = (await serverFunctionStub(ID, {
    method: "POST",
    url: `/_hamur/fn/${ID}`,
    label: "todo.ts#x",
    middleware: [auth, tenant, locale],
  })()) as Record<string, any>
  expect(result.header).toBe("t1")
  expect(result.context).toEqual({ user: { id: 7 } })
  expect(result.clientContext).toEqual({ tz: "UTC", locale: "en", at: new Date(3) })
  expect(order).toEqual(["tenant {}", 'locale {"tz":"UTC"}'])
  expect(fetchSpy).toHaveBeenCalledTimes(1)
})

test("a client part that returns without next makes no request", async () => {
  const fetchSpy = throughHandler({ [ID]: defineHandler({ handler: () => "server" }) })
  const cached = defineMiddleware({ client: async () => "cached" })
  expect(await serverFunctionStub(ID, { method: "POST", url: `/_hamur/fn/${ID}`, middleware: [cached] })()).toBe(
    "cached",
  )
  expect(fetchSpy).not.toHaveBeenCalled()
})

test("a sendContext above 4096 bytes encoded throws its code in the stub and sends nothing", async () => {
  const fetchSpy = throughHandler({ [ID]: defineHandler({ handler: () => "ok" }) })
  const big = defineMiddleware({ client: ({ next }) => next({ sendContext: { blob: "x".repeat(3100) } }) })
  const error = (await serverFunctionStub(ID, {
    method: "POST",
    url: `/_hamur/fn/${ID}`,
    label: "todo.ts#addTodo",
    middleware: [big],
  })().catch((reason) => reason)) as Error
  expect(error.message).toBe(diagnostic("HAMUR_E3068", "sendContext of todo.ts#addTodo is larger than 4096 bytes"))
  expect(fetchSpy).not.toHaveBeenCalled()
})

test("the server refuses an x-hamur-context above 4096 bytes, not base64url, not an object or not UTF-8 with 400, before the function runs", async () => {
  const ran: unknown[] = []
  const { post } = app({
    [ID]: defineHandler({ handler: (_: unknown, { clientContext }) => (ran.push(clientContext), "ok") }),
  })
  const encode = (text: string) => Buffer.from(text).toString("base64url")
  const fits = encode(stringify({ blob: "x".repeat(3000) }))
  expect(fits.length).toBeLessThanOrEqual(4096)
  expect((await post(ID, null, { "x-hamur-context": fits })).status).toBe(200)
  for (const header of [
    encode(stringify({ blob: "x".repeat(3100) })),
    "a+b/",
    "%%%",
    encode(stringify([1])),
    encode(stringify("x")),
    encode("{"),
    Buffer.from([0xff, 0xfe]).toString("base64url"),
    encode('{"a":{"b":["$R",0]}}'),
    encode(`{"a":${"[".repeat(128)}0${"]".repeat(128)}}`),
  ]) {
    const response = await post(ID, null, { "x-hamur-context": header })
    expect([
      header.slice(0, 20),
      response.status,
      response.headers.get("x-hamur-fn"),
      ((await body(response)).error as HamurError).message,
    ]).toEqual([header.slice(0, 20), 400, "error", "Invalid function context"])
  }
  expect(ran.length).toBe(1)
})

test("sendContext and next({ context }) values named __proto__ or constructor stay own data and pollute no prototype", async () => {
  const forged = Buffer.from('{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}}}').toString(
    "base64url",
  )
  const merging = defineMiddleware({
    server: ({ next }) => next({ context: JSON.parse('{"__proto__":{"polluted":2}}') }),
  })
  const { post } = app({
    [ID]: defineHandler({
      middleware: [merging],
      handler: (_: unknown, { context, clientContext }) => ({
        client: [
          Object.getPrototypeOf(clientContext) === Object.prototype,
          Object.hasOwn(clientContext, "__proto__"),
          (clientContext as { polluted?: unknown }).polluted,
        ],
        context: [
          Object.getPrototypeOf(context) === Object.prototype,
          Object.hasOwn(context, "__proto__"),
          (context as { polluted?: unknown }).polluted,
        ],
      }),
    }),
  })
  const response = await post(ID, null, { "x-hamur-context": forged })
  expect((await body(response)).value).toEqual({ client: [true, true, undefined], context: [true, true, undefined] })
  expect(({} as { polluted?: unknown }).polluted).toBeUndefined()
})

test("on the server the in-process call runs the server parts, not the client parts, and gets an empty clientContext", async () => {
  const ran: string[] = []
  const both = defineMiddleware({
    server: ({ next }) => (ran.push("server"), next({ context: { from: "server" } })),
    client: ({ next }) => (ran.push("client"), next()),
  })
  const fn = defineHandler({
    middleware: [both],
    handler: (_: unknown, { context, clientContext }) => ({ context, clientContext }),
  })
  const event = createEvent(
    new Request("http://localhost/x", {
      method: "POST",
      headers: { "x-hamur-context": Buffer.from('{"forged":1}').toString("base64url") },
    }),
  )
  expect(await fn(undefined, { event })).toEqual({ context: { from: "server" }, clientContext: {} })
  expect(ran).toEqual(["server"])
})

test("getCallContext follows rewrites and the negotiated route in middleware and cached handlers", async () => {
  const seen: unknown[] = []
  const call = { name: "catalog", calledFrom: "route" }
  const route = defineHandler({
    method: "GET",
    route: "/catalog",
    cache: { maxAge: 60 },
    handler: (_, { event }) => getCallContext(event),
  })
  const { handler } = app(
    {},
    {
      routes: [{ name: "catalog", path: "/catalog", children: [], component: async () => ({ default: "catalog" }) }],
      routeRules: { "/sale": { rewrite: "/catalog" } },
      serverRoutes: [
        {
          name: "catalog",
          path: "/catalog",
          method: "GET",
          fn: { id: ID, name: "catalog", file: "catalog.ts", export: "catalog", raw: false },
          handler: async () => ({ default: route }),
        },
      ],
      serverMiddleware: [
        {
          name: "observe",
          handler: async () => ({
            default: eventHandler((event) => {
              const selected = getCallContext(event)
              seen.push(selected)
              if (selected) {
                event.request = new Request("http://localhost/unrelated")
                seen.push(getCallContext(event))
              }
            }),
          }),
        },
      ] as never,
    },
  )
  const get = (path: string, accept: string) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept } }))
  expect(await (await get("/sale", "application/json")).json()).toEqual(call)
  expect(seen).toEqual([call, call])
  expect((await get("/catalog", "text/html")).headers.get("content-type")).toContain("text/html")
  expect(await (await get("/catalog", "application/json")).json()).toEqual(call)
  expect(seen).toEqual([call, call, undefined, call, call])
  expect((await get("/sale", "text/html")).headers.get("content-type")).toContain("text/html")
  expect(seen).toEqual([call, call, undefined, call, call, undefined])
})

test("getCallContext names the function from the URL, so a server middleware refuses only cart.* calls", async () => {
  const seen: unknown[] = []
  const refuse = {
    name: "refuse",
    handler: async () => ({
      default: eventHandler((event) => {
        const call = getCallContext(event)
        seen.push(call)
        if (call?.name.startsWith("cart.")) throw createError({ status: 401 })
      }),
    }),
  }
  const page = (name: string, path: string): LazyRoute => ({
    name,
    path,
    children: [],
    component: async () => ({ default: name }),
  })
  const fns = { [ID]: defineHandler({ handler: () => "added" }), todo: defineHandler({ handler: () => "listed" }) }
  const serverFunctions = new Map([
    [ID, { name: "cart.addItem", label: "cart.ts#addItem", method: "POST" as const, load: async () => fns[ID] }],
    ["todo", { name: "todos.list", label: "todos.ts#list", method: "POST" as const, load: async () => fns.todo }],
  ])
  const handler = createAppHandler({
    routes: [page("todos", "/todos")],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverFunctions,
    serverMiddleware: [refuse] as never,
    server: { logLevel: "silent" },
  })
  const send = (path: string, init: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
  const json = { method: "POST", body: "null", headers: { "content-type": "application/json" } }
  expect((await send(`/_hamur/fn/${ID}`, json)).status).toBe(401)
  expect((await send("/_hamur/fn/todo", json)).status).toBe(200)
  await send("/todos?_fn=todo", {
    method: "POST",
    body: "a=1",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "text/html" },
  })
  await send("/todos", { method: "GET" })
  await send("/_hamur/fn/ffffffffffffffff", json)
  expect(seen).toEqual([
    { name: "cart.addItem", calledFrom: "fetch" },
    { name: "todos.list", calledFrom: "fetch" },
    { name: "todos.list", calledFrom: "form" },
    undefined,
    undefined,
  ])
})

async function until(check: () => boolean, ms = 1000): Promise<void> {
  for (const start = Date.now(); !check();) {
    if (Date.now() - start > ms) throw new Error("timed out")
    await Bun.sleep(2)
  }
}

function intervals() {
  const made = new Set<unknown>()
  const cleared = new Set<unknown>()
  const set = spyOn(globalThis, "setInterval")
  const clear = spyOn(globalThis, "clearInterval")
  restores.push(() => (set.mockRestore(), clear.mockRestore()))
  return {
    open: () => {
      for (const result of set.mock.results) made.add(result.value)
      for (const [id] of clear.mock.calls) cleared.add(id)
      return [...made].filter((id) => !cleared.has(id)).length
    },
  }
}

const stub = <O>(id: string, init: Partial<Parameters<typeof serverFunctionStub>[1]> = {}) =>
  serverFunctionStub<unknown, O>(id, { method: "POST", url: `/_hamur/fn/${id}`, ...init })

test("a generator yielding three Dates arrives through the stub as an AsyncIterable of three Dates in order, then the stream ends", async () => {
  const timers = intervals()
  throughHandler({
    [ID]: defineHandler({
      async *handler() {
        for (let i = 1; i <= 3; i++) yield new Date(i * 1000)
      },
    }),
  })
  const seen: unknown[] = []
  for await (const value of await stub<AsyncIterable<Date>>(ID)()) seen.push(value)
  expect(seen).toEqual([new Date(1000), new Date(2000), new Date(3000)])
  expect(seen.every((value) => value instanceof Date)).toBe(true)
  await until(() => timers.open() === 0)
})

test("the answer is 200 text/event-stream with x-hamur-fn: stream, one data event per chunk and event: end", async () => {
  const { post } = app({
    [ID]: defineHandler({
      handler: () =>
        new ReadableStream({
          start: (controller) => (controller.enqueue({ a: 1 }), controller.enqueue("two"), controller.close()),
        }),
    }),
  })
  const response = await post(ID, null)
  expect([response.status, response.headers.get("x-hamur-fn"), response.headers.get("content-type")]).toEqual([
    200,
    "stream",
    "text/event-stream; charset=utf-8",
  ])
  expect(await response.text()).toBe(
    `data: ${stringify({ a: 1 }, "chunk")}\n\ndata: ${stringify("two", "chunk")}\n\nevent: end\ndata: \n\n`,
  )
})

test("breaking out of the loop after the first value cancels the request and the server calls return(): the generator's finally runs and no heartbeat timer stays", async () => {
  const timers = intervals()
  const log: string[] = []
  throughHandler({
    [ID]: defineHandler({
      async *handler() {
        try {
          for (let i = 0; ; i++) {
            log.push(`yield ${i}`)
            yield i
            await Bun.sleep(5)
          }
        } finally {
          log.push("finally")
        }
      },
    }),
  })
  for await (const value of await stub<AsyncIterable<number>>(ID)()) {
    expect(value).toBe(0)
    break
  }
  await until(() => log.includes("finally"))
  expect(log.filter((line) => line.startsWith("yield")).length).toBeLessThan(4)
  await until(() => timers.open() === 0)
})

test("aborting init.signal mid-stream rejects the loop with an AbortError and runs the generator's finally", async () => {
  const log: string[] = []
  throughHandler({
    [ID]: defineHandler({
      async *handler() {
        try {
          yield "first"
          for (;;) {
            await Bun.sleep(5)
            log.push("more")
            yield "more"
          }
        } finally {
          log.push("finally")
        }
      },
    }),
  })
  const controller = new AbortController()
  const values: unknown[] = []
  const error = await (async () => {
    for await (const value of await stub<AsyncIterable<string>>(ID)(undefined, { signal: controller.signal })) {
      values.push(value)
      controller.abort()
    }
  })().catch((reason: Error) => reason.name)
  expect([values, error]).toEqual([["first"], "AbortError"])
  await until(() => log.includes("finally"))
})

test("a client that disconnects mid-stream cancels a ReadableStream source and releases its reader", async () => {
  const cancelled: unknown[] = []
  let pulls = 0
  const { post } = app({
    [ID]: defineHandler({
      handler: () =>
        new ReadableStream(
          {
            pull: (controller) => {
              pulls++
              controller.enqueue(pulls)
            },
            cancel: (reason) => void cancelled.push(reason ?? "cancelled"),
          },
          { highWaterMark: 0 },
        ),
    }),
  })
  const response = await post(ID, null)
  const reader = response.body!.getReader()
  const first = new TextDecoder().decode((await reader.read()).value)
  expect(first).toStartWith("data: ")
  await reader.cancel()
  await until(() => cancelled.length === 1)
  const after = pulls
  await Bun.sleep(20)
  expect(pulls).toBe(after)
})

test("a stream that throws midway sends event: error with the masked error after the 200 headers; the stub rejects after the values before it", async () => {
  const errors: unknown[] = []
  const fns = {
    [ID]: defineHandler({
      async *handler() {
        yield 1
        throw new Error("db password")
      },
    }),
    known: defineHandler({
      async *handler() {
        yield 1
        throw createError({ status: 409, message: "Taken" })
      },
    }),
  }
  const { handler, post } = app(fns)
  handler.hooks.hook(
    "error",
    (error, _event, context) => void errors.push([(error as Error).message, context.phase, context.handled]),
  )
  const response = await post(ID, null)
  expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([200, "stream"])
  const text = await response.text()
  expect(text).toStartWith(`data: ${stringify(1, "chunk")}\n\nevent: error\ndata: `)
  for (const leak of ["db password", "stack", "function.test.ts"]) expect(text).not.toContain(leak)
  expect(errors).toEqual([["db password", "function", false]])
  throughHandler(fns)
  const values: unknown[] = []
  const error = (await (async () => {
    for await (const value of await stub<AsyncIterable<number>>(ID)()) values.push(value)
  })().catch((reason) => reason)) as HamurError
  expect([values, isHamurError(error), error.status, error.message]).toEqual([[1], true, 500, "Internal Server Error"])
  const known = (await (async () => {
    for await (const _ of await stub<AsyncIterable<number>>("known")()) void _
  })().catch((reason) => reason)) as HamurError
  expect([known.status, known.message]).toEqual([409, "Taken"])
})

test("a stream cut before event: end rejects in the stub instead of ending quietly", async () => {
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(
    (async () =>
      new Response(`data: ${stringify(1, "chunk")}\n\n`, {
        headers: { "x-hamur-fn": "stream" },
      })) as unknown as typeof fetch,
  )
  restores.push(() => fetchSpy.mockRestore())
  const values: unknown[] = []
  const error = (await (async () => {
    for await (const value of await stub<AsyncIterable<number>>(ID)()) values.push(value)
  })().catch((reason) => reason)) as HamurError
  expect([values, error.status]).toEqual([[1], 500])
})

test("an uploaded file arrives with the original bytes (same SHA-256); a returned File or Blob arrives as one", async () => {
  const bytes = crypto.getRandomValues(new Uint8Array(70_000))
  const sha = async (data: ArrayBuffer | Uint8Array<ArrayBuffer>) =>
    Buffer.from(await crypto.subtle.digest("SHA-256", data)).toString("hex")
  throughHandler({
    [ID]: defineHandler({ handler: async (input: { file: File }) => sha(await input.file.arrayBuffer()) }),
    back: defineHandler({ handler: () => new File([bytes], "résumé (1).bin", { type: "application/x-test" }) }),
    blob: defineHandler({ handler: () => new Blob(["plain"]) }),
  })
  expect(await stub<string>(ID)({ file: new File([bytes], "up.bin") })).toBe(await sha(bytes))
  const file = await stub<File>("back")()
  expect([file instanceof File, file.name, file.type, await sha(await file.arrayBuffer())]).toEqual([
    true,
    "résumé (1).bin",
    "application/x-test",
    await sha(bytes),
  ])
  const blob = await stub<Blob>("blob")()
  expect([blob instanceof File, blob.type, await blob.text()]).toEqual([false, "application/octet-stream", "plain"])
})

test("a File's name cannot inject a header: content-disposition carries it percent-encoded", async () => {
  const { post } = app({ [ID]: defineHandler({ handler: () => new File(["x"], 'a"\r\nset-cookie: x=1;.txt') }) })
  const response = await post(ID, null)
  expect(response.headers.get("set-cookie")).toBeNull()
  expect(response.headers.get("content-disposition")).toBe(
    "attachment; filename*=UTF-8''a%22%0D%0Aset-cookie%3A%20x%3D1%3B.txt",
  )
  expect(response.headers.get("x-hamur-fn")).toBe("file")
})

test("the stub's type follows the handler: a generator or ReadableStream becomes AsyncIterable, a File stays a File", () => {
  const generator = defineHandler({
    async *handler() {
      yield new Date()
    },
  })
  const readable = defineHandler({ handler: () => new ReadableStream<number>() })
  const file = defineHandler({ handler: () => new File([], "a") })
  const checks: [AsyncIterable<Date>, AsyncIterable<number>, File] = [
    null as unknown as Awaited<ReturnType<typeof generator>>,
    null as unknown as Awaited<ReturnType<typeof readable>>,
    null as unknown as Awaited<ReturnType<typeof file>>,
  ]
  expect(checks.length).toBe(3)
})

test("a returned Response keeps the content type of its string body on the wire", async () => {
  const { post } = app({ [ID]: defineHandler({ handler: () => new Response("Not found", { status: 404 }) }) })
  const answer = await post(ID, null)
  using server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => answer })
  const sent = await fetch(`http://127.0.0.1:${server.port}/`)
  expect([sent.status, sent.headers.get("x-hamur-fn"), sent.headers.get("content-type")]).toEqual([
    404,
    "response",
    "text/plain;charset=utf-8",
  ])
})

test("a returned Response goes out unchanged but for x-hamur-fn: response, and the stub resolves to it with the same bytes and type", async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 255])
  const fns = {
    [ID]: defineHandler({ handler: () => new Response(new Blob([png]), { headers: { "content-type": "image/png" } }) }),
    full: defineHandler({
      handler: () => {
        const headers = new Headers({ "x-custom": "1", "x-hamur-fn": "value" })
        headers.append("set-cookie", "a=1; Path=/")
        headers.append("set-cookie", "b=2; Path=/")
        return new Response("made", { status: 201, statusText: "Made", headers })
      },
    }),
    fetched: defineHandler({ handler: () => Response.json({ ok: true }, { status: 202 }) }),
  }
  const { post } = app(fns)
  const full = await post("full", null)
  expect([
    full.status,
    full.statusText,
    full.headers.get("x-custom"),
    full.headers.get("x-hamur-fn"),
    full.headers.getSetCookie(),
    await full.text(),
  ]).toEqual([201, "Made", "1", "response", ["a=1; Path=/", "b=2; Path=/"], "made"])
  throughHandler(fns)
  const image = await stub<Response>(ID)()
  expect(image).toBeInstanceOf(Response)
  expect([image.headers.get("content-type"), new Uint8Array(await image.arrayBuffer())]).toEqual(["image/png", png])
  const json = await stub<Response>("fetched")()
  expect([json.status, await json.json()]).toEqual([202, { ok: true }])
  const typed: Response = await defineHandler({ handler: () => new Response("x") })(undefined, {
    event: createEvent(new Request("http://localhost/")),
  })
  expect(typed).toBeInstanceOf(Response)
})

test("a returned Response keeps the headers its handler wrote on the event; its own win, cookies and Vary add up", async () => {
  const wrote = (event: HamurEvent) => {
    setCookie(event, "session", "s1")
    setHeader(event, "x-trace", "event")
    setHeader(event, "x-both", "event")
    setHeader(event, "vary", "Cookie")
  }
  const { post } = app({
    redirected: defineHandler({
      handler: (_: unknown, { event }) => {
        wrote(event)
        return sendRedirect(event, "/welcome")
      },
    }),
    fixed: defineHandler({
      handler: (_: unknown, { event }) => {
        wrote(event)
        return Response.redirect("http://localhost/welcome", 303)
      },
    }),
    own: defineHandler({
      handler: (_: unknown, { event }) => {
        wrote(event)
        return new Response("made", {
          status: 201,
          headers: { "x-both": "response", vary: "Accept", "set-cookie": "own=1; Path=/" },
        })
      },
    }),
  })
  const shown = (answer: Response) => [
    answer.status,
    answer.headers.get("location"),
    answer.headers.getSetCookie().map((cookie) => cookie.split(";")[0]),
    answer.headers.get("x-trace"),
    answer.headers.get("x-both"),
    answer.headers.get("x-hamur-fn"),
  ]
  expect(shown(await post("redirected", null))).toEqual([302, "/welcome", ["session=s1"], "event", "event", "response"])
  expect(shown(await post("fixed", null))).toEqual([
    303,
    "http://localhost/welcome",
    ["session=s1"],
    "event",
    "event",
    "response",
  ])
  const own = await post("own", null)
  expect(shown(own)).toEqual([201, null, ["session=s1", "own=1"], "event", "response", "response"])
  expect(own.headers.get("vary")).toBe("Cookie, Accept")
})

test("over real fetch, a returned 302 Response reaches the stub as the 302 itself, not the page it points to", async () => {
  const { handler } = app({
    [ID]: defineHandler({
      handler: () => new Response("x", { status: 302, headers: { location: "/elsewhere", "x-hamur-fn": "value" } }),
    }),
  })
  const visited: string[] = []
  const server = Bun.serve({
    port: 0,
    fetch: (request) => (visited.push(new URL(request.url).pathname), handler.fetch(request)),
  })
  try {
    const response = await stub<Response>(ID, { url: `http://localhost:${server.port}/_hamur/fn/${ID}` })()
    expect([
      response.status,
      response.headers.get("location"),
      response.headers.get("x-hamur-fn"),
      await response.text(),
    ]).toEqual([302, "/elsewhere", "response", "x"])
    expect(visited).toEqual([`/_hamur/fn/${ID}`])
  } finally {
    await server.stop(true)
  }
})

test("a server part that calls next() twice rejects with next() called more than once and the handler runs once", async () => {
  let runs = 0
  const twice = defineMiddleware({ server: async ({ next }) => (await next(), next()) })
  const { post } = app({ [ID]: defineHandler({ middleware: [twice], handler: () => ++runs }) }, { dev: true })
  const response = await post(ID, null)
  expect(response.status).toBe(500)
  expect(((await body(response)).error as HamurError).message).toBe(
    diagnostic("HAMUR_E2103", "next() called more than once"),
  )
  expect(runs).toBe(1)
})

test("a server part can call next() again after the context it passed could not be read", async () => {
  const retrying = defineMiddleware({
    server: ({ next }) => {
      const context = {
        get user(): string {
          throw new Error("no user")
        },
      }
      try {
        return next({ context })
      } catch {
        return next()
      }
    },
  })
  const { post } = app({ [ID]: defineHandler({ middleware: [retrying], handler: () => "ok" }) })
  expect((await body(await post(ID, null))).value).toBe("ok")
})

test("next() of a server part gives a promise, and rejects, when the handler answers or throws at once", async () => {
  const given: unknown[] = []
  const watching = defineMiddleware({
    server: ({ next }) => {
      const rest = next()
      given.push(rest)
      return rest.catch((error: unknown) => `caught ${(error as Error).message}`)
    },
  })
  const { post } = app({
    [ID]: defineHandler({ middleware: [watching], handler: () => "made" }),
    throws: defineHandler({
      middleware: [watching],
      handler: () => {
        throw new Error("at once")
      },
    }),
  })
  expect((await body(await post(ID, null))).value).toBe("made")
  expect((await body(await post("throws", null))).value).toBe("caught at once")
  expect(given.every((rest) => rest instanceof Promise)).toBe(true)
})

for (const way of ["over HTTP", "in process"])
  for (const batch of [false, true])
    for (const ending of ["nothing", "a value", "a throw"])
      test(`a next() ${way}, ${batch ? "in a batch, " : ""}after its server part ended with ${ending} is reported and does not run the handler`, async () => {
        const released = Promise.withResolvers<void>()
        const late = Promise.withResolvers<unknown>()
        let runs = 0
        const kept = defineMiddleware({
          server: ({ next }) => {
            void released.promise.then(() => late.resolve(next()))
            if (ending === "a throw") throw createError({ status: 409 })
            return ending === "a value" ? "held" : undefined
          },
        })
        const inner = batch
          ? defineHandler({ batch: true, middleware: [kept], handler: (inputs: number[]) => inputs.map(() => ++runs) })
          : defineHandler({ middleware: [kept], handler: (_: number) => ++runs })
        const { handler, post } = app({
          inner,
          outer: defineHandler({ handler: (_: unknown, { event }) => inner(1, { event }) }),
        })
        const reported: unknown[] = []
        handler.hooks.hook("error", (error) => void reported.push((error as { code?: string }).code))
        if (way === "in process") await post("outer", null)
        else if (batch) await post("inner", [1], { "x-hamur-batch": "1" })
        else await post("inner", 1)
        const expected = ending === "nothing" ? 1 : 0
        expect(runs).toBe(expected)
        released.resolve()
        expect(await late.promise).toBeUndefined()
        await Bun.sleep(1)
        expect(runs).toBe(expected)
        expect(reported.filter((code) => code === "HAMUR_E2488")).toHaveLength(1)
      })

for (const batch of [false, true])
  for (const late of ["calls next()", "returns nothing", "has a slow check after it"])
    test(`a server part that ${late} after the function's timeout answered 504 does not reach the handler${batch ? " of a batch" : ""}`, async () => {
      const released = Promise.withResolvers<void>()
      const ran: unknown[] = []
      const slow = defineMiddleware({
        server: async ({ input, next }) => {
          if (input === "quick" || late === "has a slow check after it") return next()
          await released.promise
          return late === "calls next()" ? next() : undefined
        },
      })
      const input: StandardSchemaV1<unknown, string> = {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: async (value) => {
            if (value !== "quick" && late === "has a slow check after it") await released.promise
            return { value: value as string }
          },
        },
      }
      const options = { timeout: 0.05, input, middleware: [slow] }
      const { handler, post } = app({
        [ID]: batch
          ? defineHandler({ ...options, batch: true, handler: (inputs: string[]) => (ran.push(inputs), inputs) })
          : defineHandler({ ...options, handler: (value: string) => (ran.push(value), value) }),
      })
      const reported: Error[] = []
      handler.hooks.hook("error", (error) => void reported.push(error as Error))
      const answer = batch ? await post(ID, ["quick", "slow"], { "x-hamur-batch": "2" }) : await post(ID, "slow")
      expect(answer.status).toBe(504)
      released.resolve()
      await Bun.sleep(20)
      expect(ran).toEqual([])
      const step = late === "calls next()" ? "next() was called" : "The check of the input ended"
      expect(reported.map(({ message }) => message)).toContain(
        diagnostic(
          "HAMUR_E2488",
          `${step} after the timeout of its request had passed; the handler did not run for it`,
        ),
      )
    })

test("an input whose server part answered before its check ended is settled once: the batch runs without it", async () => {
  const slow: StandardSchemaV1<unknown, string> = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: async (value) => (await Bun.sleep(value === "a" ? 5 : 30), { value: value as string }),
    },
  }
  const got: string[][] = []
  const over = defineMiddleware({
    server: ({ input, next }) => {
      if (input !== "a") return next()
      void next()
      return "x"
    },
  })
  const inner = defineHandler({
    batch: true,
    input: slow,
    middleware: [over],
    handler: (inputs: string[]) => (got.push(inputs), inputs.map((input) => input.toUpperCase())),
  })
  const { post } = app({ inner, outer: defineHandler({ handler: (_: unknown, { event }) => inner("a", { event }) }) })
  const response = await post("inner", ["a", "b"], { "x-hamur-batch": "2" })
  expect((await body(response)).results).toEqual([{ value: "x" }, { value: "B" }])
  expect((await body(await post("outer", null))).value).toBe("x")
  await Bun.sleep(20)
  expect(got).toEqual([["b"]])
})

test("the origin check still runs before a function that returns a Response: a cross-site form post answers 403 without the marker", async () => {
  const ran: unknown[] = []
  const { call } = app({
    [ID]: defineHandler({
      handler: () => (ran.push(1), new Response("secret", { headers: { "access-control-allow-origin": "*" } })),
    }),
  })
  const response = await call(ID, {
    method: "POST",
    body: "a=1",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "sec-fetch-site": "cross-site",
      origin: "https://evil.example",
    },
  })
  expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([403, null])
  expect(await response.text()).not.toContain("secret")
  expect(ran).toEqual([])
})

test('a throw of new Error("db password") reaches the caller of a build as 500 Internal Server Error while function:error sees the original and error gets phase function', async () => {
  const fns = {
    [ID]: defineHandler({
      handler: () => {
        throw new Error("db password")
      },
    }),
  }
  const { handler, post } = app(fns)
  const seen: unknown[] = []
  handler.hooks.hook(
    "function:error",
    (error, ctx) => void seen.push(["function:error", (error as Error).message, ctx.id, ctx.name, ctx.event.method]),
  )
  handler.hooks.hook(
    "error",
    (error, _event, context) => void seen.push(["error", (error as Error).message, context.phase, context.masked]),
  )
  const response = await post(ID, null)
  const raw = await response.text()
  expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([500, "error"])
  expect((parse(raw) as { error: HamurError }).error.message).toBe("Internal Server Error")
  for (const leak of ["db password", "stack", "function.test.ts"]) expect(raw).not.toContain(leak)
  expect(seen).toEqual([
    ["function:error", "db password", ID, `todo.${ID}`, "POST"],
    ["error", "db password", "function", { status: 500, message: "Internal Server Error" }],
  ])
  throughHandler(fns, { hooks: handler.hooks })
  const error = (await stub(ID)().catch((reason) => reason)) as HamurError
  expect([isHamurError(error), error.status, error.message]).toEqual([true, 500, "Internal Server Error"])
})

test("a HamurError returned by function:error is what the caller gets, in an answer and in a stream; other returns and a throwing hook leave the masking", async () => {
  const fns = {
    [ID]: defineHandler({
      handler: () => {
        throw new Error("db password")
      },
    }),
    stream: defineHandler({
      async *handler() {
        yield 1
        throw new Error("db password")
      },
    }),
    other: defineHandler({
      handler: () => {
        throw new Error("other")
      },
    }),
    broken: defineHandler({
      handler: () => {
        throw new Error("broken")
      },
    }),
  }
  const { handler, post } = app(fns)
  const reported: unknown[] = []
  handler.hooks.hook("function:error", (error, { id }) => {
    if (id === "broken") throw new Error("hook failed")
    if (id === "other") return { status: 418 } as never
    return createError({ status: 503, message: "Try again", data: { retry: 5 } })
  })
  handler.hooks.hook(
    "error",
    (error, _event, context) => void reported.push([(error as Error).message, context.phase, context.masked.status]),
  )
  const chosen = await post(ID, null)
  expect([chosen.status, (await body(chosen)).error]).toMatchObject([
    503,
    { status: 503, message: "Try again", data: { retry: 5 } },
  ])
  const streamed = await (await post("stream", null)).text()
  expect(streamed).toContain(`event: error\ndata: `)
  const event = parse(streamed.split("event: error\ndata: ")[1]!.split("\n")[0]!) as HamurError
  expect([event.status, event.message]).toEqual([503, "Try again"])
  const other = await post("other", null)
  expect([other.status, ((await body(other)).error as HamurError).message]).toEqual([500, "Internal Server Error"])
  const broken = await post("broken", null)
  expect([broken.status, ((await body(broken)).error as HamurError).message]).toEqual([500, "Internal Server Error"])
  expect(reported).toEqual([
    ["db password", "function", 503],
    ["db password", "function", 503],
    ["other", "function", 500],
    ["hook failed", "hook", 500],
    ["broken", "function", 500],
  ])
})

test("with tracing on, each call opens a span function <label> with hamur.function; Server-Timing has a function entry", async () => {
  const spans: ReadonlySpan[] = []
  const exporter = {
    name: "spans",
    load: async () => ({
      default: (server: HamurServer) =>
        void server.addSpanExporter({ export: async (batch) => void spans.push(...batch) }),
    }),
  }
  const { handler, post } = app(
    {
      [ID]: defineHandler({ handler: () => "ok" }),
      fail: defineHandler({
        handler: () => {
          throw new Error("x")
        },
      }),
    },
    {
      serverRoot: rootPlugins([exporter as never]),
      server: { logLevel: "silent", tracing: { sample: 1 }, serverTiming: true },
      asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    },
  )
  const response = await post(ID, null)
  await response.text()
  expect(response.headers.get("server-timing")).toMatch(/(^|, )function;dur=[\d.]+/)
  await (await post("fail", null)).text()
  await handler.close()
  const found = spans.filter((span) => span.name.startsWith("function "))
  expect(found.map((span) => [span.name, span.attributes["hamur.function"], span.status.code])).toEqual([
    [`function todo.ts#${ID}`, `todo.ts#${ID}`, "unset"],
    ["function todo.ts#fail", "todo.ts#fail", "error"],
  ])
})

test("the request log names the function label instead of the id: [hamur] function todo.ts#<export> 201 <n>ms", async () => {
  const lines: string[] = []
  const { post } = app(
    { [ID]: defineHandler({ handler: (_: unknown, { event }) => (setResponseStatus(event, 201), "made") }) },
    {
      server: { logLevel: "info", logFormat: "pretty", requestLog: true },
      writeLine: (_level, line) => void lines.push(line),
    },
  )
  await (await post(ID, null)).text()
  const line = lines.find((entry) => entry.includes("function "))
  expect(line).toMatch(new RegExp(`\\[hamur\\] function todo\\.ts#${ID} 201 [\\d.]+ms`))
  expect(line).not.toContain("/_hamur/fn/")
})

const query = (value: unknown) => `?input=${encodeURIComponent(stringify(value))}`

test("a GET function with cache answers cache-control and runs once within maxAge, keyed by its input", async () => {
  const ran: unknown[] = []
  const { call } = app({
    c309once: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: (input: unknown) => (ran.push(input), typeof input === "number" ? input * 2 : "object"),
    }),
    c309swr: defineHandler({ method: "GET", cache: { maxAge: 5, swr: true }, handler: () => "s" }),
    c642sie: defineHandler({ method: "GET", cache: { maxAge: 5, staleIfError: 600 }, handler: () => "s" }),
  })
  const first = await call(`c309once${query(1)}`)
  const second = await call(`c309once${query(1)}`)
  expect([
    first.status,
    first.headers.get("cache-control"),
    first.headers.get("x-hamur-fn"),
    (await body(first)).value,
  ]).toEqual([200, "public, max-age=60", "value", 2])
  expect([second.headers.get("cache-control"), (await body(second)).value]).toEqual(["public, max-age=60", 2])
  expect(ran).toEqual([1])
  expect((await body(await call(`c309once${query(2)}`))).value).toBe(4)
  expect((await body(await call(`c309once${query({ a: 1 })}`))).value).toBe("object")
  expect(ran).toEqual([1, 2, { a: 1 }])
  expect((await call("c309swr")).headers.get("cache-control")).toBe(
    "public, max-age=5, stale-while-revalidate=31536000",
  )
  expect((await call("c642sie")).headers.get("cache-control")).toBe("public, max-age=5, stale-if-error=600")
})

test("a GET handler's cache answers an entry staleIfError serves for a failed fill with max-age=0, keeping stale-if-error", async () => {
  const T0 = Date.UTC(2026, 0, 1)
  let runs = 0
  try {
    setSystemTime(new Date(T0))
    const { call } = app({
      c642rescue: defineHandler({
        method: "GET",
        cache: { maxAge: 5, staleIfError: 600 },
        handler: () => {
          if (++runs > 1) throw new Error("down")
          return "s"
        },
      }),
    })
    expect((await call("c642rescue")).headers.get("cache-control")).toBe("public, max-age=5, stale-if-error=600")
    setSystemTime(new Date(T0 + 6000))
    const rescued = await call("c642rescue")
    expect([rescued.status, rescued.headers.get("cache-control"), runs]).toEqual([
      200,
      "public, max-age=0, stale-if-error=600",
      2,
    ])
  } finally {
    setSystemTime()
  }
})

test("cache takes getKey(input, event) and the options of cache.ts", async () => {
  const number: StandardSchemaV1<unknown, { n: number }> = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value) => ({ value: { n: Number((value as { n: string }).n) } }),
    },
  }
  const ran: unknown[] = []
  const keys: unknown[] = []
  const { call } = app({
    keyed: defineHandler({
      method: "GET",
      input: number,
      cache: {
        maxAge: 60,
        swr: true,
        staleMaxAge: 7,
        base: "c1084",
        varies: ["x-team"],
        getKey(input, event) {
          keys.push([input, event.request.headers.get("cookie"), event.request.headers.get("x-team"), event.context])
          return String((input as { n: string }).n)
        },
      },
      handler: (input) => (ran.push(input), "v"),
    }),
    slow: defineHandler({
      method: "GET",
      cache: { maxAge: 60, maxResolveTime: 0.01 },
      handler: () => new Promise(() => {}),
    }),
  })
  const send = (input: unknown, team = "a") =>
    call(`keyed${query(input)}`, { headers: { cookie: "s=1", "x-team": team } })
  const first = await send({ n: "1", other: 1 })
  expect(first.headers.get("cache-control")).toBe("public, max-age=60, stale-while-revalidate=7")
  await send({ n: "1", other: 2 })
  expect(ran).toEqual([{ n: 1 }])
  await send({ n: "1" }, "b")
  expect(ran).toEqual([{ n: 1 }, { n: 1 }])
  expect(keys[0]).toEqual([{ n: "1", other: 1 }, null, "a", {}])
  expect((await useStorage("c1084").getKeys()).length).toBe(2)
  expect((await call("slow")).status).toBe(504)
})

test("a GET function's cache takes shouldBypassCache and shouldInvalidateCache with (input, event)", async () => {
  const ran: unknown[] = []
  const { call } = app({
    c633: defineHandler({
      method: "GET",
      cache: {
        maxAge: 60,
        base: "c633",
        statusHeader: true,
        shouldBypassCache: (input) => input === "live",
        shouldInvalidateCache: (_input, event) => event.request.headers.get("x-refresh") === "1",
      },
      handler: (input: unknown) => (ran.push(input), ran.length),
    }),
  })
  const send = (input: unknown, headers: Record<string, string> = {}) => call(`c633${query(input)}`, { headers })
  const live = await send("live")
  expect([(await body(live)).value, live.headers.get("x-hamur-cache")]).toEqual([1, "BYPASS"])
  expect((await body(await send("live"))).value).toBe(2)
  expect(await useStorage("c633").getKeys()).toEqual([])
  expect((await body(await send("a"))).value).toBe(3)
  const hit = await send("a")
  expect([(await body(hit)).value, hit.headers.get("x-hamur-cache")]).toEqual([3, "HIT"])
  const refreshed = await send("a", { "x-refresh": "1" })
  expect([(await body(refreshed)).value, refreshed.headers.get("x-hamur-cache")]).toEqual([4, "MISS"])
  expect((await body(await send("a"))).value).toBe(4)
  expect(() =>
    defineHandler({ method: "GET", cache: { maxAge: 1, shouldBypassCache: 1 as never }, handler: () => 1 }),
  ).toThrow(diagnostic("HAMUR_E2400", "defineHandler cache shouldBypassCache must be a function (got 1)"))
})

test("a Range request is neither read from nor written to a GET function's cache", async () => {
  let runs = 0
  const { call } = app({
    rangecache: defineHandler({ method: "GET", cache: { maxAge: 60, statusHeader: true }, handler: () => ++runs }),
  })
  const ask = async (headers: Record<string, string> = {}) => {
    const response = await call("rangecache", { headers })
    return [(await body(response)).value, response.headers.get("x-hamur-cache"), response.headers.get("cache-control")]
  }
  const range = { range: "bytes=0-3" }
  expect(await ask(range)).toEqual([1, "BYPASS", null])
  expect(await ask()).toEqual([2, "MISS", "public, max-age=60"])
  expect(await ask(range)).toEqual([3, "BYPASS", null])
  expect(await ask()).toEqual([2, "HIT", "public, max-age=60"])
})

test("a hook of a GET function's or route's cache that calls bypassCache and answers false takes the request out of the cache", async () => {
  for (const hook of ["shouldBypassCache", "shouldInvalidateCache"] as const) {
    let runs = 0
    const base = `hook-${hook.toLowerCase()}`
    const { call } = app({
      hooked: defineHandler({
        method: "GET",
        cache: {
          maxAge: 60,
          base,
          statusHeader: true,
          [hook]: (_input: unknown, event: HamurEvent) => {
            if (event.request.headers.has("x-private")) bypassCache(event)
            return false
          },
        },
        handler: () => ++runs,
      }),
    })
    const send = async (headers: Record<string, string> = {}) => {
      const response = await call("hooked", { headers })
      return [(await body(response)).value, response.headers.get("x-hamur-cache")]
    }
    expect([hook, await send({ "x-private": "1" })]).toEqual([hook, [1, "BYPASS"]])
    expect(await useStorage(base).getKeys()).toEqual([])
    expect(await send()).toEqual([2, "MISS"])
    expect(await send({ "x-private": "1" })).toEqual([3, "BYPASS"])
    expect(await send()).toEqual([2, "HIT"])
  }
})

test("bypassCache called by parallel code while a GET function's cache is read, cleared or filled takes the request out of it", async () => {
  for (const during of ["getItem", "removeItem", "fill"] as const) {
    const base = `parallel-${during.toLowerCase()}`
    const driver = memoryDriver()
    let secret: HamurEvent | undefined
    const leave = () => {
      if (secret) bypassCache(secret)
      secret = undefined
    }
    const leaving = (method: "getItem" | "removeItem") => async (key: string) => {
      const found = await driver[method](key)
      if (during === method) leave()
      return found as undefined
    }
    mountStorage(base, { ...driver, getItem: leaving("getItem"), removeItem: leaving("removeItem") })
    let runs = 0
    const [started, left] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
    const { call } = app({
      raced: defineHandler({
        method: "GET",
        cache: {
          maxAge: 60,
          base,
          statusHeader: true,
          shouldInvalidateCache: (_input: unknown, event: HamurEvent) => {
            if (!event.request.headers.has("x-private")) return false
            secret = event
            return during === "removeItem"
          },
        },
        handler: async () => {
          const n = ++runs
          started.resolve()
          await (during === "fill" ? left.promise : undefined)
          return n
        },
      }),
    })
    const send = async (headers: Record<string, string> = {}) => {
      const response = await call("raced", { headers })
      const { value } = await body(response)
      return [value, response.headers.get("x-hamur-cache"), response.headers.get("cache-control")]
    }
    const status = during === "fill" ? "MISS" : "BYPASS"
    const answer = send({ "x-private": "1" })
    if (during === "fill") {
      await started.promise
      leave()
      left.resolve()
    }
    expect([during, await answer]).toEqual([during, [1, status, "private, no-store"]])
    expect([during, secret, (await driver.getKeys("")).length]).toEqual([during, undefined, 0])
    expect((await send()).slice(0, 2)).toEqual([2, "MISS"])
  }
})

test("noStore in a GET function's cache answers private, no-store and stores nothing", async () => {
  let personal = true
  let runs = 0
  const { call } = app({
    c641: defineHandler({
      method: "GET",
      cache: { maxAge: 60, base: "c641" },
      handler: (_: unknown, { event }) => {
        if (personal) noStore(event)
        return ++runs
      },
    }),
  })
  const first = await call("c641")
  expect([(await body(first)).value, first.headers.get("cache-control")]).toEqual([1, "private, no-store"])
  expect((await body(await call("c641"))).value).toBe(2)
  expect(await useStorage("c641").getKeys()).toEqual([])
  personal = false
  expect((await body(await call("c641"))).value).toBe(3)
  expect((await body(await call("c641"))).value).toBe(3)
})

test("raw refuses cache at run time", () => {
  expect(() =>
    defineHandler({ method: "GET", route: "/x", raw: true, cache: { maxAge: 1 }, handler: () => 1 }),
  ).toThrow(diagnostic("HAMUR_E2092", "raw cannot be used with cache: a raw answer is not stored"))
})

test("a cached GET function never sees a cookie or authorization unless varies names it, so the cached answer is the anonymous one", async () => {
  const seen: unknown[] = []
  const { call } = app({
    c309anon: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: (_: unknown, { event }) => (
        seen.push([getRequestHeader(event, "cookie"), getRequestHeader(event, "authorization")]),
        "anonymous"
      ),
    }),
    c309varies: defineHandler({
      method: "GET",
      cache: { maxAge: 60, varies: ["Cookie"] },
      handler: (_: unknown, { event }) => `user ${getRequestHeader(event, "cookie")}`,
    }),
  })
  const alice = await call("c309anon", { headers: { cookie: "sid=alice", authorization: "Bearer alice" } })
  const bob = await call("c309anon", { headers: { cookie: "sid=bob" } })
  expect([(await body(alice)).value, (await body(bob)).value]).toEqual(["anonymous", "anonymous"])
  expect(seen).toEqual([[undefined, undefined]])
  const a = await call("c309varies", { headers: { cookie: "sid=a" } })
  const b = await call("c309varies", { headers: { cookie: "sid=b" } })
  expect([(await body(a)).value, (await body(b)).value]).toEqual(["user sid=a", "user sid=b"])
  expect(a.headers.get("vary")).toBe("x-hamur-context, cookie")
})

test("a cached answer keeps the Vary: Origin of a cors rule beside the names of its key, on the 304 too", async () => {
  const { call } = app(
    {
      corscached: defineHandler({
        method: "GET",
        cache: { maxAge: 60, varies: ["accept-language"] },
        handler: (_: unknown, { event }) => (event.response.headers.set("vary", "Accept-Language"), "c"),
      }),
    },
    { routeRules: { "/_hamur/fn/**": { cors: { origin: ["https://a.test", "https://b.test"] } } } },
  )
  for (const origin of ["https://a.test", "https://b.test"]) {
    const response = await call("corscached", { headers: { origin } })
    expect([response.headers.get("access-control-allow-origin"), response.headers.get("vary")]).toEqual([
      origin,
      "x-hamur-context, accept-language, Origin",
    ])
    const etag = response.headers.get("etag")!
    const matched = await call("corscached", { headers: { origin, "if-none-match": etag } })
    expect([matched.status, matched.headers.get("vary")]).toEqual([304, "x-hamur-context, accept-language, Origin"])
  }
})

test("a cached answer is not served across x-hamur-context values", async () => {
  const ran: unknown[] = []
  const { call } = app({
    c309ctx: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: (_: unknown, { clientContext }) => (ran.push(clientContext), clientContext),
    }),
  })
  const header = (value: Record<string, unknown>) => ({ headers: { "x-hamur-context": encodeSendContext(value) } })
  expect((await body(await call("c309ctx", header({ tenant: "a" })))).value).toEqual({ tenant: "a" })
  expect((await body(await call("c309ctx", header({ tenant: "b" })))).value).toEqual({ tenant: "b" })
  expect((await body(await call("c309ctx", header({ tenant: "a" })))).value).toEqual({ tenant: "a" })
  const plain = await call("c309ctx")
  expect([(await body(plain)).value, plain.headers.get("vary")]).toEqual([{}, "x-hamur-context"])
  expect(ran).toEqual([{ tenant: "a" }, { tenant: "b" }, {}])
})

test("an answer that sets a cookie, fails or is not a value is not stored", async () => {
  const ran: string[] = []
  const { call } = app({
    c309cookie: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: (_: unknown, { event }) => (ran.push("cookie"), event.response.headers.append("set-cookie", "a=1"), "c"),
    }),
    c309fail: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: () => {
        ran.push("fail")
        throw createError({ status: 409 })
      },
    }),
    c309file: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: () => (ran.push("file"), new Blob(["x"])),
    }),
  })
  for (const id of ["c309cookie", "c309fail", "c309file"]) for (let i = 0; i < 2; i++) await (await call(id)).text()
  expect(ran).toEqual(["cookie", "cookie", "fail", "fail", "file", "file"])
  const cookie = await call("c309cookie")
  expect([cookie.headers.get("set-cookie"), cookie.headers.get("cache-control")]).toEqual(["a=1", null])
  expect((await call("c309fail")).status).toBe(409)
})

test("an answer a rule cache would not store is not stored by a GET handler's cache either, and keeps its own headers", async () => {
  const answers: Record<string, [status: number, headers: Record<string, string>]> = {
    unstorednostore: [200, { "cache-control": "no-store" }],
    unstorednocache: [200, { "cache-control": "no-cache" }],
    unstoredprivate: [200, { "cache-control": "private, max-age=5" }],
    unstoredpartial: [206, {}],
    unstoredvary: [200, { vary: "Accept-Language" }],
  }
  const ran: string[] = []
  const { call } = app(
    Object.fromEntries(
      Object.entries(answers).map(([id, [status, headers]]) => [
        id,
        defineHandler({
          method: "GET",
          cache: { maxAge: 60 },
          handler: (_: unknown, { event }) => {
            ran.push(id)
            setResponseStatus(event, status)
            for (const [name, value] of Object.entries(headers)) event.response.headers.set(name, value)
            return id
          },
        }),
      ]),
    ),
  )
  for (const [id, [status, headers]] of Object.entries(answers)) {
    for (let i = 0; i < 2; i++) {
      const response = await call(id)
      expect([id, response.status, response.headers.get("cache-control")]).toEqual([
        id,
        status,
        headers["cache-control"] ?? null,
      ])
      expect((await body(response)).value).toBe(id)
    }
    expect(ran.splice(0)).toEqual([id, id])
  }
})

test("?input= keeps __proto__ as own data in the input and in the cache key, polluting no prototype", async () => {
  const seen: unknown[] = []
  const { call } = app({
    c309proto: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: (input: Record<string, unknown>) => (seen.push(input), Object.keys(input)),
    }),
  })
  const evil = JSON.parse('{"__proto__":{"polluted":true},"a":1}')
  const response = await call(`c309proto${query(evil)}`)
  expect([response.status, (await body(response)).value]).toEqual([200, ["__proto__", "a"]])
  expect(Object.hasOwn(seen[0] as object, "__proto__")).toBe(true)
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  expect((await body(await call(`c309proto${query({ a: 1 })}`))).value).toEqual(["a"])
  expect(seen).toHaveLength(2)
})

test("a GET function answers no POST, even same-origin or with a form, and a POST function answers no GET or HEAD: the handler does not run", async () => {
  const ran: string[] = []
  const { call, post } = app({
    c309get: defineHandler({ method: "GET", cache: { maxAge: 60 }, handler: () => (ran.push("get"), "g") }),
    c309post: defineHandler({ handler: () => (ran.push("post"), "p") }),
  })
  const viaPost = await post("c309get", null, { "sec-fetch-site": "same-origin" })
  expect([viaPost.status, viaPost.headers.get("allow")]).toEqual([405, "GET, HEAD"])
  const crossSite = await call("c309get", {
    method: "POST",
    body: "a=1",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "sec-fetch-site": "cross-site",
      origin: "https://evil.example",
    },
  })
  expect(crossSite.status).toBe(403)
  for (const method of ["GET", "HEAD"]) {
    const response = await call(`c309post${query(1)}`, { method })
    expect([method, response.status, response.headers.get("allow")]).toEqual([method, 405, "POST"])
  }
  const overridden = await call(`c309post?_method=GET`, {
    method: "POST",
    body: "_method=GET",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "sec-fetch-site": "cross-site",
      origin: "https://evil.example",
    },
  })
  expect(overridden.status).toBe(403)
  expect(ran).toEqual([])
})

test("defineHandler refuses cache without GET and batch with GET", () => {
  expect(() => defineHandler({ cache: { maxAge: 1 }, handler: () => 1 })).toThrow(
    diagnostic("HAMUR_E2091", 'cache needs method "GET"'),
  )
  expect(() => defineHandler({ method: "GET" as "POST", batch: true, handler: (inputs: number[]) => inputs })).toThrow(
    diagnostic("HAMUR_E2091", 'batch needs method "POST"'),
  )
})

test("defineHandler refuses prerender without GET", () => {
  expect(() => defineHandler({ prerender: true, handler: () => 1 })).toThrow(
    diagnostic("HAMUR_E2091", 'prerender needs method "GET"'),
  )
  expect(() =>
    defineHandler({ method: "GET", prerender: { inputs: () => [1] }, handler: (n: number) => n }),
  ).not.toThrow()
})

test("the stub of a prerender function puts the build id in the URL, so a new build is a new URL; the server ignores _b and answers one cache entry", async () => {
  const ran: number[] = []
  const fn = defineHandler({ method: "GET", prerender: true, handler: (n: number) => (ran.push(n), n * 2) })
  const fetchSpy = throughHandler({ twice: fn })
  const twice = serverFunctionStub<number, number>("twice", { method: "GET", url: "/_hamur/fn/twice", prerender: true })
  const plain = serverFunctionStub<number, number>("twice", { method: "GET", url: "/_hamur/fn/twice" })
  try {
    for (const id of ["build-a", "build-b"]) {
      setBuildId(id)
      expect(await twice(4)).toBe(8)
    }
    expect(await plain(4)).toBe(8)
    expect(fetchSpy.mock.calls.map(([url]) => String(url))).toEqual([
      `/_hamur/fn/twice?input=${encodeURIComponent(stringify(4))}&_b=build-a`,
      `/_hamur/fn/twice?input=${encodeURIComponent(stringify(4))}&_b=build-b`,
      `/_hamur/fn/twice?input=${encodeURIComponent(stringify(4))}`,
    ])
    expect(ran).toEqual([4])
  } finally {
    setBuildId(undefined)
  }
})

test("a prerender function without its own cache answers a year of max-age, no-store in dev; its own cache is kept in dev", async () => {
  const own = defineHandler({ method: "GET", prerender: true, cache: { maxAge: 60 }, handler: () => 1 })
  const fns = { year: defineHandler({ method: "GET", prerender: true, handler: () => 1 }), own }
  const header = async (options: Partial<Parameters<typeof createAppHandler>[0]>, id: string) =>
    (await app(fns, options).call(id)).headers.get("cache-control")
  expect([await header({}, "year"), await header({ dev: true }, "year"), await header({ dev: true }, "own")]).toEqual([
    "public, max-age=31536000",
    "no-store",
    "public, max-age=60",
  ])
})

function weather(ran: unknown[][], extra: Record<string, unknown> = {}, id = "weather") {
  const fn = defineHandler({
    batch: true,
    handler: (ids: number[]) => (ran.push(ids), ids.map((n) => `sunny ${n}`)),
    ...extra,
  })
  nameServerFunction(fn, { id, label: "weather.ts#getWeather", url: `/_hamur/fn/${id}` })
  return fn
}

test("ten calls in one macrotask make one request and get ten results in order; the next tick is a new request", async () => {
  const ran: unknown[][] = []
  const fetchSpy = throughHandler({ weather: weather(ran) })
  const getWeather = stub<string>("weather", { batch: true })
  const results = await Promise.all(Array.from({ length: 10 }, (_, id) => getWeather(id)))
  expect(results).toEqual(Array.from({ length: 10 }, (_, id) => `sunny ${id}`))
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(new Headers(fetchSpy.mock.calls[0]![1]!.headers).get("x-hamur-batch")).toBe("10")
  expect(ran).toEqual([[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]])
  expect(await getWeather(42)).toBe("sunny 42")
  expect(fetchSpy).toHaveBeenCalledTimes(2)
})

test("at most 100 inputs go in one request; the server refuses a larger batch, a count that does not match and the header on a function without batch", async () => {
  const ran: unknown[][] = []
  const plain = defineHandler({ handler: (input: unknown) => (ran.push([input]), input) })
  const fetchSpy = throughHandler({ weather: weather(ran), plain })
  const results = await Promise.all(
    Array.from({ length: 150 }, (_, id) => stub<string>("weather", { batch: true })(id)),
  )
  expect(results[149]).toBe("sunny 149")
  expect(fetchSpy.mock.calls.map(([, init]) => new Headers(init!.headers).get("x-hamur-batch"))).toEqual(["100", "50"])
  expect(ran.map((inputs) => inputs.length)).toEqual([100, 50])
  ran.length = 0
  const { post } = app({ weather: weather(ran), plain })
  for (const [id, inputs, size] of [
    ["weather", Array.from({ length: 101 }, (_, i) => i), "101"],
    ["weather", [1, 2], "3"],
    ["weather", [1], "0"],
    ["weather", 1, "1"],
    ["plain", [1], "1"],
  ] as const) {
    const response = await post(id, inputs, { "x-hamur-batch": size })
    expect([size, response.status, ((await body(response)).error as HamurError).message]).toEqual([
      size,
      400,
      "Invalid function input",
    ])
  }
  expect(ran).toEqual([])
})

test("each call of a batch runs its own middleware and validation; a refused or invalid call fails alone and the handler gets the rest in order", async () => {
  const ran: unknown[][] = []
  const passed: unknown[] = []
  const gate = defineMiddleware({
    server: async ({ input, next }) => {
      passed.push(input)
      await new Promise((resolve) => setTimeout(resolve, input === 1 ? 20 : 0))
      if (input === 2) throw createError({ status: 403, message: "Not yours", data: { input } })
      if (input === 3) return "short"
      return next({ context: { input } })
    },
  })
  const positive: StandardSchemaV1<unknown, number> = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value) =>
        typeof value === "number" && value >= 0 ? { value } : { issues: [{ message: "Expected a positive number" }] },
    },
  }
  throughHandler({ weather: weather(ran, { middleware: [gate], input: positive }) })
  const getWeather = stub<string>("weather", { batch: true })
  const settled = await Promise.allSettled([0, 1, 2, 3, -4, 5].map((id) => getWeather(id)))
  expect([...passed].sort()).toEqual([-4, 0, 1, 2, 3, 5])
  expect(ran).toEqual([[0, 1, 5]])
  const shown = settled.map((result) =>
    result.status === "fulfilled"
      ? result.value
      : [
          (result.reason as HamurError).status,
          (result.reason as HamurError).message,
          (result.reason as HamurError).data,
        ],
  )
  expect(shown).toEqual([
    "sunny 0",
    "sunny 1",
    [403, "Not yours", { input: 2 }],
    "short",
    [400, "Validation failed", { issues: [{ message: "Expected a positive number" }] }],
    "sunny 5",
  ])
})

test("a batch handler that throws fails only the calls that reached it, masked and reported once; one returning another length fails them with 500 and the log names it", async () => {
  const refuse = defineMiddleware({ server: async ({ input, next }) => (input === 0 ? "kept" : next()) })
  const fns = {
    weather: weather([], {
      middleware: [refuse],
      handler: () => {
        throw new Error("db password")
      },
    }),
    short: weather([], { handler: (ids: number[]) => ids.slice(1) }, "short"),
  }
  const lines: string[] = []
  const options = {
    server: { logLevel: "error" as const, logFormat: "pretty" as const },
    writeLine: (_level: unknown, line: string) => void lines.push(line),
  }
  const { handler } = app(fns, options)
  const reported: unknown[] = []
  handler.hooks.hook("error", (error) => void reported.push((error as Error).message))
  throughHandler(fns, { ...options, hooks: handler.hooks })
  const settled = await Promise.allSettled([0, 1, 2].map((id) => stub<string>("weather", { batch: true })(id)))
  expect(
    settled.map((result) =>
      result.status === "fulfilled"
        ? result.value
        : [(result.reason as HamurError).status, (result.reason as HamurError).message],
    ),
  ).toEqual(["kept", [500, "Internal Server Error"], [500, "Internal Server Error"]])
  expect(reported).toEqual(["db password"])
  const short = await Promise.allSettled(
    Array.from({ length: 10 }, (_, id) => stub<number>("short", { batch: true })(id)),
  )
  expect(short.map((result) => result.status === "rejected" && (result.reason as HamurError).status)).toEqual(
    Array(10).fill(500),
  )
  expect(lines.join("\n")).toContain(
    diagnostic("HAMUR_E2104", "Batch function weather.ts#getWeather returned 9 results for 10 inputs"),
  )
})

test("the body limit applies to the whole batch, not to each input", async () => {
  const ran: unknown[][] = []
  const { post } = app({ weather: weather(ran) }, { server: { logLevel: "silent", maxBodySize: 200 } })
  expect((await post("weather", ["x".repeat(30)], { "x-hamur-batch": "1" })).status).toBe(200)
  const response = await post(
    "weather",
    Array.from({ length: 10 }, () => "x".repeat(30)),
    { "x-hamur-batch": "10" },
  )
  expect([response.status, ((await body(response)).error as HamurError).message]).toEqual([
    413,
    "Request body is too large",
  ])
  expect(ran).toHaveLength(1)
})

test("aborting the batch request aborts ctx.signal for every call; in the stub an abort rejects its own call and the request stops once every caller aborted", async () => {
  let signal: AbortSignal | undefined
  const waiting = defineHandler({
    batch: true,
    handler: (ids: number[], ctx) =>
      new Promise<number[]>((resolve, reject) => {
        signal = ctx.signal
        ctx.signal.addEventListener("abort", () => reject(ctx.signal.reason))
        setTimeout(() => resolve(ids), 1000)
      }),
  })
  const { handler } = app({ waiting })
  const controller = new AbortController()
  const pending = handler.fetch(
    new Request("http://localhost/_hamur/fn/waiting", {
      method: "POST",
      body: stringify([1, 2, 3]),
      headers: { "content-type": "application/json", "x-hamur-batch": "3" },
      signal: controller.signal,
    }),
  )
  await new Promise((resolve) => setTimeout(resolve, 10))
  controller.abort()
  await pending.catch(() => {})
  expect(signal?.aborted).toBe(true)

  let sent: AbortSignal | undefined
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((_: string, init: RequestInit) => {
    sent = init.signal!
    return new Promise((resolve, reject) => {
      init.signal!.addEventListener("abort", () => reject(init.signal!.reason))
      setTimeout(
        () =>
          resolve(
            new Response(stringify({ results: [{ value: 1 }, { value: 2 }] }), { headers: { "x-hamur-fn": "batch" } }),
          ),
        50,
      )
    })
  }) as unknown as typeof fetch)
  restores.push(() => fetchSpy.mockRestore())
  const one = new AbortController()
  const two = new AbortController()
  const call = stub<number>("waiting", { batch: true })
  const first = call(1, { signal: one.signal })
  const second = call(2, { signal: two.signal })
  await new Promise((resolve) => setTimeout(resolve, 5))
  one.abort()
  expect([sent?.aborted, await first.catch((error) => (error as Error).name)]).toEqual([false, "AbortError"])
  two.abort()
  expect([sent?.aborted, await second.catch((error) => (error as Error).name)]).toEqual([true, "AbortError"])
})

test("on the server a batch function's in-process call runs the handler with one input", async () => {
  const ran: unknown[][] = []
  const getWeather = weather(ran)
  const event = createEvent(new Request("http://localhost/x", { method: "POST" }))
  expect(await getWeather(7, { event })).toBe("sunny 7")
  expect(ran).toEqual([[7]])
})

test("a cached function runs on a fork with an empty event.context, and a cookie set for one visitor reaches that visitor alone, on a private answer", async () => {
  const session = eventHandler((event) => {
    const cookie = event.request.headers.get("cookie")
    if (cookie) setCookie(event, "sid", `${cookie}-rolled`)
    event.context.user = cookie
  })
  const { call } = app(
    {
      c309user: defineHandler({
        method: "GET",
        cache: { maxAge: 60 },
        handler: (_: unknown, { event }) => `user=${String(event.context.user)}`,
      }),
    },
    { serverMiddleware: [{ name: "session", handler: async () => ({ default: session }) }] as never },
  )
  const [alice, bob] = await Promise.all([
    call("c309user", { headers: { cookie: "sid=alice" } }),
    call("c309user", { headers: { cookie: "sid=bob" } }),
  ])
  expect([(await body(alice)).value, (await body(bob)).value]).toEqual(["user=undefined", "user=undefined"])
  const answered = (response: Response) => [response.headers.get("set-cookie"), response.headers.get("cache-control")]
  expect([answered(alice), answered(bob)]).toEqual([
    ["sid=sid%3Dalice-rolled; Path=/", "private, no-store"],
    ["sid=sid%3Dbob-rolled; Path=/", "private, no-store"],
  ])
  const stranger = await call("c309user")
  expect(answered(stranger)).toEqual([null, "public, max-age=60"])
  const etag = stranger.headers.get("etag")!
  const matched = await call("c309user", { headers: { cookie: "sid=carol", "if-none-match": etag } })
  expect([matched.status, ...answered(matched)]).toEqual([304, "sid=sid%3Dcarol-rolled; Path=/", "private, no-store"])
})

test("the cookie of a storage session, written once the answer is made, makes a cached function's answer private, by id and by route", async () => {
  mountStorage("visits", memoryDriver())
  const fn = defineHandler({
    method: "GET",
    route: "/api/visits",
    cache: { maxAge: 60 },
    handler: () => "shared",
  })
  const visit = eventHandler(async (event) => {
    if (!event.request.headers.has("x-visit")) return
    const session = await useSession(event, {
      password: "a-password-that-is-32-chars-long",
      maxAge: 60,
      storage: "visits",
    })
    await session.update({ visit: 1 })
  })
  const { handler } = app(
    { visits: fn as never },
    {
      serverMiddleware: [{ name: "visit", handler: async () => ({ default: visit }) }] as never,
      serverRoutes: [
        {
          name: "visits",
          path: "/api/visits",
          method: "GET",
          fn: { id: "visits", name: "visits", file: "v.ts", export: "visits", raw: false },
          handler: async () => ({ default: fn }),
        },
      ] as never,
    },
  )
  for (const path of ["/_hamur/fn/visits", "/api/visits"]) {
    const get = async (headers: Record<string, string>) => {
      const response = await handler.fetch(new Request(`http://localhost${path}`, { headers }))
      expect([path, response.status]).toEqual([path, 200])
      return [response.headers.has("set-cookie"), response.headers.get("cache-control")]
    }
    for (let i = 0; i < 2; i++) {
      expect(await get({ "x-visit": "1" })).toEqual([true, "private, no-store"])
      expect(await get({})).toEqual([false, "public, max-age=60"])
    }
  }
})

test("a cached GET finishes signed cookies and storage sessions for each caller", async () => {
  const storage = "cached-visits"
  mountStorage(storage, memoryDriver())
  let calls = 0
  const { call } = app({
    visits: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: async (_: unknown, { event }) => {
        setCookie(event, "visit", String(++calls), { signed: "a".repeat(32) })
        const session = await useSession(event, { password: "p".repeat(32), storage, maxAge: 60 })
        await session.update({ visit: calls })
        return "ok"
      },
    }),
  })
  for (const visit of [1, 2]) {
    const response = await call("visits")
    expect(response.headers.getSetCookie()).toHaveLength(2)
    expect(response.headers.get("set-cookie")).toContain(`visit=${visit}.`)
    expect(await useStorage(storage).getKeys()).toHaveLength(visit)
  }
})

test("writing a storage session header prevents a cached GET from sharing the answer", async () => {
  const storage = "cached-header-visits"
  mountStorage(storage, memoryDriver())
  const header = "x-hamur-session"
  const { call } = app({
    headerVisits: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: async (_: unknown, { event }) => {
        const session = await useSession(event, { password: "p".repeat(32), storage, header, maxAge: 60 })
        await session.update({ visit: 1 })
        return "ok"
      },
    }),
  })
  const first = await call("headerVisits")
  const second = await call("headerVisits")
  expect(first.headers.get(header)).toStartWith("1.")
  expect(second.headers.get(header)).toStartWith("1.")
  expect(first.headers.get(header)).not.toBe(second.headers.get(header))
  expect(await useStorage(storage).getKeys()).toHaveLength(2)
})

test("a cached function whose handler sends a session header is not stored, replayed or shared: each caller gets its own seal and the answer is private", async () => {
  const password = "a-password-that-is-32-chars-long"
  const { call } = app({
    c426session: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: async (_: unknown, { event }) => {
        await (await useSession(event, { password, header: "x-hamur-session" })).update({ visit: 1 })
        return "ok"
      },
    }),
  })
  const [alice, bob] = await Promise.all([call("c426session"), call("c426session")])
  const seals = [alice, bob].map((response) => response.headers.get("x-hamur-session"))
  expect(seals[0]).toStartWith("1.")
  expect(seals[1]).toStartWith("1.")
  expect(seals[0]).not.toBe(seals[1])
  for (const response of [alice, bob]) expect(response.headers.get("cache-control")).toBe("private, no-store")
  const later = await call("c426session")
  expect(later.headers.get("x-hamur-session")).not.toBe(seals[0])
  expect(later.headers.get("x-hamur-session")).not.toBe(seals[1])
})

test("the cache key holds the host, so two hosts do not share an answer", async () => {
  const { handler } = app({
    c309host: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: (_: unknown, { event }) => getRequestURL(event).host,
    }),
  })
  const a = await handler.fetch(new Request("http://a.localhost/_hamur/fn/c309host"))
  const b = await handler.fetch(new Request("http://b.localhost/_hamur/fn/c309host"))
  expect([(await body(a)).value, (await body(b)).value]).toEqual(["a.localhost", "b.localhost"])
})

test("varies naming cookie or authorization answers cache-control private, not public", async () => {
  const { call } = app({
    c309cookieVary: defineHandler({ method: "GET", cache: { maxAge: 30, varies: ["Cookie"] }, handler: () => 1 }),
    c309authVary: defineHandler({
      method: "GET",
      cache: { maxAge: 30, swr: true, varies: ["authorization"] },
      handler: () => 1,
    }),
    c309langVary: defineHandler({
      method: "GET",
      cache: { maxAge: 30, varies: ["accept-language"] },
      handler: () => 1,
    }),
  })
  expect((await call("c309cookieVary", { headers: { cookie: "a=1" } })).headers.get("cache-control")).toBe(
    "private, max-age=30",
  )
  expect((await call("c309authVary", { headers: { authorization: "Bearer a" } })).headers.get("cache-control")).toBe(
    "private, max-age=30, stale-while-revalidate=31536000",
  )
  expect((await call("c309langVary")).headers.get("cache-control")).toBe("public, max-age=30")
})

const row: StandardSchemaV1<unknown, { id: number; title: string }> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate(value) {
      const { id, title } = value as { id: unknown; title: unknown }
      if (typeof title !== "string")
        return { issues: [{ message: "Expected a string", path: ["post", { key: "title" }] }] }
      return { value: { id: id as number, title } }
    },
  },
}

test("output runs after the handler in process and over the endpoint; what leaves is the schema's value", async () => {
  const fn = defineHandler({ output: row, handler: () => ({ id: 1, title: "t", passwordHash: "HASH" }) })
  const value: { id: number; title: string } = await fn(undefined, {
    event: createEvent(new Request("http://localhost/")),
  })
  expect(value).toEqual({ id: 1, title: "t" })
  // @ts-expect-error O comes from output, which has no passwordHash
  void value.passwordHash
  const response = await app({ [ID]: fn as never }).post(ID, null)
  const text = await response.text()
  expect(text).not.toContain("HASH")
  expect((parse(text) as { value: unknown }).value).toEqual({ id: 1, title: "t" })
})

test("a refusal answers a masked 500, never 400; the log and function:error carry the message, and dev shows it", async () => {
  const errors: unknown[] = []
  const fn = defineHandler({ output: row, handler: () => ({ id: 1, title: 2 as unknown as string }) })
  nameServerFunction(fn, { id: ID, label: "posts.ts#getPost", url: `/_hamur/fn/${ID}` })
  const { post, handler } = app({ [ID]: fn as never })
  handler.hooks.hook("function:error", (error) => void errors.push(error))
  const response = await post(ID, null)
  const { error } = (await body(response)) as { error: HamurError }
  const message = diagnostic(
    "HAMUR_E2102",
    "posts.ts#getPost returned a value its output schema refuses: Expected a string at post.title",
  )
  expect([response.status, error.message]).toEqual([500, "Internal Server Error"])
  expect((errors[0] as Error).message).toBe(message)
  const dev = await app({ [ID]: fn as never }, { dev: true } as never).post(ID, null)
  expect(((await body(dev)) as { error: HamurError }).error.message).toBe(message)
})

test("a Response, a Blob, a stream and a redirect skip output; each input of a batch handler gets it, and a refusal fails only its call", async () => {
  const seen: unknown[] = []
  const spy: StandardSchemaV1<unknown, unknown> = {
    "~standard": { version: 1, vendor: "test", validate: (value) => (seen.push(value), { value }) },
  }
  const event = createEvent(new Request("http://localhost/"))
  const stream = async function* () {
    yield 1
  }
  for (const value of [new Response("x"), new Blob(["x"]), stream(), redirect("/x")]) {
    expect(await defineHandler({ output: spy, handler: () => value as unknown })(undefined, { event })).toBe(
      value as never,
    )
  }
  expect(seen).toEqual([])
  const batch = defineHandler({
    batch: true,
    output: row,
    handler: (titles: unknown[]) => titles.map((title) => ({ id: 1, title: title as string, extra: true })),
  })
  const { post } = app({ [ID]: batch as never })
  const response = await post(ID, ["a", 2], { "x-hamur-batch": "2" })
  const { results } = (await body(response)) as { results: Array<{ value?: unknown; error?: HamurError }> }
  expect(results[0]).toEqual({ value: { id: 1, title: "a" } })
  expect(results[1]!.error!.status).toBe(500)
})

test("defineHandler refuses an output that is not a Standard Schema", () => {
  expect(() => defineHandler({ output: {} as never, handler: () => 1 })).toThrow(
    diagnostic("HAMUR_E2090", "output must be a Standard Schema"),
  )
})

test("a lazy reference carries id, method, url, label and the brand, and loads the definition at its first call", async () => {
  let loads = 0
  const fn = defineHandler({ handler: (value: number) => value + 1 })
  const lazy = lazyFunction(
    { id: ID, label: "a.ts#a", url: `/_hamur/fn/${ID}`, method: "POST" },
    async () => (loads++, fn),
  )
  expect([lazy.id, lazy.method, lazy.url, (lazy as unknown as { label: string }).label, loads]).toEqual([
    ID,
    "POST",
    `/_hamur/fn/${ID}`,
    "a.ts#a",
    0,
  ])
  expect(isHandlerReference(lazy)).toBe(true)
  expect(await lazy(1, { event: createEvent(new Request("http://localhost/")) })).toBe(2)
  expect(loads).toBe(1)
})

test("a Form reading the url of a handler with no endpoint throws, and an in-process call of it works", async () => {
  const fn = defineHandler({ handler: () => "ok" })
  const lazy = lazyFunction(
    { id: ID, label: "a.ts#a", url: `/_hamur/fn/${ID}`, method: "POST", closed: true },
    async () => fn,
  )
  expect(() => lazy.url).toThrow(
    diagnostic(
      "HAMUR_E2101",
      "a.ts#a has no endpoint: nothing in the client build reaches it. Import it from client code or give it a route",
    ),
  )
  expect(await lazy(undefined, { event: createEvent(new Request("http://localhost/")) })).toBe("ok")
})

test("the handler a page names in entries has no id and no url for a render, and an in-process call of it works", async () => {
  const lazy = lazyFunction(
    {
      id: ID,
      label: "a.ts#a",
      url: `/_hamur/fn/${ID}`,
      method: "GET",
      closed: true,
      entries: { name: "listParams", path: "/posts/:id" },
    },
    async () => defineHandler({ method: "GET", handler: () => ["a"] }),
  )
  const error = diagnostic(
    "HAMUR_E3085",
    "listParams is the entries of /posts/:id: the build calls it, and it has no address. Write another handler for the browser",
  )
  expect(() => lazy.id).toThrow(error)
  expect(() => lazy.url).toThrow(error)
  expect(await lazy(undefined, { event: createEvent(new Request("http://localhost/")) })).toEqual(["a"])
})

test("in dev a route whose input lacks a route parameter answers 500 with the message, and a build does not check", async () => {
  const input: StandardSchemaV1<unknown, unknown> & { "~standard": { jsonSchema: unknown } } = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value) => ({ value }),
      jsonSchema: {
        input: () => ({ type: "object", properties: { include: { type: "string" } } }),
        output: () => ({}),
      },
    },
  }
  const fn = defineHandler({ method: "GET", route: "/v1/posts/:id", input, handler: () => ({ ok: true }) } as never)
  const serverRoutes = [
    {
      name: "v1-posts-id",
      path: "/v1/posts/:id",
      method: "GET",
      fn: { id: ID, name: "getPost", file: "p.ts", export: "getPost", raw: false },
      handler: async () => ({ default: fn }),
    },
  ]
  const make = (dev: boolean) =>
    createAppHandler({
      routes: [],
      serverRoutes,
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      server: { logLevel: "silent" },
      dev,
    })
  const failed = await make(true).fetch(new Request("http://localhost/v1/posts/1"))
  expect(failed.status).toBe(500)
  expect(await failed.text()).toContain(
    'getPost: route \\"/v1/posts/:id\\" has parameter \\"id\\", which input does not declare',
  )
  expect((await make(false).fetch(new Request("http://localhost/v1/posts/1"))).status).toBe(200)
})

test("a call takes the schema's input type; the handler body gets its output type", async () => {
  const paged: StandardSchemaV1<{ page?: number }, { page: number }> = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value) => ({ value: { page: (value as { page?: number }).page ?? 1 } }),
    },
  }
  const fn = defineHandler({ method: "GET", input: paged, handler: ({ page }) => page })
  const call: (input: { page?: number }, init: { event: ReturnType<typeof createEvent> }) => Promise<number> = fn
  expect(await call({}, { event: createEvent(new Request("http://localhost/")) })).toBe(1)
  const untyped = defineHandler({ input: row, handler: (value) => value.title })
  const typeOnly = () => {
    // @ts-expect-error a schema with no declared input keeps the handler's input for the call
    void untyped({ id: "1" })
  }
  void typeOnly
})

describe("a handler route's JSON answer is a whole body", () => {
  const big = { text: "hello world ".repeat(300) }
  const app = (server: Record<string, unknown> = {}) => {
    const route = (name: string, value: unknown, id = ID, cache?: { maxAge: number; statusHeader: true }) => ({
      name,
      path: `/${name}`,
      method: "GET",
      fn: { id, name, file: "p.ts", export: name, raw: false },
      handler: async () => ({
        default: defineHandler({ method: "GET", route: `/${name}`, ...(cache ? { cache } : {}), handler: () => value }),
      }),
    })
    const handler = createAppHandler({
      routes: [],
      serverRoutes: [
        route("small", { ok: true }),
        route("big", big),
        route("smallcached", { ok: true }, "0123456789abcde1", { maxAge: 60, statusHeader: true }),
        route("bigcached", big, "0123456789abcde2", { maxAge: 60, statusHeader: true }),
      ],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      server: { logLevel: "silent", ...server },
    })
    return compressing(
      { fetch: (request) => handler.fetch(request) },
      { threshold: 1024, encodings: ["zstd", "br", "gzip"] },
    )
  }
  const get = (handler: ReturnType<typeof app>, path: string, headers: Record<string, string> = {}) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { "accept-encoding": "gzip", ...headers } }))

  test("server.compress leaves an answer under the threshold plain", async () => {
    const response = await get(app(), "/small")
    expect(response.headers.get("content-encoding")).toBeNull()
    expect(await response.json()).toEqual({ ok: true })
  })

  test("server.compress compresses an answer over the threshold in one call with its length", async () => {
    const response = await get(app(), "/big")
    const bytes = new Uint8Array(await response.arrayBuffer())
    expect(response.headers.get("content-encoding")).toBe("gzip")
    expect(response.headers.get("content-length")).toBe(String(bytes.length))
    expect(JSON.parse(new TextDecoder().decode(gunzipSync(bytes)))).toEqual(big)
  })

  test("a cached answer, on the fill and on a hit, keeps the threshold and one-call compression", async () => {
    const handler = app()
    for (const status of ["MISS", "HIT"]) {
      const small = await get(handler, "/smallcached")
      expect(small.headers.get("x-hamur-cache")).toBe(status)
      expect(small.headers.get("content-encoding")).toBeNull()
      expect(await small.json()).toEqual({ ok: true })
      const large = await get(handler, "/bigcached")
      expect(large.headers.get("x-hamur-cache")).toBe(status)
      const largeBytes = new Uint8Array(await large.arrayBuffer())
      expect(large.headers.get("content-encoding")).toBe("gzip")
      expect(large.headers.get("content-length")).toBe(String(largeBytes.length))
      expect(JSON.parse(new TextDecoder().decode(gunzipSync(largeBytes)))).toEqual(big)
    }
  })

  test("server.etag gives the answer a weak etag and a matching if-none-match gets 304", async () => {
    const handler = app({ etag: "weak" })
    const first = await get(handler, "/small", { "accept-encoding": "identity" })
    const etag = first.headers.get("etag")!
    expect(etag).toMatch(/^W\/"[0-9a-f]{32}"$/)
    expect(await first.json()).toEqual({ ok: true })
    const second = await get(handler, "/small", { "accept-encoding": "identity", "if-none-match": etag })
    expect(second.status).toBe(304)
    expect(await second.text()).toBe("")
  })
})

describe("a handler that answers rewrite()", () => {
  const refusal = (label = "posts.ts#getPost", target = '"/login"') =>
    diagnostic(
      "HAMUR_E2490",
      `${label} answered rewrite(${target}); a handler has no page to render in its place. Return the rewrite from the route middleware of the page, or from a function of app/ that the page reads`,
    )
  const named = (fn: unknown, id = ID, label = "posts.ts#getPost") => {
    nameServerFunction(fn, { id, label, url: `/_hamur/fn/${id}` })
    return fn as Handler<never, unknown>
  }
  const heard = (handler: ReturnType<typeof app>["handler"]) => {
    const messages: string[] = []
    handler.hooks.hook("error", (error) => void messages.push((error as Error).message))
    return messages
  }
  const thrown = () => {
    throw rewrite("/login")
  }
  const event = () => createEvent(new Request("http://localhost/"))
  const reasonOf = (call: Promise<unknown>) =>
    call.then(
      (value) => ["resolved", value],
      (error: Error) => error.message,
    )

  test.each<[how: string, options: object]>([
    ["returned", { handler: () => rewrite("/login") }],
    ["thrown", { handler: thrown }],
    ["thrown later", { handler: async () => (await Bun.sleep(1), thrown()) }],
    ["returned beside an output schema", { output: text, handler: () => rewrite("/login") }],
    ["returned by its middleware", { middleware: [defineMiddleware({ server: async () => rewrite("/login") })] }],
    ["thrown by its middleware", { middleware: [defineMiddleware({ server: async () => thrown() })] }],
  ])(
    "%s: its endpoint answers a masked 500, and the log, dev and a call in process have the message",
    async (_how, options) => {
      const fn = named(defineHandler({ method: "GET", handler: () => "post", ...options } as never))
      const { handler, call } = app({ [ID]: fn })
      const messages = heard(handler)
      const response = await call(ID)
      const raw = await response.text()
      expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([500, "error"])
      expect((parse(raw) as { error: HamurError }).error.message).toBe("Internal Server Error")
      for (const leak of ["/login", "HAMUR_E2490", "stack"]) expect(raw).not.toContain(leak)
      expect(messages).toEqual([refusal()])
      const dev = await app({ [ID]: fn }, { dev: true }).call(ID)
      expect([dev.status, ((await body(dev)).error as HamurError).message]).toEqual([500, refusal()])
      expect(await reasonOf(fn(undefined as never, { event: event() }))).toBe(refusal())
    },
  )

  test("called by another handler is named itself, and reported once", async () => {
    const inner = named(defineHandler({ method: "GET", handler: thrown }), "inner", "posts.ts#inner")
    const outer = named(
      defineHandler({ method: "GET", handler: (_: unknown, { event }) => inner(undefined as never, { event }) }),
      "outer",
      "posts.ts#outer",
    )
    const { handler, call } = app({ inner, outer })
    const messages = heard(handler)
    expect((await call("outer")).status).toBe(500)
    expect(messages).toEqual([refusal("posts.ts#inner")])
  })

  const wrap = defineMiddleware({ server: async ({ next }) => ({ data: await next() }) })
  const keep = defineMiddleware({
    server: async ({ next }) => {
      try {
        return await next()
      } catch (error) {
        return { failed: (error as Error).message }
      }
    },
  })
  const stop = defineMiddleware({ server: async () => rewrite("/login") })

  test.each<[how: string, options: object]>([
    ["returned by the handler", { handler: () => rewrite("/login") }],
    ["returned later by the handler", { handler: async () => rewrite("/login") }],
    ["returned by the middleware inside", { middleware: [wrap, stop], handler: () => "post" }],
  ])(
    "%s fails under a middleware that wraps the answer, and one that catches gets the error",
    async (_how, options) => {
      const outside = (options as { middleware?: unknown[] }).middleware?.slice(1) ?? []
      const wrapped = named(defineHandler({ method: "GET", ...options, middleware: [wrap, ...outside] } as never))
      const { handler, call } = app({ [ID]: wrapped })
      const messages = heard(handler)
      const response = await call(ID)
      expect(response.status).toBe(500)
      expect(await response.text()).not.toContain("/login")
      expect(messages).toEqual([refusal()])
      const caught = named(defineHandler({ method: "GET", ...options, middleware: [keep, ...outside] } as never))
      expect(await caught(undefined as never, { event: event() })).toEqual({ failed: refusal() })
    },
  )

  test("fails its call of a batch under a middleware that wraps the answer", async () => {
    const some = named(
      defineHandler({
        batch: true,
        middleware: [wrap],
        handler: (ids: number[]) => ids.map((id): unknown => (id === 1 ? rewrite("/login") : id)),
      } as never),
    )
    const { handler, post } = app({ [ID]: some })
    const messages = heard(handler)
    const { results } = await body(await post(ID, [0, 1], { "x-hamur-batch": "2" }))
    expect(results).toMatchObject([{ value: { data: 0 } }, { error: { status: 500 } }])
    expect(messages).toEqual([refusal()])
  })

  test.each<[how: string, client: () => Promise<unknown>]>([
    ["returned", async () => rewrite("/login")],
    ["thrown", async () => thrown()],
  ])(
    "%s by the client part of its middleware rejects the call with the error, and nothing is sent",
    async (_how, client) => {
      const fetchSpy = spyOn(globalThis, "fetch")
      restores.push(() => fetchSpy.mockRestore())
      const label = "posts.ts#getPost"
      expect(await reasonOf(stub(ID, { label, middleware: [defineMiddleware({ client })] })())).toBe(refusal())
      const outer = defineMiddleware({ client: async ({ next }) => ({ data: await next() }) })
      expect(await reasonOf(stub(ID, { label, middleware: [outer, defineMiddleware({ client })] })())).toBe(refusal())
      expect(fetchSpy).not.toHaveBeenCalled()
    },
  )

  test("names a location as it was given", async () => {
    const fn = named(defineHandler({ method: "GET", handler: () => rewrite({ name: "login" } as never) }))
    expect(await reasonOf(fn(undefined as never, { event: event() }))).toBe(
      refusal("posts.ts#getPost", '{"name":"login"}'),
    )
  })

  test("in a batch fails the calls that got it, and is reported once when the handler threw it", async () => {
    const some = named(
      defineHandler({
        batch: true,
        handler: (ids: number[]) => ids.map((id): unknown => (id === 1 ? rewrite("/login") : id)),
      }),
      "some",
      "posts.ts#some",
    )
    const all = named(defineHandler({ batch: true, handler: thrown } as never), "all", "posts.ts#all")
    const { handler, post } = app({ some, all })
    const messages = heard(handler)
    const masked = { status: 500, message: "Internal Server Error" }
    const mixed = await body(await post("some", [0, 1, 2], { "x-hamur-batch": "3" }))
    expect(mixed.results).toMatchObject([{ value: 0 }, { error: masked }, { value: 2 }])
    expect(messages.splice(0)).toEqual([refusal("posts.ts#some")])
    const failed = await body(await post("all", [0, 1], { "x-hamur-batch": "2" }))
    expect(failed.results).toMatchObject([{ error: masked }, { error: masked }])
    expect(messages).toEqual([refusal("posts.ts#all")])
    expect(await reasonOf(some(1 as never, { event: event() }))).toBe(refusal("posts.ts#some"))
  })

  test.each([false, true])("as a route, with raw: %p, answers a masked 500 and logs the message", async (raw) => {
    const lines: string[] = []
    const fn = named(defineHandler({ method: "GET", route: "/post", raw, handler: () => rewrite("/login") } as never))
    const { handler } = app(
      {},
      {
        serverRoutes: [
          {
            name: "post",
            path: "/post",
            method: "GET",
            fn: { id: ID, name: "getPost", file: "posts.ts", export: "getPost", raw },
            handler: async () => ({ default: fn }),
          },
        ],
        server: { logLevel: "error", logFormat: "pretty" },
        writeLine: (_level: unknown, line: string) => void lines.push(line),
      },
    )
    const response = await handler.fetch(new Request("http://localhost/post"))
    const answered = await response.text()
    expect(response.status).toBe(500)
    for (const leak of ["/login", "HAMUR_E2490"]) expect(answered).not.toContain(leak)
    expect(lines.join("\n")).toContain(refusal())
  })

  test.each<[how: string, throws: boolean]>([
    ["throws", true],
    ["yields", false],
  ])("a live handler that %s it fails its stream and a call in process", async (_how, throws) => {
    const fn = named(
      defineHandler({
        live: true,
        async *handler() {
          if (throws) throw rewrite("/login")
          yield rewrite("/login")
        },
      }),
    )
    const { handler, call } = app({ [ID]: fn })
    const messages = heard(handler)
    const stream = await (await call(ID)).text()
    expect(stream).toStartWith("event: error\n")
    expect(stream).not.toContain("/login")
    expect(messages).toEqual([refusal()])
    expect(await reasonOf(Promise.resolve(fn(undefined as never, { event: event() })))).toBe(refusal())
  })
})

test("naming a handler from a second runtime identifies the export and the duplicate installation", () => {
  const foreign = Object.assign(() => 1, { [Symbol.for("hamur.function")]: true })
  expect(() => nameServerFunction(foreign, { id: ID, label: "hello.ts#hello", url: "/api/hello" })).toThrow(
    "hello.ts#hello was defined by another copy of hamur",
  )
})

test("one loaded route handles synchronous errors, thenables, redirects and failures on successive requests", async () => {
  const path = "/outcome"
  const cancelled = Promise.withResolvers<void>()
  const outcomes: Array<() => unknown> = [
    () => {
      throw createError({ status: 409 })
    },
    () => ({
      then(resolve: (value: string) => void) {
        resolve("ready")
      },
    }),
    () => redirect("/next"),
    () => {
      throw redirect("/next")
    },
    () => fail(422, "missing"),
    () => {
      throw fail(422, "missing")
    },
    () => rewrite("https://other.invalid"),
    () =>
      new ReadableStream({
        pull(controller) {
          controller.enqueue("ready")
        },
        cancel() {
          cancelled.resolve()
        },
      }),
  ]
  const fn = defineHandler({ method: "GET", route: path, handler: () => outcomes.shift()!() })
  const { handler } = app(
    {},
    {
      serverRoutes: [
        {
          name: "outcome",
          path,
          method: "GET",
          fn: { id: ID, name: "outcome", file: "outcome.ts", export: "default", raw: false },
          handler: async () => ({ default: fn }),
        },
      ],
    },
  )
  const get = () => handler.fetch(new Request("http://localhost/outcome"))
  expect((await get()).status).toBe(409)
  expect(await (await get()).json()).toBe("ready")
  for (let i = 0; i < 2; i++) {
    const response = await get()
    expect([response.status, response.headers.get("location")]).toEqual([302, "/next"])
  }
  for (let i = 0; i < 2; i++) {
    const response = await get()
    expect([response.status, await response.json()]).toEqual([422, "missing"])
  }
  expect((await get()).status).toBe(500)
  const reader = (await get()).body!.getReader()
  expect((await reader.read()).done).toBe(false)
  await reader.cancel()
  await cancelled.promise
})

test("concurrent in-process failures report through the owning request even with an explicit child event", async () => {
  const inner = defineHandler({
    handler: async (name: string) => {
      await Promise.resolve()
      throw new Error(name)
    },
  })
  nameServerFunction(inner, { id: "inner", label: "todo.ts#inner", url: "/_hamur/fn/inner" })
  const outer = defineHandler({
    handler: async (name: string, { event }) => {
      const target = name === "child" ? createEvent(new Request("http://localhost/child")) : event
      return inner(name, { event: target }).catch((error) => error.message)
    },
  })
  const { handler, post } = app({ inner, outer }, { asyncContext: () => new AsyncLocalStorage<RequestStore>() })
  const seen: string[] = []
  handler.hooks.hook("function:error", (error, ctx) => {
    seen.push([ctx.id, (error as Error).message, ctx.event.request.headers.get("x-owner")].join("/"))
  })
  const answers = await Promise.all(
    ["child", "direct"].map(async (name) => {
      const response = await post("outer", name, { "x-owner": name })
      return (await body(response)).value
    }),
  )
  expect(answers).toEqual(["Internal Server Error", "Internal Server Error"])
  expect(seen.sort()).toEqual(["inner/child/child", "inner/direct/direct"])
})

test("a thousand function middleware may call next and unwind", async () => {
  let count = 0
  const fn = defineHandler({
    method: "GET",
    middleware: Array.from({ length: 1000 }, () =>
      defineMiddleware(({ next }) =>
        next().then((value) => {
          count++
          return value
        }),
      ),
    ),
    handler: () => "ok",
  })
  expect(await runServerFunction(fn, undefined, createEvent(new Request("http://localhost/")))).toBe("ok")
  expect(count).toBe(1000)
})

test("validation starts inside next and the handler follows its caller's finally", async () => {
  const order: string[] = []
  const fn = defineHandler({
    method: "GET",
    input: {
      "~standard": {
        version: 1,
        vendor: "test",
        validate(value: unknown) {
          order.push("validate")
          return { value }
        },
      },
    },
    middleware: [
      defineMiddleware(({ next }) => {
        try {
          return next()
        } finally {
          order.push("finally")
        }
      }),
    ],
    handler: () => {
      order.push("handler")
      return true
    },
  })
  await runServerFunction(fn, "ok", createEvent(new Request("http://localhost/")))
  expect(order).toEqual(["validate", "finally", "handler"])
})

test("a ready function returns its checked value immediately and a dropped next cannot leak a rejection", async () => {
  const event = createEvent(new Request("http://localhost/"))
  const ready = defineHandler({ method: "GET", input: text, output: text, handler: (value) => value }) as Handler<
    unknown,
    unknown
  >
  await runServerFunction(ready, "ok", event)
  expect(serverFunctionValue(ready, "ok", event)).toBe("ok")
  for (const handler of [
    () => {
      throw new Error("sync")
    },
    () => Promise.reject(new Error("async")),
  ]) {
    const fn = defineHandler({
      method: "GET",
      middleware: [
        defineMiddleware(({ next }) => {
          void next()
          return "own"
        }),
      ],
      handler,
    })
    expect(await runServerFunction(fn, undefined, event)).toBe("own")
  }
  await Bun.sleep(0)
})

test("a deadline marked passed during a synchronous check prevents handler entry", async () => {
  const event = createEvent(new Request("http://localhost/"))
  armDeadline(event, 60)
  const deadline = eventInternals(event).deadline!
  let ran = false
  const fn = defineHandler({
    method: "GET",
    input: {
      "~standard": {
        version: 1,
        vendor: "test",
        validate(value: unknown) {
          deadline.passed = true
          return { value }
        },
      },
    },
    handler: () => {
      ran = true
    },
  })
  try {
    await expect(runServerFunction(fn, "ok", event)).rejects.toBe(deadline.error)
    expect(ran).toBe(false)
  } finally {
    clearDeadline(event)
  }
})
