import { expect, test } from "bun:test"
import type { RouteRule } from "../config/types.ts"
import type { LazyRoute } from "../app/routes.ts"
import type { HamurError } from "../app/error.ts"
import type { Handler } from "../app/server-function.ts"
import { readBodyBytes } from "../server/body.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { defineHandler } from "./function.ts"
import { createAppHandler } from "./handler.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const MiB = 1024 * 1024
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

function setup(
  routeRules: Record<string, RouteRule>,
  fns: Record<string, Handler<never, unknown>> = {},
  routes: Parameters<typeof rawRoutes>[0] = [],
) {
  const serverFunctions = new Map(
    Object.entries(fns).map(([id, fn]) => [
      id,
      { name: `limits.${id}`, label: `limits.ts#${id}`, method: fn.method, load: async () => fn },
    ]),
  )
  const handler = createAppHandler({
    routes: [page("index", "/"), page("slow", "/slow-page")],
    adapter: {
      render: async (ctx) => (
        ctx.route.name === "slow" ? await sleep(2000) : undefined,
        { body: `<p>${ctx.route.name}</p>` }
      ),
    },
    rootId: "r",
    errorPage: "E",
    routeRules,
    serverFunctions,
    server: { logLevel: "silent" },
    serverRoutes: rawRoutes(routes),
  })
  const fetch = (path: string, init: RequestInit = {}) => handler.fetch(new Request(`http://localhost${path}`, init))
  const call = (id: string, value: unknown) =>
    fetch(`/_hamur/fn/${id}`, {
      method: "POST",
      body: stringify(value),
      headers: { "content-type": "application/json" },
    })
  return { fetch, call, handler }
}

const sized = (event: Parameters<typeof readBodyBytes>[0]) =>
  readBodyBytes(event).then((bytes) => ({ bytes: bytes?.byteLength ?? 0 }))
const uploads = [
  { name: "upload", path: "/upload/file", method: "POST", handler: async () => ({ default: sized }) },
  { name: "other", path: "/other/file", method: "POST", handler: async () => ({ default: sized }) },
]

function chunked(size: number): ReadableStream<Uint8Array> {
  let sent = 0
  return new ReadableStream({
    pull(controller) {
      if (sent >= size) return controller.close()
      const chunk = new Uint8Array(Math.min(64 * 1024, size - sent))
      sent += chunk.byteLength
      controller.enqueue(chunk)
    },
  })
}

test("2 MiB to a path under a 5 MiB bodyLimit rule is read; elsewhere it answers 413, with content-length and chunked", async () => {
  const { fetch } = setup({ "/upload/**": { bodyLimit: 5 * MiB } }, {}, uploads)
  const read = await fetch("/upload/file", {
    method: "POST",
    body: new Uint8Array(2 * MiB),
    headers: { accept: "application/json" },
  })
  expect([read.status, await read.json()]).toEqual([200, { bytes: 2 * MiB }])
  const streamed = await fetch("/upload/file", {
    method: "POST",
    body: chunked(2 * MiB),
    duplex: "half",
    headers: { accept: "application/json" },
  } as RequestInit)
  expect([streamed.status, await streamed.json()]).toEqual([200, { bytes: 2 * MiB }])
  const refused = await fetch("/other/file", {
    method: "POST",
    body: new Uint8Array(2 * MiB),
    headers: { accept: "application/json" },
  })
  expect([refused.status, ((await refused.json()) as { message: string }).message]).toEqual([
    413,
    "Request body is too large",
  ])
  const refusedStream = await fetch("/other/file", {
    method: "POST",
    body: chunked(2 * MiB),
    duplex: "half",
    headers: { accept: "application/json" },
  } as RequestInit)
  expect(refusedStream.status).toBe(413)
})

test("a rule below the default holds a route to it", async () => {
  const { fetch } = setup({ "/upload/**": { bodyLimit: 10 } }, {}, uploads)
  expect(
    (await fetch("/upload/file", { method: "POST", body: "x".repeat(11), headers: { accept: "application/json" } }))
      .status,
  ).toBe(413)
  expect(
    (await fetch("/other/file", { method: "POST", body: "x".repeat(11), headers: { accept: "application/json" } }))
      .status,
  ).toBe(200)
})

