import { afterEach, expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import { join } from "node:path"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { droppedByStatic } from "../presets/static.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { buildServer } from "./server.ts"
import { doorTable } from "./functions.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const LOAD_TIMEOUT = 60_000
const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const H = `import { defineHandler } from "hamur/server";\n`
const M = `import { defineMiddleware } from "hamur/app";\n`
const idOf = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16)
const LAYERED = `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`
const BASE = {
  "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
}
const LOG = `globalThis.__order ??= [];\n`

async function appOf(files: Record<string, string>, config?: string): Promise<FakeApp> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/pages/admin.ts": `export default () => "admin";`,
      ...files,
    },
    config,
  )
  apps.push(app)
  await linkPackages(app.root)
  return app
}

let serial = 0

async function built(files: Record<string, string>, config?: string) {
  const app = await appOf(files, config)
  const hamur = await createContext({ rootDir: app.root, overrides: { preset: "bun" } })
  await buildServer(hamur)
  const server = await import(`${join(app.root, ".output/server/index.mjs")}?v=${serial++}`)
  return {
    hamur,
    app,
    get: (path: string, init?: RequestInit) =>
      server.default.fetch(new Request(`http://localhost${path}`, init)) as Promise<Response>,
  }
}

const refusal = async (files: Record<string, string>) => {
  const app = await appOf(files)
  return createContext({ rootDir: app.root })
    .then((hamur) => doorTable(hamur))
    .then(
      () => "",
      (error: Error) => error.message,
    )
}

const DOOR = (body: string, imports = "") =>
  `import { defineServer } from "hamur/server";\n${imports}export default defineServer(${body});\n`

test(
  "the default export composes plugins and middleware; a handler named middleware stays a handler; no handler file runs before its first call",
  async () => {
    delete (globalThis as Record<string, unknown>).__ran
    ;(globalThis as Record<string, unknown>).__order = []
    const { get } = await built({
      "server/index.ts": `import { defineServer } from "hamur/server";\nimport { boot } from "./boot.ts";\nimport { request, block } from "./http.ts";\nexport { hello, middleware } from "./hello.ts";\nexport default defineServer({ plugins: [boot], middleware: [request, { route: "/blocked/**", handler: block }] });\n`,
      "server/boot.ts": `import { definePlugin } from "hamur/server";\nexport const boot = definePlugin(() => { globalThis.__booted = true; });\n`,
      "server/http.ts": `${LOG}import { defineMiddleware, createError } from "hamur/server";\nexport const request = defineMiddleware(async ({ event, next }) => { globalThis.__order.push("request"); await next(); event.response.headers.set("x-after", "1"); });\nexport const block = defineMiddleware(() => { throw createError({ status: 403 }); });\n`,
      "server/hello.ts": `${H}globalThis.__ran = true;\nexport const hello = defineHandler({ route: "/hello", method: "GET", handler: () => "hi" });\nexport const middleware = defineHandler({ method: "GET", handler: () => "fn middleware" });\n`,
    })
    const first = await get("/")
    expect(first.status).toBe(200)
    expect(first.headers.get("x-after")).toBe("1")
    expect((globalThis as Record<string, unknown>).__booted).toBe(true)
    expect((globalThis as Record<string, unknown>).__ran).toBeUndefined()
    expect((await get("/blocked/x", { headers: { accept: "application/json" } })).status).toBe(403)
    expect((await get("/other", { headers: { accept: "text/html" } })).status).toBe(404)
    const called = await get(`/_hamur/fn/${idOf("#server#middleware")}`)
    expect(called.status).toBe(200)
    expect((globalThis as Record<string, unknown>).__ran).toBe(true)
  },
  LOAD_TIMEOUT,
)

test(
  "on cloudflare the composing leaves the definition unrun until its first call",
  async () => {
    delete (globalThis as Record<string, unknown>).__ranEdge
    const app = await appOf({
      "server/index.ts": `import { defineServer } from "hamur/server";\nimport { pass } from "./http.ts";\nexport { late } from "./late.ts";\nexport default defineServer({ middleware: [pass] });\n`,
      "server/http.ts": `import { defineMiddleware } from "hamur/server";\nexport const pass = defineMiddleware(() => undefined);\n`,
      "server/late.ts": `${H}globalThis.__ranEdge = true;\nexport const late = defineHandler({ method: "GET", handler: () => "late" });\n`,
    })
    const hamur = await createContext({ rootDir: app.root, overrides: { preset: "cloudflare" } })
    await buildServer(hamur)
    const server = await import(`${join(app.root, ".output/server/index.mjs")}?v=${serial++}`)
    const call = (path: string, init?: RequestInit) =>
      server.default.fetch(
        new Request(`http://localhost${path}`, init),
        { ASSETS: { fetch: () => new Response(null, { status: 404 }) } },
        { waitUntil() {}, passThroughOnException() {} },
      ) as Promise<Response>
    expect((await call("/", { headers: { accept: "text/html" } })).status).toBe(200)
    expect((globalThis as Record<string, unknown>).__ranEdge).toBeUndefined()
    expect((await call(`/_hamur/fn/${idOf("#server#late")}`)).status).toBe(200)
    expect((globalThis as Record<string, unknown>).__ranEdge).toBe(true)
  },
  LOAD_TIMEOUT,
)

