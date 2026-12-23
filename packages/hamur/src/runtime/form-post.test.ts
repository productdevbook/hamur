import { afterEach, expect, test } from "bun:test"
import type { RenderContext } from "../adapter/types.ts"
import { createActionRunner, restoredResult } from "../app/action-runner.ts"
import { fail, isActionFailure, type ActionFailure } from "../app/action.ts"
import { createError } from "../app/error.ts"
import { redirect } from "../app/redirect.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import { functionFormAction, type Handler } from "../app/server-function.ts"
import { setCookie } from "../server/cookie.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { sendRedirect } from "../server/utils.ts"
import { setReroute } from "../shared/reroute.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { defineHandler, getCallContext, nameServerFunction } from "./function.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const ADD = "0123456789abcdef"
const OTHER = "fedcba9876543210"
const URLENCODED = { "content-type": "application/x-www-form-urlencoded" }
const FORM_ACCEPT_POST = "application/x-www-form-urlencoded, multipart/form-data"

const title: StandardSchemaV1<unknown, { title: string }> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof (value as { title?: unknown }).title === "string"
        ? { value: value as { title: string } }
        : { issues: [{ message: "Required", path: [{ key: "title" }] }] },
  },
}

const page = (id: string, inner = '<input name="title">') =>
  `<form method="post" action="/todos?_fn=${id}" data-hamur-form="">${inner}</form>`
const route: LazyRoute = { name: "todos", path: "/todos", children: [], component: async () => ({ default: "todos" }) }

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
  const rendered: Array<{ query: unknown; fullPath: string }> = []
  const adapter = {
    render: async ({ route: seen }: { route: { query: unknown; fullPath: string } }) => {
      rendered.push({ query: seen.query, fullPath: seen.fullPath })
      return { body: `${page(ADD)}${page(`${ADD}:row`)}${page(OTHER)}` }
    },
  }
  const handler = createAppHandler({
    routes: [route],
    adapter: adapter as never,
    rootId: "r",
    serverFunctions,
    server: { logLevel: "silent" },
    ...options,
  })
  const post = (query: string, body: BodyInit, headers?: Record<string, string>) =>
    handler.fetch(
      new Request(`http://localhost/todos${query}`, { method: "POST", body, ...(headers ? { headers } : {}) }),
    )
  return { handler, post, rendered }
}

const payloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as Record<string, any>
const multipart = (entries: Record<string, string | File>) => {
  const form = new FormData()
  for (const [name, value] of Object.entries(entries)) form.append(name, value)
  return form
}

const restores: Array<() => void> = []
afterEach(() => restores.splice(0).forEach((restore) => restore()))

/** The client stub's `fetch` answered by the handler in process. */
function stubOver(handler: { fetch(request: Request): Promise<Response> }) {
  const original = globalThis.fetch
  const calls: string[] = []
  globalThis.fetch = ((input: string, init: RequestInit) => (
    calls.push(input),
    handler.fetch(new Request(new URL(input, "http://localhost"), init))
  )) as typeof fetch
  restores.push(() => void (globalThis.fetch = original))
  return calls
}

test("fail() answers its status with x-hamur-fn: failure; the stub resolves to an ActionFailure in one call and the runner refreshes nothing", async () => {
  const { handler } = app({ [ADD]: defineHandler({ handler: () => fail(422, { field: "title" }) }) })
  const response = await handler.fetch(
    new Request(`http://localhost/_hamur/fn/${ADD}`, {
      method: "POST",
      body: "null",
      headers: { "content-type": "application/json" },
    }),
  )
  expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([422, "failure"])
  expect(parse(await response.text())).toEqual({ failure: { field: "title" } })

  const calls = stubOver(handler)
  const stub = serverFunctionStub<void, unknown>(ADD, { method: "POST", url: `/_hamur/fn/${ADD}` })
  const result = (await stub()) as { status: number; data: unknown }
  expect([isActionFailure(result), result.status, result.data, calls.length]).toEqual([
    true,
    422,
    { field: "title" },
    1,
  ])

  let refreshed = 0
  let succeeded = 0
  const runner = createActionRunner(stub, {
    options: () => ({ onSuccess: () => void succeeded++ }),
    refresh: async () => void refreshed++,
  })
  await runner.run()
  expect([
    runner.get().failure?.status,
    runner.get().failure?.data,
    runner.get().state,
    runner.get().error,
    refreshed,
    succeeded,
  ]).toEqual([422, { field: "title" }, undefined, undefined, 0, 0])
})

