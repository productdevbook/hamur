import { createError, notFound } from "../../packages/hamur/src/app/error.ts"
import { redirect, rewrite } from "../../packages/hamur/src/app/redirect.ts"
import type { LazyRoute } from "../../packages/hamur/src/app/routes.ts"
import { defineMiddleware } from "../../packages/hamur/src/app/server-function.ts"
import { resolveCsp } from "../../packages/hamur/src/config/defaults.ts"
import {
  defaultPipeline,
  middleware,
  notFound as notFoundStage,
  pages as pagesStage,
  pipeline,
  routeRules as routeRulesStage,
  serverRoutes as serverRoutesStage,
  staticFiles,
  type Stage,
} from "../../packages/hamur/src/pipeline/index.ts"
import { setEnvValues } from "../../packages/hamur/src/runtime/env.ts"
import { defineHandler } from "../../packages/hamur/src/runtime/function.ts"
import type { AppHandlerOptions } from "../../packages/hamur/src/runtime/handler.ts"
import type { ServerDefinition } from "../../packages/hamur/src/runtime/server-root.ts"
import { after, onDispose } from "../../packages/hamur/src/server/after.ts"
import { readBodyBytes } from "../../packages/hamur/src/server/body.ts"
import { noStore } from "../../packages/hamur/src/server/cache.ts"
import { setCookie } from "../../packages/hamur/src/server/cookie.ts"
import { signalOwner } from "../../packages/hamur/src/server/deadline.ts"
import { useDraftMode } from "../../packages/hamur/src/server/draft-mode.ts"
import type { HamurEvent } from "../../packages/hamur/src/server/event.ts"
import { eventHandler } from "../../packages/hamur/src/server/handler.ts"
import { down, up } from "../../packages/hamur/src/server/maintenance.ts"
import { createMcpMetadata } from "../../packages/hamur/src/server/mcp/metadata.ts"
import type { HamurServer } from "../../packages/hamur/src/server/plugin.ts"
import { useSession } from "../../packages/hamur/src/server/session.ts"
import { defineTask, runTask } from "../../packages/hamur/src/server/task.ts"
import { createClientReports } from "../../packages/hamur/src/server/telemetry/client-reports.ts"
import { createServerMetrics } from "../../packages/hamur/src/server/telemetry/metrics.ts"
import { getRequestId } from "../../packages/hamur/src/server/telemetry/request-id.ts"
import { setTenantResolver } from "../../packages/hamur/src/server/tenant-source.ts"
import { getRequestIP, getRequestURL, setResponseStatus } from "../../packages/hamur/src/server/utils.ts"
import { setReroute } from "../../packages/hamur/src/shared/reroute.ts"
import { siteBase } from "../../packages/hamur/src/shared/site.ts"
import { masked, type Ask, type MatrixApp, type Note } from "./request-matrix.ts"
import { rawRoutes, socket } from "./route.ts"
import { fromParam } from "./server-reads.ts"

type Options = Partial<AppHandlerOptions>

const HTML = { accept: "text/html" }
const JSON_TYPE = { "content-type": "application/json" }
const TOKEN = "matrix-token-0123456789abcdef-xyz"
const PASSWORD = "matrix-password"
const APP = "https://app.example.com"
const basic = (credentials: string) => ({ authorization: `Basic ${btoa(credentials)}` })
const bearer = (token: string) => ({ authorization: `Bearer ${token}` })

const FILES: Record<string, string> = {
  "hello.txt": "hello",
  "guarded/file.txt": "a guarded file",
  "_hamur/app.js": "export {}",
}

export const PUBLIC_FILES = Object.keys(FILES)

function serverRoutes(note: Note): NonNullable<Options["serverRoutes"]> {
  const route = (name: string, method: string | undefined, path: string, answer: (event: HamurEvent) => unknown) => ({
    name,
    path,
    ...(method ? { method } : {}),
    handler: async () => ({ default: (event: HamurEvent) => (note(`handler ${name}`), answer(event)) }),
  })
  return rawRoutes([
    route("item", "GET", "/api/item", () => ({ item: 1 })),
    route("order", "POST", "/api/orders", async (event) => ({
      bytes: (await readBodyBytes(event))?.byteLength ?? 0,
    })),
    route("user", "GET", "/api/users/:id", (event) => ({ id: event.params?.id })),
    route("user-delete", "DELETE", "/api/users/:id", () => null),
    route("any", undefined, "/api/any", (event) => ({ method: event.request.method })),
    route("shared", "GET", "/shared", () => ({ from: "the handler" })),
    route("refused", "GET", "/api/refused", () => {
      throw createError({ status: 422, message: "Refused", data: { field: "name" } })
    }),
    route("broken", "GET", "/api/broken", () => {
      throw new Error("a detail no client may read")
    }),
    route("moved", "GET", "/api/moved", () => {
      throw redirect("/about")
    }),
    route("after", "GET", "/api/after", (event) => {
      after(event, () => note("after task"))
      event.waitUntil(Promise.resolve().then(() => note("waitUntil task")))
      return "sent"
    }),
    route("own", "GET", "/api/own", (event) => {
      setResponseStatus(event, 201)
      event.response.headers.set("x-own", "1")
      setCookie(event, "seen", "yes", { path: "/" })
      return { id: getRequestId(event) !== "" }
    }),
    route("stream", "GET", "/api/stream", () => {
      const encoder = new TextEncoder()
      return new Response(
        new ReadableStream({
          async start(controller) {
            controller.enqueue(encoder.encode("one "))
            await Promise.resolve()
            controller.enqueue(encoder.encode("two"))
            controller.close()
          },
        }),
      )
    }),
    route("slow", "GET", "/api/slow", () => Bun.sleep(400).then(() => "late")),
    route("guarded", "GET", "/guarded/api", () => ({ guarded: true })),
    route("session", "GET", "/api/session", async (event) => {
      const session = await useSession<{ visits?: number }>(event, {})
      await session.update({ visits: (session.data.visits ?? 0) + 1 })
      return { visits: session.data.visits }
    }),
    route("draft", "GET", "/api/draft", (event) => (useDraftMode(event).enable(), { on: true })),
  ] as Parameters<typeof rawRoutes>[0])
}

const pageOf =
  (note: Note) =>
  (name: string, path: string, read?: (params: Record<string, unknown>) => unknown): LazyRoute => {
    const params = [...path.matchAll(/:(\w+)/g)].map(([, param]) => [param!, fromParam(param!)])
    const fn = (input: Record<string, unknown> = {}) => (note(`read ${name}`), read!(input))
    return {
      name,
      path,
      children: [],
      component: async () => ({ default: name, ...(read ? { reads: { [name]: { fn } } } : {}) }) as never,
      ...(read ? { reads: { [name]: params.length ? { i: Object.fromEntries(params) } : {} } } : {}),
    }
  }

function pages(note: Note): LazyRoute[] {
  const page = pageOf(note)
  return [
    page("index", "/"),
    page("about", "/about"),
    page("shared", "/shared"),
    page("user", "/users/:id", ({ id }) => ({ id })),
    page("docs", "/docs/**:rest"),
    page("guarded", "/guarded"),
    page("lost", "/lost", () => notFound("No such thing")),
    page("broken", "/broken", () => {
      throw new Error("a detail no visitor may read")
    }),
    page("left", "/left", () => {
      throw redirect("/about", 301)
    }),
  ]
}

function serverFunctions(note: Note): NonNullable<Options["serverFunctions"]> {
  const list = defineHandler({ method: "GET", handler: () => (note("function list"), ["pen", "ink"]) })
  const add = defineHandler({ handler: (input: unknown) => (note("function add"), { added: input }) })
  const fail = defineHandler({
    handler: () => {
      note("function fail")
      throw new Error("a detail no caller may read")
    },
  })
  return new Map(
    Object.entries({ list, add, fail }).map(([id, fn]) => [
      id,
      { name: `items.${id}`, label: `items.ts#${id}`, method: fn.method, load: async () => fn as never },
    ]),
  )
}

