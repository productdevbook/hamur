import { afterEach, expect, test } from "bun:test"
import { createError } from "../app/error.ts"
import { redirect, rewrite } from "../app/redirect.ts"
import { useSession } from "../server/session.ts"
import { memoryDriver } from "../server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage, type StorageDriver } from "../server/storage/index.ts"
import type { LogRecord } from "../log/index.ts"
import { eventHandler } from "../server/handler.ts"
import type { HamurEvent } from "../server/event.ts"
import type { HamurServer } from "../server/plugin.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import {
  defineErrorHandler,
  defineRenderHandler,
  defineServer,
  errorChain,
  renderChain,
  runErrorChain,
  runRenderChain,
  composeRequestList,
  type ErrorHandler,
  type RenderHandler,
  type ServerRootEntry,
} from "./server-root.ts"

class Gone extends Error {}

const STORE = "c933-sessions"
afterEach(() => unmountStorage(STORE))

const page = (name: string, path: string, body: () => string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: body }),
})
const adapter = {
  render: async (ctx: { tree: { components: Array<{ component: unknown; props?: object }> } }) => {
    const [first] = ctx.tree.components
    return { body: (first!.component as (props?: object) => string)(first!.props) }
  },
}
const html = { headers: { accept: "text/html" } }
const json = { headers: { accept: "application/json" } }

function app(
  doors: Array<{ kind?: ServerRootEntry["kind"]; door?: string; error?: ErrorHandler; render?: RenderHandler }>,
  options: Partial<Parameters<typeof createAppHandler>[0]> = {},
) {
  const records: LogRecord[] = []
  const sink = (server: HamurServer) => void server.addLogSink({ write: (record) => void records.push(record) })
  const serverRoot: ServerRootEntry[] = [
    { door: "log.ts", kind: "module", server: { plugins: [sink] } },
    ...doors.map(({ kind = "app", door = "server/index.ts", error, render }) => ({
      door,
      kind,
      server: { ...(error ? { error } : {}), ...(render ? { render } : {}) },
    })),
  ]
  const handler = createAppHandler({
    routes: [
      page("index", "/", () => "<p>home</p>"),
      page("gone", "/gone", () => {
        throw new Gone("gone")
      }),
      page("broken", "/broken", () => {
        throw new Error("db password")
      }),
      page("moved", "/moved", () => {
        throw rewrite("/")
      }),
    ],
    serverRoutes: rawRoutes([
      { name: "x", path: "/api/x", handler: async () => ({ default: eventHandler(() => ({ ok: true })) }) },
      {
        name: "s",
        path: "/api/s",
        handler: async () => ({
          default: eventHandler(async (event) => {
            await (
              await useSession(event, { password: "a-password-that-is-32-chars-long", maxAge: 3600, storage: STORE })
            ).update({ a: 1 })
            throw createError({ status: 400 })
          }),
        }),
      },
    ]),
    adapter,
    rootId: "r",
    errorPage: (props: { error: { status: number; message: string } }) =>
      "<p>error " + props.error.status + " " + props.error.message + "</p>",
    writeLine: () => {},
    ...options,
    serverRoot,
  })
  const get = (path: string, init?: RequestInit) =>
    handler.fetch(new Request("http://localhost" + path, init), { waitUntil: () => {} })
  const hookLines = () => records.filter((record) => record.fields?.phase === "hook")
  const errorLines = () =>
    records.flatMap((record) => (record.level === "error" && record.err instanceof Error ? [record.err.message] : []))
  return { get, records, hookLines, errorLines }
}

const problem = defineErrorHandler((error, event, { masked, next }) => {
  if (error instanceof Gone) return next(createError({ status: 404 }))
  if (!event.url.pathname.startsWith("/api/")) return
  return Response.json(
    { type: "about:blank", title: masked.message, status: masked.status },
    { status: masked.status, headers: { "content-type": "application/problem+json" } },
  )
})

const stamped = defineRenderHandler(async (_event, { render }) => {
  const response = await render()
  response.headers.set("x-rendered-by", "hamur")
  return response
})

test("the error handler answers JSON errors as problem+json, keeps the HTML error page with undefined and maps an error class to a 404 page", async () => {
  const { get } = app([{ error: problem }])
  const missing = await get("/api/missing")
  expect(missing.status).toBe(404)
  expect(missing.headers.get("content-type")).toBe("application/problem+json")
  expect(await missing.json()).toEqual({ type: "about:blank", title: "Not Found", status: 404 })
  const nope = await get("/nope", html)
  expect(nope.status).toBe(404)
  expect(await nope.text()).toContain("<p>error 404 Not Found</p>")
  const gone = await get("/gone", html)
  expect(gone.status).toBe(404)
  expect(await gone.text()).toContain("<p>error 404 Not Found</p>")
})