test("the next run clears failure; a thrown fail(), a batch, a route, a cached GET and an output schema treat it as a failure", async () => {
  let fails = true
  const seen: unknown[] = []
  const output: StandardSchemaV1<unknown, string> = {
    "~standard": { version: 1, vendor: "test", validate: (value) => (seen.push(value), { value: value as string }) },
  }
  const { handler } = app({
    thrown: defineHandler({
      handler: () =>
        fails
          ? (() => {
              throw fail(409, "taken")
            })()
          : "ok",
    }),
    list: defineHandler({
      batch: true,
      handler: (inputs: number[]) => inputs.map((input) => (input ? input : fail(422, "zero"))),
    }),
    cached: defineHandler({
      method: "GET",
      cache: { maxAge: 60 },
      handler: () => (seen.push("cached"), fail(404, "none")),
    }),
    checked: defineHandler({ output, handler: (input: string) => (input ? input : fail(422, "no")) }),
  })
  stubOver(handler)
  const thrown = serverFunctionStub<void, unknown>("thrown", { method: "POST", url: "/_hamur/fn/thrown" })
  const runner = createActionRunner(thrown, { options: () => ({}), refresh: async () => {} })
  await runner.run()
  expect(runner.get().failure?.status).toBe(409)
  fails = false
  await runner.run()
  expect([runner.get().failure, runner.get().state]).toEqual([undefined, "ok"])

  const list = serverFunctionStub<number, unknown>("list", { method: "POST", url: "/_hamur/fn/list", batch: true })
  const [one, zero] = (await Promise.all([list(1), list(0)])) as [number, { status: number; data: unknown }]
  expect([one, isActionFailure(zero), zero.status, zero.data]).toEqual([1, true, 422, "zero"])

  const get = () => handler.fetch(new Request("http://localhost/_hamur/fn/cached?input=null"))
  const first = await get()
  expect([first.status, first.headers.get("x-hamur-fn"), first.headers.get("cache-control")]).toEqual([
    404,
    "failure",
    null,
  ])
  await get()
  expect(seen).toEqual(["cached", "cached"])
  seen.length = 0
  const checked = (body: string) =>
    handler.fetch(
      new Request("http://localhost/_hamur/fn/checked", {
        method: "POST",
        body,
        headers: { "content-type": "application/json" },
      }),
    )
  expect((await checked('""')).status).toBe(422)
  expect(seen).toEqual([])
  expect((await checked('"x"')).status).toBe(200)
  expect(seen).toEqual(["x"])
})

test("a route answers fail() with its status and the data as JSON", async () => {
  const fn = defineHandler({ route: "/api/x", raw: false, handler: () => fail(422, { field: "x" }) })
  const { handler } = app(
    {},
    {
      serverRoutes: [
        { path: "/api/x", method: "POST", handler: async () => ({ default: fn }), fn: { id: "x", name: "x" } },
      ] as never,
    },
  )
  const response = await handler.fetch(
    new Request("http://localhost/api/x", {
      method: "POST",
      body: "{}",
      headers: { "content-type": "application/json" },
    }),
  )
  expect([response.status, await response.json()]).toEqual([422, { field: "x" }])
})

test("functionFormAction gives <page>?_fn=<id>, :<key> for an instance, keeps the query, drops the hash; a GET handler throws", () => {
  const fn = serverFunctionStub(ADD, { method: "POST", url: `/_hamur/fn/${ADD}`, label: "todo.ts#add" })
  expect(functionFormAction(fn, "/todos")).toBe(`/todos?_fn=${ADD}`)
  expect(functionFormAction(fn, "/todos?page=2#end", "row 1")).toBe(`/todos?page=2&_fn=${ADD}:row%201`)
  const read = serverFunctionStub(ADD, { method: "GET", url: `/_hamur/fn/${ADD}`, label: "todo.ts#list" })
  expect(() => functionFormAction(read, "/todos")).toThrow(
    diagnostic("HAMUR_E3067", "Form posts through a POST handler in action={fn}, not the GET handler todo.ts#list"),
  )
})

