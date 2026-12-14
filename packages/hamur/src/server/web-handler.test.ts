import { diagnostic } from "../shared/diagnostic-link.ts"
import { expect, test } from "bun:test"
import { isHamurError } from "../app/error.ts"
import { createEvent, type CreateEventOptions } from "./event.ts"
import { fromWebHandler } from "./web-handler.ts"

interface Seen {
  url: string
  method: string
  header: string | null
  body: string
  env: unknown
}

function recorder() {
  const seen: Seen[] = []
  const app = {
    async fetch(request: Request, env: unknown, ctx: { waitUntil(promise: Promise<unknown>): void }) {
      ctx.waitUntil(Promise.resolve("later"))
      seen.push({
        url: request.url,
        method: request.method,
        header: request.headers.get("x-test"),
        body: request.body ? await request.text() : "",
        env,
      })
      return new Response(new URL(request.url).pathname)
    },
  }
  return { seen, app }
}

const event = (url: string, init: RequestInit = {}, options: CreateEventOptions = {}) =>
  createEvent(new Request(url, init), options)

test("the default base is the path without the catch-all remainder; query, method, headers and env are kept", async () => {
  const { seen, app } = recorder()
  const waited: Promise<unknown>[] = []
  const env = { KV: "binding" }
  const answer = await fromWebHandler(app)(
    event(
      "http://x/api/hono/hello/world?a=1",
      { method: "PUT", headers: { "x-test": "yes" }, body: "payload" },
      {
        params: { path: ["hello", "world"] },
        runtime: { name: "test", env },
        waitUntil: (promise) => waited.push(promise),
      },
    ),
  )
  expect(await answer.text()).toBe("/hello/world")
  expect(seen).toEqual([{ url: "http://x/hello/world?a=1", method: "PUT", header: "yes", body: "payload", env }])
  expect(waited.length).toBe(1)
})

test("the remainder decides the base, under app.baseURL, with an id param before it and a trailing slash kept; no catch-all needs base", async () => {
  const { app } = recorder()
  const run = (url: string, params: Record<string, string | string[]>) =>
    fromWebHandler(app.fetch)(event(url, {}, { params, baseURL: "/site/" })).then((answer) => answer.text())
  expect(await run("http://x/site/api/hono/hello", { path: ["hello"] })).toBe("/hello")
  expect(await run("http://x/site/t/7/a%2Fb/c/", { id: "7", rest: ["a%2Fb", "c"] })).toBe("/a%2Fb/c/")
  expect(await run("http://x/site/api/hono", { path: [] })).toBe("/")
  await expect(run("http://x/site/api/exact", { id: "7" })).rejects.toThrow(
    diagnostic(
      "HAMUR_E2452",
      'fromWebHandler without base needs a catch-all route such as "/api/hono/**:path"; /site/api/exact matched a route without one, so pass { base }',
    ),
  )
})

test("an explicit base is cut below app.baseURL; a path outside it goes on unchanged", async () => {
  const { app } = recorder()
  const run = (url: string, base: string) =>
    fromWebHandler(app.fetch, { base })(event(url, {}, { params: { path: ["x"] }, baseURL: "/site/" })).then((answer) =>
      answer.text(),
    )
  expect(await run("http://x/site/api/hono/x", "/api")).toBe("/hono/x")
  expect(await run("http://x/site/api/hono/x", "/api/hono/")).toBe("/x")
  expect(await run("http://x/site/apis/x", "/api")).toBe("/site/apis/x")
})

test("the body reaches the app as a stream, before the upload has ended", async () => {
  let push: (text: string) => void = () => {}
  let end: () => void = () => {}
  const upload = new ReadableStream<Uint8Array>({
    start(controller) {
      push = (text) => controller.enqueue(new TextEncoder().encode(text))
      end = () => controller.close()
    },
  })
  const first = Promise.withResolvers<string>()
  const app = async (request: Request) => {
    const reader = request.body!.getReader()
    const chunk = await reader.read()
    first.resolve(new TextDecoder().decode(chunk.value))
    let rest = ""
    for (let next = await reader.read(); !next.done; next = await reader.read())
      rest += new TextDecoder().decode(next.value)
    return new Response(rest)
  }
  const answer = fromWebHandler(app)(
    event("http://x/api/up/x", { method: "POST", body: upload, duplex: "half" } as RequestInit, {
      params: { path: ["x"] },
    }),
  )
  push("one")
  expect(await first.promise).toBe("one")
  push("two")
  end()
  expect(await (await answer).text()).toBe("two")
})

test("a declared body above server.maxBodySize is a 413 before the app runs", async () => {
  let called = false
  const handler = fromWebHandler(() => ((called = true), new Response("no")), { base: "/api" })
  const error = await handler(
    event("http://x/api/x", { method: "POST", body: "12345", headers: { "content-length": "5" } }, { maxBodySize: 4 }),
  ).catch((caught: unknown) => caught)
  expect(isHamurError(error) && error.status).toBe(413)
  expect(called).toBe(false)
})

test("fromWebHandler checks its arguments", () => {
  expect(() => fromWebHandler(undefined as never)).toThrow(
    diagnostic(
      "HAMUR_E2453",
      "fromWebHandler needs a fetch function (request, env, ctx) => Response or an app with one (got undefined)",
    ),
  )
  expect(() => fromWebHandler({} as never)).toThrow(
    diagnostic(
      "HAMUR_E2453",
      "fromWebHandler needs a fetch function (request, env, ctx) => Response or an app with one (got object)",
    ),
  )
  expect(() => fromWebHandler(() => new Response(), { base: "api" })).toThrow(
    diagnostic("HAMUR_E2454", 'fromWebHandler base must be a path that starts with "/" (got "api")'),
  )
})