test("the handler gets the raw error and its masked error, after the error hooks", async () => {
  const seen: Array<{ error: unknown; masked: unknown }> = []
  const { get } = app([{ error: (error, _event, { masked }) => void seen.push({ error, masked }) }])
  const response = await get("/broken", html)
  expect(response.status).toBe(500)
  expect(seen).toHaveLength(1)
  expect((seen[0]!.error as Error).message).toBe("db password")
  expect(seen[0]!.masked).toEqual({ status: 500, message: "Internal Server Error" })
})

test("a handler that throws keeps Hamur's answer and logs once with phase hook; a wrong return is logged the same way", async () => {
  const thrower = app([
    {
      error: () => {
        throw new Error("handler broke")
      },
    },
  ])
  const answer = await thrower.get("/api/missing", json)
  expect(answer.status).toBe(404)
  expect(answer.headers.get("content-type")).toContain("application/json")
  expect(await answer.json()).toEqual({ status: 404, message: "Not Found" })
  expect(thrower.hookLines()).toHaveLength(1)
  expect((thrower.hookLines()[0]!.err as Error).message).toBe("handler broke")
  const wrong = app([{ error: (() => "nope") as never }])
  expect((await wrong.get("/api/missing")).status).toBe(404)
  expect(wrong.hookLines().map((record) => (record.err as Error).message)).toEqual([
    "the error handler of server/index.ts returned string; return a Response or undefined",
  ])
})

test("the doors chain the app first, then the layers by priority, then the modules; next() gives the next one's answer", async () => {
  const order: string[] = []
  const link =
    (name: string): ErrorHandler =>
    async (_error, _event, { next }) => {
      order.push(name)
      const response = await next()
      response.headers.append("x-chain", name)
      return response
    }
  const { get } = app([
    { kind: "module", door: "modules/a.ts", error: link("module a") },
    { kind: "module", door: "modules/b.ts", error: link("module b") },
    { kind: "layer", door: "layers/low/server/index.ts", error: link("layer low") },
    { kind: "layer", door: "layers/high/server/index.ts", error: link("layer high") },
    { kind: "app", error: link("app") },
  ])
  const response = await get("/api/missing", json)
  expect(order).toEqual(["app", "layer high", "layer low", "module a", "module b"])
  expect(response.headers.get("x-chain")).toBe("module b, module a, layer low, layer high, app")
  expect(await response.json()).toEqual({ status: 404, message: "Not Found" })
})

test("the error handler is not called for the internal endpoints", async () => {
  let calls = 0
  const { get } = app([{ error: () => void calls++ }])
  await get("/_hamur/fn/missing", { method: "POST" })
  await get("/_hamur/nothing")
  expect(calls).toBe(0)
})

test("the render handler wraps pages and the error page, never a handler route", async () => {
  const { get } = app([{ error: problem, render: stamped }])
  expect((await get("/", html)).headers.get("x-rendered-by")).toBe("hamur")
  const nope = await get("/nope", html)
  expect(nope.headers.get("x-rendered-by")).toBe("hamur")
  expect(await nope.text()).toContain("<p>error 404 Not Found</p>")
  expect((await get("/api/x")).headers.get("x-rendered-by")).toBeNull()
  expect((await get("/api/missing")).headers.get("x-rendered-by")).toBeNull()
})

test("render() answers once per request; a handler that does not call it answers alone; the doors chain like error", async () => {
  const twice = app([
    {
      render: async (_event, { render }) => {
        const response = await render()
        const again = await render().then(
          () => "",
          (error: Error) => error.message,
        )
        response.headers.set("x-twice", again)
        return response
      },
    },
  ])
  const [first, second] = await Promise.all([twice.get("/", html), twice.get("/", html)])
  expect(first!.headers.get("x-twice")).toBe("render() was called twice")
  expect(second!.headers.get("x-twice")).toBe("render() was called twice")
  expect(await first!.text()).toContain("<p>home</p>")
  const alone = app([{ render: () => new Response("maintenance", { status: 503 }) }])
  const closed = await alone.get("/", html)
  expect([closed.status, await closed.text()]).toEqual([503, "maintenance"])
  const order: string[] = []
  const link =
    (name: string): RenderHandler =>
    async (_event, { render }) => {
      order.push(name)
      return render()
    }
  const chained = app([
    { kind: "layer", door: "layers/base/server/index.ts", render: link("layer") },
    { kind: "app", render: link("app") },
  ])
  await chained.get("/", html)
  expect(order).toEqual(["app", "layer"])
})