test("the urlencoded and the multipart body a browser sends reach the handler; the page renders in one answer with no cookie and no redirect", async () => {
  const ran: unknown[] = []
  const add = defineHandler({
    handler: (input: Record<string, unknown>, { event }) => (
      ran.push([input, getCallContext(event)]),
      { added: input.title }
    ),
  })
  nameServerFunction(add, { id: ADD, label: "todo.ts#add", url: `/_hamur/fn/${ADD}` })
  const { post } = app({ [ADD]: add })
  const action = functionFormAction(add, "/todos").slice("/todos".length)
  for (const [body, headers] of [
    ["title=a", URLENCODED],
    [multipart({ title: "a" }), undefined],
  ] as const) {
    const response = await post(action, body, headers)
    expect([
      response.status,
      response.headers.get("set-cookie"),
      response.headers.get("location"),
      response.headers.get("content-type"),
    ]).toEqual([200, null, null, "text/html; charset=utf-8"])
    expect(payloadOf(await response.text()).handlerState).toEqual({ id: ADD, value: { added: "a" } })
  }
  const call = { name: `todo.${ADD}`, calledFrom: "form" }
  expect(ran).toEqual([
    [{ title: "a" }, call],
    [{ title: "a" }, call],
  ])
})

test("a 5000-byte result and a multipart file arrive; an instance lands in handlerState", async () => {
  const { post } = app({
    [ADD]: defineHandler({ handler: () => "x".repeat(5000) }),
    [OTHER]: defineHandler({
      handler: async (input: { file: File }) => ({ name: input.file.name, size: (await input.file.text()).length }),
    }),
  })
  const big = await post(`?_fn=${ADD}:row`, "a=1", URLENCODED)
  const state = payloadOf(await big.text()).handlerState
  expect([big.status, state.id, state.instance, state.value.length]).toEqual([200, ADD, "row", 5000])
  expect(restoredResult(state, ADD)).toBeUndefined()
  expect(restoredResult<string>(state, ADD, "row")?.state).toHaveLength(5000)
  const upload = await post(`?_fn=${OTHER}`, multipart({ file: new File(["hello"], "a.txt") }))
  expect(payloadOf(await upload.text()).handlerState.value).toEqual({ name: "a.txt", size: 5 })
})

test("fail(422) is a 422 page with handlerState.failure and the typed values of that form back", async () => {
  const { post } = app({
    [ADD]: defineHandler({
      handler: (input: { title: string }) => fail(422, { message: "taken", values: { title: input.title } }),
    }),
  })
  const response = await post(`?_fn=${ADD}`, "title=typed", URLENCODED)
  const html = await response.text()
  expect(response.status).toBe(422)
  const state = payloadOf(html).handlerState
  expect(state).toEqual({ id: ADD, failure: { status: 422, data: { message: "taken", values: { title: "typed" } } } })
  expect(restoredResult(state, ADD)?.failure?.status).toBe(422)
  expect(html).toContain(`${page(ADD, '<input name="title" value="typed">')}${page(`${ADD}:row`)}${page(OTHER)}`)
})

test("a form on a page the reroute file maps by host posts to the address the visitor sees: the handler runs and the typed values come back", async () => {
  setReroute({
    input: (url) => (url.hostname === "craft.example.com" ? `/craft${url.pathname}` : undefined),
    output: (url) =>
      url.hostname === "craft.example.com" && url.pathname.startsWith("/craft/")
        ? url.pathname.slice("/craft".length) + url.search
        : undefined,
  })
  restores.push(() => setReroute(undefined))
  const ran: unknown[] = []
  const add = defineHandler({
    handler: (input: { title: string }) => (ran.push(input), fail(422, { values: { title: input.title } })),
  })
  nameServerFunction(add, { id: ADD, label: "todo.ts#add", url: `/_hamur/fn/${ADD}` })
  const form = (action: string, input: string) =>
    `<form method="post" action="${action}" data-hamur-form="">${input}</form>`
  const { handler } = app(
    { [ADD]: add },
    {
      routes: [
        { name: "craft-post", path: "/craft/post/:slug", children: [], component: async () => ({ default: "post" }) },
      ],
      adapter: {
        render: async ({ route, href }: RenderContext) => ({
          body: form(functionFormAction(add, href(route.fullPath)), '<input name="title">'),
        }),
      } as never,
    },
  )
  const action = `/post/x?_fn=${ADD}`
  const shown = await handler.fetch(new Request("http://craft.example.com/post/x"))
  expect(await shown.text()).toContain(form(action, '<input name="title">'))
  const posted = await handler.fetch(
    new Request(`http://craft.example.com${action}`, { method: "POST", body: "title=typed", headers: URLENCODED }),
  )
  expect([posted.status, ran]).toEqual([422, [{ title: "typed" }]])
  expect(await posted.text()).toContain(form(action, '<input name="title" value="typed">'))
  const internal = await handler.fetch(new Request("http://www.example.com/craft/post/x"))
  expect(await internal.text()).toContain(form(`/craft${action}`, '<input name="title">'))
})