const base = (note: Note): Options => ({
  adapter: {
    async render(ctx) {
      const entry = ctx.tree.components.at(-1)
      const name = ctx.route?.name ?? "no route"
      note(`render ${name}`)
      if (typeof entry?.component !== "function") return { body: `<p>${name}</p>` }
      return { body: String(await (entry.component as (props: object) => unknown)(entry.props ?? {})) }
    },
  },
  errorPage: "error",
  manifest: { entry: "/_hamur/app.js", css: [], routes: {} },
})
const api = (note: Note): Options => ({ ...base(note), serverRoutes: serverRoutes(note) })
const site = (note: Note): Options => ({
  ...api(note),
  routes: pages(note),
  serverFunctions: serverFunctions(note),
  serverComponents: new Map([["Card", async () => ({ default: () => "<p>card</p>" })]]),
  files: {
    assetsPath: "_hamur/",
    read: async (path) => {
      note(`file ${path}`)
      const text = Object.hasOwn(FILES, path) ? FILES[path]! : undefined
      return text === undefined ? undefined : { open: () => text, size: text.length, mtimeMs: 0 }
    },
  },
})

const METHODS = ["GET", "HEAD", "OPTIONS", "POST", "PUT", "DELETE", "PROPFIND"]

/** Every method on each path, from a client that names no type and from one that wants a page. */
const everyMethod = (paths: string[]): Ask[] =>
  paths.flatMap((path) =>
    METHODS.flatMap((method) => [
      { path, method },
      { path, method, headers: HTML },
    ]),
  )

const API_PATHS = [
  "/api/item",
  "/api/orders",
  "/api/users/7",
  "/api/any",
  "/api/refused",
  "/api/broken",
  "/api/moved",
  "/api/after",
  "/api/own",
  "/api/stream",
  "/api/nope",
  "/api/users/%E0%A4%A",
]
const PAGE_PATHS = ["/", "/about", "/users/7", "/docs/a/b", "/lost", "/broken", "/left", "/nope", "/users/%E0%A4%A"]
const OTHER_PATHS = [
  "/shared",
  "/hello.txt",
  "/_hamur/app.js",
  "/_hamur/nope.js",
  "/_hamur/fn/list",
  "/_hamur/fn/add",
  "/_hamur/fn/nope",
  "/_hamur/components/Card",
  "/_hamur/components/Nope",
]

const preflight = (path: string, origin = APP): Ask => ({
  path,
  method: "OPTIONS",
  headers: { origin, "access-control-request-method": "PUT", "access-control-request-headers": "x-own" },
})
const call = (id: string, input: unknown, headers: Record<string, string> = {}): Ask => ({
  path: `/_hamur/fn/${id}`,
  method: "POST",
  headers: { ...JSON_TYPE, ...headers },
  body: JSON.stringify(input),
})

/** One request of each kind of entry and of each refusal, for an app that is about one feature. */
const PROBES: Ask[] = [
  { path: "/api/item" },
  { path: "/api/item", method: "HEAD" },
  { path: "/api/item", method: "OPTIONS" },
  { path: "/api/item", method: "POST" },
  preflight("/api/item"),
  { path: "/api/orders", method: "POST", body: "pen" },
  { path: "/api/refused" },
  { path: "/api/own" },
  { path: "/api/after" },
  { path: "/about", headers: HTML },
  { path: "/about", method: "HEAD", headers: HTML },
  { path: "/about", method: "POST", headers: HTML },
  { path: "/shared" },
  { path: "/shared", headers: HTML },
  { path: "/lost", headers: HTML },
  { path: "/broken", headers: HTML },
  { path: "/hello.txt" },
  { path: "/_hamur/fn/list" },
  call("add", "pen"),
  { path: "/nope" },
  { path: "/nope", headers: HTML },
  { path: "/api/nope" },
  { path: "/api/users/%E0%A4%A" },
]

const feature = (
  name: string,
  change: (note: Note) => Options,
  asks: Ask[] = [],
  more: Pick<MatrixApp, "start" | "stop"> = {},
): MatrixApp => ({
  name,
  options: (note) => ({ ...site(note), ...change(note) }),
  asks: [...PROBES, ...asks],
  ...more,
})
const rules = (routeRules: unknown): Options => ({ routeRules: routeRules as Options["routeRules"] })
const server = (value: unknown): Options => ({ server: value as Options["server"] })
const root = (definition: ServerDefinition): Options => ({
  serverRoot: [{ door: "server/index.ts", server: definition }],
})

let upstream: ReturnType<typeof Bun.serve> | undefined

/** What a proxy sends its requests to; it notes each and answers with what it was asked. */
function startUpstream(note: Note): string {
  upstream = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const { pathname, search } = new URL(request.url)
      const sent = ["x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "cookie", "x-own"].flatMap((name) => {
        const value = request.headers.get(name)
        return value === null ? [] : [`${name}=${value}`]
      })
      const body = await request.text()
      note(["upstream", request.method, `${pathname}${search}`, ...sent, ...(body ? [`body=${body}`] : [])].join(" "))
      if (pathname.endsWith("/missing")) return new Response("not here", { status: 404 })
      return new Response(`upstream ${pathname}${search}`, { headers: { "x-upstream": "yes" } })
    },
  })
  return `http://127.0.0.1:${upstream.port}`
}
const stopUpstream = () => upstream?.stop(true)

const step = (note: Note, name: string) =>
  defineMiddleware(async ({ next }) => {
    note(`${name} before`)
    const answer = await next()
    note(`${name} after`)
    return answer
  })

const stage =
  (note: Note, name: string): Stage =>
  async (_request, _ctx, next) => {
    note(`${name} before`)
    const response = await next()
    note(`${name} after ${response.status}`)
    return response
  }

const secrets = {
  start: () => setEnvValues({ MATRIX_PASSWORD: PASSWORD, MATRIX_TOKEN: TOKEN }),
  stop: () => setEnvValues({}),
}
const basicAuth = { username: "admin", password: { "~env": "MATRIX_PASSWORD" } }