test("a render handler that throws or returns no Response gives the next answer and logs once with phase hook; the page's own error stays the page's", async () => {
  const thrower = app([
    {
      render: () => {
        throw new Error("render broke")
      },
    },
  ])
  const answer = await thrower.get("/", html)
  expect([answer.status, await answer.text()]).toEqual([200, expect.stringContaining("<p>home</p>")])
  expect(thrower.hookLines().map((record) => (record.err as Error).message)).toEqual(["render broke"])
  const wrong = app([{ render: (() => undefined) as never }])
  expect((await wrong.get("/", html)).status).toBe(200)
  expect(wrong.hookLines().map((record) => (record.err as Error).message)).toEqual([
    "the render handler of server/index.ts returned undefined; return a Response",
  ])
  const passing = app([{ render: stamped }])
  const broken = await passing.get("/broken", html)
  expect(broken.status).toBe(500)
  expect(broken.headers.get("x-rendered-by")).toBe("hamur")
  expect(passing.hookLines()).toHaveLength(0)
})

test("defineServer checks error and render are functions", () => {
  expect(() => defineServer({ error: {} as never })).toThrow(
    diagnostic("HAMUR_E2114", "error of server/index.ts must be a function from defineErrorHandler (got object)"),
  )
  expect(() => defineServer({ render: "x" as never }, "layers/base/server/index.ts")).toThrow(
    diagnostic(
      "HAMUR_E2114",
      "render of layers/base/server/index.ts must be a function from defineRenderHandler (got string)",
    ),
  )
  expect(defineServer({ error: problem, render: stamped })).toEqual({ error: problem, render: stamped })
  defineServer({
    error: problem,
    // @ts-expect-error a render handler is not an error handler's shape
    render: (_event: HamurEvent, ctx: { masked: object }) => new Response(String(ctx.masked)),
  })
})

test("the chains read the order of #hamur/server-root and run without a request", async () => {
  const entry = (door: string, kind: ServerRootEntry["kind"]): ServerRootEntry => ({
    door,
    kind,
    server: { error: () => undefined, render: (_event, { render }) => render() },
  })
  const roots = [
    entry("m1", "module"),
    entry("m2", "module"),
    entry("l-low", "layer"),
    entry("l-high", "layer"),
    entry("app", "app"),
  ]
  expect(errorChain(roots).map(({ door }) => door)).toEqual(["app", "l-high", "l-low", "m1", "m2"])
  expect(renderChain(roots).map(({ door }) => door)).toEqual(["app", "l-high", "l-low", "m1", "m2"])
  const event = {} as HamurEvent
  const last = (error: unknown) => Promise.resolve(new Response(String((error as Error).message)))
  const mapped = await runErrorChain(new Error("first"), event, {
    links: [
      { door: "a", handler: (_error, _event, { next }) => next(new Error("mapped")) },
      { door: "b", handler: () => undefined },
    ],
    last,
    mask: () => ({ status: 500, message: "Internal Server Error" }),
    fault: async () => {},
  })
  expect(await mapped.text()).toBe("mapped")
  const faults: unknown[] = []
  const twice = await runErrorChain(new Error("first"), event, {
    links: [
      {
        door: "a",
        handler: async (_error, _event, { next }) => {
          await next()
          return next()
        },
      },
    ],
    last,
    mask: () => ({ status: 500, message: "" }),
    fault: async (error) => void faults.push((error as Error).message),
  })
  expect([await twice.text(), faults]).toEqual(["first", ["next() was called twice"]])
  const failure = new Error("page failed")
  const rethrown = runRenderChain(event, {
    links: [{ door: "a", handler: async (_event, { render }) => render() }],
    last: () => Promise.reject(failure),
    fault: async (error) => void faults.push(error),
    hidden: async () => {},
    steers: () => false,
    carry: (_page, answer) => answer,
  })
  expect(
    await rethrown.then(
      () => undefined,
      (error: unknown) => error,
    ),
  ).toBe(failure)
  expect(faults).toHaveLength(1)
})

test("a render handler's own Response keeps the page's marks, so a nonce page stays no-store over a rule's cache-control", async () => {
  const nonce = {
    name: "csp",
    handler: async () => ({
      default: eventHandler((event) => void (event.context.nonce = "Tk9OQ0Utbm9uY2Utbm9uY2UtMTI=")),
    }),
  }
  const { get } = app(
    [
      {
        render: async (_event, { render }) => {
          const page = await render()
          const headers = new Headers(page.headers)
          headers.delete("content-length")
          return new Response((await page.text()).replace("home", "rewritten"), { status: page.status, headers })
        },
      },
    ],
    {
      serverMiddleware: [nonce] as never,
      routeRules: { "/": { headers: { "cache-control": "public, s-maxage=600" } } },
    },
  )
  const response = await get("/", html)
  expect(response.headers.get("cache-control")).toBe("no-store")
  expect(await response.text()).toContain("<p>rewritten</p>")
})