test(
  "one middleware object runs in both lists; undefined without next continues, a value answers",
  async () => {
    ;(globalThis as Record<string, unknown>).__order = []
    const order = () => (globalThis as unknown as { __order: string[] }).__order.splice(0)
    const { get } = await built({
      "server/index.ts": DOOR(
        `{ middleware: [tag, { route: "/hello", handler: open }], handlerMiddleware: [tag] }`,
        `import { tag, open } from "./http.ts";\nexport { hello } from "./hello.ts";\n`,
      ),
      "server/http.ts": `${LOG}${M}export const tag = defineMiddleware({ server({ input }) { globalThis.__order.push(input === undefined ? "request" : "call"); } });\nexport const open = defineMiddleware(() => new Response("answered", { status: 201 }));\n`,
      "server/hello.ts": `${H}export const hello = defineHandler({ method: "GET", handler: () => "hi" });\n`,
    })
    const called = await get(`/_hamur/fn/${idOf("#server#hello")}?input=1`)
    expect(called.status).toBe(200)
    expect(order()).toEqual(["request", "call"])
    const answered = await get("/hello")
    expect(answered.status).toBe(201)
    expect(await answered.text()).toBe("answered")
  },
  LOAD_TIMEOUT,
)

test(
  "a redirect thrown or returned in a request list answers 302 with Location on the document",
  async () => {
    const { get } = await built({
      "server/index.ts": DOOR(
        `{ middleware: [{ route: "/admin/**", handler: thrown }, { route: "/gone/**", handler: returned }] }`,
        `import { thrown, returned } from "./http.ts";\n`,
      ),
      "server/http.ts": `import { defineMiddleware } from "hamur/server";\nimport { redirect } from "hamur/app";\nexport const thrown = defineMiddleware(() => { throw redirect("/login"); });\nexport const returned = defineMiddleware(() => redirect("/login"));\n`,
    })
    for (const path of ["/admin", "/admin/users", "/gone/x"]) {
      const answer = await get(path, { headers: { accept: "text/html" }, redirect: "manual" })
      expect(answer.status).toBe(302)
      expect(answer.headers.get("location")).toBe("/login")
    }
  },
  LOAD_TIMEOUT,
)

test(
  "each mistake in the server root file fails with its message",
  async () => {
    const files = (body: string, imports = "") => ({
      "server/index.ts": DOOR(body, imports),
      "server/m.ts": `${M}export const m = defineMiddleware({});\nexport const makeAuth = () => m;\n`,
    })
    expect(await refusal({ "server/index.ts": `export default { a: 1 };\n` })).toBe(
      `server/index.ts: ${diagnostic("HAMUR_E1156", "export default must be defineServer({ … }); the named exports are the functions")}`,
    )
    expect(await refusal(files(`{ handlerMiddleware: [makeAuth()] }`, `import { makeAuth } from "./m.ts";\n`))).toBe(
      `server/index.ts: ${diagnostic("HAMUR_E1166", `handlerMiddleware "makeAuth()" is not an imported name; the client build reads this list`)}`,
    )
    expect(
      await refusal(
        files(`{ middleware: [m, { route: PATH, handler: m }] }`, `import { m } from "./m.ts";\nconst PATH = "/a";\n`),
      ),
    ).toBe(
      `server/index.ts:3: ${diagnostic("HAMUR_E1157", "this file is split by the build; it holds imports, re-exports and export default defineServer(…); move other code to a file it imports")}`,
    )
    expect(
      await refusal(files(`{ middleware: [m, { route: PATH, handler: m }] }`, `import { m, PATH } from "./m.ts";\n`)),
    ).toBe(`server/index.ts: ${diagnostic("HAMUR_E1160", "middleware[1].route must be a string literal")}`)
    expect(
      await refusal(files(`{ middleware: [m, { route: "/a/:id/:id", handler: m }] }`, `import { m } from "./m.ts";\n`)),
    ).toStartWith(`server/index.ts: HAMUR_E1161 middleware[1].route: Invalid route pattern "/a/:id/:id"`)
    expect(await refusal(files(`{ routes: m }`, `import { m } from "./m.ts";\n`))).toBe(
      `server/index.ts: ${diagnostic("HAMUR_E1164", `defineServer has no "routes"; it takes plugins, middleware, handlerMiddleware, exports, fetch, error, render`)}`,
    )
    expect(
      await refusal({
        "server/index.ts": `import "./a.ts";\nimport "./b.ts";\nexport {};\n`,
        "server/a.ts": "",
        "server/b.ts": "",
      }),
    ).toStartWith("server/index.ts:1: HAMUR_E1157 this file is split")
  },
  LOAD_TIMEOUT,
)

test("the run-time checks of defineServer", async () => {
  const { defineServer } = await import("../runtime/server-root.ts")
  const { defineMiddleware } = await import("../app/server-function.ts")
  const fine = () => {}
  expect(() => defineServer({ plugins: [fine, {} as never] })).toThrow(
    diagnostic("HAMUR_E2112", "plugins[1] of server/index.ts must be a function from definePlugin (got object)"),
  )
  expect(() => defineServer({ fetch: {} as never })).toThrow(
    diagnostic(
      "HAMUR_E2114",
      "fetch of server/index.ts must be a function of (request, ctx) such as pipeline(…) (got object)",
    ),
  )
  expect(() => defineServer({ middleware: [defineMiddleware({ client: async () => {} })] })).toThrow(
    diagnostic(
      "HAMUR_E2113",
      "server/index.ts: middleware[0] has a client part, which a request list never runs; list it in handlerMiddleware",
    ),
  )
  expect(() =>
    defineServer(
      { middleware: [{ route: "/a", handler: defineMiddleware({ client: async () => {} }) }] },
      "base/server/index.ts",
    ),
  ).toThrow("base/server/index.ts: middleware[0] has a client part")
  const definition = { middleware: [defineMiddleware(fine)] }
  expect(defineServer(definition)).toBe(definition)
})