test("a 2 MB handler call answers 413 with x-hamur-fn: error under the default; a rule on the id path lets it through", async () => {
  const ran: number[] = []
  const echo = defineHandler({ handler: (input: string) => (ran.push(input.length), input.length) })
  const big = "x".repeat(2_000_000)
  const refused = await setup({}, { echo }).call("echo", big)
  expect([
    refused.status,
    refused.headers.get("x-hamur-fn"),
    (parse(await refused.text()) as { error: HamurError }).error.message,
  ]).toEqual([413, "error", "Request body is too large"])
  expect(ran).toEqual([])
  const read = await setup({ "/_hamur/fn/**": { bodyLimit: 5 * MiB } }, { echo }).call("echo", big)
  expect([read.status, read.headers.get("x-hamur-fn"), (parse(await read.text()) as { value: number }).value]).toEqual([
    200,
    "value",
    2_000_000,
  ])
})

test("a multipart handler call is held to the rule's limit, not server.maxBodySize", async () => {
  const sizeOf = defineHandler({ handler: (input: { file: File }) => input.file.size })
  const form = () => {
    const parts = { files: [] as Array<Blob | FormData> }
    const body = new FormData()
    body.set("input", stringify({ file: new File([new Uint8Array(2 * MiB)], "a.bin") }, "input", parts))
    body.set("f0", parts.files[0] as File)
    return body
  }
  const refused = await setup({}, { sizeOf }).fetch("/_hamur/fn/sizeOf", { method: "POST", body: form() })
  expect([refused.status, refused.headers.get("x-hamur-fn")]).toEqual([413, "error"])
  const read = await setup({ "/_hamur/fn/**": { bodyLimit: 5 * MiB } }, { sizeOf }).fetch("/_hamur/fn/sizeOf", {
    method: "POST",
    body: form(),
  })
  expect([read.status, (parse(await read.text()) as { value: number }).value]).toEqual([200, 2 * MiB])
})

test("a form post to a page is held to the page's rule", async () => {
  const save = defineHandler({ handler: (input: { file: File }) => input.file.size })
  const form = () => {
    const body = new FormData()
    body.set("file", new File([new Uint8Array(2 * MiB)], "a.bin"))
    return body
  }
  const refused = await setup({}, { save }).fetch("/?_fn=save", {
    method: "POST",
    body: form(),
    headers: { accept: "application/json" },
  })
  expect(refused.status).toBe(413)
  const read = await setup({ "/": { bodyLimit: 5 * MiB } }, { save }).fetch("/?_fn=save", {
    method: "POST",
    body: form(),
    headers: { accept: "text/html" },
  })
  expect([read.status, await read.text()]).toEqual([200, expect.stringContaining("<p>index</p>")])
})

test("a handler awaiting 2 s under timeout: 1 answers 504 after at least 1 s, and its ctx.signal is aborted", async () => {
  let signal: AbortSignal | undefined
  const slow = defineHandler({
    timeout: 1,
    handler: async (_: unknown, ctx) => {
      signal = ctx.signal
      await sleep(2000)
      return "late"
    },
  })
  const { call } = setup({}, { slow })
  const start = performance.now()
  const answer = await call("slow", undefined)
  const took = performance.now() - start
  expect([answer.status, answer.headers.get("x-hamur-fn")]).toEqual([504, "error"])
  expect((parse(await answer.text()) as { error: HamurError }).error.message).toBe("Gateway Timeout")
  // real clock: timeout: 1 is the behaviour under test; a lower bound cannot fail on a slow runner
  expect(took).toBeGreaterThan(950)
  expect(signal!.aborted).toBe(true)
  expect((signal!.reason as HamurError).status).toBe(504)
})