test("a page error a render handler catches is still reported; a rewrite leaves the chain whatever the handler does", async () => {
  const catching: RenderHandler = async (_event, { render }) => {
    try {
      return await render()
    } catch {
      return new Response("caught", { status: 503 })
    }
  }
  const { get, errorLines, hookLines } = app([{ render: catching }])
  const broken = await get("/broken", html)
  expect([broken.status, await broken.text()]).toEqual([503, "caught"])
  expect(errorLines()).toEqual(["db password"])
  expect(hookLines()).toHaveLength(0)
  const moved = await get("/moved", html)
  expect([moved.status, await moved.text()]).toEqual([200, expect.stringContaining("<p>home</p>")])
})

test("a render() nobody awaits on a failing page is no unhandled rejection; its error is reported", async () => {
  const { get, errorLines } = app([
    {
      render: (_event, { render }) => {
        void render()
        return new Response("early")
      },
    },
  ])
  const response = await get("/broken", html)
  expect([response.status, await response.text()]).toEqual([200, "early"])
  expect(errorLines()).toEqual(["db password"])
})

test("under baseURL the error handler skips /_hamur/ inside and paths outside the base", async () => {
  const paths: string[] = []
  const { get } = app([{ error: (_error, event) => void paths.push(event.url.pathname) }], { baseURL: "/docs/" })
  await get("/docs/_hamur/nothing")
  await get("/_hamur/nothing")
  await get("/elsewhere")
  await get("/docs/api/missing")
  expect(paths).toEqual(["/docs/api/missing"])
})

test("a session write that fails after an error answer reaches the error handler too", async () => {
  const inner = memoryDriver()
  const down = async () => {
    throw new Error("store down")
  }
  const failing: StorageDriver = {
    getItem: inner.getItem.bind(inner),
    hasItem: inner.hasItem.bind(inner),
    removeItem: inner.removeItem.bind(inner),
    getKeys: inner.getKeys.bind(inner),
    clear: inner.clear.bind(inner),
    setItem: down,
    setItems: down,
  }
  mountStorage(STORE, failing)
  const statuses: number[] = []
  const { get } = app([{ error: (_error, _event, { masked }) => void statuses.push(masked.status) }])
  const response = await get("/api/s")
  expect(response.status).toBe(500)
  expect(statuses).toEqual([400, 500])
})

test("when Hamur's own answer fails inside the chain the client gets a plain masked answer, no stack", async () => {
  const { get } = app(
    [
      {
        error: () => undefined,
        render: async (_event, { render }) => {
          const response = await render()
          if (response.status === 404) throw rewrite("/")
          return response
        },
      },
    ],
    { dev: false },
  )
  const response = await get("/nope", html)
  expect(response.status).toBe(404)
  expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8")
  expect(await response.text()).toBe("Not Found")
})

test("the answer of next() a middleware drops has its body cancelled, and a wrapped one is kept", async () => {
  type Next = () => Promise<Response>
  const steps: Record<string, (next: Next) => Promise<unknown>> = {
    replace: async (next) => (await next(), new Response("other")),
    redirect: async (next) => {
      await next()
      throw redirect("/login")
    },
    throw: async (next) => {
      await next()
      throw new Gone()
    },
    wrap: async (next) => new Response((await next()).body),
  }
  for (const [name, work] of Object.entries(steps)) {
    let cancelled = false
    const run = composeRequestList({
      always: new Set(),
      steps: [{ name, server: (({ next }: { next: Next }) => work(next)) as never }],
      applies: () => true,
      answer: (_ctx, value) => (value instanceof Response ? value : new Response("answered")),
      after: (response) => response,
      run: async (_ctx, _step, work) => work(),
    })
    const event = { context: {}, response: { headers: new Headers() } } as unknown as HamurEvent
    await Promise.resolve(
      run(
        { event, entered: new Set() },
        async () => new Response(new ReadableStream({ cancel: () => void (cancelled = true) })),
      ),
    ).catch(() => {})
    await Bun.sleep(0)
    expect([name, cancelled]).toEqual([name, name !== "wrap"])
  }
})

test("entries without a server step skip matching and fall through once", async () => {
  const empty = { name: "empty" }
  const steps = Array.from({ length: 20_000 }, () => empty)
  let visited = 0
  let calls = 0
  const run = composeRequestList({
    always: new Set(),
    steps,
    applies: () => {
      visited++
      return true
    },
    answer: () => {
      throw new Error("unexpected answer")
    },
    after: (answer) => answer,
    run: async (_ctx, _step, work) => work(),
  })
  const response = await run({ event: {} as HamurEvent, entered: new Set() }, async () => new Response(String(++calls)))
  expect(visited).toBe(0)
  expect(await response.text()).toBe("1")
})