test(
  "a re-exported handler runs the re-exporter's list outside the owner's, and the stubs carry the client parts in that order",
  async () => {
    ;(globalThis as Record<string, unknown>).__order = []
    const order = () => (globalThis as unknown as { __order: string[] }).__order.splice(0)
    const files = {
      ...BASE,
      "server/index.ts": DOOR(
        `{ handlerMiddleware: [appGuard] }`,
        `import { appGuard } from "./guard.ts";\nexport { getPost } from "#server/base";\n`,
      ),
      "server/guard.ts": `${M}export const appGuard = defineMiddleware({ server({ next }) { globalThis.__order.push("appGuard"); return next(); }, client({ next }) { return next({ headers: { "x-app-guard-mark": "1" } }); } });\n`,
      "layers/base/server/index.ts": DOOR(
        `{ handlerMiddleware: [baseGuard] }`,
        `import { baseGuard } from "./guard.ts";\nexport { getPost, onlyPage } from "./posts.ts";\n`,
      ),
      "layers/base/server/guard.ts": `${M}export const baseGuard = defineMiddleware({ server({ next }) { globalThis.__order.push("baseGuard"); return next(); }, client({ next }) { return next({ headers: { "x-base-guard-mark": "1" } }); } });\n`,
      "layers/base/server/posts.ts": `${H}export const getPost = defineHandler({ method: "GET", handler: () => "post" });\nexport const onlyPage = defineHandler({ method: "GET", handler: () => "page" });\n`,
      "app/pages/p.ts": `import { getPost } from "#server";\nexport default () => String(getPost);\n`,
    }
    const { get, app } = await built(files, LAYERED)
    await get(`/_hamur/fn/${idOf("#server/base#getPost")}`)
    expect(order()).toEqual(["appGuard", "baseGuard"])
    await get(`/_hamur/fn/${idOf("#server/base#onlyPage")}`)
    expect(order()).toEqual(["baseGuard"])

    await buildClient(await createContext({ rootDir: app.root }))
    let text = ""
    for await (const file of new Bun.Glob("**/*.js").scan({ cwd: join(app.root, ".output/public") }))
      text += await Bun.file(join(app.root, ".output/public", file)).text()
    expect(text).toContain("x-app-guard-mark")
    expect(text).toContain("x-base-guard-mark")
    expect(text).not.toContain("__order")
  },
  LOAD_TIMEOUT,
)

test(
  "module plugins and middleware join the lists by module order, before the layers' and the app's; handlerMiddleware guards its door's handlers",
  async () => {
    ;(globalThis as Record<string, unknown>).__order = []
    const order = () => (globalThis as unknown as { __order: string[] }).__order.splice(0)
    const parts = (name: string) =>
      `${LOG}import { defineMiddleware, definePlugin } from "hamur/server";\nexport const plugin = definePlugin(() => { globalThis.__order.push("plugin:${name}"); });\nexport const step = defineMiddleware(({ next }) => { globalThis.__order.push("step:${name}"); return next(); });\nexport const guard = defineMiddleware(({ next }) => { globalThis.__order.push("guard:${name}"); return next(); });\n`
    const list = (extra = "") =>
      DOOR(
        `{ plugins: [plugin], middleware: [step], handlerMiddleware: [guard] }`,
        `import { plugin, step, guard } from "./parts.ts";\n${extra}`,
      )
    const module = (name: string) =>
      `import { addServer, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "${name}" }, setup() { addServer(import.meta.dir + "/server.ts"); } });\n`
    const { get } = await built(
      {
        ...BASE,
        "modules/one/module.ts": module("one"),
        "modules/one/server.ts": list(`export { ping } from "./q.ts";\n`),
        "modules/one/parts.ts": parts("one"),
        "modules/one/q.ts": `${H}export const ping = defineHandler({ method: "GET", handler: () => "ping" });\n`,
        "modules/two/module.ts": module("two"),
        "modules/two/server.ts": list(),
        "modules/two/parts.ts": parts("two"),
        "layers/base/server/index.ts": list(),
        "layers/base/server/parts.ts": parts("base"),
        "server/index.ts": list(`export { ping } from "#server/one";\n`),
        "server/parts.ts": parts("app"),
      },
      `import one from "./modules/one/module.ts";
import two from "./modules/two/module.ts";
import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base(), one(), two()] }));`,
    )
    await get("/")
    expect(order()).toEqual([
      "plugin:one",
      "plugin:two",
      "plugin:base",
      "plugin:app",
      "step:one",
      "step:two",
      "step:base",
      "step:app",
    ])
    await get(`/_hamur/fn/${idOf("#server/one#ping")}`)
    expect(order()).toEqual(["step:one", "step:two", "step:base", "step:app", "guard:app", "guard:one"])
  },
  LOAD_TIMEOUT,
)

test(
  "droppedByStatic reads the fields",
  async () => {
    const app = await appOf({
      "server/index.ts": DOOR(`{ middleware: [m, { route: "/a", handler: m }] }`, `import { m } from "./m.ts";\n`),
      "server/m.ts": `${M}export const m = defineMiddleware({});\n`,
    })
    const hamur = await createContext({ rootDir: app.root })
    expect(await droppedByStatic(hamur)).toEqual([
      "server middleware server/index.ts (middleware[0])",
      "server middleware server/index.ts (middleware[1])",
    ])
  },
  LOAD_TIMEOUT,
)