test("the rule's timeout on the id path answers 504 with x-hamur-fn: error, and the handler's own value wins over it", async () => {
  const waits = (ms: number, timeout?: number) =>
    defineHandler({ ...(timeout ? { timeout } : {}), handler: async () => (await sleep(ms), "done") })
  const { call } = setup({ "/_hamur/fn/**": { timeout: 0.1 } }, { cut: waits(300), own: waits(300, 0.6) })
  const cut = await call("cut", undefined)
  expect([cut.status, cut.headers.get("x-hamur-fn")]).toEqual([504, "error"])
  const own = await call("own", undefined)
  expect([own.status, (parse(await own.text()) as { value: string }).value]).toEqual([200, "done"])
})

test("under a timeout rule a route that ignores the signal answers 504 as JSON, a page as the error page for Accept: text/html", async () => {
  const { fetch } = setup({ "/slow": { timeout: 0.2 }, "/slow-page": { timeout: 0.2 } }, {}, [
    {
      name: "slow",
      path: "/slow",
      handler: async () => ({ default: async () => (await sleep(2000), { late: true }) }),
    },
  ])
  const json = await fetch("/slow", { headers: { accept: "application/json" } })
  expect([json.status, json.headers.get("content-type"), await json.json()]).toEqual([
    504,
    expect.stringContaining("application/json"),
    expect.objectContaining({ status: 504, message: "Gateway Timeout" }),
  ])
  const html = await fetch("/slow-page", { headers: { accept: "text/html" } })
  expect([html.status, html.headers.get("content-type")]).toEqual([504, expect.stringContaining("text/html")])
  expect(await html.text()).not.toContain("<p>slow</p>")
  const pageJson = await fetch("/slow-page", { headers: { accept: "application/json" } })
  expect([pageJson.status, pageJson.headers.get("content-type")]).toEqual([
    504,
    expect.stringContaining("application/json"),
  ])
})

test("a body still streaming at the deadline is errored and its source cancelled", async () => {
  let cancelled: unknown
  const stream = () =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("first"))
      },
      cancel(reason) {
        cancelled = reason
      },
    })
  const { fetch } = setup({ "/stream": { timeout: 0.2 } }, {}, [
    { name: "stream", path: "/stream", handler: async () => ({ default: () => new Response(stream()) }) },
  ])
  const answer = await fetch("/stream")
  expect(answer.status).toBe(200)
  const reader = answer.body!.getReader()
  expect(new TextDecoder().decode((await reader.read()).value)).toBe("first")
  const failure = await reader.read().then(
    () => undefined,
    (error: HamurError) => error,
  )
  expect(failure?.status).toBe(504)
  expect((cancelled as HamurError).status).toBe(504)
})

test("a Response that comes after the 504 has its body cancelled, under a rule's timeout and a handler's own", async () => {
  const cancelled: string[] = []
  const late = async (name: string) => {
    await sleep(100)
    return new Response(new ReadableStream({ cancel: () => void cancelled.push(name) }))
  }
  const { fetch } = setup({ "/ruled": { timeout: 0.02 } }, {}, [
    { name: "ruled", path: "/ruled", handler: async () => ({ default: () => late("ruled") }) },
    {
      name: "own",
      path: "/own",
      handler: async () => ({ default: defineHandler({ raw: true, timeout: 0.02, handler: () => late("own") }) }),
    },
  ])
  for (const path of ["/ruled", "/own"]) expect([path, (await fetch(path)).status]).toEqual([path, 504])
  const end = performance.now() + 5000
  while (cancelled.length < 2 && performance.now() < end) await sleep(10)
  expect(cancelled.sort()).toEqual(["own", "ruled"])
})

test("an answer done before the deadline ends it: the handler's ctx.signal is never aborted", async () => {
  let signal: AbortSignal | undefined
  const quick = defineHandler({ timeout: 0.1, handler: (_: unknown, ctx) => ((signal = ctx.signal), "ok") })
  const answer = await setup({}, { quick }).call("quick", undefined)
  expect(answer.status).toBe(200)
  await answer.text()
  await sleep(250)
  expect(signal!.aborted).toBe(false)
})