test("a validation failure is a 400 page with data { issues, values }; values hold no _field and no file; only the posted form is restored", async () => {
  const ran: unknown[] = []
  const { post } = app({ [ADD]: defineHandler({ input: title, handler: (input) => ran.push(input) }) })
  const response = await post(
    `?_fn=${ADD}:row`,
    multipart({ other: "typed", _secret: "hidden", file: new File(["x"], "a.txt"), "n:count": "2" }),
  )
  const html = await response.text()
  const { error } = payloadOf(html).handlerState
  expect([response.status, error.status, error.message, error.data]).toEqual([
    400,
    400,
    "Validation failed",
    { issues: [{ path: ["title"], message: "Required" }], values: { other: "typed", count: 2 } },
  ])
  expect(restoredResult(payloadOf(html).handlerState, ADD, "row")?.error?.status).toBe(400)
  expect(ran).toEqual([])
  expect(html).not.toContain("hidden")

  const typed = await post(`?_fn=${ADD}:row`, "name=x&title=", URLENCODED)
  expect((await typed.text()).includes("Validation failed")).toBe(true)
  const refused: StandardSchemaV1<unknown, unknown> = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: () => {
        throw new TypeError("Bad shape")
      },
    },
  }
  const throwing = app({ [ADD]: defineHandler({ input: refused, handler: () => "x" }) })
  const answer = await throwing.post(`?_fn=${ADD}`, "a=1", URLENCODED)
  expect(payloadOf(await answer.text()).handlerState.error.data).toEqual({
    issues: [{ path: [], message: "Bad shape" }],
    values: { a: "1" },
  })
  const refusedByHamur: StandardSchemaV1<unknown, unknown> = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: () => {
        throw createError({ status: 400, message: "Own", data: { own: true } })
      },
    },
  }
  const own = app({ [ADD]: defineHandler({ input: refusedByHamur, handler: () => "x" }) })
  const kept = await own.post(`?_fn=${ADD}`, "a=1", URLENCODED)
  expect(payloadOf(await kept.text()).handlerState.error.data).toEqual({ own: true })
})

test("a redirect answers 303, to the page itself too; an external one and a thrown error render the page with the masked error", async () => {
  let fns = 0
  const { handler, post } = app({
    [ADD]: defineHandler({ handler: () => redirect("/done") }),
    thrown: defineHandler({
      handler: () => {
        throw redirect("/todos")
      },
    }),
    paged: defineHandler({ handler: () => redirect({ query: { page: 2 } }) }),
    away: defineHandler({ handler: () => redirect("https://evil.example/") }),
    boom: defineHandler({
      handler: () => {
        throw new Error("secret")
      },
    }),
    denied: defineHandler({
      handler: () => {
        throw createError({ status: 403, message: "No" })
      },
    }),
  })
  handler.hooks.hook("function:error", () => void fns++)
  const done = await post(`?_fn=${ADD}`, "a=1", URLENCODED)
  expect([done.status, done.headers.get("location")]).toEqual([303, "/done"])
  const self = await post("?_fn=thrown", "a=1", URLENCODED)
  expect([self.status, self.headers.get("location")]).toEqual([303, "/todos"])
  const paged = await post("?_fn=paged", "a=1", URLENCODED)
  expect([paged.status, paged.headers.get("location")]).toEqual([303, "/todos?page=2"])
  const away = await post("?_fn=away", "a=1", URLENCODED)
  expect([away.status, payloadOf(await away.text()).handlerState.error.status]).toEqual([500, 500])
  const boom = await post("?_fn=boom", "a=1", URLENCODED)
  const text = await boom.text()
  expect([boom.status, payloadOf(text).handlerState.error.message, text.includes("secret")]).toEqual([
    500,
    "Internal Server Error",
    false,
  ])
  const denied = await post("?_fn=denied", "a=1", URLENCODED)
  expect([denied.status, payloadOf(await denied.text()).handlerState.error.message]).toEqual([403, "No"])
  expect(fns).toBe(3)
})