const ROUTES = (body: string) => ({ "server/index.ts": `export * from "./p.ts";\n`, "server/p.ts": H + body })
const def = (name: string, options: string) =>
  `export const ${name} = defineHandler({ ${options}, handler: () => "${name}" });\n`

test(
  "a literal route gives a record with fn, with no import, for every reader",
  async () => {
    const app = await appOf({
      "server/index.ts": `export { getPost, removePost } from "./p.ts";\n`,
      "server/p.ts": `throw new Error("imported");\n${H}${def("getPost", `method: "GET", route: "/v1/posts/:id", status: 201`)}${def("removePost", `method: "DELETE", route: "/v1/posts/:id"`)}`,
    })
    const hamur = await createContext({ rootDir: app.root })
    const file = join(app.root, "server/p.ts")
    expect(hamur.serverRoutes).toEqual([
      {
        name: "/v1/posts/:id",
        path: "/v1/posts/:id",
        method: "GET",
        file,
        fn: { id: idOf("#server#getPost"), name: "getPost", file, export: "getPost", raw: false, status: 201 },
      },
      {
        name: "/v1/posts/:id",
        path: "/v1/posts/:id",
        method: "DELETE",
        file,
        fn: { id: idOf("#server#removePost"), name: "removePost", file, export: "removePost", raw: false },
      },
    ])
    expect(await Bun.file(join(app.root, ".hamur/types/fetch-routes.d.ts")).text()).toContain(`["getPost"]`)
    expect(await hamur.vfs.source("#hamur/server-routes", "server")).toContain(`module["getPost"]`)
    expect(await hamur.vfs.source("#hamur/client-paths", "client")).toContain("/v1/posts/:id")
  },
  LOAD_TIMEOUT,
)

test(
  "each refusal of a route door definition fails with its text",
  async () => {
    const cases: Array<[string, string]> = [
      [`route: PATH`, "route must be a string literal"],
      [
        `method: "FETCH"`,
        `method must be "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "CONNECT", "TRACE", "QUERY" or "*"`,
      ],
      [`method: "DELETE"`, `method "DELETE" needs a route; without one a handler is called with GET or POST`],
      [`method: "*", route: "/x"`, `method "*" needs raw: true; a typed handler has one method`],
      [`method: "QUERY"`, `method "QUERY" needs a route; without one a handler is called with GET or POST`],
      [`events: s`, "events needs route"],
      [`route: "/x", events: s, output: s`, "events cannot be used with output: a route has one success body"],
      [`method: "TRACE"`, `method "TRACE" needs a route; without one a handler is called with GET or POST`],
      [`raw: true`, "raw needs a route"],
      [
        `method: "GET", route: "/x", raw: true, cache: { maxAge: 1 }`,
        "raw cannot be used with cache: a raw answer is not stored",
      ],
      [`route: "/x", raw: true, output: s`, "raw cannot be used with output: a raw answer is not read"],
      [`route: "/x", batch: true`, "route cannot be used with batch: a route answers one call"],
      [
        `route: "/hooks/**"`,
        `route "/hooks/**" has an unnamed catch-all; name it ("/hooks/**:rest") so input can hold it`,
      ],
      [`route: "v1/x"`, `route must start with "/" (got "v1/x")`],
      [`route: "/v1/*/x"`, `route "/v1/*/x" uses "*"; name the segment (":id") or end the route with "/**"`],
      [`status: 201`, "status needs route"],
      [`route: "/x", status: 404`, "status must be an integer from 200 to 299"],
    ]
    for (const [options, message] of cases)
      expect(await refusal(ROUTES(def("y", options)))).toBe(
        `server/p.ts: ${diagnostic("HAMUR_E1170", `export "y": ${message}`)}`,
      )
    expect(await refusal(ROUTES(def("y", `route: "/a/:id/:id"`)))).toStartWith(
      `server/p.ts: HAMUR_E1170 export "y": route: Invalid route pattern "/a/:id/:id"`,
    )
  },
  LOAD_TIMEOUT,
)

test(
  "a clash reports both sides; two methods on one path are one route with a 405",
  async () => {
    expect(
      await refusal(ROUTES(def("a", `method: "GET", route: "/v1/x"`) + def("b", `method: "GET", route: "/v1/x"`))),
    ).toBe(
      diagnostic(
        "HAMUR_E1125",
        `Server route "/v1/x" (server/p.ts#b, door server/index.ts) conflicts with "/v1/x" (server/p.ts#a, door server/index.ts): duplicate GET /v1/x`,
      ),
    )
    expect(
      await refusal(
        ROUTES(def("a", `method: "GET", route: "/v1/:id"`) + def("b", `method: "GET", route: "/v1/:slug"`)),
      ),
    ).toBe(
      diagnostic(
        "HAMUR_E1124",
        `Server route "/v1/:slug" (server/p.ts#b, door server/index.ts) conflicts with "/v1/:id" (server/p.ts#a, door server/index.ts): they match the same URLs with different param names`,
      ),
    )
    const { get } = await built(
      ROUTES(def("a", `method: "GET", route: "/v1/x"`) + def("b", `method: "DELETE", route: "/v1/x"`)),
    )
    const answer = await get("/v1/x", { method: "PUT" })
    expect(answer.status).toBe(405)
    expect(answer.headers.get("allow")).toBe("DELETE, GET, HEAD")
  },
  LOAD_TIMEOUT,
)

