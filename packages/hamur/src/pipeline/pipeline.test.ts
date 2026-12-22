import { expect, test } from "bun:test"
import type { RouteRule } from "../config/types.ts"
import type { LazyRoute } from "../app/routes.ts"
import { defineMiddleware } from "../app/server-function.ts"
import { eventHandler } from "../server/handler.ts"
import type { LazyServerRoute } from "../server/routes.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { ROUTE_RULES_WARNING } from "../../../../tests/utils/pipeline.ts"
import {
  defaultPipeline,
  middleware,
  notFound,
  pages,
  pipeline,
  routeRules,
  serverRoutes,
  staticFiles,
  type Stage,
} from "./index.ts"
import type { PipelineFetch } from "./stages.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const ROUTES = rawRoutes([
  { name: "x", path: "/api/x", handler: async () => ({ default: eventHandler(() => ({ x: 1 })) }) },
])
const health: Stage = async (request, _ctx, next) =>
  new URL(request.url).pathname === "/health" ? new Response("ok") : next()

function setup(
  fetch: PipelineFetch | undefined,
  options: {
    routeRules?: Record<string, RouteRule>
    withMiddleware?: boolean
    files?: boolean
    serverRoutes?: LazyServerRoute[]
    webManifest?: boolean
  } = {},
) {
  const lines: string[] = []
  const handler = createAppHandler({
    routes: [page("index", "/"), page("about", "/about")],
    adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
    rootId: "r",
    errorPage: "E",
    serverRoutes: options.serverRoutes ?? ROUTES,
    ...(options.webManifest ? { webManifest: { name: "App" } } : {}),
    serverRoot: [
      {
        door: "server/index.ts",
        server: {
          ...(options.withMiddleware ? { middleware: [defineMiddleware(() => {})] } : {}),
          ...(fetch ? { fetch } : {}),
        },
      },
    ],
    ...(options.routeRules ? { routeRules: options.routeRules } : {}),
    ...(options.files ? { files: { read: async () => undefined } } : {}),
    writeLine: (_level, line) => void lines.push(line),
  })
  const get = (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
  const warned = (text: string) => lines.filter((line) => line.includes(text)).length
  return { handler, get, lines, warned }
}

const html = { headers: { accept: "text/html" } }
const json = { headers: { accept: "application/json" } }

test("a fetch written by hand answers /health itself and gives the rest to defaultPipeline", async () => {
  const { get, handler, lines } = setup((request, ctx) =>
    new URL(request.url).pathname === "/health" ? new Response("ok") : defaultPipeline(request, ctx),
  )
  await handler.ready()
  expect(await (await get("/health")).text()).toBe("ok")
  expect(await (await get("/about", html)).text()).toContain("<p>about</p>")
  expect(await (await get("/api/x", json)).json()).toEqual({ x: 1 })
  expect((await get("/missing", json)).status).toBe(404)
  expect(lines.filter((line) => line.includes("defineServer fetch"))).toEqual([])
})

test("a pipeline with a stage of its own serves /health and delegates the rest", async () => {
  const { get } = setup(
    pipeline(health, staticFiles(), routeRules(), middleware(), serverRoutes(), pages(), notFound()),
  )
  expect(await (await get("/health")).text()).toBe("ok")
  expect(await (await get("/", html)).text()).toContain("<p>index</p>")
  expect(await (await get("/api/x", json)).json()).toEqual({ x: 1 })
})

test("without routeRules() the rules are ignored and the warning is logged once, at start", async () => {
  const rules = { "/about": { headers: { "x-rule": "1" } }, "/old": { redirect: "/about" } }
  const { get, handler, warned } = setup(pipeline(staticFiles(), serverRoutes(), pages(), notFound()), {
    routeRules: rules,
  })
  await handler.ready()
  expect(warned(ROUTE_RULES_WARNING)).toBe(1)
  const about = await get("/about", html)
  expect(about.status).toBe(200)
  expect(about.headers.get("x-rule")).toBeNull()
  expect((await get("/old", { ...html, redirect: "manual" })).status).toBe(404)
  await get("/about", html)
  await handler.ready()
  expect(warned(ROUTE_RULES_WARNING)).toBe(1)

  const kept = setup(undefined, { routeRules: rules })
  await kept.handler.ready()
  expect((await kept.get("/about", html)).headers.get("x-rule")).toBe("1")
  expect((await kept.get("/old", { ...html, redirect: "manual" })).headers.get("location")).toBe("/about")
  expect(kept.warned("defineServer fetch")).toBe(0)
})

test("each configured feature whose stage the pipeline lacks warns once with its own line", async () => {
  const { handler, get, lines } = setup(pipeline(notFound()), {
    routeRules: { "/about": { headers: { "x-rule": "1" } } },
    withMiddleware: true,
    files: true,
  })
  await handler.ready()
  await get("/", html)
  expect(
    lines
      .filter((line) => line.includes("defineServer fetch"))
      .map((line) => /defineServer fetch[^"\n]*ignored/.exec(line)?.[0]),
  ).toEqual([
    "defineServer fetch never calls staticFiles(); public files are ignored",
    ROUTE_RULES_WARNING,
    "defineServer fetch never calls middleware(); defineServer middleware is ignored",
    "defineServer fetch never calls serverRoutes(); handlers, the /_hamur/ endpoints and the web manifest are ignored",
    "defineServer fetch never calls pages(); pages are ignored",
  ])
})

test("without pages() a page path is not found, and without serverRoutes() a handler route is not served", async () => {
  const { get } = setup(pipeline(serverRoutes(), notFound()))
  expect((await get("/about", json)).status).toBe(404)
  expect((await get("/about", html)).status).toBe(404)
  const routesOnly = setup(pipeline(pages(), notFound()))
  expect((await routesOnly.get("/api/x", json)).status).toBe(404)
  expect(await (await routesOnly.get("/about", html)).text()).toContain("<p>about</p>")
})

test("the origin check runs in a pipeline without routeRules()", async () => {
  const { get } = setup(pipeline(serverRoutes(), notFound()))
  const answer = await get("/api/x", {
    method: "POST",
    headers: {
      origin: "https://evil.example",
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    },
    body: "a=1",
  })
  expect(answer.status).toBe(403)
})

test("a stage of its own wraps the stages after it and sees their answer", async () => {
  const stamp: Stage = async (_request, _ctx, next) => {
    const answer = await next()
    const headers = new Headers(answer.headers)
    headers.set("x-stage", String(answer.status))
    return new Response(answer.body, { status: answer.status, headers })
  }
  const { get } = setup(pipeline(stamp, staticFiles(), routeRules(), middleware(), serverRoutes(), pages(), notFound()))
  expect((await get("/about", html)).headers.get("x-stage")).toBe("200")
  expect((await get("/missing", json)).status).toBe(404)
})

test("pipeline() refuses what is not a stage, and a stage needs the ctx the server passed", () => {
  expect(() => pipeline(staticFiles(), "pages" as never)).toThrow(
    "HAMUR_E2171 pipeline() argument 1 must be a stage, a function of (request, ctx, next) (got string)",
  )
  expect(() =>
    staticFiles()(new Request("http://x/"), { event: {} as never, waitUntil: () => {} }, async () => new Response()),
  ).toThrow(
    "HAMUR_E2170 staticFiles() of hamur/pipeline runs only in the fetch of defineServer, with the ctx the server passed it",
  )
})

const FORM_POST = {
  method: "POST",
  headers: {
    origin: "https://evil.example",
    "content-type": "application/x-www-form-urlencoded",
    accept: "application/json",
  },
  body: "a=1",
}
const ADMIN_RULES = { "/admin/**": { basicAuth: { username: "u", password: "p" } } }
const admin: Stage = async (request, _ctx, next) =>
  new URL(request.url).pathname === "/admin/x" ? new Response("mine") : next()

test("basic auth of a path applies when the app's fetch or a stage of its own answers it", async () => {
  const byHand = setup(
    (request, ctx) =>
      new URL(request.url).pathname === "/admin/x" ? new Response("mine") : defaultPipeline(request, ctx),
    { routeRules: ADMIN_RULES },
  )
  expect((await byHand.get("/admin/x")).status).toBe(401)
  const allowed = await byHand.get("/admin/x", { headers: { authorization: `Basic ${btoa("u:p")}` } })
  expect(await allowed.text()).toBe("mine")
  const staged = setup(pipeline(admin, staticFiles(), routeRules(), pages(), notFound()), { routeRules: ADMIN_RULES })
  expect((await staged.get("/admin/x")).status).toBe(401)
  expect((await setup(undefined, { routeRules: ADMIN_RULES }).get("/admin/x", html)).status).toBe(401)
})

test("a cross-origin form POST to a stage of its own is refused as the default chain refuses one to a handler", async () => {
  expect((await setup(undefined).get("/api/x", FORM_POST)).status).toBe(403)
  const form: Stage = async (request, _ctx, next) => (request.method === "POST" ? new Response("taken") : next())
  for (const fetch of [
    pipeline(form, staticFiles(), routeRules(), pages(), notFound()),
    pipeline(staticFiles(), form, pages()),
    ((request: Request) => new Response(request.method)) satisfies PipelineFetch,
  ]) {
    expect((await setup(fetch).get("/about", FORM_POST)).status).toBe(403)
  }
  expect(
    await (
      await setup(pipeline(form, pages())).get("/about", {
        method: "POST",
        body: "a=1",
        headers: { "content-type": "application/x-www-form-urlencoded" },
      })
    ).text(),
  ).toBe("taken")
})

test("a fetch that answers something other than a Response fails the request with its code", async () => {
  const { get, lines } = setup((() => "text") as unknown as PipelineFetch)
  expect((await get("/", html)).status).toBe(500)
  expect(
    lines.some((line) =>
      line.includes(diagnostic("HAMUR_E2111", "defineServer fetch must answer a Response (got string)")),
    ),
  ).toBe(true)
})

test("a built-in stage entered twice in one pass is refused, and the handler runs once", async () => {
  let runs = 0
  const counted = rawRoutes([
    { name: "x", path: "/api/x", handler: async () => ({ default: eventHandler(() => (runs++, { x: 1 })) }) },
  ])
  const twice = setup((request, ctx) => defaultPipeline(request, ctx).then(() => defaultPipeline(request, ctx)), {
    serverRoutes: counted,
  })
  expect((await twice.get("/api/x", json)).status).toBe(500)
  expect(runs).toBe(1)
  expect(
    twice.lines.some((line) => line.includes(diagnostic("HAMUR_E2110", "staticFiles() ran twice for one request"))),
  ).toBe(true)
  const rules = setup(pipeline(routeRules(), routeRules(), serverRoutes(), notFound()), { serverRoutes: counted })
  expect((await rules.get("/api/x", json)).status).toBe(500)
  expect(runs).toBe(1)
  expect(
    rules.lines.some((line) => line.includes(diagnostic("HAMUR_E2110", "routeRules() ran twice for one request"))),
  ).toBe(true)
})

test("a stage of its own may run a built-in stage itself", async () => {
  const guarded: Stage = (request, ctx, next) =>
    new URL(request.url).pathname === "/about" ? next() : pages()(request, ctx, next)
  const { get } = setup(pipeline(guarded, serverRoutes()))
  expect(await (await get("/", html)).text()).toContain("<p>index</p>")
  expect((await get("/about", json)).status).toBe(404)
  expect(await (await get("/api/x", json)).json()).toEqual({ x: 1 })
})

test("a file looked up for its access rule is closed when a pipeline answers before staticFiles()", async () => {
  let cancelled = 0
  const body = () => new ReadableStream({ cancel: () => void cancelled++ })
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    assetsBinding: true,
    runtime: { name: "cloudflare", env: { ASSETS: { fetch: async () => new Response(body()) } } },
    serverRoutes: rawRoutes([
      { name: "x", path: "/x", handler: async () => ({ default: eventHandler(() => ({ x: 1 })) }) },
    ]),
    serverRoot: [{ door: "server/index.ts", server: { fetch: pipeline(serverRoutes(), staticFiles()) } }],
    routeRules: { "/x.html": { ipRestriction: { allow: ["203.0.113.7"] } } },
    writeLine: () => {},
  })
  const answer = await handler.fetch(new Request("http://localhost/x"), { address: "203.0.113.7" })
  expect(await answer.json()).toEqual({ x: 1 })
  expect(cancelled).toBe(1)
})

test("without serverRoutes() a configured web manifest warns too", async () => {
  const { handler, warned } = setup(pipeline(pages(), notFound()), { serverRoutes: [], webManifest: true })
  await handler.ready()
  expect(
    warned(
      "defineServer fetch never calls serverRoutes(); handlers, the /_hamur/ endpoints and the web manifest are ignored",
    ),
  ).toBe(1)
})