test("a cross-site post is 403 before the handler; a JSON body is 415 with the form types", async () => {
  const ran: unknown[] = []
  const { post } = app({ [ADD]: defineHandler({ handler: () => ran.push(1) }) })
  const denied = await post(`?_fn=${ADD}`, "a=1", {
    ...URLENCODED,
    "sec-fetch-site": "cross-site",
    origin: "https://evil.example",
  })
  expect(denied.status).toBe(403)
  const json = await post(`?_fn=${ADD}`, "{}", { "content-type": "application/json" })
  expect([json.status, json.headers.get("accept-post")]).toEqual([415, FORM_ACCEPT_POST])
  expect(ran).toEqual([])
})

test("route.query never holds _fn, a GET ignores it; a POST without it is 405, an unknown id 404, a GET handler's id 405, another method 405", async () => {
  const ran: unknown[] = []
  const { handler, post, rendered } = app({
    [ADD]: defineHandler({ handler: () => ran.push(1) }),
    read: defineHandler({ method: "GET", handler: () => ran.push(2) }),
  })
  const got = await handler.fetch(
    new Request(`http://localhost/todos?a=1&_fn=${ADD}`, { headers: { accept: "text/html" } }),
  )
  expect(got.status).toBe(200)
  await post(`?a=1&_fn=${ADD}`, "x=1", URLENCODED)
  expect(rendered).toEqual([
    { query: { a: "1" }, fullPath: "/todos?a=1" },
    { query: { a: "1" }, fullPath: "/todos?a=1" },
  ])
  expect(ran).toEqual([1])
  const html = { accept: "text/html" }
  const bare = await post("", "x=1", { ...URLENCODED, ...html })
  expect([bare.status, bare.headers.get("allow")]).toEqual([405, "GET, HEAD"])
  expect((await post("?_fn=ffffffffffffffff", "x=1", { ...URLENCODED, ...html })).status).toBe(404)
  const read = await post("?_fn=read", "x=1", { ...URLENCODED, ...html })
  expect([read.status, read.headers.get("allow")]).toEqual([405, "GET, HEAD"])
  const put = await handler.fetch(
    new Request(`http://localhost/todos?_fn=${ADD}`, {
      method: "PUT",
      body: "x=1",
      headers: { ...URLENCODED, ...html },
    }),
  )
  expect([put.status, put.headers.get("allow")]).toEqual([405, "GET, HEAD"])
  expect(ran).toEqual([1])
})

test("a form post whose handler sets a cookie and returns sendRedirect answers with both", async () => {
  const { post, rendered } = app({
    signIn: defineHandler({
      handler: (_: unknown, { event }) => {
        setCookie(event, "session", "s1")
        return sendRedirect(event, "/account", 303)
      },
    }),
  })
  const answer = await post("?_fn=signIn", "a=1", URLENCODED)
  expect([answer.status, answer.headers.get("location"), answer.headers.getSetCookie()[0]?.split(";")[0]]).toEqual([
    303,
    "/account",
    "session=s1",
  ])
  expect(rendered).toEqual([])
})