const FEATURES: MatrixApp[] = [
  feature("cors", () => rules({ "/api/**": { cors: { origin: [APP], credentials: true } } }), [
    preflight("/api/item", "https://other.example.com"),
    preflight("/api/nope"),
    { path: "/api/item", method: "OPTIONS", headers: { origin: APP } },
    { path: "/api/item", headers: { origin: APP } },
    { path: "/api/refused", headers: { origin: APP } },
    { path: "/api/nope", headers: { origin: APP } },
    { path: "/api/orders", method: "POST", headers: { origin: APP }, body: "pen" },
    { path: "/api/item", method: "DELETE", headers: { origin: APP } },
  ]),
  feature("cors-any", () => rules({ "/**": { cors: true } }), [
    preflight("/about"),
    preflight("/hello.txt"),
    { path: "/hello.txt", headers: { origin: APP } },
    { path: "/about", headers: { ...HTML, origin: APP } },
    { path: "/_hamur/fn/list", headers: { origin: APP } },
  ]),
  feature("rate-limit", () => rules({ "/api/item": { rateLimit: { limit: 2, window: 60 }, cors: true } }), [
    { path: "/api/item" },
    { path: "/api/item", headers: HTML },
    preflight("/api/item"),
    { path: "/api/item", at: 31 },
  ]),
  feature("body-limit", () => rules({ "/api/orders": { bodyLimit: 8 }, "/_hamur/fn/**": { bodyLimit: 8 } }), [
    { path: "/api/orders", method: "POST", body: "12345678" },
    { path: "/api/orders", method: "POST", body: "123456789" },
    { path: "/api/orders", method: "POST", headers: HTML, body: "123456789" },
    call("add", "a name past the limit"),
  ]),
  feature("timeout", () => rules({ "/api/**": { timeout: 0.05 } }), [
    { path: "/api/slow" },
    { path: "/api/slow", headers: HTML },
    { path: "/api/stream" },
  ]),
  feature(
    "redirect",
    () =>
      rules({
        "/old/**": { redirect: "/docs/**" },
        "/away": { redirect: { to: "https://example.com/x?a=1", status: 308 } },
        "/api/item": { redirect: "/api/any", cors: true },
        "/_hamur/fn/list": { redirect: "/about" },
        "/hello.txt": { redirect: "/about" },
      }),
    [
      { path: "/old/a/b?c=1" },
      { path: "/old/a/b?c=1", method: "POST" },
      { path: "/away?b=2", headers: HTML },
      { path: "/api/item", headers: { origin: APP } },
    ],
  ),
  feature(
    "redirects-file",
    () => ({
      ...rules({ "/listed": { redirect: "/api/item" } }),
      redirects: new Map([
        ["/listed", { to: "/about", status: 301 }],
        ["/about", { to: "/docs/a", status: 302 }],
      ]),
    }),
    [{ path: "/listed" }, { path: "/listed/" }, { path: "/listed?a=1", method: "POST" }],
  ),
  feature(
    "rewrite",
    (note) => ({
      ...root({ middleware: [defineMiddleware(({ next }) => next())] }),
      routes: [
        ...pages(note),
        {
          name: "door",
          path: "/door",
          children: [],
          component: async () => ({ default: "door", meta: { middleware: [() => rewrite("/api/item")] } }) as never,
        },
      ],
      ...rules({
        "/r/**": { rewrite: "/users/**", headers: { "x-from": "r" } },
        "/users/**": { headers: { "x-to": "users" } },
        "/to-api": { rewrite: "/api/users/9?a=1" },
        "/to-file": { rewrite: "/hello.txt" },
        "/to-nothing": { rewrite: "/nowhere" },
        "/loop-a": { rewrite: "/loop-b" },
        "/loop-b": { rewrite: "/loop-a" },
      }),
    }),
    [
      { path: "/r/7", headers: HTML },
      { path: "/r/7?b=2", method: "HEAD", headers: HTML },
      { path: "/to-api?b=2" },
      { path: "/to-api", method: "DELETE" },
      { path: "/to-api", method: "PUT" },
      { path: "/to-api", method: "OPTIONS" },
      { path: "/to-file" },
      { path: "/to-nothing" },
      { path: "/to-nothing", headers: HTML },
      { path: "/loop-a", headers: HTML },
      { path: "/r/%E0%A4%A" },
      { path: "/door", headers: HTML },
    ],
  ),
  feature(
    "reroute",
    () => {
      setReroute({ input: (url) => (url.pathname === "/hakkinda" ? "/about" : undefined) })
      return {}
    },
    [
      { path: "/hakkinda", headers: HTML },
      { path: "/hakkinda?a=1", method: "HEAD", headers: HTML },
    ],
    { stop: () => setReroute(undefined) },
  ),
  feature(
    "proxy",
    (note) => {
      const origin = startUpstream(note)
      return rules({
        "/proxied/**": { proxy: `${origin}/base/**`, cors: true, headers: { "x-rule": "1" } },
        "/api/any": { proxy: `${origin}/any` },
      })
    },
    [
      { path: "/proxied/a/b?c=1" },
      { path: "/proxied/a", method: "HEAD" },
      { path: "/proxied/a", method: "POST", body: "pen", headers: { cookie: "a=1", "x-own": "2" } },
      { path: "/proxied/a", method: "OPTIONS" },
      preflight("/proxied/a"),
      { path: "/proxied/missing", headers: HTML },
      { path: "/api/any" },
    ],
    { stop: stopUpstream },
  ),
  feature(
    "fallback-proxy",
    (note) => server({ fallbackProxy: startUpstream(note) }),
    [
      { path: "/legacy/a?b=1" },
      { path: "/legacy/a", method: "POST", body: "pen" },
      { path: "/legacy/missing", headers: HTML },
      { path: "/legacy/a", method: "OPTIONS" },
    ],
    { stop: stopUpstream },
  ),
  feature("headers", () =>
    rules({
      "/**": { headers: { "x-rule": "all", "x-frame-options": false } },
      "/about": { noindex: true, headers: { "x-rule": "about" } },
      "/api/own": { headers: { "x-own": "rule" } },
    }),
  ),
  feature(
    "conditions",
    () =>
      rules({
        "/about": [
          { when: { has: [{ type: "header", key: "x-beta", value: "on" }] }, rewrite: "/users/beta" },
          { when: { has: [{ type: "cookie", key: "old" }] }, redirect: "/docs/old" },
          { headers: { "x-rule": "else" } },
        ],
        "/api/item": [
          { when: { missing: [{ type: "query", key: "v" }] }, headers: { "x-version": "none" } },
          { headers: { "x-version": "given" } },
        ],
        "POST /api/orders": { headers: { "x-method": "post" } },
      }),
    [
      { path: "/about", headers: { ...HTML, "x-beta": "on" } },
      { path: "/about", headers: { ...HTML, "x-beta": "off" } },
      { path: "/about", headers: { ...HTML, cookie: "old=1" } },
      { path: "/api/item?v=2" },
      { path: "/api/orders", method: "PUT" },
    ],
  ),
  feature(
    "basic-auth",
    () => {
      secrets.start()
      return rules({ "/guarded/**": { basicAuth, cors: true }, "/guarded/nope": { headers: { "x-rule": "1" } } })
    },
    ["/guarded", "/guarded/api", "/guarded/file.txt", "/guarded/nope", "/guarded/%E0%A4%A"].flatMap((path) => [
      { path },
      { path, headers: HTML },
      { path, headers: basic("admin:wrong") },
      { path, headers: { ...HTML, ...basic(`admin:${PASSWORD}`) } },
      { path, method: "POST", headers: basic(`admin:${PASSWORD}`) },
      { path, method: "OPTIONS" },
      preflight(path),
    ]),
    { stop: secrets.stop },
  ),
  feature(
    "ip-restriction",
    () =>
      rules({
        "/guarded/**": { ipRestriction: { allow: ["10.0.0.0/8"] } },
        "/about": { ipRestriction: { deny: ["10.0.0.0/8"] } },
      }),
    ["/guarded", "/guarded/api", "/guarded/file.txt", "/guarded/nope", "/guarded/%E0%A4%A"].flatMap((path) => [
      { path },
      { path, headers: HTML },
      { path, method: "OPTIONS" },
    ]),
  ),
  feature(
    "swr",
    () => ({
      ...rules({ "/about": { swr: 10 }, "/users/**": { swr: 10 }, "/api/item": { swr: 10 }, "/api/own": { swr: 10 } }),
      ...server({ cache: { statusHeader: true } }),
    }),
    [
      { path: "/about", headers: HTML },
      { path: "/about", method: "HEAD", headers: HTML },
      { path: "/about?a=1", headers: HTML },
      { path: "/about", headers: { ...HTML, authorization: "Bearer mine" } },
      { path: "/users/7", headers: HTML },
      { path: "/users/7", headers: { ...HTML, cookie: "a=1" } },
      { path: "/api/item" },
      { path: "/api/item", method: "HEAD" },
      { path: "/api/item", headers: { range: "bytes=0-1" } },
      { path: "/about", headers: HTML, at: 20 },
      { path: "/about", headers: HTML, at: 21 },
      { path: "/api/item", at: 21 },
      { path: "/api/item", at: 22 },
    ],
  ),
  feature(
    "cache",
    () => ({
      ...rules({
        "/api/**": { cache: { maxAge: 10, tags: ["api"], varies: ["accept-language"], allowQuery: ["a"] } },
        "/about": { cache: { maxAge: 10, staleMaxAge: 60 }, noindex: true },
      }),
      ...server({ cache: { statusHeader: true } }),
    }),
    [
      { path: "/api/item" },
      { path: "/api/item?a=1&b=2" },
      { path: "/api/item?a=1&b=3" },
      { path: "/api/item", headers: { "accept-language": "tr" } },
      { path: "/api/refused" },
      { path: "/api/stream" },
      { path: "/api/stream" },
      { path: "/about", headers: HTML },
      { path: "/api/item", at: 11 },
      { path: "/about", headers: HTML, at: 11 },
    ],
  ),
  feature(
    "cdn",
    () => ({
      ...rules({
        "/about": { isr: 60 },
        "/api/item": { swr: 60 },
        "/users/**": { cache: { maxAge: 60, tags: ["user"] } },
      }),
      runtime: { name: "netlify" },
      lifetime: "request",
      cdnCacheHeader: "netlify-cdn-cache-control",
      cdnTagHeader: "netlify-cache-tag",
    }),
    [
      { path: "/users/7", headers: HTML },
      { path: "/users/7", headers: { ...HTML, cookie: "a=1" } },
      { path: "/about", headers: HTML },
    ],
  ),
  feature("etag-weak", () => server({ etag: "weak" }), [
    { path: "/api/item", headers: { "if-none-match": "*" } },
    { path: "/about", headers: { ...HTML, "if-none-match": "*" } },
    { path: "/hello.txt", headers: { "if-none-match": "*" } },
  ]),
  feature("etag-strong", () => server({ etag: "strong" }), [
    { path: "/api/item", headers: { "if-none-match": "*" } },
    { path: "/api/stream" },
  ]),
  feature("csp-nonce", () => server({ csp: resolveCsp({ mode: "nonce" }) })),
  feature("csp-hash", () => server({ csp: resolveCsp({ mode: "auto", report: true }) })),
  feature("security-headers", () =>
    server({ securityHeaders: { "x-content-type-options": "nosniff", "strict-transport-security": "max-age=60" } }),
  ),
  feature("health", () => server({ health: { path: "/up" } }), [
    { path: "/up" },
    { path: "/up", method: "HEAD" },
    { path: "/up", method: "POST" },
    { path: "/up", headers: HTML },
    { path: "/up/" },
  ]),
  feature(
    "metrics",
    () => ({
      createMetrics: createServerMetrics,
      ...server({ metrics: { prometheus: { path: "/_hamur/metrics", token: TOKEN } } }),
    }),
    [
      { path: "/_hamur/metrics" },
      { path: "/_hamur/metrics", headers: bearer(TOKEN), timings: true },
      { path: "/_hamur/metrics", method: "POST", headers: bearer(TOKEN), timings: true },
    ],
  ),
  feature(
    "client-reports",
    () => ({
      createClientReports,
      ...server({ clientReports: { path: "/_hamur/reports", errors: true, vitals: true, maxPerPage: 10 } }),
    }),
    [
      {
        path: "/_hamur/reports",
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify({
          type: "error",
          message: "boom",
          source: "render",
          route: "about",
          path: "/about",
          time: 1,
        }),
      },
      { path: "/_hamur/reports", method: "POST", headers: { "content-type": "text/plain" }, body: "not a report" },
      { path: "/_hamur/reports" },
      { path: "/_hamur/reports", method: "OPTIONS" },
    ],
  ),
  feature("request-log", () => server({ requestLog: { query: true, assets: true, skip: ["/api/own"] } }), [
    { path: "/api/item?a=1" },
  ]),
  feature("server-timing", () => server({ serverTiming: true }), [{ path: "/users/7", headers: HTML }]),
  feature(
    "tracing",
    (note) => ({
      lifetime: "request",
      spanExporters: [{ export: async (spans) => note(`spans ${spans.map(({ name }) => name).join(", ")}`) }],
      ...server({ tracing: true }),
    }),
    [
      { path: "/users/7", headers: HTML },
      { path: "/api/item", headers: { traceparent: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01" } },
    ],
  ),
  feature(
    "maintenance",
    () => ({
      ...server({ maintenance: { storage: "data" }, health: { path: "/up" } }),
      ...rules({ "/api/**": { cors: true } }),
      tasks: [
        { name: "hamur:down", load: async () => ({ default: down as never }) },
        { name: "hamur:up", load: async () => ({ default: up as never }) },
      ],
    }),
    [{ path: "/up" }],
    {
      start: () => runTask("hamur:down", { retryAfter: 600, message: "Back soon" } as never),
      stop: () => runTask("hamur:up", undefined as never),
    },
  ),
  feature(
    "origin-check",
    () => ({
      ...server({ originCheck: { allow: [APP] } }),
      ...rules({ "/api/any": { originCheck: { allow: ["https://pay.example.com"] } } }),
    }),
    [
      { path: "/api/orders", method: "POST", headers: { origin: APP }, body: "pen" },
      { path: "/api/orders", method: "POST", headers: { origin: "https://other.example.com" }, body: "pen" },
      { path: "/api/any", method: "POST", headers: { origin: "https://pay.example.com" }, body: "pen" },
      { path: "/about", method: "POST", headers: { ...HTML, "sec-fetch-site": "cross-site" }, body: "pen" },
      { path: "/api/item", headers: { "sec-fetch-site": "cross-site" } },
      call("add", "pen", { "sec-fetch-site": "cross-site" }),
    ],
  ),
  feature("origin-check-off", () => server({ originCheck: false }), [
    { path: "/api/orders", method: "POST", headers: { origin: "https://other.example.com" }, body: "pen" },
  ]),
  feature(
    "revalidate",
    () => ({
      ...server({ revalidate: { token: TOKEN }, cache: { statusHeader: true } }),
      ...rules({ "/api/item": { cache: { maxAge: 60, tags: ["item"] } }, "/about": { swr: 60 } }),
    }),
    [
      { path: "/_hamur/revalidate" },
      { path: "/_hamur/revalidate", method: "POST", headers: JSON_TYPE, body: '{"tags":["item"]}' },
      {
        path: "/_hamur/revalidate",
        method: "POST",
        headers: { ...JSON_TYPE, ...bearer(TOKEN) },
        body: '{"tags":["item"],"paths":["/about"]}',
      },
      { path: "/api/item" },
      { path: "/about", headers: HTML },
    ],
  ),
  feature("web-manifest", () => ({ webManifest: { name: "Matrix" } }), [
    { path: "/manifest.webmanifest" },
    { path: "/manifest.webmanifest", method: "HEAD" },
    { path: "/manifest.webmanifest", method: "POST" },
  ]),
  feature(
    "openapi",
    (note) => ({
      openapi: {
        path: "/openapi.json",
        serve: async (_event, routes) => (note("openapi"), Response.json({ routes: routes.length })),
        ui: { path: "/api-docs", serve: () => (note("openapi ui"), new Response("the reference")) },
      },
    }),
    [{ path: "/openapi.json" }, { path: "/openapi.json", method: "POST" }, { path: "/api-docs", headers: HTML }],
  ),
  feature(
    "graphql",
    (note) => ({
      graphql: () => ({ path: "/graphql", serve: async () => (note("graphql"), Response.json({ data: {} })) }),
    }),
    [{ path: "/graphql" }, { path: "/graphql", method: "POST" }, { path: "/graphql", method: "OPTIONS" }],
  ),
  feature(
    "tasks",
    (note) => {
      secrets.start()
      return {
        tasks: [
          { name: "echo", load: async () => ({ default: defineTask({ run: () => (note("task"), "ran") }) as never }) },
        ],
        taskEndpoint: { http: { token: { "~env": "MATRIX_TOKEN" } } } as never,
        cronEndpoint: { schedules: [] },
      }
    },
    [
      { path: "/_hamur/tasks/echo", method: "POST", headers: JSON_TYPE, body: "{}" },
      { path: "/_hamur/tasks/echo", method: "POST", headers: { ...JSON_TYPE, ...bearer(TOKEN) }, body: "{}" },
      { path: "/_hamur/tasks/nope", method: "POST", headers: { ...JSON_TYPE, ...bearer(TOKEN) }, body: "{}" },
      { path: "/_hamur/tasks/echo" },
      { path: "/_hamur/cron?expr=x" },
    ],
    { stop: secrets.stop },
  ),
  feature(
    "mcp-metadata",
    () => ({
      mcpMetadata: createMcpMetadata([{ route: "/api/any", authorizationServers: ["https://auth.example.com"] }]),
    }),
    [
      { path: "/.well-known/oauth-protected-resource/api/any" },
      { path: "/.well-known/oauth-protected-resource/api/any", method: "POST" },
      { path: "/.well-known/oauth-protected-resource/api/item" },
    ],
  ),
  feature("session", () => ({}), [
    { path: "/api/session" },
    { path: "/api/session", cookies: true },
    { path: "/api/session", cookies: true },
  ]),
  feature("draft", () => ({ ...rules({ "/about": { swr: 60 } }), ...server({ cache: { statusHeader: true } }) }), [
    { path: "/api/draft" },
    { path: "/about", headers: HTML, cookies: true },
    { path: "/about", headers: HTML },
  ]),
  feature("any-case", () => ({ caseSensitive: false }), [
    { path: "/ABOUT?a=1", headers: HTML },
    { path: "/API/item" },
    { path: "/Hello.txt" },
  ]),
  ...(["redirect", "always", "strict"] as const).map((trailingSlash) =>
    feature(`trailing-slash-${trailingSlash}`, () => ({ trailingSlash: trailingSlash as Options["trailingSlash"] }), [
      { path: "/about/?a=1", headers: HTML },
      { path: "/about/", method: "POST", headers: HTML },
      { path: "/api/item/" },
      { path: "/nope/", headers: HTML },
      { path: "/", headers: HTML },
    ]),
  ),
  feature("not-indexed", () => ({ site: siteBase({ url: "https://example.com", indexable: false }, "production") })),
  feature(
    "trusted-proxy",
    () => server({ trustProxy: true, allowedHosts: ["example.com"], requestIP: { xForwardedFor: true } }),
    [
      { path: "/api/own", headers: { "x-forwarded-host": "example.com", "x-forwarded-proto": "https" } },
      { path: "/api/own", headers: { "x-forwarded-host": "other.example.org", "x-request-id": "from-the-proxy" } },
      {
        path: "/api/orders",
        method: "POST",
        headers: { origin: "https://example.com", "x-forwarded-host": "example.com", "x-forwarded-proto": "https" },
        body: "pen",
      },
    ],
  ),
  feature("error-handler", (note) =>
    root({
      error: async (_error, _event, { masked, next }) => {
        note(`error handler ${masked.status}`)
        if (masked.status === 422) return Response.json({ mine: masked.message }, { status: 422 })
        return await next()
      },
    }),
  ),
  feature("render-handler", (note) =>
    root({
      render: async (_event, { render }) => {
        note("render handler before")
        const response = await render()
        note(`render handler after ${response.status}`)
        response.headers.set("x-rendered", "1")
        return response
      },
    }),
  ),
  feature(
    "middleware",
    (note) => ({
      ...root({
        middleware: [
          step(note, "outer"),
          { route: "/api/**", handler: step(note, "api only") },
          defineMiddleware(({ event }) => {
            const { pathname, searchParams } = getRequestURL(event)
            if (pathname !== "/steps") return
            const wanted = searchParams.get("do")
            if (wanted === "answer") return { answered: true }
            if (wanted === "redirect") return redirect("/about")
            if (wanted === "rewrite") return rewrite("/api/item")
            throw createError({ status: 409, message: "Stopped" })
          }),
          step(note, "inner"),
        ],
        handlerMiddleware: [step(note, "handler")],
      }),
      serverMiddleware: [
        {
          name: "first",
          handler: async () => ({
            default: eventHandler((event: HamurEvent) => {
              note("server middleware")
              event.response.headers.set("x-middleware", "1")
            }) as never,
          }),
        },
      ],
    }),
    ["answer", "redirect", "rewrite", "throw"].flatMap((wanted) => [
      { path: `/steps?do=${wanted}` },
      { path: `/steps?do=${wanted}`, headers: HTML },
    ]),
  ),
  feature(
    "hooks",
    (note) =>
      root({
        plugins: [
          ({ hooks }) => {
            hooks.hook("request", (event) => {
              if (event.request.headers.has("x-refuse")) throw createError({ status: 401, message: "Not you" })
            })
            hooks.hookOnce("request", () => note("once"))
            hooks.hook("beforeResponse", (event, response) => {
              response.headers.set("x-hooked", "1")
              if (event.request.headers.has("x-fail-late")) throw new Error("late")
            })
            hooks.hook("afterResponse", (event) => {
              if (event.request.headers.has("x-fail-after")) throw new Error("after")
            })
          },
        ],
      }),
    [
      { path: "/api/item", headers: { "x-refuse": "1" } },
      { path: "/about", headers: { ...HTML, "x-refuse": "1" } },
      { path: "/hello.txt", headers: { "x-refuse": "1" } },
      { path: "/api/item", headers: { "x-fail-late": "1" } },
      { path: "/api/item", headers: { "x-fail-after": "1" } },
    ],
  ),
  feature(
    "sockets",
    (note) => ({
      serverRoutes: [
        ...serverRoutes(note),
        ...rawRoutes([
          { name: "socket", path: "/socket", websocket: true, handler: async () => ({ default: socket() }) },
        ]),
      ],
      ...server({ syncedState: {} }),
    }),
    [
      { path: "/socket" },
      { path: "/socket", headers: { upgrade: "websocket", connection: "upgrade" } },
      { path: "/socket", method: "POST" },
      { path: "/_hamur/synced" },
    ],
  ),
  feature("form-posts", () => ({}), [
    {
      path: "/about?_fn=add",
      method: "POST",
      headers: { ...HTML, "content-type": "application/x-www-form-urlencoded" },
      body: "name=pen",
    },
    {
      path: "/about?_fn=fail",
      method: "POST",
      headers: { ...HTML, "content-type": "application/x-www-form-urlencoded" },
      body: "name=pen",
    },
    {
      path: "/about?_fn=nope",
      method: "POST",
      headers: { ...HTML, "content-type": "application/x-www-form-urlencoded" },
      body: "name=pen",
    },
  ]),
  feature("silent", () => server({ logLevel: "silent" })),
]

const everything = (note: Note): Options => {
  secrets.start()
  return {
    ...site(note),
    createMetrics: createServerMetrics,
    createClientReports,
    spanExporters: [{ export: async (spans) => note(`spans ${spans.map(({ name }) => name).join(", ")}`) }],
    lifetime: "request",
    trailingSlash: "redirect",
    caseSensitive: false,
    webManifest: { name: "Matrix" },
    openapi: { path: "/openapi.json", serve: async (_event, routes) => Response.json({ routes: routes.length }) },
    graphql: () => ({ path: "/graphql", serve: async () => (note("graphql"), Response.json({ data: {} })) }),
    redirects: new Map([["/listed", { to: "/about", status: 301 }]]),
    site: siteBase({ url: "https://example.com", name: "Matrix" }, "production"),
    ...rules({
      "/**": { headers: { "x-rule": "all" } },
      "/api/**": {
        cors: { origin: [APP], credentials: true },
        rateLimit: { limit: 1000, window: 60 },
        timeout: 5,
        bodyLimit: 1000,
      },
      "/api/item": { cache: { maxAge: 60, tags: ["item"] } },
      "/about": { swr: 60, noindex: true },
      "/old/**": { redirect: "/docs/**" },
      "/r/**": { rewrite: "/users/**" },
      "/guarded/**": { basicAuth },
      "/office/**": { ipRestriction: { allow: ["10.0.0.0/8"] } },
    }),
    ...server({
      health: { path: "/up" },
      metrics: { prometheus: { path: "/_hamur/metrics", token: TOKEN } },
      clientReports: { path: "/_hamur/reports", errors: true, vitals: true, maxPerPage: 10 },
      requestLog: true,
      serverTiming: true,
      tracing: true,
      etag: "weak",
      csp: resolveCsp({ mode: "nonce" }),
      originCheck: { allow: [APP] },
      maintenance: { storage: "data" },
      revalidate: { token: TOKEN },
      cache: { statusHeader: true },
    }),
    serverRoot: [
      {
        door: "server/index.ts",
        server: {
          middleware: [step(note, "outer"), { route: "/api/**", handler: step(note, "api only") }],
          handlerMiddleware: [step(note, "handler")],
          error: (_error, _event, { masked, next }) => (note(`error handler ${masked.status}`), next()),
          render: (_event, { render }) => (note("render handler"), render()),
        },
      },
    ],
  }
}

const EVERYTHING_ASKS: Ask[] = [
  ...everyMethod([
    "/api/item",
    "/api/orders",
    "/api/nope",
    "/about",
    "/shared",
    "/hello.txt",
    "/nope",
    "/_hamur/fn/list",
  ]),
  ...PROBES,
  { path: "/api/item", headers: { origin: APP } },
  { path: "/old/a?b=1" },
  { path: "/r/7", headers: HTML },
  { path: "/listed" },
  { path: "/ABOUT/", headers: HTML },
  { path: "/users/7/", headers: HTML },
  { path: "/guarded/api" },
  { path: "/guarded/file.txt" },
  { path: "/guarded/api", headers: basic(`admin:${PASSWORD}`) },
  { path: "/office/x" },
  { path: "/up" },
  { path: "/_hamur/metrics" },
  {
    path: "/_hamur/revalidate",
    method: "POST",
    headers: { ...JSON_TYPE, ...bearer(TOKEN) },
    body: '{"tags":["item"]}',
  },
  { path: "/api/item" },
  { path: "/manifest.webmanifest" },
  { path: "/openapi.json" },
  { path: "/graphql", method: "POST" },
  { path: "/api/orders", method: "POST", headers: { origin: "https://other.example.com" }, body: "pen" },
]

const PIPELINE_RULES = rules({
  "/api/item": { headers: { "x-rule": "1" }, cors: true },
  "/old/**": { redirect: "/about" },
  "/r/**": { rewrite: "/users/**" },
})
const PIPELINE_ASKS: Ask[] = [
  { path: "/own" },
  { path: "/old/a" },
  { path: "/r/7", headers: HTML },
  { path: "/api/item", headers: { origin: APP } },
  { path: "/up" },
]
const own: Stage = async (request, _ctx, next) =>
  new URL(request.url).pathname === "/own" ? new Response("the app's own stage") : next()

/** An app whose `fetch` is its own, under route rules, a middleware list and a health path. */
const piped = (name: string, fetch: (note: Note) => NonNullable<ServerDefinition["fetch"]>): MatrixApp =>
  feature(
    name,
    (note) => ({
      ...PIPELINE_RULES,
      ...server({ health: { path: "/up" } }),
      ...root({ fetch: fetch(note), middleware: [step(note, "step")] }),
    }),
    PIPELINE_ASKS,
  )

const PIPELINES: MatrixApp[] = [
  piped("pipeline-with-own-stages", (note) =>
    pipeline(
      stage(note, "first"),
      own,
      staticFiles(),
      routeRulesStage(),
      stage(note, "between"),
      middleware(),
      serverRoutesStage(),
      pagesStage(),
      notFoundStage(),
    ),
  ),
  piped("pipeline-without-rules", () => pipeline(staticFiles(), serverRoutesStage(), pagesStage())),
  piped("pipeline-without-pages", () => pipeline(routeRulesStage(), middleware(), serverRoutesStage())),
  piped("pipeline-in-another-order", () =>
    pipeline(middleware(), pagesStage(), serverRoutesStage(), routeRulesStage(), staticFiles(), notFoundStage()),
  ),
  piped("pipeline-empty", () => pipeline()),
  piped("fetch-that-delegates", (note) => async (request, ctx) => {
    const { pathname } = new URL(request.url)
    if (pathname === "/own") return new Response("the app's own answer", { headers: { "x-own": "1" } })
    note("fetch before")
    const response = await defaultPipeline(request, ctx)
    note(`fetch after ${response.status}`)
    return response
  }),
  piped("fetch-alone", () => (request) => {
    const { pathname } = new URL(request.url)
    if (pathname === "/api/refused") throw createError({ status: 422, message: "Refused" })
    if (pathname === "/broken") throw new Error("a detail no client may read")
    return new Response(`${request.method} ${pathname}`)
  }),
]

const TENANTS = siteBase(
  {
    url: "https://example.com",
    name: "Example",
    tenants: [{ id: "a", hosts: ["a.example.com"], url: "https://a.example.com", name: "A" }],
  },
  "production",
)
const tenants = (note: Note): Options => ({
  ...site(note),
  site: TENANTS,
  siteEnv: {},
  tenantSource: {
    async lookup(host) {
      note(`lookup ${host}`)
      if (host === "down.example.org") throw new Error("the tenant store is down")
      return host === "b.example.org" || host === "shut.example.org"
        ? { id: host.split(".")[0]!, hosts: [host], url: `https://${host}`, name: "B" }
        : undefined
    },
    gate(event) {
      const { hostname } = getRequestURL(event)
      note(`gate ${hostname}`)
      return hostname === "shut.example.org" ? new Response("shut", { status: 402 }) : undefined
    },
  },
  ...rules({
    "/api/item": [
      { when: { has: [{ type: "host", value: "b\\.example\\.org" }] }, headers: { "x-host": "b" } },
      { headers: { "x-host": "another" } },
    ],
    "/about": { swr: 60 },
  }),
})
const TENANT_ASKS: Ask[] = [
  "https://example.com",
  "https://a.example.com",
  "https://b.example.org",
  "https://shut.example.org",
  "https://down.example.org",
  "https://unknown.example.org",
].flatMap((origin) =>
  [
    { path: "/api/item" },
    { path: "/api/item", method: "OPTIONS" },
    { path: "/about", headers: HTML },
    { path: "/about", headers: HTML },
    { path: "/hello.txt" },
    { path: "/nope", headers: HTML },
    { path: "/_hamur/fn/list" },
  ].map((ask) => ({ ...ask, path: `${origin}${ask.path}` })),
)

const under = (prefix: string, asks: Ask[]): Ask[] => asks.map((ask) => ({ ...ask, path: `${prefix}${ask.path}` }))
const BASE_ASKS: Ask[] = [
  ...PROBES,
  { path: "/", headers: HTML },
  { path: "/old/a?b=1" },
  { path: "/r/7", headers: HTML },
  { path: "/up" },
  { path: "/manifest.webmanifest" },
]
const based = (note: Note): Options => ({
  ...site(note),
  webManifest: { name: "Matrix" },
  ...rules({ "/old/**": { redirect: "/about" }, "/r/**": { rewrite: "/users/**" }, "/about": { swr: 60 } }),
  ...server({ health: { path: "/up" } }),
})
const OUTSIDE: Ask[] = [
  { path: "/", headers: HTML },
  { path: "/about", headers: HTML },
  { path: "/api/item" },
  { path: "/hello.txt" },
  { path: "/up" },
]

const withRoutes = (
  note: Note,
  extra: Array<{ name: string; path: string; method?: string; answer: (event: HamurEvent) => unknown }>,
): Options => ({
  serverRoutes: [
    ...serverRoutes(note),
    ...rawRoutes(
      extra.map(({ name, path, method = "GET", answer }) => ({
        name,
        path,
        method,
        handler: async () => ({ default: (event: HamurEvent) => (note(`handler ${name}`), answer(event)) }),
      })),
    ),
  ],
})

const changingHooks =
  (note: Note) =>
  ({ hooks }: HamurServer) => {
    const late = () => note("late beforeResponse")
    let removeLate: (() => void) | undefined
    hooks.hook("request", (event) => {
      const wanted = event.request.headers.get("x-hook")
      if (wanted === "add") {
        removeLate = hooks.hook("beforeResponse", late)
        hooks.hook("request", () => note("request hook added during a request"))
      }
      if (wanted === "remove") removeLate?.()
      if (wanted === "remove-while-called") hooks.removeHook("beforeResponse", late)
    })
    hooks.hook("beforeResponse", (event) => {
      if (event.request.headers.get("x-hook") === "remove-before-late") removeLate?.()
    })
    const removeSelf = hooks.hook("afterResponse", () => {
      note("afterResponse that removes itself")
      removeSelf()
    })
  }

const tenantRules = rules({
  "/api/item": [
    { when: { has: [{ type: "host", value: "down\\.example\\.org" }] }, headers: { "x-host": "down" } },
    { headers: { "x-host": "another" } },
  ],
  "/old": [{ when: { has: [{ type: "host", value: "down\\.example\\.org" }] }, redirect: "/about" }],
  "/r/**": [{ when: { has: [{ type: "host", value: "down\\.example\\.org" }] }, rewrite: "/users/**" }],
  "/about": { swr: 60 },
})

const rewrittenPages = (note: Note): LazyRoute[] => {
  const page = pageOf(note)
  return [
    page("about", "/about"),
    page("user", "/users/:id", ({ id }) => {
      if (id === "to-about") throw rewrite("/about")
      if (id === "to-rule") throw rewrite("/r/to-about")
      if (id === "to-self") throw rewrite("/r/to-self")
      if (id === "to-nothing") throw rewrite("/nowhere")
      return { id }
    }),
  ]
}

const lateWork =
  (note: Note) =>
  ({ hooks }: HamurServer) => {
    hooks.hook("beforeResponse", (event) => {
      const wanted = event.request.headers.get("x-late")
      if (wanted === "after") after(event, () => note(`after task of beforeResponse ${getRequestURL(event).pathname}`))
      if (wanted === "no-store") noStore(event)
    })
  }

const failingPage = (note: Note): LazyRoute => ({
  name: "failing",
  path: "/failing",
  children: [],
  component: async () => {
    note("load failing page")
    throw new Error("the page module failed to load")
  },
})

const waitThenRead = (note: Note, name: string, read: () => AbortSignal) =>
  Bun.sleep(50).then(() => {
    const signal = read()
    note(
      `${name} signal ${signal.aborted ? `aborted: ${masked(String(signal.reason)).split("\n", 1)[0]}` : "not aborted"}`,
    )
    return "waited"
  })

const SINCE = "Thu, 01 Jan 2026 00:00:00 GMT"

const LEAVING: Ask[] = ["/api/wait", "/api/wait-timed"].flatMap((path) => [
  { path },
  { path, leaves: 10 },
  { path, leaves: 0 },
])

const MISSING: MatrixApp[] = [
  {
    name: "hooks-changed",
    options: (note) => ({ ...site(note), ...root({ plugins: [changingHooks(note)] }) }),
    asks: [
      { path: "/api/item" },
      { path: "/api/item", headers: { "x-hook": "add" } },
      { path: "/api/item" },
      { path: "/about", headers: HTML },
      { path: "/api/item", headers: { "x-hook": "remove-before-late" } },
      { path: "/api/item" },
      { path: "/api/item", headers: { "x-hook": "add" } },
      { path: "/api/item", headers: { "x-hook": "remove-while-called" } },
      { path: "/api/item", headers: { "x-hook": "add" } },
      { path: "/api/item", headers: { "x-hook": "remove" } },
      { path: "/api/item" },
    ],
  },
  {
    name: "tenant-source-throws",
    options: (note) => ({ ...tenants(note), ...tenantRules }),
    asks: ["https://down.example.org", "https://b.example.org"].flatMap((origin) =>
      under(origin, [
        { path: "/api/item" },
        { path: "/api/item", method: "OPTIONS" },
        { path: "/old" },
        { path: "/r/7", headers: HTML },
        { path: "/about", headers: HTML },
        { path: "/hello.txt" },
      ]),
    ),
    stop: () => setTenantResolver(undefined),
  },
  {
    name: "rewrite-thrown",
    options: (note) => ({
      ...base(note),
      routes: rewrittenPages(note),
      ...rules({
        "/r/**": { rewrite: "/users/**", headers: { "x-from": "r" } },
        "/about": { headers: { "x-to": "about" } },
      }),
    }),
    asks: ["to-about", "to-rule", "to-self", "to-nothing", "7"].flatMap((id) => [
      { path: `/r/${id}`, headers: HTML },
      { path: `/users/${id}`, headers: HTML },
      { path: `/r/${id}` },
    ]),
  },
  {
    name: "late-work",
    options: (note) => ({
      ...site(note),
      ...withRoutes(note, [
        {
          name: "ip",
          path: "/api/ip",
          answer: (event) => {
            after(event, () => note(`after task reads the address ${getRequestIP(event)}`))
            return "sent"
          },
        },
      ]),
      ...rules({ "/api/item": { cache: { maxAge: 10 } }, "/about": { swr: 10 } }),
      ...server({ cache: { statusHeader: true } }),
      ...root({ plugins: [lateWork(note)] }),
    }),
    asks: [
      { path: "/api/item", headers: { "x-late": "no-store" } },
      { path: "/api/item" },
      { path: "/api/item", headers: { "x-late": "no-store" } },
      { path: "/api/item", at: 11, headers: { "x-late": "no-store" } },
      { path: "/api/item", at: 11 },
      { path: "/about", headers: { ...HTML, "x-late": "no-store" } },
      { path: "/about", headers: HTML },
      { path: "/api/item", headers: { "x-late": "after" } },
      { path: "/about", headers: { ...HTML, "x-late": "after" } },
      { path: "/hello.txt", headers: { "x-late": "after" } },
      { path: "/api/ip" },
      { path: "/api/ip", headers: { "x-forwarded-for": "198.51.100.1" } },
    ],
  },
  {
    name: "cors-by-method",
    options: (note) => ({
      ...site(note),
      ...rules({
        "PUT /api/item": { cors: { origin: [APP], credentials: true } },
        "OPTIONS /api/any": { cors: true },
        "GET /api/users/**": { cors: true },
      }),
    }),
    asks: [
      preflight("/api/item"),
      { path: "/api/item", method: "OPTIONS", headers: { origin: APP, "access-control-request-method": "GET" } },
      { path: "/api/item", method: "OPTIONS", headers: { origin: APP } },
      { path: "/api/item", method: "OPTIONS" },
      { path: "/api/item", method: "PUT", headers: { origin: APP } },
      { path: "/api/item", headers: { origin: APP } },
      preflight("/api/any"),
      { path: "/api/any", method: "OPTIONS" },
      { path: "/api/any", headers: { origin: APP } },
      preflight("/api/users/7"),
      { path: "/api/users/7", method: "OPTIONS", headers: { origin: APP, "access-control-request-method": "GET" } },
      { path: "/api/users/7", headers: { origin: APP } },
    ],
  },
  {
    name: "same-shape",
    options: (note) => {
      const page = pageOf(note)
      return {
        ...base(note),
        routes: [page("item", "/items/:slug", ({ slug }) => ({ slug })), page("thing", "/things/:a")],
        ...withRoutes(note, [
          { name: "item", path: "/items/:id", answer: (event) => ({ id: event.params?.id }) },
          { name: "thing", path: "/things/:b", method: "POST", answer: (event) => ({ b: event.params?.b }) },
        ]),
      }
    },
    asks: everyMethod(["/items/1", "/things/1"]),
  },
  {
    name: "malformed-paths",
    options: (note) => {
      secrets.start()
      return {
        ...site(note),
        ...rules({
          "/api/users/**": { headers: { "x-rule": "users" } },
          "/old/**": { redirect: "/docs/**" },
          "/r/**": { rewrite: "/users/**" },
          "/guarded/**": { basicAuth },
          "/guarded": { basicAuth },
        }),
      }
    },
    asks: ["/api/users/", "/old/", "/r/", "/guarded/", "/guarded"].flatMap((prefix) =>
      ["%", "%zz", "%E0%A4%A", "%C0%AF", "a%2F%E0"].flatMap((rest) => {
        const path = `${prefix}${rest}`
        return [
          { path },
          { path, headers: HTML },
          ...(prefix.startsWith("/guarded") ? [{ path, headers: basic(`admin:${PASSWORD}`) }] : []),
        ]
      }),
    ),
    stop: secrets.stop,
  },
  {
    name: "files-changed",
    files: ["hello.txt", "shared", "users/7"],
    options: (note) => {
      const files = new Map([
        ["hello.txt", { text: "hello", mtimeMs: 0 }],
        ["shared", { text: "a file at a route's path", mtimeMs: 0 }],
        ["users/7", { text: "a file at a page's path", mtimeMs: 0 }],
      ])
      return {
        ...site(note),
        files: {
          assetsPath: "_hamur/",
          read: async (path) => {
            note(`file ${path}`)
            const file = files.get(path)
            return file && { open: () => file.text, size: file.text.length, mtimeMs: file.mtimeMs }
          },
        },
        ...withRoutes(note, [
          {
            name: "change",
            path: "/api/change",
            method: "POST",
            answer: () => {
              files.set("hello.txt", { text: "hello, changed", mtimeMs: 60_000 })
              files.delete("shared")
              files.delete("users/7")
              return "changed"
            },
          },
        ]),
      }
    },
    asks: [
      ...["/hello.txt", "/shared", "/users/7"].flatMap((path) => [{ path }, { path, headers: HTML }]),
      { path: "/hello.txt", headers: { "if-modified-since": SINCE } },
      { path: "/api/change", method: "POST" },
      ...["/hello.txt", "/shared", "/users/7"].flatMap((path) => [{ path }, { path, headers: HTML }]),
      { path: "/hello.txt", method: "HEAD" },
      { path: "/hello.txt", headers: { "if-modified-since": SINCE } },
    ],
  },
  {
    name: "client-left",
    options: (note) => {
      const wait = defineHandler({
        handler: (_input: unknown, ctx) => waitThenRead(note, "function", () => ctx.signal),
      })
      return {
        ...site(note),
        serverFunctions: new Map([
          [
            "wait",
            { name: "items.wait", label: "items.ts#wait", method: wait.method, load: async () => wait as never },
          ],
        ]),
        ...withRoutes(note, [
          {
            name: "wait",
            path: "/api/wait",
            answer: (event) => {
              onDispose(event, (reason) => note(`disposed ${reason === undefined ? "after the answer" : "early"}`))
              return waitThenRead(note, "route", () => signalOwner(event).signal)
            },
          },
          {
            name: "wait-timed",
            path: "/api/wait-timed",
            answer: (event) => waitThenRead(note, "route", () => signalOwner(event).signal),
          },
        ]),
        ...rules({ "/api/wait-timed": { timeout: 5 } }),
      }
    },
    asks: [...LEAVING, call("wait", null), { ...call("wait", null), leaves: 10 }, { ...call("wait", null), leaves: 0 }],
  },
  {
    name: "failed-start",
    options: (note) => ({
      ...site(note),
      ...server({ health: { path: "/up" } }),
      ...root({
        plugins: [
          () => {
            note("plugin throws")
            throw new Error("the plugin could not start")
          },
        ],
      }),
    }),
    asks: [
      { path: "/up" },
      { path: "/up", method: "HEAD" },
      { path: "/up", headers: HTML },
      { path: "/api/item" },
      { path: "/about", headers: HTML },
      { path: "/hello.txt" },
      { path: "/up" },
    ],
  },
  {
    name: "module-fails",
    options: (note) => ({
      ...site(note),
      routes: [...pages(note), failingPage(note)],
      serverRoutes: [
        ...serverRoutes(note),
        ...rawRoutes([
          {
            name: "failing",
            path: "/api/failing",
            method: "GET",
            handler: async () => {
              note("load failing route")
              throw new Error("the module failed to load")
            },
          },
        ]),
      ],
    }),
    asks: [
      { path: "/api/failing", together: true },
      { path: "/api/failing" },
      { path: "/api/failing" },
      { path: "/failing", headers: HTML, together: true },
      { path: "/failing", headers: HTML },
      { path: "/failing", headers: HTML },
      { path: "/api/item" },
    ],
  },
]

/** Answers under an access rule on a CDN, each with a header that lets a shared cache keep it from another writer; without a tag header or a hook. */
const guardedOnCdn = (note: Note): Options => {
  const SHARED = "public, max-age=60"
  const shared = (name: string, path: string, answer: (event: HamurEvent) => unknown) => ({
    name,
    path,
    method: "GET",
    handler: async () => ({ default: (event: HamurEvent) => (note(`handler ${name}`), answer(event)) }),
  })
  const own = (event: HamurEvent) => {
    event.response.headers.set("cache-control", SHARED)
    return { item: 1 }
  }
  const text = (body: string, headers: Record<string, string>) =>
    new Response(body, { headers: { "content-type": "text/plain", ...headers } })
  return {
    ...base(note),
    serverRoutes: rawRoutes([
      shared("own", "/office/own", own),
      shared("open", "/open/own", own),
      shared("ruled", "/office/ruled", () => ({ item: 1 })),
      shared("quiet", "/office/quiet", () => ({ quiet: true })),
      shared("raw", "/office/raw", () => text("raw", { "cache-control": SHARED, "cdn-cache-control": SHARED })),
      shared("expires", "/office/expires", () => text("expires", { expires: "Fri, 01 Jan 2100 00:00:00 GMT" })),
      shared("refused", "/office/refused", (event) => {
        event.response.headers.set("cache-control", SHARED)
        throw createError({ status: 422, message: "Refused" })
      }),
    ] as Parameters<typeof rawRoutes>[0]),
    ...rules({
      "/office/**": { ipRestriction: { allow: ["203.0.113.0/24"] } },
      "/office/ruled": { headers: { "cache-control": SHARED } },
    }),
    ...root({
      middleware: [
        defineMiddleware(({ event, next }) =>
          event.url.pathname === "/office/middleware" ? text("middleware", { "cache-control": SHARED }) : next(),
        ),
      ],
    }),
    runtime: { name: "netlify" },
    cdnCacheHeader: "netlify-cdn-cache-control",
  }
}
const GUARDED_ASKS: Ask[] = ["own", "ruled", "quiet", "raw", "expires", "refused", "middleware"]
  .map((name) => ({ path: `/office/${name}` }))
  .concat({ path: "/open/own" })

export const APPS: MatrixApp[] = [
  { name: "guarded-cdn", options: guardedOnCdn, asks: GUARDED_ASKS, watched: false },
  {
    name: "guarded-cdn-hooked",
    options: guardedOnCdn,
    asks: GUARDED_ASKS,
    watched: false,
    start: ({ hooks }) =>
      hooks.hook("beforeResponse", (event, response) => {
        if (event.url.pathname === "/office/quiet") response.headers.set("cache-control", "public, max-age=60")
      }),
  },
  { name: "api", options: api, asks: everyMethod(API_PATHS) },
  { name: "api-unwatched", options: api, asks: everyMethod(API_PATHS), watched: false },
  {
    name: "pages",
    options: (note) => ({ ...base(note), routes: pages(note) }),
    asks: everyMethod(PAGE_PATHS),
  },
  { name: "site", options: site, asks: everyMethod([...API_PATHS, ...PAGE_PATHS, ...OTHER_PATHS]) },
  { name: "everything", options: everything, asks: EVERYTHING_ASKS, stop: secrets.stop },
  ...FEATURES,
  ...PIPELINES,
  { name: "tenants", options: tenants, asks: TENANT_ASKS, stop: () => setTenantResolver(undefined) },
  {
    name: "base-url",
    options: (note) => ({ ...based(note), baseURL: "/shop/" }),
    asks: [
      ...under("/shop", BASE_ASKS),
      ...OUTSIDE,
      { path: "/shop", headers: HTML },
      { path: "/shopping", headers: HTML },
    ],
  },
  {
    name: "base-url-moved",
    options: (note) => ({ ...based(note), runtimeBaseURL: true, siteEnv: { HAMUR_APP_BASE_URL: "/moved/" } }),
    asks: [...under("/moved", BASE_ASKS), ...OUTSIDE],
  },
  ...MISSING,
]