test(
  "a layer and the app on the same route and method fail the build naming both doors and the route",
  async () => {
    const app = await appOf(
      {
        ...BASE,
        "layers/base/server/index.ts": `export * from "./ping.ts";\n`,
        "layers/base/server/ping.ts": H + def("basePing", `method: "GET", route: "/ping"`),
        ...ROUTES(def("appPing", `method: "GET", route: "/ping"`)),
      },
      LAYERED,
    )
    const message = await createContext({ rootDir: app.root }).then(
      () => "",
      (error: Error) => error.message,
    )
    expect(message).toBe(
      diagnostic(
        "HAMUR_E1125",
        `Server route "/ping" (layers/base/server/ping.ts#basePing, door layers/base/server/index.ts) conflicts with "/ping" (server/p.ts#appPing, door server/index.ts): duplicate GET /ping`,
      ),
    )
  },
  LOAD_TIMEOUT,
)

test("the run-time checks of a definition", async () => {
  const { defineHandler } = await import("../runtime/function.ts")
  const handler = () => 1
  expect(() => defineHandler({ status: 201, handler })).toThrow(diagnostic("HAMUR_E2093", "status needs route"))
  expect(() => defineHandler({ meta: { description: "an MCP tool's description" }, handler })).not.toThrow()
  expect(() => defineHandler({ route: "/x", status: 500, handler })).toThrow(
    diagnostic("HAMUR_E2095", "status must be an integer from 200 to 299"),
  )
  expect(() => defineHandler({ route: "/x", batch: true, handler } as never)).toThrow(
    diagnostic("HAMUR_E2092", "route cannot be used with batch: a route answers one call"),
  )
  expect(defineHandler({ method: "DELETE", route: "/x", handler }).method).toBe("POST")
})

const jsonInit = (method: string, body: unknown, headers: Record<string, string> = {}) => ({
  method,
  headers: { "content-type": "application/json", ...headers },
  body: typeof body === "string" ? body : JSON.stringify(body),
})
const ROUTED = (handlers: string, door = `export * from "./p.ts";\n`, extra: Record<string, string> = {}) => ({
  "server/index.ts": door,
  "server/p.ts": H + handlers,
  ...extra,
})

test(
  "a QUERY route reads its body, answers only QUERY, and names the type a 415 wants",
  async () => {
    const { get } = await built(
      ROUTED(`
export const find = defineHandler({ method: "QUERY", route: "/v1/find/:kind", handler: (input, { event }) => ({ method: event.method, input }) });
`),
    )
    const answer = await get("/v1/find/a?page=2", jsonInit("QUERY", { term: "ada" }))
    expect(await answer.json()).toEqual({ method: "QUERY", input: { kind: "a", page: "2", term: "ada" } })
    const clash = await get("/v1/find/a", jsonInit("QUERY", { kind: "b" }))
    expect((await clash.json()).message).toBe(`Input "kind" differs between path and body`)
    const wrong = await get("/v1/find/a", { method: "QUERY", headers: { "content-type": "text/plain" }, body: "x" })
    expect(wrong.status).toBe(415)
    expect(wrong.headers.get("accept-query")).toBe("application/json")
    expect((await get("/v1/find/a", jsonInit("POST", {}))).status).toBe(405)
  },
  LOAD_TIMEOUT,
)

test(
  "HEAD and OPTIONS routes answer their method from path and query; every method gives its record",
  async () => {
    const body = (method: string, name: string) =>
      `export const ${name} = defineHandler({ method: "${method}", route: "/v1/m/:id", handler: (input, { event }) => { event.response.headers.set("x-input", JSON.stringify(input)); return { method: event.method }; } });\n`
    const files = ROUTED(
      body("HEAD", "head") + body("OPTIONS", "options") + body("CONNECT", "connect") + body("TRACE", "trace"),
    )
    const app = await appOf(files)
    expect((await createContext({ rootDir: app.root })).serverRoutes.map((route) => route.method)).toEqual([
      "HEAD",
      "OPTIONS",
      "CONNECT",
      "TRACE",
    ])
    const { get } = await built(files)
    const head = await get("/v1/m/1?q=a", { method: "HEAD" })
    expect([head.status, head.headers.get("x-input"), await head.text()]).toEqual([200, `{"id":"1","q":"a"}`, ""])
    const options = await get("/v1/m/1", jsonInit("OPTIONS", { ignored: 1 }))
    expect(await options.json()).toEqual({ method: "OPTIONS" })
    expect(options.headers.get("x-input")).toBe(`{"id":"1"}`)
  },
  LOAD_TIMEOUT,
)