test("a Response, File and Blob go out as at the endpoint; a stream is text/event-stream with no page", async () => {
  const { post, rendered } = app({
    res: defineHandler({ handler: () => new Response("raw", { status: 201 }) }),
    file: defineHandler({ handler: () => new File(["bytes"], "a.txt", { type: "text/plain" }) }),
    blob: defineHandler({ handler: () => new Blob(["bytes"]) }),
    stream: defineHandler({
      async *handler() {
        yield "one"
      },
    }),
  })
  const res = await post("?_fn=res", "a=1", URLENCODED)
  expect([res.status, res.headers.get("x-hamur-fn"), await res.text()]).toEqual([201, "response", "raw"])
  const file = await post("?_fn=file", "a=1", URLENCODED)
  expect([file.headers.get("x-hamur-fn"), file.headers.get("content-disposition"), await file.text()]).toEqual([
    "file",
    "attachment; filename*=UTF-8''a.txt",
    "bytes",
  ])
  const blob = await post("?_fn=blob", "a=1", URLENCODED)
  expect([blob.headers.get("x-hamur-fn"), blob.headers.get("content-type")]).toEqual([
    "file",
    "application/octet-stream",
  ])
  const stream = await post("?_fn=stream", "a=1", URLENCODED)
  expect([stream.headers.get("x-hamur-fn"), stream.headers.get("content-type")?.split(";")[0]]).toEqual([
    "stream",
    "text/event-stream",
  ])
  expect(await stream.text()).toContain(`data: ${stringify("one")}`)
  expect(rendered).toEqual([])
})

test("a 50 MiB upload to a handler with form.onFile, through the page post and the endpoint, keeps arrayBuffers under 16 MiB", async () => {
  const MiB = 1024 * 1024
  const boundary = "c1083"
  const encoder = new TextEncoder()
  const open = encoder.encode(
    `--${boundary}\r\nContent-Disposition: form-data; name="title"\r\n\r\nclip\r\n--${boundary}\r\nContent-Disposition: form-data; name="video"; filename="v.bin"\r\n\r\n`,
  )
  const end = encoder.encode(`\r\n--${boundary}--\r\n`)
  const received: number[] = []
  const titles: unknown[] = []
  const fns = {
    upload: defineHandler({
      form: {
        maxBodySize: 100 * MiB,
        maxFileSize: 100 * MiB,
        onFile: async (file) => {
          let size = 0
          for await (const chunk of file.stream) size += chunk.length
          received.push(size)
        },
      },
      handler: (input: unknown) => (titles.push(input), "ok"),
    }),
  }
  const { handler } = app(fns)
  const send = async (url: string, headers: Record<string, string>) => {
    const total = 50 * MiB
    let pulled = -1
    let peak = 0
    Bun.gc(true)
    const base = process.memoryUsage().arrayBuffers
    const body = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          if (pulled === -1) {
            pulled = 0
            return controller.enqueue(open)
          }
          if (pulled >= total) {
            controller.enqueue(end)
            return controller.close()
          }
          if (pulled % (4 * MiB) < 65536) Bun.gc(true)
          peak = Math.max(peak, process.memoryUsage().arrayBuffers - base)
          const chunk = new Uint8Array(65536).fill(120)
          pulled += chunk.length
          controller.enqueue(chunk)
        },
      },
      { highWaterMark: 0 },
    )
    const response = await handler.fetch(
      new Request(url, {
        method: "POST",
        body,
        duplex: "half",
        headers: { "content-type": `multipart/form-data; boundary=${boundary}`, ...headers },
      } as RequestInit),
    )
    expect(response.status).toBe(200)
    expect(pulled).toBe(total)
    expect(peak).toBeLessThan(16 * MiB)
  }
  await send("http://localhost/todos?_fn=upload", {})
  await send("http://localhost/_hamur/fn/upload", { "x-hamur-input": "form-data" })
  expect(received).toEqual([50 * MiB, 50 * MiB])
  expect(titles[0]).toEqual({ title: "clip" })
  expect((titles[1] as FormData).get("title")).toBe("clip")
}, 60_000)