test("defineHandler refuses a timeout that is not seconds above 0 and at most 86400", () => {
  for (const timeout of [0, -1, 86401, "1" as never, Number.NaN]) {
    expect(() => defineHandler({ timeout, handler: () => 1 })).toThrow(
      diagnostic("HAMUR_E2094", "timeout must be a number of seconds above 0 and at most 86400"),
    )
  }
})

function upstream(answer: (request: Request) => Response | Promise<Response>) {
  const seen: Request[] = []
  const server = Bun.serve({ port: 0, fetch: (request) => (seen.push(request), answer(request)) })
  return { seen, origin: server.url.origin, stop: () => server.stop(true) }
}

test("a proxied body is held to bodyLimit: a declared 2 KB answers 413 before the upstream is called, a chunked one 413 too", async () => {
  const target = upstream(async (request) => new Response(String((await request.arrayBuffer()).byteLength)))
  try {
    const { fetch } = setup({ "/up/**": { proxy: `${target.origin}/**`, bodyLimit: 1000 } })
    const declared = await fetch("/up/x", {
      method: "POST",
      body: "x".repeat(2000),
      headers: { "content-length": "2000", accept: "application/json" },
    })
    expect(declared.status).toBe(413)
    expect(target.seen).toEqual([])
    const streamed = await fetch("/up/x", {
      method: "POST",
      body: chunked(2000),
      duplex: "half",
      headers: { accept: "application/json" },
    } as RequestInit)
    expect(streamed.status).toBe(413)
    const small = await fetch("/up/x", { method: "POST", body: "x".repeat(500), headers: { "content-length": "500" } })
    expect([small.status, await small.text()]).toEqual([200, "500"])
  } finally {
    target.stop()
  }
})

test("a slow upstream under timeout: 1 answers 504 and the upstream's request signal is aborted", async () => {
  let aborted: Promise<number> | undefined
  const target = upstream((request) => {
    aborted = new Promise((resolve) =>
      request.signal.addEventListener("abort", () => resolve(performance.now()), { once: true }),
    )
    return new Promise(() => {})
  })
  try {
    const { fetch } = setup({ "/up/**": { proxy: `${target.origin}/**`, timeout: 1 } })
    const answer = await fetch("/up/slow", { headers: { accept: "application/json" } })
    expect(answer.status).toBe(504)
    expect(typeof (await aborted!)).toBe("number")
  } finally {
    target.stop()
  }
})

test("a route handler past its own timeout answers 504 and fires no function:error", async () => {
  const late = defineHandler({ timeout: 0.2, handler: async () => (await sleep(1000), "late") })
  const { fetch, handler } = setup({}, {}, [{ name: "late", path: "/late", handler: async () => ({ default: late }) }])
  const hooked: unknown[] = []
  handler.hooks.hook("function:error", (raw) => void hooked.push(raw))
  const answer = await fetch("/late", { headers: { accept: "application/json" } })
  expect([answer.status, ((await answer.json()) as { message: string }).message]).toEqual([504, "Gateway Timeout"])
  expect(hooked).toEqual([])
})

test("an upload still trickling at the deadline is cancelled after the 504", async () => {
  let cancelled: unknown
  let pulls = 0
  const trickle = new ReadableStream<Uint8Array>({
    async pull(controller) {
      await sleep(100)
      pulls++
      controller.enqueue(new Uint8Array(10))
    },
    cancel(reason) {
      cancelled = reason
    },
  })
  const { fetch } = setup({ "/upload/**": { timeout: 1 } }, {}, uploads)
  const answer = await fetch("/upload/file", {
    method: "POST",
    body: trickle,
    duplex: "half",
    headers: { accept: "application/json" },
  } as RequestInit)
  expect(answer.status).toBe(504)
  // The pull that was running at the deadline still ends.
  await sleep(200)
  expect((cancelled as HamurError).status).toBe(504)
  const after = pulls
  await sleep(300)
  expect(pulls).toBe(after)
})