test(
  "a handlerMiddleware does what onRequest and onBeforeResponse did, the answer included",
  async () => {
    const { get } = await built(
      ROUTED(
        `export const read = defineHandler({ method: "GET", route: "/v1/a", handler: () => ({ ok: true }) });
export const hook = defineHandler({ method: "GET", route: "/v1/raw", raw: true, handler: () => "text" });
`,
        `import { defineServer } from "hamur/server";\nimport { wrap } from "./wrap.ts";\nexport * from "./p.ts";\nexport default defineServer({ handlerMiddleware: [wrap] });\n`,
        {
          "server/wrap.ts": `import { defineMiddleware } from "hamur/server";
export const wrap = defineMiddleware(async ({ event, next }) => {
  if (event.url.searchParams.has("stop")) return new Response("stopped", { status: 418 });
  const value = await next();
  event.response.headers.set("x-seen", JSON.stringify(value));
  if (event.url.searchParams.has("replace")) return new Response("replaced", { status: 201, headers: { "x-replaced": "1" } });
});\n`,
        },
      ),
    )
    const stopped = await get("/v1/a?stop")
    expect([stopped.status, await stopped.text()]).toEqual([418, "stopped"])
    const seen = await get("/v1/a")
    expect([seen.headers.get("x-seen"), await seen.json()]).toEqual([`{"ok":true}`, { ok: true }])
    const replaced = await get("/v1/a?replace")
    expect([
      replaced.status,
      replaced.headers.get("x-replaced"),
      replaced.headers.get("x-seen"),
      await replaced.text(),
    ]).toEqual([201, "1", `{"ok":true}`, "replaced"])
    const raw = await get("/v1/raw?replace")
    expect([raw.status, await raw.text()]).toEqual([201, "replaced"])
  },
  LOAD_TIMEOUT,
)

test(
  "a cached route keys on getKey over the sent input, and the merge stays the input",
  async () => {
    const { get } = await built(
      ROUTED(`
let runs = 0;
export const read = defineHandler({ method: "GET", route: "/v1/c/:id", cache: { maxAge: 60, getKey: (input) => input.id }, handler: (input) => ({ run: ++runs, input }) });
`),
    )
    const first = await (await get("/v1/c/1?page=1")).json()
    expect(first).toEqual({ run: 1, input: { id: "1", page: "1" } })
    expect(await (await get("/v1/c/1?page=2")).json()).toEqual(first)
    expect((await (await get("/v1/c/2")).json()).run).toBe(2)
  },
  LOAD_TIMEOUT,
)

test(
  "a route's refused input names the source of each issue",
  async () => {
    const schema = `const needs = (...keys) => ({ "~standard": { version: 1, vendor: "t", validate: (value) => {
  const missing = keys.filter((key) => !(key.startsWith("!") ? false : key in value) || value[key] === "bad");
  const issues = [...keys.filter((key) => key.startsWith("!")).map(() => ({ message: "whole" })), ...missing.filter((key) => !key.startsWith("!")).map((key) => ({ message: key, path: [{ key }] }))];
  return issues.length ? { issues } : { value };
} } });\n`
    const { get } = await built(
      ROUTED(`${schema}
export const read = defineHandler({ method: "GET", route: "/v1/read/:id/:tab?", input: needs("id", "tab", "q", "gone"), handler: (input) => input });
export const save = defineHandler({ method: "PUT", route: "/v1/save/:id", input: needs("id", "q", "b", "gone"), handler: (input) => input });
export const whole = defineHandler({ route: "/v1/whole", input: needs("!root"), handler: (input) => input });
export const hook = defineHandler({ method: "POST", route: "/v1/hook", raw: true, input: needs("gone"), handler: () => 1 });
`),
    )
    const issues = async (response: Response | Promise<Response>) => {
      const answer = await response
      expect(answer.status).toBe(400)
      return (await answer.json()).data.issues.map((issue: { in: string; path: string[] }) => [issue.path[0], issue.in])
    }
    expect(await issues(get("/v1/read/bad?q=bad"))).toEqual([
      ["id", "params"],
      ["tab", "params"],
      ["q", "query"],
      ["gone", "query"],
    ])
    expect(await issues(get("/v1/save/bad?q=bad", jsonInit("PUT", { b: "bad" })))).toEqual([
      ["id", "params"],
      ["q", "query"],
      ["b", "body"],
      ["gone", "body"],
    ])
    expect((await (await get("/v1/whole", jsonInit("POST", {}))).json()).data.issues).toEqual([
      { in: "body", path: [], message: "whole" },
    ])
    expect(await issues(get("/v1/hook", jsonInit("POST", {})))).toEqual([["gone", "query"]])
  },
  LOAD_TIMEOUT,
)

test(
  "path, query and body merge; a clash, a bad body and a wrong type are refused",
  async () => {
    const { get } = await built(
      ROUTED(`
export const echo = defineHandler({ method: "GET", route: "/v1/posts/:id", handler: (input) => input });
export const save = defineHandler({ method: "PUT", route: "/v1/posts/:id", handler: (input) => ({ input, proto: Object.keys(input) }) });
export const bulk = defineHandler({ route: "/v1/bulk", handler: (input) => ({ input }) });
`),
    )
    expect(await (await get("/v1/posts/12?x=1&t=a&t=b")).json()).toEqual({ id: "12", x: "1", t: ["a", "b"] })
    expect(await (await get("/v1/posts/12?id=12")).json()).toEqual({ id: "12" })
    const clash = await get("/v1/posts/12?id=13")
    expect(clash.status).toBe(400)
    expect((await clash.json()).message).toBe(`Input "id" differs between path and query`)
    const body = await get("/v1/posts/12", jsonInit("PUT", { id: 13 }))
    expect((await body.json()).message).toBe(`Input "id" differs between path and body`)
    expect((await (await get("/v1/posts/12", jsonInit("PUT", { id: 12 }))).json()).input).toEqual({ id: "12" })
    expect((await (await get("/v1/posts/1", jsonInit("PUT", `{"__proto__":{"a":1}}`))).json()).proto).toEqual([
      "id",
      "__proto__",
    ])
    const array = await get("/v1/posts/12", jsonInit("PUT", [1]))
    expect(array.status).toBe(400)
    expect((await array.json()).message).toBe(
      "The body must be a JSON object: this route also takes input from its path or query",
    )
    expect((await (await get("/v1/bulk", jsonInit("POST", [1, 2]))).json()).input).toEqual([1, 2])
    const plain = await get("/v1/bulk", { method: "POST", headers: { "content-type": "text/plain" }, body: "x" })
    expect(plain.status).toBe(415)
    expect(plain.headers.get("accept-post")).toBe("application/json")
    expect((await (await get("/v1/bulk", { method: "POST" })).json()).input).toEqual({})
    const bad = await get("/v1/bulk", jsonInit("POST", "{"))
    expect(bad.status).toBe(400)
    expect((await bad.json()).message).toBe("Invalid JSON body")
  },
  LOAD_TIMEOUT,
)