test("form reaches readMultipart on both paths: onFile streams, maxFileSize and maxFiles hold for one handler; without it server.maxBodySize and 10 files", async () => {
  const streamed: string[] = []
  const seen: unknown[] = []
  const fns = {
    stream: defineHandler({
      form: { onFile: async (file) => void streamed.push(await new Response(file.stream).text()) },
      handler: (input: unknown) => (seen.push(input), "ok"),
    }),
    tight: defineHandler({ form: { maxFileSize: 4, maxFiles: 1 }, handler: () => "ok" }),
    wide: defineHandler({ form: { maxBodySize: 20000 }, handler: () => "ok" }),
    plain: defineHandler({ handler: () => "ok" }),
  }
  const { handler, post } = app(fns, { server: { logLevel: "silent", maxBodySize: 4096 } })
  const file = (size = 5) => new File(["x".repeat(size)], "a.txt")
  const endpoint = (id: string, body: FormData) =>
    handler.fetch(
      new Request(`http://localhost/_hamur/fn/${id}`, {
        method: "POST",
        body,
        headers: { "x-hamur-input": "form-data" },
      }),
    )

  expect((await post("?_fn=stream", multipart({ title: "a", file: file() }))).status).toBe(200)
  expect(streamed).toEqual(["xxxxx"])
  expect(seen).toEqual([{ title: "a" }])
  expect((await endpoint("stream", multipart({ file: file() }))).status).toBe(200)
  expect(streamed).toEqual(["xxxxx", "xxxxx"])

  const coded = multipart({ input: stringify({ file: 1 }).replace("1", '["$F",0]'), f0: file() })
  const codec = await handler.fetch(new Request("http://localhost/_hamur/fn/stream", { method: "POST", body: coded }))
  expect(codec.status).toBe(200)
  expect(seen.at(-1)).toEqual({ file: undefined })

  for (const send of [(body: FormData) => post("?_fn=tight", body), (body: FormData) => endpoint("tight", body)]) {
    expect((await send(multipart({ file: file() }))).status).toBe(413)
    const two = new FormData()
    two.append("a", file(1))
    two.append("b", file(1))
    expect((await send(two)).status).toBe(413)
  }
  expect((await post("?_fn=wide", multipart({ file: file(5000) }))).status).toBe(200)
  expect((await post("?_fn=plain", multipart({ file: file(5000) }))).status).toBe(413)
  const eleven = new FormData()
  for (let i = 0; i < 11; i++) eleven.append("f", file(1))
  expect((await post("?_fn=plain", eleven)).status).toBe(413)
  expect((await post("?_fn=plain", "a=".concat("x".repeat(5000)), URLENCODED)).status).toBe(413)
})

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <T extends true>(): T | void => {}
const schema = <T>(): StandardSchemaV1<unknown, T> => ({
  "~standard": { version: 1, vendor: "test", validate: (value) => ({ value: value as T }) },
})
type Row = { id: number }
type Taken = ActionFailure<{ field: string }>

test("a handler with output may return fail(); the caller gets the schema's type or the failure; a route's JsonSafe reads the failure's data", () => {
  const sync = defineHandler({
    output: schema<Row>(),
    handler: (input: string) => (input ? { id: 1 } : fail(422, { field: "x" })),
  })
  same<Equal<Awaited<ReturnType<typeof sync>>, Row | Taken>>()
  const later = defineHandler({
    output: schema<Row>(),
    handler: async (input: string) => (input ? { id: 1 } : fail(422, { field: "x" })),
  })
  same<Equal<Awaited<ReturnType<typeof later>>, Row | Taken>>()
  const stripped = defineHandler({ output: schema<Row>(), handler: () => ({ id: 1, secret: "s" }) })
  same<Equal<Awaited<ReturnType<typeof stripped>>, Row>>()
  const bare = defineHandler({ handler: (input: string) => (input ? { id: 1 } : fail(422, { field: "x" })) })
  same<Equal<Awaited<ReturnType<typeof bare>>, Row | Taken>>()
  const list = defineHandler({
    batch: true,
    output: schema<Row>(),
    handler: (inputs: string[]) => inputs.map((input) => (input ? { id: 1 } : fail(422, { field: "x" }))),
  })
  same<Equal<Awaited<ReturnType<typeof list>>, Row | Taken>>()

  // @ts-expect-error a value that is neither the schema's type nor a failure
  defineHandler({ output: schema<Row>(), handler: () => "text" })

  const route = defineHandler({ route: "/v1/rows", output: schema<Row>(), handler: () => fail(422, { field: "x" }) })
  same<Equal<Awaited<ReturnType<typeof route>>, Row | Taken>>()
  const refused = defineHandler({
    route: "/v1/rows",
    output: schema<Row>(),
    handler: () => fail(422, { seen: new Map<string, number>() }),
  })
  same<
    Equal<typeof refused.refused, "returned an instance of Map, which JSON cannot carry; return plain data on a route">
  >()
  const raw = defineHandler({
    route: "/v1/rows",
    raw: true,
    handler: () => fail(422, { seen: new Map<string, number>() }),
  })
  same<Equal<typeof raw.url, string>>()
})