test(
  "the answer goes through the JSON check",
  async () => {
    const cases = `
class Row {}
const self = {}; self.self = self;
const values = { map: new Map(), set: new Set(), big: 1n, nan: NaN, row: new Row(), re: /x/, err: new Error("e"), bytes: new Uint8Array(1), cycle: self };
export const value = defineHandler({ method: "GET", route: "/v/:name", handler: ({ name }) => ({ tags: values[name] }) });
export const date = defineHandler({ method: "GET", route: "/date", handler: () => ({ at: new Date(0), url: new URL("http://a.b/") }) });
export const file = defineHandler({ method: "GET", route: "/file", handler: () => new File(["bytes"], "a.txt", { type: "text/plain" }) });
export const res = defineHandler({ method: "GET", route: "/res", handler: () => new Response("own", { status: 202 }) });
export const text = defineHandler({ method: "GET", route: "/text", handler: () => "a string" });
export const none = defineHandler({ method: "GET", route: "/none", handler: () => null });
export const nothing = defineHandler({ method: "GET", route: "/nothing", status: 201, handler: () => undefined });
export const made = defineHandler({ route: "/made", status: 201, handler: () => ({ ok: 1 }) });
`
    const { get } = await built(ROUTED(cases))
    for (const name of ["map", "set", "big", "nan", "row", "re", "err", "bytes", "cycle"]) {
      const answer = await get(`/v/${name}`)
      expect(answer.status, name).toBe(500)
      expect((await answer.json()).message, name).toBe("Internal Server Error")
    }
    const dated = await get("/date")
    expect(await dated.json()).toEqual({ at: "1970-01-01T00:00:00.000Z", url: "http://a.b/" })
    expect(dated.headers.get("x-hamur-fn")).toBeNull()
    expect(dated.headers.get("content-type")).toBe("application/json; charset=utf-8")
    const file = await get("/file")
    expect(await file.text()).toBe("bytes")
    expect(file.headers.get("x-hamur-fn")).toBeNull()
    const own = await get("/res")
    expect([own.status, await own.text()]).toEqual([202, "own"])
    expect(await (await get("/text")).text()).toBe(`"a string"`)
    for (const path of ["/none", "/nothing"]) {
      const empty = await get(path)
      expect([empty.status, empty.headers.get("content-type")]).toEqual([204, null])
    }
    expect((await get("/made", { method: "POST" })).status).toBe(201)
  },
  LOAD_TIMEOUT,
)

test(
  "shared middleware, origin, call context, function:error and a cached route",
  async () => {
    ;(globalThis as Record<string, unknown>).__hook = []
    ;(globalThis as Record<string, unknown>).__runs = 0
    const { get } = await built(
      ROUTED(
        `
import { getCallContext, createError } from "hamur/server";

export const who = defineHandler({ method: "GET", route: "/who", handler: (_, { event, context, clientContext }) => ({ context, clientContext, call: getCallContext(event) }) });
export const form = defineHandler({ route: "/form", handler: () => "ran" });
export const fail = defineHandler({ method: "GET", route: "/fail", handler: () => { throw new Error("secret"); } });
export const cached = defineHandler({ method: "GET", route: "/cached", status: 203, cache: { maxAge: 60 }, handler: () => ({ runs: ++globalThis.__runs }) });
`,
        DOOR(
          `{ plugins: [hookFn], handlerMiddleware: [gate] }`,
          `import { hookFn, gate } from "./http.ts";\nexport * from "./p.ts";\n`,
        ),
        {
          "server/http.ts": `import { definePlugin } from "hamur/server";\nimport { defineMiddleware, createError } from "hamur/app";\nexport const hookFn = definePlugin(({ hooks }) => { hooks.hook("function:error", (_, { name }) => void globalThis.__hook.push(name)); });\nexport const gate = defineMiddleware({ server({ event, next }) { if (event.request.headers.get("x-deny")) throw createError({ status: 401 }); return next({ context: { user: 1 } }); } });\n`,
        },
      ),
    )
    expect((await get("/who", { headers: { "x-deny": "1" } })).status).toBe(401)
    expect(await (await get("/who")).json()).toEqual({
      context: { user: 1 },
      clientContext: {},
      call: { name: "who", calledFrom: "route" },
    })
    const cross = { origin: "https://evil.example", "sec-fetch-site": "cross-site" }
    for (const init of [
      { method: "POST", headers: { ...cross, "content-type": "application/x-www-form-urlencoded" }, body: "a=1" },
      { method: "POST", headers: { ...cross, "content-type": "text/plain" }, body: "x" },
      { method: "POST", headers: cross },
    ])
      expect((await get("/form", init)).status).toBe(403)
    expect((await get("/form", jsonInit("POST", {}, cross))).status).toBe(200)
    expect(
      (
        await get("/form", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded", "sec-fetch-site": "same-origin" },
          body: "a=1",
        })
      ).status,
    ).toBe(415)
    const failed = await get("/fail")
    expect([failed.status, (await failed.json()).message]).toEqual([500, "Internal Server Error"])
    expect((globalThis as unknown as { __hook: string[] }).__hook.at(-1)).toBe("fail")
    const first = await get("/cached")
    const second = await get("/cached")
    expect([first.status, second.status]).toEqual([203, 203])
    expect(await second.json()).toEqual({ runs: 1 })
    expect(second.headers.get("x-hamur-fn")).toBeNull()
  },
  LOAD_TIMEOUT,
)

test(
  "raw leaves the body on the request, takes path and query, answers through toResponse, on any method",
  async () => {
    const secret = "key"
    const { get } = await built(
      ROUTED(`
export const hook = defineHandler({ route: "/hook/:id", raw: true, async handler({ id, q }, { event }) {
  const bytes = new Uint8Array(await event.request.arrayBuffer());
  const hmac = new Bun.CryptoHasher("sha256", ${JSON.stringify(secret)}).update(bytes).digest("hex");
  return Response.json({ id, q, hmac });
} });
export const page = defineHandler({ method: "GET", route: "/page", raw: true, handler: () => "<b>x</b>" });
export const feed = defineHandler({ method: "GET", route: "/feed.xml", raw: true, handler: () => new Response("<rss/>", { headers: { "content-type": "application/rss+xml" } }) });
export const map = defineHandler({ method: "GET", route: "/sitemap-:id.xml", raw: true, handler: ({ id }) => new Response("<m>" + id + "</m>", { headers: { "content-type": "application/xml" } }) });
export const any = defineHandler({ method: "*", route: "/any", raw: true, handler: (_, { event }) => ({ method: event.request.method }) });
`),
    )
    const bytes = new Uint8Array([0, 255, 128, 1])
    const hook = await get("/hook/7?q=1", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: bytes,
    })
    expect(await hook.json()).toEqual({
      id: "7",
      q: "1",
      hmac: createHmac("sha256", secret).update(bytes).digest("hex"),
    })
    expect((await get("/page")).headers.get("content-type")).toBe("text/html; charset=utf-8")
    expect((await get("/feed.xml")).headers.get("content-type")).toBe("application/rss+xml")
    const mapped = await get("/sitemap-3.xml")
    expect([mapped.headers.get("content-type"), await mapped.text()]).toEqual(["application/xml", "<m>3</m>"])
    for (const method of ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"])
      expect(await (await get("/any", { method, headers: { "sec-fetch-site": "same-origin" } })).json()).toEqual({
        method,
      })
    expect((await get(`/_hamur/fn/${idOf("#server#hook")}`, { method: "POST" })).status).toBe(404)
  },
  LOAD_TIMEOUT,
)

test(
  "a client import of a raw handler fails with its message",
  async () => {
    const app = await appOf({
      ...ROUTED(
        `export const stripeHook = defineHandler({ route: "/hooks/stripe", raw: true, handler: () => null });\n`,
      ),
      "app/pages/x.ts": `import { stripeHook } from "#server";\nexport default () => String(stripeHook);\n`,
    })
    const message = await createContext({ rootDir: app.root })
      .then(buildClient)
      .then(
        () => "",
        (error: Error) => error.message,
      )
    expect(message).toContain(
      `app/pages/x.ts imports stripeHook from "#server", but it is raw: it answers a URL, not a call`,
    )
  },
  LOAD_TIMEOUT,
)

test(
  "without server/index.ts pages render, public/ serves, /_hamur/fn answers 404, no plugin or middleware runs, and server/api/x.ts is not read",
  async () => {
    const marker = join(Bun.env.TMPDIR ?? "/tmp", `hamur-c1091-${crypto.randomUUID()}`)
    const app = await appOf(
      {
        "public/robots.txt": "User-agent: *\n",
        "server/api/x.ts": `export default () => ({ stray: true });\n`,
        "server/plugins/p.ts": `import { writeFileSync } from "node:fs";\nexport default () => writeFileSync(${JSON.stringify(marker)}, "ran");\n`,
        "server/middleware/m.ts": `export default (event) => { event.response.headers.set("x-stray", "1"); };\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "bun")
    try {
      const html = { accept: "text/html" }
      const home = await fetch(`${served.origin}/`, { headers: html })
      expect([home.status, await home.text(), home.headers.get("x-stray")]).toEqual([
        200,
        expect.stringContaining("home"),
        null,
      ])
      expect(await (await fetch(`${served.origin}/robots.txt`)).text()).toBe("User-agent: *\n")
      expect(
        (
          await fetch(`${served.origin}/_hamur/fn/x`, {
            method: "POST",
            headers: { "content-type": "application/json" },
          })
        ).status,
      ).toBe(404)
      const page = await fetch(`${served.origin}/api/x`, { headers: html })
      expect([page.status, page.headers.get("content-type")]).toEqual([404, "text/html; charset=utf-8"])
      expect(await page.text()).not.toContain("stray")
      const json = await fetch(`${served.origin}/api/x`, { headers: { accept: "application/json" } })
      expect([json.status, await json.json()]).toEqual([404, { status: 404, message: "Not Found" }])
      expect(await Bun.file(marker).exists()).toBe(false)
    } finally {
      await served.stop()
    }
  },
  LOAD_TIMEOUT,
)
