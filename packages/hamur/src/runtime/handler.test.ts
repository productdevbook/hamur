import { afterEach, beforeEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext, type Manifest } from "../build/context.ts"
import * as buildIds from "./build-id.ts"
import type { AppContext } from "../app/app.ts"
import { definePayloadReducer } from "../app/payload.ts"
import { createError, forbidden, notFound, unauthorized } from "../app/error.ts"
import { clearState } from "../app/state.ts"
import { setRouteMatching, type PageModule } from "../app/routes.ts"
import type { Loader, LoaderContext } from "../app/loader.ts"
import type { Middleware } from "../app/middleware.ts"
import { navigateTo, permanentRedirect, redirect } from "../app/redirect.ts"
import {
  collectIslandKeys,
  collectShell,
  collectStaticReads,
  markNotFound,
  markPrerender,
} from "../shared/prerender.ts"
import type { Shell, ShellTable } from "../shared/shells.ts"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import { siteBase } from "../shared/site.ts"
import { injectBefore } from "../shared/inject-before.ts"
import type { RenderContext } from "../adapter/types.ts"
import { useResponseHeader } from "../app/response.ts"
import type { RouteRule, RouteRuleTable } from "../shared/route-rules.ts"
import type { HamurEvent } from "../server/event.ts"
import type { ErrorContext } from "../server/error-context.ts"
import { createEventStream } from "../server/stream.ts"
import { captureError, createEvent } from "../server/event.ts"
import { getRouteRules } from "../server/route-rules.ts"
import { memoryDriver } from "../server/storage/drivers/memory.ts"
import { mountStorage } from "../server/storage/index.ts"
import type { LogRecord } from "../log/index.ts"
import type { HamurServer } from "../server/plugin.ts"
import { cachedHandler, defineCachedFunction, invalidateRouteCache } from "../server/cache.ts"
import { $fetch, createFetch } from "../server/fetch.ts"
import { FetchError } from "../shared/fetch.ts"
import { isStreamBody, NOOP_SPAN, withSpan } from "../server/telemetry/trace.ts"
import { setServerTiming } from "../server/telemetry/server-timing.ts"
import { createServerMetrics, type MetricsSnapshot } from "../server/telemetry/metrics.ts"
import { AsyncLocalStorage } from "node:async_hooks"
import { readBodyBytes } from "../server/body.ts"
import { resolveCsp, resolveSecurityHeaders } from "../config/defaults.ts"
import { isHeld, settledOf } from "../shared/deferred.ts"
import { handleCacheHeaders } from "../server/validators.ts"
import {
  getRequestHeader,
  getRequestIP,
  sendRedirect,
  setHeader,
  setResponseStatus,
  useGlobalCss,
} from "../server/utils.ts"
import { eventHandler, isBufferedBody, isReadyBody } from "../server/handler.ts"
import { keepImports } from "../shared/memo-import.ts"
import { getCookie, setCookie } from "../server/cookie.ts"
import { getChunkedCookie } from "../server/chunked-cookie.ts"
import { requireBasicAuth } from "../server/crypto/basic-auth.ts"
import { requireBearerToken } from "../server/crypto/bearer.ts"
import { requireJWT } from "../server/crypto/jwt.ts"
import { accepts } from "../server/request-guards.ts"
import { getRequestFingerprint } from "../server/fingerprint.ts"
import { csrf } from "../server/csrf.ts"
import { useSession } from "../server/session.ts"
import { parse } from "../shared/serialize.ts"
import { chunkClosure } from "./chunk-closure.ts"
import { configureAppKey, createAppKey } from "../server/crypto/app-key.ts"
import { renderServerIsland } from "../app/server-island.ts"
import { markIsland, renderIsland } from "../app/island.ts"
import { useRequestEvent } from "../app/request.ts"
import { defineHandler } from "./function.ts"
import { scrollRestoreText } from "./scroll-restore.ts"
import { createAppHandler, fetchDependency, type LazyRoute } from "./handler.ts"
import type { RequestStore } from "../server/context.ts"
import { rawRoutes, rootPlugins, socket } from "../../../../tests/utils/route.ts"
import { fromParam, readHandler, readsOf } from "../../../../tests/utils/server-reads.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { cspHash } from "../shared/csp.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

declare module "hamur" {
  interface HamurModuleRouteRules {
    mine: { list: string[]; match: RegExp }
  }
}

const typedLoad = <T>(load: Loader<T>) => load

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function builtFetch(files: Record<string, string>, config?: string) {
  const app = await createApp(files, config)
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await build(hamur)
  const mod = await import(join(app.root, ".output/server/index.mjs"))
  return {
    app,
    hamur,
    fetch: (path: string, init?: RequestInit) =>
      mod.default.fetch(new Request(`http://localhost${path}`, init)) as Promise<Response>,
  }
}

const pages = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>"; export const meta = { title: "x" };`,
  "app/pages/spa.ts": `export default () => "<h1>spa</h1>"; export const meta = { ssr: false };`,
}

test("a page whose meta says scripts: false has no entry, import map, preload or payload; another page keeps them", async () => {
  const { fetch } = await builtFetch({
    "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
    "app/pages/bare.ts": `export default () => "<h1>bare</h1>"; export const meta = { scripts: false };`,
  })
  const bare = await (await fetch("/bare")).text()
  expect(bare).toContain("<h1>bare</h1>")
  for (const mark of ['<script type="module"', "importmap", "modulepreload", "__hamur_payload", "csp-nonce"])
    expect(bare, mark).not.toContain(mark)
  const home = await (await fetch("/")).text()
  expect(home).toContain('<script type="module"')
  expect(home).toContain("__hamur_payload")
})

test("a server-rendered page with a client has the scroll script once, right after the root; a script-free page and an SPA shell have none", async () => {
  const text = scrollRestoreText("r")
  const page = (name: string, path: string, meta?: PageModule["meta"]): LazyRoute => ({
    name,
    path,
    children: [],
    component: async () => ({ default: name, ...(meta ? { meta } : {}) }),
  })
  const routes = [page("index", "/"), page("bare", "/bare", { scripts: false }), page("spa", "/spa", { ssr: false })]
  const ask = async (path: string, options: { appId?: string } = {}) =>
    (
      await createAppHandler({
        routes,
        rootId: "r",
        adapter: { render: async () => ({ body: "<p>x</p>" }) },
        ...options,
      }).fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
    ).text()
  const home = await ask("/")
  expect(home.split(text)).toHaveLength(2)
  expect(home).toContain(`</div><script>${text}</script><script type="application/json" id="__hamur_payload">`)
  expect(await ask("/bare")).not.toContain("sessionStorage")
  expect(await ask("/spa")).not.toContain("sessionStorage")
  expect(await ask("/", { appId: "docs" })).toContain(
    `</div><script>${scrollRestoreText("r", "docs")}</script><script type="application/json" id="__docs_payload">`,
  )
})

test("the payload's path is the path and query asked for, the path alone in a stored or prerendered answer, and absent from a fallback and an SPA shell", async () => {
  const page = (name: string, path: string, meta?: PageModule["meta"]): LazyRoute => ({
    name,
    path,
    children: [],
    component: async () => ({ default: name, ...(meta ? { meta } : {}) }),
  })
  const handler = createAppHandler({
    routes: [page("list", "/list"), page("kept", "/kept"), page("spa", "/spa", { ssr: false })],
    notFound: async () => ({ default: "lost" }),
    routeRules: { "/kept": { swr: 60 } },
    adapter: { render: async () => ({ body: "" }) },
    rootId: "__hamur",
    manifest: { entry: "/_hamur/e.js", css: [], routes: {} },
  })
  const ask = (path: string) => new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })
  const pathOf = async (request: Request) => {
    const html = await (await handler.fetch(request)).text()
    return (parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as { path?: string }).path
  }
  expect(await pathOf(ask("/list?page=2"))).toBe("/list?page=2")
  expect(await pathOf(ask("/list"))).toBe("/list?")
  expect(await pathOf(ask("/nothing"))).toBe("/nothing?")
  expect(await pathOf(ask("/kept?page=2"))).toBe("/kept")
  expect(await pathOf(markPrerender(ask("/list")))).toBe("/list")
  expect(await pathOf(markNotFound(ask("/404.html")))).toBeUndefined()
  expect(await pathOf(ask("/spa"))).toBeUndefined()
})

describe("RenderContext carries the script-free signal as route.meta.scripts", () => {
  const seen: Array<boolean | undefined> = []
  const adapter = {
    render: async (ctx: RenderContext) => {
      seen.push("scripts" in ctx.route.meta ? (ctx.route.meta.scripts as boolean | undefined) : undefined)
      const [first] = ctx.tree.components
      return { body: (first!.component as (props?: object) => string)(first!.props as object) }
    },
  }
  const html = (path: string) => new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })
  const page = (name: string, path: string, meta?: PageModule["meta"]): LazyRoute => ({
    name,
    path,
    children: [],
    component: async () => ({ default: () => `<p>${name}</p>`, ...(meta ? { meta } : {}) }),
  })

  test("a page's meta, a route rule and a default app", async () => {
    seen.length = 0
    const handler = createAppHandler({
      routes: [page("meta", "/meta", { scripts: false }), page("ruled", "/ruled"), page("plain", "/plain")],
      adapter,
      rootId: "r",
      routeRules: { "/ruled": { scripts: false } },
    })
    for (const path of ["/meta", "/ruled", "/plain"]) await (await handler.fetch(html(path))).text()
    expect(seen).toEqual([false, false, undefined])
  })

  test("app.scripts: false reaches every page and the error page", async () => {
    seen.length = 0
    const broken: LazyRoute = {
      ...page("broken", "/broken"),
      component: async () => ({
        default: () => {
          throw new Error("x")
        },
      }),
    }
    const handler = createAppHandler({
      routes: [page("plain", "/plain"), broken],
      adapter,
      rootId: "r",
      scripts: false,
      errorPage: () => "<h1>error</h1>",
    })
    await (await handler.fetch(html("/plain"))).text()
    expect(seen).toEqual([false])
    seen.length = 0
    const response = await handler.fetch(html("/broken"))
    expect(await response.text()).toContain("<h1>error</h1>")
    expect(seen).toEqual([false, false])
  })
})

test("/ answers 200 with the document", async () => {
  const { hamur, fetch } = await builtFetch(pages)
  const response = await fetch("/")
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
  const html = await response.text()
  expect(html.startsWith("<!DOCTYPE html><html><head>")).toBe(true)
  expect(html.indexOf('<meta charset="utf-8">')).toBeLessThan(html.indexOf('<meta name="viewport"'))
  expect(html).toContain(`<link rel="modulepreload" href="${hamur.manifest.entry}" fetchpriority="low">`)
  for (const js of hamur.manifest.routes.index!.js)
    expect(html).toContain(`<link rel="modulepreload" href="${js}" fetchpriority="low">`)
  expect(html).toContain('<body><div id="__hamur"><h1>home</h1></div>')
  expect(html).toContain(
    `<script type="module" src="${hamur.manifest.entry}" fetchpriority="low"></script></body></html>`,
  )
  const payload = JSON.parse(html.match(/<script type="application\/json" id="__hamur_payload">(.*?)<\/script>/)![1]!)
  expect(payload).toEqual({
    route: "index",
    data: {},
    state: {},
    config: { public: {} },
    serverRendered: true,
    path: "/?",
    buildId: expect.stringMatching(/^[0-9a-f]{16}$/),
    chunks: expect.any(Object),
  })
  for (const url of Object.values(payload.chunks as Record<string, string>))
    expect(html).toContain(`<link rel="modulepreload" href="${url}" fetchpriority="low">`)
  expect(html.indexOf("__hamur_payload")).toBeGreaterThan(html.indexOf("<h1>home</h1>"))
  expect(html.indexOf("__hamur_payload")).toBeLessThan(html.lastIndexOf('<script type="module"'))
})

function expectImportMapFirst(html: string, imports: Record<string, string>) {
  const tag = `<script type="importmap">${JSON.stringify({ imports })}</script>`
  const head = html.slice(html.indexOf("<head>") + "<head>".length, html.indexOf("</head>"))
  expect(
    head
      .replace(/^(<meta charset=[^>]*>)?(<meta name="viewport"[^>]*>)?(<link rel="preload" as="style"[^>]*>)*/, "")
      .startsWith(tag),
  ).toBe(true)
  const at = html.indexOf(tag)
  expect(at).toBeLessThan(html.indexOf('<link rel="modulepreload"'))
  expect(at).toBeLessThan(html.indexOf('<script type="module"'))
  expect(html.indexOf(tag, at + 1)).toBe(-1)
}

test("the import map is the first head tag after the charset and viewport metas and the stylesheet preloads, in an SSR and a shell answer", async () => {
  const { hamur, fetch } = await builtFetch(pages)
  const imports = hamur.manifest.importMap!
  expect(imports["#hamur-chunk/entry"]).toBe(hamur.manifest.entry)
  for (const path of ["/", "/spa"]) {
    const html = await (await fetch(path, { headers: { accept: "text/html" } })).text()
    expect(html).toContain('<meta name="viewport"')
    expectImportMapFirst(html, imports)
  }
})

test("the static preset's prerendered index.html, 200.html and 404.html carry the import map", async () => {
  const app = await createApp(
    { ...pages, "app/error.ts": `export default () => "<h1>error</h1>";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await build(hamur)
  for (const file of ["index.html", "200.html", "404.html"])
    expectImportMapFirst(await Bun.file(join(app.root, ".output/public", file)).text(), hamur.manifest.importMap!)
})

test("an unknown path is 404", async () => {
  const { fetch } = await builtFetch(pages)
  expect((await fetch("/missing", { headers: { accept: "text/html" } })).status).toBe(404)
})

test("public runtime config reaches the payload, private config does not", async () => {
  const { fetch } = await builtFetch(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", runtimeConfig: { secret: "S3CRET", public: { site: "demo", theme: { dark: true } } } }));`,
  )
  const html = await (await fetch("/")).text()
  expect(html).not.toContain("S3CRET")
  const payload = JSON.parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!)
  expect(payload.config).toEqual({ public: { site: "demo", theme: { dark: true } } })
})

test("app.head is rendered as tags with escaped attributes", async () => {
  const { fetch } = await builtFetch(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { head: {
      title: "Hi <b>", titleTemplate: "%s | Site",
      htmlAttrs: { lang: "en" }, bodyAttrs: { class: 'a"b' },
      meta: [{ name: "description", content: "d" }],
      link: [{ rel: "icon", href: "/favicon.ico" }],
      script: [{ innerHTML: "var a = '</script>'" }],
    } } }));`,
  )
  const html = await (await fetch("/")).text()
  expect(html).toContain('<html lang="en" data-hamur-head-attrs="lang">')
  expect(html).toContain('<body class="a&quot;b" data-hamur-head-attrs="class">')
  expect(html).toContain("<title>Hi &lt;b&gt; | Site</title>")
  expect(html).toContain('<meta name="description" content="d" data-hamur-head>')
  expect(html).toContain('<link rel="icon" href="/favicon.ico" data-hamur-head>')
  expect(html).toContain("<script data-hamur-head>var a = '<\\/script>'</script>")
  expect(html.indexOf("<title>")).toBeGreaterThan(html.indexOf('name="viewport"'))
})

test("app.head's bodyOpen tags start <body> and its bodyClose tags end it after the entry script; base follows the viewport before the import map", async () => {
  const { hamur, fetch } = await builtFetch(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { head: {
      base: { href: "/docs/" },
      noscript: [{ innerHTML: "<p>no js</p>", tagPosition: "bodyOpen" }],
      script: [{ src: "/late.js", tagPosition: "bodyClose" }],
    } } }));`,
  )
  const html = await (await fetch("/")).text()
  expect(html).toContain('<body><noscript data-hamur-head><p>no js</p></noscript><div id="__hamur">')
  expect(html).toContain(
    `<script type="module" src="${hamur.manifest.entry}" fetchpriority="low"></script><script src="/late.js" data-hamur-head></script></body></html>`,
  )
  expect(html.indexOf('name="viewport"')).toBeLessThan(html.indexOf('<base href="/docs/" data-hamur-head>'))
  expect(html.indexOf('<base href="/docs/"')).toBeLessThan(html.indexOf('<script type="importmap"'))
  expect(html.indexOf("__hamur_payload")).toBeLessThan(html.indexOf("/late.js"))
})

test("a page with meta.ssr false answers the shell with an empty root", async () => {
  const { fetch } = await builtFetch(pages)
  const html = await (await fetch("/spa")).text()
  expect(html).toContain('<div id="__hamur"></div>')
  expect(html).not.toContain("<h1>spa</h1>")
  expect(JSON.parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!).serverRendered).toBe(false)
})

async function quietly<T>(run: () => Promise<T>): Promise<T> {
  const original = console.error
  console.error = () => {}
  try {
    return await run()
  } finally {
    console.error = original
  }
}

/** A server plugin that collects every log record; `errors()` are the `err` values of the `error` and `fatal` ones. */
function memoryLog() {
  const records: LogRecord[] = []
  const plugin = {
    name: "memory-log",
    load: async () =>
      ({
        default: (server: HamurServer) => void server.addLogSink({ write: (record) => void records.push(record) }),
      }) as never,
  }
  return {
    records,
    plugin,
    errors: () =>
      records.filter((record) => record.level === "error" || record.level === "fatal").map((record) => record.err),
  }
}

test("a render error answers 500 and production hides the message", async () => {
  const { fetch } = await builtFetch({ "app/pages/index.ts": `export default () => { throw new Error("boom"); };` })
  const response = await quietly(() => fetch("/"))
  expect(response.status).toBe(500)
  const html = await response.text()
  expect(html).toContain("Internal Server Error")
  expect(html).not.toContain("boom")
})

test("an unknown path answers 404 with the built-in page when the app has no error page", async () => {
  const { fetch } = await builtFetch(pages)
  const response = await fetch("/missing", { headers: { accept: "text/html" } })
  expect(response.status).toBe(404)
  expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
  const html = await response.text()
  expect(html).toContain("<h1>404</h1>")
  expect(html).toContain("<p>Not Found</p>")
})

test("app/error.<ext> renders through the adapter with error as a prop and keeps the status", async () => {
  const { fetch } = await builtFetch({
    ...pages,
    "app/pages/boom.ts": `export default () => { throw new Error("secret"); };`,
    "app/error.ts": `export default (props: any) => "<h1>custom " + props.error.status + ": " + props.error.message + "</h1>";`,
  })
  const missing = await fetch("/missing", { headers: { accept: "text/html" } })
  expect(missing.status).toBe(404)
  const html = await missing.text()
  expect(html).toContain('<div id="__hamur"><h1>custom 404: Not Found</h1></div>')
  expect(html).toContain('"error":{"status":404,"message":"Not Found","url":"/missing"}')
  expect(html).toMatch(/<script type="module" src="\/_hamur\/[0-9a-f]{16}\.js" fetchpriority="low"><\/script><\/body>/)
  const boom = await quietly(() => fetch("/boom"))
  expect(boom.status).toBe(500)
  const boomHtml = await boom.text()
  expect(boomHtml).toContain("custom 500: Internal Server Error")
  expect(boomHtml).not.toContain("secret")
})

const adapterWithErrorPage = {
  "node_modules/@hamur/adapter-fake/adapter.js": `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", errorPage: "@hamur/adapter-fake/error-page", peers: [] };`,
  "node_modules/@hamur/adapter-fake/package.json": JSON.stringify({
    name: "@hamur/adapter-fake",
    version: "1.0.0",
    type: "module",
    exports: {
      "./adapter": "./adapter.js",
      "./client": "./client.js",
      "./server": "./server.js",
      "./error-page": "./error-page.js",
    },
  }),
  "node_modules/@hamur/adapter-fake/error-page.js": `export default (props) => "<h1>adapter " + props.error.status + "</h1>";`,
}

test("the adapter's errorPage renders when the app has no app/error.<ext>", async () => {
  const { fetch } = await builtFetch({ ...pages, ...adapterWithErrorPage })
  const missing = await fetch("/missing", { headers: { accept: "text/html" } })
  expect(missing.status).toBe(404)
  const html = await missing.text()
  expect(html).toContain('<div id="__hamur"><h1>adapter 404</h1></div>')
  expect(html).toMatch(/<script type="module" src="\/_hamur\/[0-9a-f]{16}\.js" fetchpriority="low"><\/script><\/body>/)
})

test("app/error.<ext> wins over the adapter's errorPage", async () => {
  const { fetch } = await builtFetch({
    ...pages,
    ...adapterWithErrorPage,
    "app/error.ts": `export default () => "<h1>app page</h1>";`,
  })
  const html = await (await fetch("/missing", { headers: { accept: "text/html" } })).text()
  expect(html).toContain('<div id="__hamur"><h1>app page</h1></div>')
  expect(html).not.toContain("adapter 404")
})

const thrower = (error: () => unknown): LazyRoute => ({
  name: "index",
  path: "/",
  children: [],
  component: async () => ({
    default: () => {
      throw error()
    },
  }),
})

const throwingAdapter = {
  render: async (ctx: { tree: { components: Array<{ component: unknown; props?: object }> } }) => {
    const [first] = ctx.tree.components
    return { body: (first!.component as (props?: object) => string)(first!.props) }
  },
}

test("page:error gets the error; in dev the error prop and the payload carry the original stack", async () => {
  const seen: unknown[] = []
  const original = new Error("broken")
  const handler = createAppHandler({
    routes: [thrower(() => original)],
    adapter: throwingAdapter,
    rootId: "__hamur",
    errorPage: (props: { error: { stack?: string } }) => `<pre>${props.error.stack}</pre>`,
    dev: true,
  })
  handler.hooks.hook("page:error", (error) => void seen.push(error))
  const html = await quietly(async () => (await handler.fetch(new Request("http://localhost/"))).text())
  expect(seen).toHaveLength(1)
  expect((seen[0] as { status: number; cause: unknown }).status).toBe(500)
  expect((seen[0] as { cause: unknown }).cause).toBe(original)
  const payload = parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as {
    error: { message: string; stack: string }
  }
  expect(payload.error.message).toBe("broken")
  expect(payload.error.stack).toBe(original.stack!)
  expect(html).toContain("<pre>Error: broken")
})

test("outside dev the error prop has no stack", async () => {
  const handler = createAppHandler({
    routes: [thrower(() => new Error("broken"))],
    adapter: throwingAdapter,
    rootId: "__hamur",
    errorPage: () => "x",
  })
  const html = await quietly(async () => (await handler.fetch(new Request("http://localhost/"))).text())
  expect(html).toContain('"error":{"status":500,"message":"Internal Server Error","url":"/","route":"index"}')
})

test("the error page's error carries the matched route and the thrown data; a URL no route matches has no route", async () => {
  const route: LazyRoute = {
    ...thrower(() => createError({ status: 404, message: "gone", data: { slug: "a" } })),
    name: "blog-slug",
    path: "/blog/:slug",
  }
  const errorPage = (props: { error: { route?: string; status: number; data?: { slug: string } } }) =>
    `<h1>${props.error.route} ${props.error.status} ${props.error.data?.slug}</h1>`
  const handler = createAppHandler({ routes: [route], adapter: throwingAdapter, rootId: "r", errorPage })
  const html = await (
    await handler.fetch(new Request("http://localhost/blog/a", { headers: { accept: "text/html" } }))
  ).text()
  expect(html).toContain("<h1>blog-slug 404 a</h1>")
  expect((parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as { error: unknown }).error).toEqual({
    status: 404,
    message: "gone",
    data: { slug: "a" },
    route: "blog-slug",
    url: "/blog/a",
  })
  expect(
    await (await handler.fetch(new Request("http://localhost/nope", { headers: { accept: "text/html" } }))).text(),
  ).toContain("<h1>undefined 404 undefined</h1>")
  const catchAll: LazyRoute = {
    ...thrower(() => createError({ status: 404, message: "gone", data: { slug: "x" } })),
    name: "path",
    path: "/**:path",
  }
  const neutral = createAppHandler({ routes: [catchAll], adapter: throwingAdapter, rootId: "r", errorPage })
  expect(
    await (await neutral.fetch(new Request("http://localhost/a/b", { headers: { accept: "text/html" } }))).text(),
  ).toContain("<h1>path 404 x</h1>")
  expect(
    await (
      await neutral.fetch(markNotFound(new Request("http://localhost/a/b", { headers: { accept: "text/html" } })))
    ).text(),
  ).toContain("<h1>undefined 404 undefined</h1>")
})

test('the error page of /x gets url "/x" under app.baseURL too', async () => {
  const route: LazyRoute = { ...thrower(() => createError({ status: 404, message: "gone" })), name: "x", path: "/x" }
  const errorPage = (props: { error: { url: string } }) => `<h1>${props.error.url}</h1>`
  const based = createAppHandler({
    routes: [route],
    adapter: throwingAdapter,
    rootId: "r",
    errorPage,
    baseURL: "/base/",
  })
  const html = await (
    await based.fetch(new Request("http://localhost/base/x", { headers: { accept: "text/html" } }))
  ).text()
  expect(html).toContain("<h1>/x</h1>")
})

const treeAdapter = {
  render: async (ctx: { tree: { error?: Error; components: Array<{ component: unknown }> } }) => {
    if (!ctx.tree.error) (ctx.tree.components[0]!.component as () => string)()
    return { body: `<pre>${ctx.tree.error?.stack}</pre>` }
  },
}

test("the tree's error carries a stack in dev only", async () => {
  const route = thrower(() => createError({ status: 404, message: "gone" }))
  const production = createAppHandler({ routes: [route], adapter: treeAdapter, rootId: "r", errorPage: () => "x" })
  expect(await (await production.fetch(new Request("http://localhost/"))).text()).toContain("<pre>undefined</pre>")
  const dev = createAppHandler({ routes: [route], adapter: treeAdapter, rootId: "r", errorPage: () => "x", dev: true })
  expect(await (await dev.fetch(new Request("http://localhost/"))).text()).toContain("<pre>HamurError: gone")
})

test("an error page gets a default title below the app head, which wins", async () => {
  const route = thrower(() => createError({ status: 404 }))
  const plain = createAppHandler({ routes: [route], adapter: throwingAdapter, rootId: "r", errorPage: () => "x" })
  expect(await (await plain.fetch(new Request("http://localhost/"))).text()).toContain("<title>404 Not Found</title>")
  const templated = createAppHandler({
    routes: [route],
    adapter: throwingAdapter,
    rootId: "r",
    errorPage: () => "x",
    head: { titleTemplate: "%s | App" },
  })
  expect(await (await templated.fetch(new Request("http://localhost/"))).text()).toContain(
    "<title>404 Not Found | App</title>",
  )
  const titled = createAppHandler({
    routes: [route],
    adapter: throwingAdapter,
    rootId: "r",
    errorPage: () => "x",
    head: { title: "App" },
  })
  expect(await (await titled.fetch(new Request("http://localhost/"))).text()).toContain("<title>App</title>")
})

test("a request marked for the prerender 404 answers a plain 404 without matching a route", async () => {
  const route = thrower(() => createError({ status: 418, message: "matched" }))
  const handler = createAppHandler({
    routes: [route],
    adapter: throwingAdapter,
    rootId: "r",
    errorPage: (props: { error: { message: string } }) => props.error.message,
  })
  const request = new Request("http://localhost/")
  expect(await (await handler.fetch(request)).text()).toContain("matched")
  const response = await handler.fetch(markNotFound(new Request("http://localhost/")))
  expect(response.status).toBe(404)
  const html = await response.text()
  expect(html).toContain("Not Found")
  expect(html).not.toContain("matched")
  expect((await handler.fetch(request)).status).toBe(418)
})

test("a thrown createError keeps its status, message and data", async () => {
  const handler = createAppHandler({
    routes: [thrower(() => createError({ status: 418, message: "short and stout" }))],
    adapter: throwingAdapter,
    rootId: "r",
  })
  const response = await handler.fetch(new Request("http://localhost/"))
  expect(response.status).toBe(418)
  expect(await response.text()).toContain("<p>short and stout</p>")
})

test("an unexpected Error is 500; dev shows the message and stack, production does not", async () => {
  const routes = [thrower(() => new Error("<db> down"))]
  const prod = createAppHandler({ routes, adapter: throwingAdapter, rootId: "r" })
  const dev = createAppHandler({ routes, adapter: throwingAdapter, rootId: "r", dev: true })
  const hidden = await quietly(() => prod.fetch(new Request("http://localhost/")))
  expect(hidden.status).toBe(500)
  const hiddenHtml = await hidden.text()
  expect(hiddenHtml).toContain("<p>Internal Server Error</p>")
  expect(hiddenHtml).not.toContain("down")
  const shown = await quietly(() => dev.fetch(new Request("http://localhost/")))
  expect(shown.status).toBe(500)
  const shownHtml = await shown.text()
  expect(shownHtml).toContain("<p>&lt;db&gt; down</p>")
  expect(shownHtml).toContain("<pre>")
})

test("a malformed path is 400", async () => {
  const handler = createAppHandler({ routes: [route("index", "/")], adapter: throwingAdapter, rootId: "r" })
  expect((await handler.fetch(new Request("http://localhost/%E0%A4%A"))).status).toBe(400)
})

test("a failing error page falls back to the built-in page", async () => {
  const handler = createAppHandler({
    routes: [thrower(() => createError({ status: 403 }))],
    adapter: {
      render: async (ctx) => (ctx.tree.error ? Promise.reject(new Error("no")) : throwingAdapter.render(ctx)),
    },
    rootId: "r",
    errorPage: () => "x",
  })
  const response = await quietly(() => handler.fetch(new Request("http://localhost/")))
  expect(response.status).toBe(403)
  expect(await response.text()).toContain("<h1>403</h1>")
})

const route = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
}

test("a stream body is piped between the document start and end, and render:html sees the parts first", async () => {
  const seen: unknown[] = []
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: { render: async () => ({ body: streamOf(["<p>a", "b</p>"]) }) },
    rootId: "__hamur",
  })
  handler.hooks.hook("render:html", (parts) => {
    seen.push({ ...parts })
    parts.head.push("<meta name='hooked'>")
    parts.bodyAppend.push("<i>tail</i>")
  })
  const response = await handler.fetch(new Request("http://localhost/"))
  expect(response.body).toBeInstanceOf(ReadableStream)
  const html = await response.text()
  expect(html).toContain("<meta name='hooked'>")
  expect(html).toContain('<div id="__hamur"><p>ab</p></div>')
  expect(html.indexOf("<i>tail</i>")).toBeGreaterThan(html.indexOf("</p>"))
  expect(seen).toHaveLength(1)
  expect(seen[0]).toMatchObject({ htmlAttrs: "", bodyAttrs: "", bodyPrepend: [], body: "" })
})

test("a streamed document is byte-identical to the string one", async () => {
  const chunks = ["<p>é", "", "😀</p>", "<i>\uD800</i>"]
  const page = (stream: boolean) =>
    createAppHandler({
      routes: [route("index", "/")],
      adapter: { render: async () => ({ body: stream ? streamOf(chunks) : chunks.join("") }) },
      rootId: "r",
      head: { title: "ç" },
    })
  const expected = new Uint8Array(await (await page(false).fetch(new Request("http://localhost/"))).arrayBuffer())
  expect(new Uint8Array(await (await page(true).fetch(new Request("http://localhost/"))).arrayBuffer())).toEqual(
    expected,
  )
})

test("a reader that cancels a streamed document cancels the adapter's stream with its reason", async () => {
  const cancelled = Promise.withResolvers<unknown>()
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: {
      render: async () => ({
        body: new ReadableStream<Uint8Array>({
          pull: () => new Promise(() => {}),
          cancel: (reason) => cancelled.resolve(reason),
        }),
      }),
    },
    rootId: "r",
  })
  const reader = (await handler.fetch(new Request("http://localhost/"))).body!.getReader()
  expect(new TextDecoder().decode((await reader.read()).value)).toStartWith("<!DOCTYPE html>")
  await reader.cancel("left")
  expect(await cancelled.promise).toBe("left")
})

test("the #teleports entry goes right after the app root and the body entry after the scripts, for a string and a streamed body", async () => {
  const teleports = { "#teleports": '<p id="m">x</p>', body: "<b>late</b>", "#other": "<i>left alone</i>" }
  for (const body of ["<p>app</p>", streamOf(["<p>app", "</p>"])]) {
    const handler = createAppHandler({
      routes: [route("index", "/")],
      adapter: { render: async () => ({ body, teleports }) },
      rootId: "r",
    })
    handler.hooks.hook("render:html", (parts) => void parts.bodyAppend.push("<s></s>"))
    const html = await (await handler.fetch(new Request("http://localhost/"))).text()
    expect(html).toMatch(
      /<div id="r"><p>app<\/p><\/div><div id="teleports"><p id="m">x<\/p><\/div><script>[^<]*<[^]*?<\/script><script [^>]*id="__hamur_payload">.*<\/script><s><\/s><b>late<\/b><\/body><\/html>$/,
    )
    expect(html).not.toContain("left alone")
  }
})

test("a streamed adapter can fill teleports until its stream ends, and the document reads them then", async () => {
  const teleports: Record<string, string> = {}
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: {
      render: async () => ({
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("<p>app</p>"))
            teleports["#teleports"] = "<u>late</u>"
            controller.close()
          },
        }),
        teleports,
      }),
    },
    rootId: "r",
  })
  expect(await (await handler.fetch(new Request("http://localhost/"))).text()).toContain(
    '<div id="teleports"><u>late</u></div><script',
  )
})

test("app.teleportId, teleportTag and teleportAttrs name the element; without a #teleportId entry nothing is written", async () => {
  const page = (teleports?: Record<string, string>) =>
    createAppHandler({
      routes: [route("index", "/")],
      adapter: { render: async () => ({ body: "<p>app</p>", ...(teleports ? { teleports } : {}) }) },
      rootId: "r",
      teleport: { id: "modals", tag: "aside", attrs: { class: 'a"b', "data-x": "1" } },
    })
  const html = await (await page({ "#modals": "<p>m</p>" }).fetch(new Request("http://localhost/"))).text()
  expect(html).toContain('</div><aside id="modals" class="a&quot;b" data-x="1"><p>m</p></aside><script')
  const none = await (await page({ "#teleports": "<p>m</p>" }).fetch(new Request("http://localhost/"))).text()
  expect(none).not.toContain("<aside")
  expect(none).not.toContain("<p>m</p>")
  expect(await (await page().fetch(new Request("http://localhost/"))).text()).toContain("<p>app</p></div><script")
})

test("app.rootTag and rootAttrs shape the root element, which closes with its tag before the teleport element", async () => {
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: { render: async () => ({ body: "<p>app</p>", teleports: { "#teleports": "<i>t</i>" } }) },
    rootId: "r",
    root: { tag: "main", attrs: { class: 'a"b', "data-x": "1" } },
  })
  const html = await (await handler.fetch(new Request("http://localhost/"))).text()
  expect(html).toContain(
    '<main id="r" class="a&quot;b" data-x="1"><p>app</p></main><div id="teleports"><i>t</i></div><script',
  )
})

test("render:html can change a string body", async () => {
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: { render: async () => ({ body: "<p>x</p>" }) },
    rootId: "r",
  })
  handler.hooks.hook("render:html", (parts) => {
    parts.body = parts.body.toUpperCase()
  })
  expect(await (await handler.fetch(new Request("http://localhost/"))).text()).toContain('<div id="r"><P>X</P></div>')
})

test("stream: true is passed to the adapter by default and can be turned off", async () => {
  const flags: boolean[] = []
  const adapter = { render: async (ctx: { stream: boolean }) => (flags.push(ctx.stream), { body: "" }) }
  await createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r" }).fetch(
    new Request("http://localhost/"),
  )
  await createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r", stream: false }).fetch(
    new Request("http://localhost/"),
  )
  expect(flags).toEqual([true, false])
})

/** As `@hamur/adapter-react` renders: the shell, then a `Suspense` child that sets `og:title` and a header as it resolves, one event-loop turn after the render returns, whatever the load; with `stream` false it waits for the child first. */
function suspenseAdapter(flags: boolean[] = []) {
  const encoder = new TextEncoder()
  return {
    render: async (ctx: RenderContext) => {
      flags.push(ctx.stream)
      const child = new Promise((resolve) => setImmediate(() => setImmediate(resolve))).then(() => {
        ctx.head.push({ meta: [{ property: "og:title", content: "Late" }] })
        useResponseHeader(ctx.app, "x-a").set("1")
        return "<p>child</p>"
      })
      if (!ctx.stream) await child
      return {
        body: new ReadableStream<Uint8Array>({
          async start(controller) {
            controller.enqueue(encoder.encode("<p>shell</p>"))
            controller.enqueue(encoder.encode(await child))
            controller.close()
          },
        }),
      }
    },
  }
}

const headOf = (html: string) => html.slice(0, html.indexOf("</head>"))

test("a page under routeRules stream: false answers with content-length and one body while a sibling streams", async () => {
  const flags: boolean[] = []
  const handler = createAppHandler({
    routes: [route("report", "/report"), route("feed", "/feed")],
    adapter: suspenseAdapter(flags),
    rootId: "r",
    routeRules: { "/report": { stream: false } },
  })
  using server = Bun.serve({ port: 0, fetch: (request) => handler.fetch(request) })
  const get = (path: string) => fetch(new URL(path, server.url), { headers: { accept: "text/html" } })
  const report = await get("/report")
  const reportHtml = await report.text()
  expect(report.headers.get("content-length")).toBe(String(new TextEncoder().encode(reportHtml).byteLength))
  expect(report.headers.get("x-a")).toBe("1")
  expect(reportHtml).toContain('<div id="r"><p>shell</p><p>child</p></div>')
  const feed = await get("/feed")
  expect(feed.headers.get("content-length")).toBeNull()
  expect(feed.headers.get("x-a")).toBeNull()
  expect(await feed.text()).toContain('<div id="r"><p>shell</p><p>child</p></div>')
  expect(flags).toEqual([false, true])
})

test("HEAD answers a streamed page and a buffered page with the status and headers of GET and no body", async () => {
  const flags: boolean[] = []
  const handler = createAppHandler({
    routes: [route("report", "/report"), route("feed", "/feed")],
    adapter: suspenseAdapter(flags),
    rootId: "r",
    routeRules: { "/report": { stream: false } },
  })
  using server = Bun.serve({ port: 0, fetch: (request) => handler.fetch(request) })
  for (const path of ["/feed", "/report"]) {
    const get = await fetch(new URL(path, server.url), { headers: { accept: "text/html" } })
    const head = await fetch(new URL(path, server.url), { method: "HEAD", headers: { accept: "text/html" } })
    expect(head.status).toBe(get.status)
    expect(head.headers.get("content-type")).toBe(get.headers.get("content-type"))
    expect(await head.text()).toBe("")
    await get.text()
  }
  const direct = await handler.fetch(
    new Request("http://localhost/feed", { method: "HEAD", headers: { accept: "text/html" } }),
  )
  expect(direct.status).toBe(200)
  expect(direct.body).toBeNull()
})

test("a user-agent that app.htmlLimitedBots matches gets the streamed render read to its end, whose <head> holds the og:title a Suspense child set", async () => {
  const flags: boolean[] = []
  const handler = createAppHandler({ routes: [route("feed", "/feed")], adapter: suspenseAdapter(flags), rootId: "r" })
  const get = (agent: string) =>
    handler.fetch(new Request("http://localhost/feed", { headers: { accept: "text/html", "user-agent": agent } }))
  const bot = await get("facebookexternalhit/1.1")
  const botHtml = await bot.text()
  expect(headOf(botHtml)).toContain("og:title")
  expect(bot.headers.get("x-a")).toBe("1")
  const person = await (await get("Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0")).text()
  expect(headOf(person)).not.toContain("og:title")
  const google = await (await get("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).text()
  expect(headOf(google)).not.toContain("og:title")
  expect(flags).toEqual([true, true, true])
  expect(HTML_LIMITED_BOTS.test("Twitterbot/1.0")).toBe(true)

  const open = createAppHandler({
    routes: [route("feed", "/feed")],
    adapter: suspenseAdapter(flags),
    rootId: "r",
    htmlLimitedBots: false,
  })
  await (
    await open.fetch(
      new Request("http://localhost/feed", {
        headers: { accept: "text/html", "user-agent": "facebookexternalhit/1.1" },
      }),
    )
  ).text()
  expect(flags.at(-1)).toBe(true)
})

test("HEAD, swr, cache, prerender and a prerendered request are read to the end of the streamed render; the rule, the adapter's default and a script-free page set ctx.stream", async () => {
  const flags: boolean[] = []
  const paths = ["/on", "/plain", "/swr", "/cache", "/prerendered", "/uncached"]
  const routes = paths.map((path) => route(path.slice(1), path))
  const routeRules: RouteRuleTable = {
    "/on": { stream: true },
    "/swr": { swr: 60 },
    "/cache": { cache: { maxAge: 60 } },
    "/prerendered": { prerender: true },
    "/uncached": { swr: 60, cache: false },
  }
  const handler = createAppHandler({ routes, adapter: suspenseAdapter(flags), rootId: "r", routeRules })
  const whole = async (request: Request) => {
    const response = await handler.fetch(request)
    const html = await response.text()
    return response.headers.get("x-a") === "1" && (request.method === "HEAD" || headOf(html).includes("og:title"))
  }
  const page = (path: string, method = "GET") =>
    new Request(`http://localhost${path}`, { method, headers: { accept: "text/html" } })
  const seen: Record<string, boolean> = {}
  for (const path of paths) seen[path] = await whole(page(path))
  seen.HEAD = await whole(page("/plain", "HEAD"))
  seen.prerender = await whole(markPrerender(page("/plain")))
  expect(seen).toEqual({
    "/on": false,
    "/plain": false,
    "/swr": true,
    "/cache": true,
    "/prerendered": true,
    "/uncached": false,
    HEAD: true,
    prerender: true,
  })
  expect(flags.splice(0)).toEqual([true, true, true, true, true, true, true, true])

  const vue = createAppHandler({ routes, adapter: suspenseAdapter(flags), rootId: "r", routeRules, stream: false })
  for (const path of ["/on", "/plain"]) await vue.fetch(page(path)).then((response) => response.text())
  expect(flags.splice(0)).toEqual([true, false])

  const bare = createAppHandler({ routes, adapter: suspenseAdapter(flags), rootId: "r", routeRules, scripts: false })
  await bare.fetch(page("/on")).then((response) => response.text())
  expect(flags).toEqual([false])
})

test("in hamur dev a header a streamed page sets after its shell is dropped with the line that names the path; a buffered one is kept", async () => {
  const run = async (dev: boolean, agent = "") => {
    const lines: string[] = []
    const handler = createAppHandler({
      routes: [route("feed", "/feed")],
      adapter: suspenseAdapter(),
      rootId: "r",
      dev,
      writeLine: (_level, line) => void lines.push(line),
    })
    const response = await handler.fetch(
      new Request("http://localhost/feed", { headers: { accept: "text/html", "user-agent": agent } }),
    )
    await response.text()
    return { header: response.headers.get("x-a"), lines: lines.filter((line) => line.includes("x-a")) }
  }
  expect(await run(true)).toEqual({
    header: null,
    lines: [
      "[hamur] " +
        diagnostic(
          "HAMUR_W2013",
          'useResponseHeader("x-a") set after the response started streaming on /feed; ignored',
        ),
    ],
  })
  expect(await run(false)).toEqual({ header: null, lines: [] })
  expect(await run(true, "Slackbot-LinkExpanding 1.0")).toEqual({ header: "1", lines: [] })
})

const delay = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))

/** Renders `page.slow` as its settled value or a fallback, as `Await` would; a stream when `ctx.stream`, else a string. */
function deferredAdapter(asString = false) {
  const encoder = new TextEncoder()
  return {
    render: async (ctx: RenderContext) => {
      const slow = (ctx.payload.reads as Record<string, Record<string, Promise<unknown>>>).page?.slow
      const settled = slow && settledOf(slow)
      const html = !settled
        ? "<p>loading</p>"
        : settled.status === "fulfilled"
          ? `<p>${String(settled.value)}</p>`
          : `<p>failed</p>`
      if (asString || !ctx.stream) return { body: html }
      return {
        body: new ReadableStream<Uint8Array>({
          start: (controller) => (controller.enqueue(encoder.encode(html)), controller.close()),
        }),
      }
    },
  }
}

const ENTRY_MANIFEST = { entry: "/_hamur/e.js", css: [], routes: {} }
const pendingPayloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload"[^>]*>(.*?)<\/script>/)![1]!, undefined, undefined, new Map()) as {
    data: Record<string, Record<string, unknown>>
    reads: Record<string, Record<string, unknown>>
  }

const gate = <T>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => (resolve = done))
  return { promise, resolve }
}

/** Reads the first chunk, then calls `afterFirst`, then reads the rest: what a page sends before a value settles is the first chunk. */
async function readStaged(response: Response, afterFirst: () => void) {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const head = await reader.read()
  const first = decoder.decode(head.value, { stream: true })
  afterFirst()
  let html = first
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
    html += decoder.decode(chunk.value, { stream: true })
  return { html, first }
}

test("a streamed page with a read that has ended and a slow lazy one sends its first chunk before slow settles and the resolve script of slow after the entry, last", async () => {
  for (const asString of [false, true]) {
    const slow = gate<number>()
    const handler = createAppHandler({
      routes: [readRoute("page", "/", { fast: () => 1, slow: { fn: () => slow.promise, lazy: true } })],
      adapter: deferredAdapter(asString),
      rootId: "r",
      manifest: ENTRY_MANIFEST,
    })
    const response = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
    const { html, first } = await readStaged(response, () => slow.resolve(2))
    expect(first).not.toContain("__hamur_resolve")
    expect(html).toContain('<div id="r"><p>loading</p></div>')
    const page = pendingPayloadOf(html).reads.page!
    expect(page.fast).toBe(1)
    expect(page.slow).toBeInstanceOf(Promise)
    expect(html).toContain('"slow":["$Q",0]')
    const script = '<script>(self.__hamur_resolve||=[]).push([0,0,"2"])</script>'
    expect(html.indexOf(script)).toBeGreaterThan(html.indexOf('<script type="module" src="/_hamur/e.js"'))
    expect(html.endsWith(`${script}</body></html>`)).toBe(true)
  }
})

test("a bot's buffered page waits for its deferred values: the value is in the HTML, the payload holds the settled tag, and no resolve script is written", async () => {
  const handler = createAppHandler({
    routes: [readRoute("page", "/", { fast: () => 1, slow: { fn: () => delay(50, 2), lazy: true } })],
    adapter: deferredAdapter(),
    rootId: "r",
    manifest: ENTRY_MANIFEST,
  })
  const html = await (
    await handler.fetch(
      new Request("http://localhost/", { headers: { accept: "text/html", "user-agent": "facebookexternalhit/1.1" } }),
    )
  ).text()
  expect(html).toContain('<div id="r"><p>2</p></div>')
  expect(html).toContain('"slow":["$Q",0,0,2]')
  expect(html).not.toContain("__hamur_resolve")
  expect(settledOf(payloadOf(html).reads.page.slow)).toEqual({ status: "fulfilled", value: 2 })
})

test("under app.streamTimeout a value that never settles is rejected with 504 Deferred value timed out, a rejection is masked, every script carries the nonce, and the stream then ends", async () => {
  const lines: string[] = []
  const handler = createAppHandler({
    routes: [
      readRoute("page", "/", {
        bad: { fn: () => delay(50, undefined).then(throwing(new Error("secret detail"))), lazy: true },
        slow: { fn: () => new Promise(() => {}), lazy: true },
      }),
    ],
    adapter: deferredAdapter(),
    rootId: "r",
    manifest: ENTRY_MANIFEST,
    streamTimeout: 200,
    server: { csp: resolveCsp({}) },
    writeLine: (_level, line) => void lines.push(line),
  })
  const start = performance.now()
  const response = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  const html = await response.text()
  const end = performance.now() - start
  // real clock: app.streamTimeout (200 ms) is the behaviour under test; the upper bound is ten times it
  expect(end).toBeGreaterThanOrEqual(190)
  expect(end).toBeLessThan(2000)
  const nonce = html.match(/<meta property="csp-nonce" nonce="([^"]+)">/)![1]!
  const scripts = [
    ...html.matchAll(
      /<script nonce="([^"]+)">\(self\.__hamur_resolve\|\|=\[\]\)\.push\(\[(\d),(\d),("(?:[^"\\]|\\.)*")\]\)<\/script>/g,
    ),
  ]
  expect(scripts.map(([, n, id, state]) => [n, id, state])).toEqual([
    [nonce, "0", "1"],
    [nonce, "1", "1"],
  ])
  const [bad, slow] = scripts.map(
    (match) => parse(JSON.parse(match[4]!) as string) as { status: number; message: string },
  )
  expect(bad!.status).toBe(500)
  expect(html).not.toContain("secret detail")
  expect([slow!.status, slow!.message]).toEqual([504, "Deferred value timed out"])
  expect(html.endsWith("</script></body></html>")).toBe(true)
})

test("a value that settles after the render but before the payload is written pending and gets its script, as the HTML showed its fallback", async () => {
  let release!: (value: number) => void
  const gate = new Promise<number>((resolve) => (release = resolve))
  const adapter = {
    render: async (ctx: RenderContext) => {
      const slow = (ctx.payload.reads as Record<string, Record<string, Promise<unknown>>>).page!.slow!
      const html = settledOf(slow) ? "<p>value</p>" : "<p>loading</p>"
      ctx.app.hooks.hook("page:finish", async () => {
        release(2)
        await delay(10, undefined)
      })
      return { body: html }
    },
  }
  const handler = createAppHandler({
    routes: [readRoute("page", "/", { slow: { fn: () => gate, lazy: true } })],
    adapter,
    rootId: "r",
    manifest: ENTRY_MANIFEST,
  })
  const html = await (
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  ).text()
  expect(html).toContain('<div id="r"><p>loading</p></div>')
  expect(html).toContain('"slow":["$Q",0]')
  expect(html.endsWith('<script>(self.__hamur_resolve||=[]).push([0,0,"2"])</script></body></html>')).toBe(true)
})

test("a page that redirects from its render stops its deferred values: no 504 later, and a late rejection is not logged", async () => {
  const lines: string[] = []
  let seen: Promise<unknown> | undefined
  const adapter = {
    render: async (ctx: RenderContext) => {
      seen = (ctx.payload.reads as Record<string, Record<string, Promise<unknown>>>).page!.slow
      throw redirect("/elsewhere")
    },
  }
  const reads = {
    slow: { fn: () => new Promise(() => {}) },
    late: { fn: () => delay(40, undefined).then(throwing(new Error("late failure"))) },
  }
  const handler = createAppHandler({
    routes: [
      {
        ...route("page", "/"),
        component: async () => ({ default: "page", reads }) as unknown as PageModule,
        reads: { slow: { code: true, lazy: true }, late: { code: true, lazy: true } },
      },
    ],
    adapter,
    rootId: "r",
    manifest: ENTRY_MANIFEST,
    streamTimeout: 20,
    writeLine: (_level, line) => void lines.push(line),
  })
  const response = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  expect(response.status).toBe(302)
  await delay(100, undefined)
  expect(seen).toBeInstanceOf(Promise)
  expect(settledOf(seen!)).toBeUndefined()
  expect(lines.join("\n")).not.toContain("late failure")
})

test("an aborted request stops waiting: a streamed page closes its document, a buffered one answers without waiting for the timeout (600 s here, so waiting for it fails the test)", async () => {
  const routes = [readRoute("page", "/", { slow: { fn: () => new Promise(() => {}), lazy: true } })]
  const handler = createAppHandler({
    routes,
    adapter: deferredAdapter(),
    rootId: "r",
    manifest: ENTRY_MANIFEST,
    streamTimeout: 600_000,
    writeLine: () => {},
  })
  const streamed = new AbortController()
  const response = await handler.fetch(
    new Request("http://localhost/", { signal: streamed.signal, headers: { accept: "text/html" } }),
  )
  streamed.abort()
  const html = await response.text()
  expect(html).not.toContain("__hamur_resolve")
  expect(html.endsWith("</body></html>")).toBe(true)

  const buffered = new AbortController()
  setTimeout(() => buffered.abort(), 20)
  await handler
    .fetch(
      new Request("http://localhost/", {
        signal: buffered.signal,
        headers: { accept: "text/html", "user-agent": "facebookexternalhit/1.1" },
      }),
    )
    .then(
      (answer) => answer.text(),
      () => undefined,
    )
})

describe("blocking = false", () => {
  type Mod = import("../app/loader.ts").LoaderModule
  const dash = (load: Mod["load"]): LazyRoute => {
    const mod: Mod = { load, blocking: false }
    return {
      name: "dash",
      path: "/dash",
      children: [],
      component: async () => ({ default: "dash" }),
      loader: async () => mod,
      sharedLoader: async () => mod,
      loaderFile: "/srv/app/pages/dash.load.ts",
    }
  }
  /** Renders the route's whole data as `Await` would: its value once settled, else a fallback. */
  const adapter = {
    render: async (ctx: RenderContext) => {
      const data = (ctx.payload.data as Record<string, unknown>).dash as Promise<{ stats: number } | undefined>
      const settled = settledOf(data)
      return { body: settled?.status === "fulfilled" ? `<p>${settled.value?.stats}</p>` : "<p>loading</p>" }
    },
  }
  const LINE =
    "[hamur] " +
    diagnostic(
      "HAMUR_W2020",
      "load of app/pages/dash.load.ts has blocking = false and cannot redirect or set the status",
    )
  const page = (agent = "") =>
    new Request("http://localhost/dash", { headers: { accept: "text/html", "user-agent": agent } })

  test("a pending load lets the first chunk out; its whole result is one deferred value with its resolve script last", async () => {
    const result = gate<{ stats: number }>()
    const handler = createAppHandler({
      routes: [dash(() => result.promise)],
      adapter,
      rootId: "r",
      manifest: ENTRY_MANIFEST,
    })
    const response = await handler.fetch(page())
    const { html, first } = await readStaged(response, () => result.resolve({ stats: 7 }))
    expect(response.status).toBe(200)
    expect(first).not.toContain("__hamur_resolve")
    expect(html).toContain('<div id="r"><p>loading</p></div>')
    expect(html).toContain('"dash":["$Q",0]')
    expect(pendingPayloadOf(html).data.dash).toBeInstanceOf(Promise)
    expect(
      html.endsWith('<script>(self.__hamur_resolve||=[]).push([0,0,"{\\"stats\\":7}"])</script></body></html>'),
    ).toBe(true)
  })

  test("an answer sent whole awaits it: the value is in the HTML and the payload holds the settled tag", async () => {
    const handler = createAppHandler({
      routes: [dash(() => delay(50, { stats: 7 }))],
      adapter,
      rootId: "r",
      manifest: ENTRY_MANIFEST,
    })
    const html = await (await handler.fetch(page("facebookexternalhit/1.1"))).text()
    expect(html).toContain('<div id="r"><p>7</p></div>')
    expect(html).toContain('"dash":["$Q",0,0,{"stats":7}]')
    expect(html).not.toContain("__hamur_resolve")
  })

  test("its redirect() gives the dev line and a 200; a status or a header it writes is dropped the same way", async () => {
    const run = async (load: Mod["load"], dev: boolean, agent = "") => {
      const lines: string[] = []
      const handler = createAppHandler({
        routes: [dash(load)],
        adapter,
        rootId: "r",
        manifest: ENTRY_MANIFEST,
        dev,
        writeLine: (_level, line) => void lines.push(line),
      })
      const response = await handler.fetch(page(agent))
      await response.text()
      return {
        status: response.status,
        header: response.headers.get("x-dash"),
        lines: lines.filter((line) => line.includes("blocking = false")),
      }
    }
    const thrown = async () => {
      await delay(20, undefined)
      throw redirect("/login")
    }
    const returned = async () => (await delay(20, undefined), redirect("/login"))
    const status = async (ctx: LoaderContext) => (setResponseStatus(ctx.event, 418), { stats: 1 })
    const header = async (ctx: LoaderContext) => (
      ctx.setHeaders({ "x-dash": "1" }),
      setHeader(ctx.event, "x-dash", "2"),
      { stats: 1 }
    )
    for (const load of [thrown, returned, status, header]) {
      for (const agent of ["", "facebookexternalhit/1.1"])
        expect(await run(load, true, agent)).toEqual({ status: 200, header: null, lines: [LINE] })
      expect(await run(load, false)).toEqual({ status: 200, header: null, lines: [] })
    }
    expect(await run(async () => ({ stats: 1 }), true)).toEqual({ status: 200, header: null, lines: [] })
  })

  test("a cookie an in-process ctx.fetch forwards stays off the answer and gives the dev line, streamed and buffered", async () => {
    for (const agent of ["", "facebookexternalhit/1.1"]) {
      const lines: string[] = []
      const handler = createAppHandler({
        routes: [dash(async ({ fetch }) => (await fetch("/api/k"), { stats: 1 }))],
        serverRoutes: csrfRoutes,
        adapter,
        rootId: "r",
        manifest: ENTRY_MANIFEST,
        dev: true,
        writeLine: (_level, line) => void lines.push(line),
      })
      const response = await handler.fetch(page(agent))
      await response.text()
      expect(response.headers.getSetCookie()).toEqual([])
      expect(lines.filter((line) => line.includes("blocking = false"))).toEqual([LINE])
    }
  })

  test("a rejection is the deferred value's masked rejection; one that outlives a parent's redirect rejects with no unhandled rejection and no log", async () => {
    const lines: string[] = []
    const failing = dash(async () => {
      await delay(20, undefined)
      throw new Error("secret detail")
    })
    const handler = createAppHandler({
      routes: [failing],
      adapter,
      rootId: "r",
      manifest: ENTRY_MANIFEST,
      writeLine: (_level, line) => void lines.push(line),
    })
    const html = await (await handler.fetch(page())).text()
    const [, state, text] = html.match(/push\(\[0,(\d),("(?:[^"\\]|\\.)*")\]\)/)!
    expect(state).toBe("1")
    expect((parse(JSON.parse(text!) as string) as { status: number }).status).toBe(500)
    expect(html).not.toContain("secret detail")

    const late: Mod = {
      load: async () => (await delay(20, undefined), Promise.reject(new Error("late"))),
      blocking: false,
    }
    const parent: LazyRoute = {
      ...loaderRoute("dash", "/dash", () => {
        throw redirect("/elsewhere")
      }),
      children: [
        {
          name: "dash-x",
          path: "/dash/x",
          children: [],
          component: async () => ({ default: "x" }),
          loader: async () => late,
          sharedLoader: async () => late,
        },
      ],
    }
    const away = createAppHandler({
      routes: [parent],
      adapter,
      rootId: "r",
      manifest: ENTRY_MANIFEST,
      writeLine: (_level, line) => void lines.push(line),
    })
    lines.length = 0
    expect(
      (await away.fetch(new Request("http://localhost/dash/x", { headers: { accept: "text/html" } }))).status,
    ).toBe(302)
    await delay(60, undefined)
    expect(lines.join("\n")).not.toContain("late")
  })
})

test("routes are matched below baseURL and the route path excludes it", async () => {
  const paths: string[] = []
  const handler = createAppHandler({
    routes: [route("index", "/"), route("about", "/about")],
    adapter: { render: async (ctx) => (paths.push(ctx.route.path), { body: "" }) },
    rootId: "r",
    baseURL: "/app/",
  })
  expect((await handler.fetch(new Request("http://localhost/app/about"))).status).toBe(200)
  expect((await handler.fetch(new Request("http://localhost/app"))).status).toBe(200)
  expect((await handler.fetch(new Request("http://localhost/about"))).status).toBe(404)
  expect(paths).toEqual(["/about", "/"])
})

const publicFiles = {
  "public/robots.txt": "User-agent: *\n",
  "public/img/pixel.png": "png",
  "public/.well-known/security.txt": "Contact: x\n",
  "secret.txt": "TOP SECRET",
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
}

test("public/ is copied to the output and served with revalidating headers and an ETag", async () => {
  const { app, fetch } = await builtFetch(publicFiles)
  expect(await Bun.file(join(app.root, ".output/public/robots.txt")).text()).toBe("User-agent: *\n")
  expect(await Bun.file(join(app.root, ".output/public/.well-known/security.txt")).exists()).toBe(true)
  const response = await fetch("/robots.txt")
  expect(response.status).toBe(200)
  expect(await response.text()).toBe("User-agent: *\n")
  expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8")
  expect(response.headers.get("cache-control")).toBe("max-age=0, must-revalidate")
  expect(response.headers.get("etag")).toMatch(/^"e-[0-9a-f]{16}"$/)
  expect((await fetch("/img/pixel.png")).headers.get("content-type")).toBe("image/png")
})

test("a matching If-None-Match answers 304", async () => {
  const { app } = await builtFetch(publicFiles)
  const mod = await import(join(app.root, ".output/server/index.mjs"))
  const first = await mod.default.fetch(new Request("http://localhost/robots.txt"))
  const again = await mod.default.fetch(
    new Request("http://localhost/robots.txt", { headers: { "if-none-match": first.headers.get("etag") } }),
  )
  expect(again.status).toBe(304)
  expect(await again.text()).toBe("")
})

test("client assets are served as immutable", async () => {
  const { hamur, fetch } = await builtFetch(publicFiles)
  const response = await fetch(hamur.manifest.entry)
  expect(response.status).toBe(200)
  expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable")
  expect(response.headers.get("content-type")).toContain("javascript")
})

test.each([
  "/../secret.txt",
  "/%2e%2e/secret.txt",
  "/%2e%2e%2fsecret.txt",
  "/..%2Fsecret.txt",
  "/%2Fetc%2Fpasswd",
  "/robots.txt%00.png",
  "/secret.txt",
  "/img",
  "/img/",
])("%s is 404", async (path) => {
  const { fetch } = await builtFetch(publicFiles)
  const response = await fetch(path)
  expect(response.status).toBe(404)
  expect(await response.text()).not.toContain("TOP SECRET")
})

test("files that are not under public stay private and files do not shadow routes", async () => {
  const { fetch } = await builtFetch(publicFiles)
  expect((await fetch("/")).status).toBe(200)
  expect((await fetch("/robots.txt", { method: "POST" })).status).toBe(404)
})

const payloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as {
    data: Record<string, any>
    reads: Record<string, any>
    route: string
  }

const readRoute = (
  name: string,
  path: string,
  declared: Parameters<typeof readsOf>[0] = {},
  children: LazyRoute[] = [],
): LazyRoute => ({ ...route(name, path), children, ...(Object.keys(declared).length ? readsOf(declared) : {}) })

const loaderRoute = (
  name: string,
  path: string,
  load?: (ctx: LoaderContext) => unknown,
  children: LazyRoute[] = [],
): LazyRoute => ({
  name,
  path,
  children,
  component: async () => ({ default: name }),
  ...(load ? { loader: async () => ({ load: typedLoad(load) }) } : {}),
})

const stringAdapter = { render: async () => ({ body: "<p>page</p>" }) }

test("every production payload carries the build id, the page's, the shell's and the error page's; dev has none", async () => {
  const manifest = { entry: "/_hamur/e.js", css: [], routes: {} }
  const expected = new Bun.CryptoHasher("sha256").update(JSON.stringify(manifest)).digest("hex").slice(0, 16)
  const routes = [
    route("index", "/"),
    { ...route("spa", "/spa"), component: async () => ({ default: "spa", meta: { ssr: false } }) },
  ]
  const make = (dev: boolean) =>
    createAppHandler({ routes, adapter: stringAdapter, rootId: "r", manifest, errorPage: () => "x", dev })
  const idOf = async (handler: ReturnType<typeof make>, path: string) =>
    (
      payloadOf(
        await (
          await handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
        ).text(),
      ) as { buildId?: string }
    ).buildId
  const production = make(false)
  for (const path of ["/", "/spa"]) expect(await idOf(production, path)).toBe(expected)
  const dev = make(true)
  for (const path of ["/", "/spa"]) expect(await idOf(dev, path)).toBeUndefined()
})

test("loaders of the matched chain run in parallel and parent() is the only ordering", async () => {
  const events: string[] = []
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const routes = [
    loaderRoute(
      "docs",
      "/docs",
      async () => {
        events.push("parent:start")
        await gate
        events.push("parent:end")
        return { section: "docs", at: new Date(0) }
      },
      [
        loaderRoute("docs-page", "/docs/:page", async ({ parent, params }) => {
          events.push("child:start")
          release()
          const up = await parent<{ section: string }>()
          events.push("child:end")
          return { page: params.page, section: up.section }
        }),
      ],
    ),
  ]
  const handler = createAppHandler({ routes, adapter: stringAdapter, rootId: "r" })
  const response = await handler.fetch(new Request("http://localhost/docs/intro"))
  expect(response.status).toBe(200)
  expect(events).toEqual(["parent:start", "child:start", "parent:end", "child:end"])
  const payload = payloadOf(await response.text())
  expect(payload.route).toBe("docs-page")
  expect(payload.data).toEqual({
    docs: { section: "docs", at: new Date(0) },
    "docs-page": { page: "intro", section: "docs" },
  })
})

test("parent() skips ancestors without a loader and is undefined at the top", async () => {
  const seen: unknown[] = []
  const routes = [
    loaderRoute("a", "/a", () => "A", [
      loaderRoute("a-b", "/a/b", undefined, [
        loaderRoute("a-b-c", "/a/b/c", async ({ parent }) => seen.push(await parent())),
      ]),
    ]),
    loaderRoute("top", "/top", async ({ parent }) => seen.push(await parent())),
  ]
  const handler = createAppHandler({ routes, adapter: stringAdapter, rootId: "r" })
  await handler.fetch(new Request("http://localhost/a/b/c"))
  await handler.fetch(new Request("http://localhost/top"))
  expect(seen).toEqual(["A", undefined])
})

test("the loader context carries its fields", async () => {
  let ctx!: LoaderContext
  const handler = createAppHandler({
    routes: [loaderRoute("post", "/post/:slug", (c) => ((ctx = c), null))],
    adapter: stringAdapter,
    rootId: "r",
    runtimeConfig: { secret: "s", public: { site: "x" } },
    runtime: { name: "bun" },
  })
  const request = new Request("http://localhost/post/hello?tag=a&tag=b")
  await handler.fetch(request)
  expect(ctx.params).toEqual({ slug: "hello" })
  expect(ctx.query).toEqual({ tag: ["a", "b"] })
  expect(ctx.url.href).toBe("http://localhost/post/hello?tag=a&tag=b")
  expect(ctx.route.name).toBe("post")
  expect(ctx.event.request).toBe(request)
  expect(ctx.event.method).toBe("GET")
  expect(ctx.event.params).toEqual({ slug: "hello" })
  expect(ctx.event.runtime).toEqual({ name: "bun" })
  expect(ctx.fetch).not.toBe(globalThis.fetch)
  expect(typeof ctx.fetch.raw).toBe("function")
  expect(ctx.runtimeConfig).toEqual({ secret: "s", public: { site: "x" } })
  expect(typeof ctx.parent).toBe("function")
})

test("a header and a status a read sets reach the document response", async () => {
  const handler = createAppHandler({
    routes: [
      readRoute("index", "/", {
        n: (_input, { event }) => {
          setHeader(event, "x-read", "1")
          event.response.status = 203
          return 1
        },
      }),
    ],
    adapter: stringAdapter,
    rootId: "r",
  })
  const response = await handler.fetch(new Request("http://localhost/"))
  expect(response.status).toBe(203)
  expect(response.headers.get("x-read")).toBe("1")
  expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
})

test("createError in a read renders the error page with its status", async () => {
  const routes = [
    readRoute("post", "/post/:slug", { post: throwing(createError({ status: 404, message: "Post not found" })) }),
  ]
  const plain = await createAppHandler({ routes, adapter: throwingAdapter, rootId: "r" }).fetch(
    new Request("http://localhost/post/x"),
  )
  expect(plain.status).toBe(404)
  expect(await plain.text()).toContain("<p>Post not found</p>")
  const custom = await createAppHandler({
    routes,
    adapter: throwingAdapter,
    rootId: "r",
    errorPage: (props: { error: { status: number; message: string } }) =>
      `<h1>custom ${props.error.status} ${props.error.message}</h1>`,
  }).fetch(new Request("http://localhost/post/x"))
  expect(custom.status).toBe(404)
  expect(await custom.text()).toContain("<h1>custom 404 Post not found</h1>")
})

test("a redirect from a read, returned or thrown, answers a Location response", async () => {
  const handler = createAppHandler({
    routes: [
      readRoute("old", "/old", { go: () => redirect("/new", 301) }),
      readRoute("thrown", "/thrown", { go: throwing(redirect("/login")) }),
    ],
    adapter: stringAdapter,
    rootId: "r",
  })
  const moved = await handler.fetch(new Request("http://localhost/old"))
  expect(moved.status).toBe(301)
  expect(moved.headers.get("location")).toBe("/new")
  const login = await handler.fetch(new Request("http://localhost/thrown"))
  expect(login.status).toBe(302)
  expect(login.headers.get("location")).toBe("/login")
})

test("a redirect to a path outside ASCII sends it percent-encoded from a read, a middleware, a route rule and sendRedirect", async () => {
  const handler = createAppHandler({
    routes: [
      readRoute("read", "/read", { go: () => redirect("/日本") }),
      {
        ...route("middleware", "/middleware"),
        component: async () => ({ default: "page", meta: { middleware: [() => redirect("/日本")] } }),
      },
    ],
    serverRoutes: rawRoutes([
      {
        name: "sent",
        path: "/sent",
        method: "GET",
        handler: async () => ({ default: (event: HamurEvent) => sendRedirect(event, "/日本") }),
      },
    ]),
    routeRules: { "/rule": { redirect: "/日本" } },
    adapter: stringAdapter,
    rootId: "r",
    server: { logLevel: "silent" },
  })
  for (const [path, status] of [
    ["/read", 302],
    ["/middleware", 302],
    ["/rule", 307],
    ["/sent", 302],
  ] as const) {
    const answer = await handler.fetch(new Request(`http://localhost${path}`))
    expect([path, answer.status, answer.headers.get("location")]).toEqual([path, status, "/%E6%97%A5%E6%9C%AC"])
  }
})

test("an absolute redirect to the answered URL on the public origin is a redirect loop", async () => {
  const handler = createAppHandler({
    routes: [
      readRoute("login", "/login", { go: () => redirect("https://example.com/login") }),
      readRoute("away", "/away", { go: () => redirect("https://example.com/login") }),
    ],
    adapter: stringAdapter,
    rootId: "r",
    origin: "https://example.com",
    server: { logLevel: "silent" },
  })
  expect((await handler.fetch(new Request("http://127.0.0.1:3000/login"))).status).toBe(500)
  const away = await handler.fetch(new Request("http://127.0.0.1:3000/away"))
  expect([away.status, away.headers.get("location")]).toEqual([302, "https://example.com/login"])
})

test("on cloudflare a first request without an env does not fix the public origin; the next one's HAMUR_ORIGIN does", async () => {
  const handler = createAppHandler({
    routes: [readRoute("go", "/go", { go: () => redirect("https://example.com/x") })],
    adapter: stringAdapter,
    rootId: "r",
    runtime: { name: "cloudflare" },
    server: { logLevel: "silent" },
  })
  const error = spyOn(console, "error").mockImplementation(() => {})
  try {
    expect((await handler.fetch(new Request("http://127.0.0.1/go"))).status).toBe(500)
  } finally {
    error.mockRestore()
  }
  const pinned = await handler.fetch(new Request("http://127.0.0.1/go"), {
    env: { HAMUR_ORIGIN: "https://example.com" },
  })
  expect([pinned.status, pinned.headers.get("location")]).toEqual([302, "https://example.com/x"])
})

test("a redirect to a named route answers its URL from middleware and a read, under baseURL", async () => {
  const blog: LazyRoute = { ...route("blog", "/blog"), children: [route("blog-slug", "/blog/:slug")] }
  const guarded: LazyRoute = {
    ...route("guarded", "/guarded"),
    component: async () => ({
      default: "guarded",
      meta: { middleware: [() => redirect({ name: "blog-slug", params: { slug: "x" } })] },
    }),
  }
  const make = (baseURL: string) =>
    createAppHandler({
      routes: [
        blog,
        guarded,
        readRoute("old", "/old", {
          go: () => redirect({ name: "blog-slug", params: { slug: "from read" }, query: { a: "1" } }, 301),
        }),
        readRoute("thrown", "/thrown", { go: throwing(redirect({ name: "blog-slug", params: { slug: "t" } })) }),
      ],
      adapter: stringAdapter,
      rootId: "r",
      baseURL,
    })
  for (const [baseURL, prefix] of [
    ["/", ""],
    ["/docs/", "/docs"],
  ] as const) {
    const handler = make(baseURL)
    const get = (path: string) => handler.fetch(new Request(`http://localhost${prefix}${path}`))
    const middleware = await get("/guarded")
    expect([middleware.status, middleware.headers.get("location")]).toEqual([302, `${prefix}/blog/x`])
    const moved = await get("/old")
    expect([moved.status, moved.headers.get("location")]).toEqual([301, `${prefix}/blog/from%20read?a=1`])
    expect((await get("/thrown")).headers.get("location")).toBe(`${prefix}/blog/t`)
  }
})

test("a redirect to a { query } location stays on the URL asked for, under baseURL and after a rewrite", async () => {
  const guarded: LazyRoute = {
    ...route("guarded", "/guarded"),
    component: async () => ({ default: "guarded", meta: { middleware: [() => redirect({ query: { a: 1 } })] } }),
  }
  for (const [baseURL, prefix] of [
    ["/", ""],
    ["/docs/", "/docs"],
  ] as const) {
    const handler = createAppHandler({
      routes: [guarded, readRoute("list", "/list", { go: () => redirect({ query: { a: 1 }, hash: "top" }) })],
      routeRules: { "/shown": { rewrite: "/list" } },
      adapter: stringAdapter,
      rootId: "r",
      baseURL,
    })
    const get = async (path: string) => {
      const response = await handler.fetch(new Request(`http://localhost${prefix}${path}`))
      return [response.status, response.headers.get("location")]
    }
    expect(await get("/list?b=2")).toEqual([302, `${prefix}/list?a=1#top`])
    expect(await get("/guarded")).toEqual([302, `${prefix}/guarded?a=1`])
    expect(await get("/shown?b=2")).toEqual([302, `${prefix}/shown?a=1#top`])
  }
})

test("a string redirect is an app path: middleware, navigateTo in middleware and a read answer it under baseURL once; a URL and a relative target stay", async () => {
  const guarded = (name: string, path: string, middleware: Middleware): LazyRoute => ({
    ...route(name, path),
    component: async () => ({ default: name, meta: { middleware: [middleware] } }),
  })
  const make = (baseURL: string) =>
    createAppHandler({
      routes: [
        route("login", "/login"),
        guarded("guarded", "/guarded", () => redirect("/login")),
        guarded("navigated", "/navigated", () => navigateTo("/login")),
        readRoute("old", "/old", { go: () => redirect("/login?a=1", 301) }),
        readRoute("thrown", "/thrown", { go: throwing(redirect("/login")) }),
        readRoute("away", "/away", { go: () => redirect("https://x.example/a", { external: true }) }),
        readRoute("near", "/near", { go: () => redirect("login") }),
      ],
      adapter: stringAdapter,
      rootId: "r",
      baseURL,
    })
  for (const [baseURL, prefix] of [
    ["/", ""],
    ["/docs/", "/docs"],
  ] as const) {
    const handler = make(baseURL)
    const get = async (path: string) => {
      const response = await handler.fetch(new Request(`http://localhost${prefix}${path}`))
      return [response.status, response.headers.get("location")]
    }
    expect(await get("/guarded")).toEqual([302, `${prefix}/login`])
    expect(await get("/navigated")).toEqual([302, `${prefix}/login`])
    expect(await get("/old")).toEqual([301, `${prefix}/login?a=1`])
    expect(await get("/thrown")).toEqual([302, `${prefix}/login`])
    expect(await get("/away")).toEqual([302, "https://x.example/a"])
    expect(await get("/near")).toEqual([302, "login"])
  }
})

test("a redirect to an unknown route name or with a missing param is a 500 without a Location", async () => {
  const blog = route("blog-slug", "/blog/:slug")
  const handler = createAppHandler({
    routes: [
      blog,
      readRoute("unknown", "/unknown", { go: () => redirect({ name: "nope" } as never) }),
      readRoute("missing", "/missing", { go: () => redirect({ name: "blog-slug" } as never) }),
    ],
    adapter: stringAdapter,
    rootId: "r",
  })
  for (const path of ["/unknown", "/missing"]) {
    const response = await quietly(() => handler.fetch(new Request(`http://localhost${path}`)))
    expect(response.status).toBe(500)
    expect(response.headers.get("location")).toBeNull()
  }
})

test("the value of a read in the payload cannot close the script tag", async () => {
  const evil = "</script><script>alert(1)</script>\u2028"
  const handler = createAppHandler({
    routes: [readRoute("index", "/", { evil: () => evil })],
    adapter: stringAdapter,
    rootId: "r",
  })
  const html = await (await handler.fetch(new Request("http://localhost/"))).text()
  expect(html).not.toContain("<script>alert(1)")
  expect(payloadOf(html).reads.index.evil).toBe(evil)
})

test("data that cannot be serialized is a 500 naming the path", async () => {
  const handler = createAppHandler({
    routes: [readRoute("index", "/", { post: () => ({ save() {} }) })],
    adapter: stringAdapter,
    rootId: "r",
    dev: true,
  })
  const response = await quietly(() => handler.fetch(new Request("http://localhost/")))
  expect(response.status).toBe(500)
  expect(await response.text()).toContain("payload.reads.index.post.save")
})

test("reads do not run for a page rendered as an SPA shell", async () => {
  let ran = false
  const handler = createAppHandler({
    routes: [readRoute("index", "/", { ran: () => (ran = true) })],
    adapter: stringAdapter,
    rootId: "r",
    ssr: false,
  })
  const html = await (await handler.fetch(new Request("http://localhost/"))).text()
  expect(ran).toBe(false)
  expect(payloadOf(html).data).toEqual({})
  expect(payloadOf(html)).not.toHaveProperty("reads")
})

describe("a route with shellMeta", () => {
  const broken = async (): Promise<PageModule> => {
    throw new ReferenceError("window is not defined")
  }
  const spa = (shellMeta: LazyRoute["shellMeta"], over: Partial<LazyRoute> = {}): LazyRoute => ({
    name: "spa",
    path: "/spa",
    children: [],
    component: broken,
    ...(shellMeta ? { shellMeta } : {}),
    ...over,
  })
  const answer = (route: LazyRoute, options: Partial<Parameters<typeof createAppHandler>[0]> = {}, path = "/spa") =>
    createAppHandler({ routes: [route], adapter: stringAdapter, rootId: "r", errorPage: "E", ...options }).fetch(
      new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    )

  test.each([
    ["the config", {}, { ssr: false }],
    ["a route rule", {}, { routeRules: { "/spa": { ssr: false } } }],
    ["its meta", { ssr: false }, {}],
  ] as const)("is answered without its module when %s says ssr: false", async (_, own, options) => {
    const response = await answer(spa({ ...own, head: { title: "Editor" } }), options)
    expect(response.status).toBe(200)
    const html = await response.text()
    expect(html).toContain("<title>Editor</title>")
    expect(payloadOf(html)).toMatchObject({ route: "spa", serverRendered: false })
  })

  test("is loaded when the server renders it, and when meta.ssr is a function", async () => {
    expect((await answer(spa({}))).status).toBe(500)
    const asked: unknown[] = []
    const ssr = ({ query }: { query: Record<string, unknown> }) => {
      asked.push(query.raw)
      return false
    }
    const response = await answer(
      spa(undefined, { component: async () => ({ default: "page", meta: { ssr } }) }),
      {},
      "/spa?raw=1",
    )
    expect([response.status, asked]).toEqual([200, ["1"]])
  })

  test("answers an invalid query with its shell, which the browser turns into the 400 page", async () => {
    const search = {
      "~standard": { version: 1, vendor: "test", validate: () => ({ issues: [{ message: "bad" }] }) },
    } as unknown as NonNullable<PageModule["search"]>
    const component = async (): Promise<PageModule> => ({ default: "page", search })
    expect((await answer(spa({}, { component }), { ssr: false }, "/spa?page=x")).status).toBe(200)
    expect((await answer(spa({}, { component }), {}, "/spa?page=x")).status).toBe(400)
  })

  test("a root not-found component with shellMeta answers the 404 without its module", async () => {
    const notFound = Object.assign(broken as () => Promise<{ default: unknown }>, { shellMeta: {} })
    const response = await answer(spa({}), { ssr: false, notFound }, "/missing")
    expect(response.status).toBe(404)
    expect(payloadOf(await response.text())).toMatchObject({ serverRendered: false })
  })
})

test("ctx.head is the request's head manager: components add to it on top of app.head", async () => {
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: {
      render: async (ctx) => {
        ;(ctx.head as { push(input: object): unknown }).push({
          title: "From page",
          meta: [{ name: "description", content: "page" }],
        })
        return { body: "" }
      },
    },
    rootId: "r",
    head: { title: "App", titleTemplate: "%s | Site", meta: [{ name: "description", content: "app" }] },
  })
  const html = await (await handler.fetch(new Request("http://localhost/"))).text()
  expect(html).toContain("<title>From page | Site</title>")
  expect(html).toContain('<meta name="description" content="page" data-hamur-head>')
  expect(html).not.toContain('content="app"')
})

test("a built app runs the read of a page with its param and puts its value in the payload", async () => {
  const { fetch } = await builtFetch({
    "app/pages/post/[slug].ts": `import { param, read } from "hamur/app";\nimport { getPost } from "#server";\nexport const reads = { post: read(getPost, { slug: param("slug") }) };\nexport default (props: any) => "<h1>" + props.slug + "</h1>";`,
    "server/posts.ts": `import { defineHandler, setHeader } from "hamur/server";\nexport const getPost = defineHandler({ method: "GET", handler: ({ slug }: { slug: string }, { event }) => { setHeader(event, "x-post", slug); return { title: "Post " + slug, when: new Date(5) }; } });`,
    "server/index.ts": `export { getPost } from "./posts.ts";`,
  })
  const response = await fetch("/post/hello")
  expect(response.status).toBe(200)
  expect(response.headers.get("x-post")).toBe("hello")
  expect(payloadOf(await response.text()).reads).toEqual({
    "post-slug": { post: { title: "Post hello", when: new Date(5) } },
  })
})

test("payload.state carries each request's own store; parallel requests do not share it", async () => {
  type Ctx = { url: URL; app: { state: import("../app/state.ts").State } }
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: {
      render: async (ctx: Ctx) => {
        const id = ctx.url.searchParams.get("id")!
        ctx.app.state.use("who", id)
        await new Promise((resolve) => setTimeout(resolve, id === "a" ? 20 : 1))
        return { body: `<p>${ctx.app.state.get("who")}</p>` }
      },
    } as never,
    rootId: "__hamur",
  })
  const statePayload = (html: string) =>
    (
      parse(html.match(/<script type="application\/json" id="__hamur_payload">(.*?)<\/script>/)![1]!) as {
        state: object
      }
    ).state
  const [a, b] = await Promise.all(
    ["a", "b"].map(async (id) => (await handler.fetch(new Request(`http://localhost/?id=${id}`))).text()),
  )
  expect(a).toContain("<p>a</p>")
  expect(b).toContain("<p>b</p>")
  expect(statePayload(a!)).toEqual({ who: "a" })
  expect(statePayload(b!)).toEqual({ who: "b" })
})

test("payload.once lists the keys callOnce ran, per request, escaped like the rest of the payload; not in state", async () => {
  type Ctx = { url: URL; app: AppContext }
  const { callOnce } = await import("../app/once.ts")
  const ran: string[] = []
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: {
      render: async (ctx: Ctx) => {
        const id = ctx.url.searchParams.get("id")!
        const key = `k-${id}</script><b>`
        await Promise.all(
          [1, 2].map(() =>
            callOnce(ctx.app, key, async () => {
              await new Promise((resolve) => setTimeout(resolve, id === "a" ? 20 : 1))
              ran.push(id)
            }),
          ),
        )
        return { body: "<p>ok</p>" }
      },
    } as never,
    rootId: "__hamur",
  })
  const [a, b] = await Promise.all(
    ["a", "b"].map(async (id) => (await handler.fetch(new Request(`http://localhost/?id=${id}`))).text()),
  )
  const payload = (html: string) =>
    parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as { once: string[]; state: object }
  expect(payload(a!).once).toEqual(["k-a</script><b>"])
  expect(payload(b!).once).toEqual(["k-b</script><b>"])
  expect(payload(a!).state).toEqual({})
  expect(a).not.toContain("k-a</script>")
  expect(ran.sort()).toEqual(["a", "b"])
})

test("payload.data.$async carries component data resolved during the render, deduped per request", async () => {
  type Ctx = { url: URL; app: { asyncData: import("../app/async-data.ts").AsyncData } }
  let calls = 0
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: {
      render: async (ctx: Ctx) => {
        const read = () =>
          ctx.app.asyncData.fetch(
            "who",
            async () => (
              await new Promise((resolve) => setTimeout(resolve, 5)),
              calls++,
              ctx.url.searchParams.get("id")
            ),
          )
        read()
        read()
        ctx.app.asyncData.fetch("client-only", async () => "x", { server: false })
        return { body: "<p>ok</p>" }
      },
    } as never,
    rootId: "__hamur",
  })
  const asyncPayload = (html: string) =>
    (
      parse(html.match(/<script type="application\/json" id="__hamur_payload">(.*?)<\/script>/)![1]!) as {
        data: { $async: object }
      }
    ).data.$async
  const [a, b] = await Promise.all(
    ["a", "b"].map(async (id) => (await handler.fetch(new Request(`http://localhost/?id=${id}`))).text()),
  )
  expect(calls).toBe(2)
  expect(asyncPayload(a!)).toEqual({ who: { data: "a" } })
  expect(asyncPayload(b!)).toEqual({ who: { data: "b" } })
})

test("payload.data.$async masks a foreign error outside dev and keeps the app's own HamurError", async () => {
  type Ctx = { app: { asyncData: import("../app/async-data.ts").AsyncData } }
  const failures: Record<string, () => never> = {
    user: () => {
      throw Object.assign(new Error('password authentication failed for user "app_admin"'), {
        data: { query: "select" },
      })
    },
    missing: () => {
      throw { status: 404, message: "no row in secret_table" }
    },
    taken: () => {
      throw createError({ status: 409, message: "Taken", data: { field: "email" } })
    },
  }
  const adapter = {
    render: async (ctx: Ctx) => {
      for (const [key, fail] of Object.entries(failures)) ctx.app.asyncData.fetch(key, async () => fail())
      return { body: "<p>ok</p>" }
    },
  } as never
  const memory = memoryLog()
  const asyncOf = async (dev: boolean) => {
    const handler = createAppHandler({
      routes: [route("index", "/")],
      adapter,
      rootId: "__hamur",
      dev,
      serverRoot: rootPlugins([memory.plugin]),
      writeLine: () => {},
    })
    const html = await (await handler.fetch(new Request("http://localhost/"))).text()
    return {
      html,
      async: payloadOf(html).data.$async as Record<
        string,
        { error: { status: number; message: string; data?: unknown } }
      >,
    }
  }
  {
    const production = await asyncOf(false)
    expect(production.html).not.toContain("app_admin")
    expect(production.html).not.toContain("select")
    expect(production.html).not.toContain("secret_table")
    expect(production.async.user.error).toMatchObject({ status: 500, message: "Internal Server Error" })
    expect(production.async.user.error.data).toBeUndefined()
    expect(production.async.missing.error).toMatchObject({ status: 404, message: "Not Found" })
    expect(production.async.taken.error).toMatchObject({ status: 409, message: "Taken", data: { field: "email" } })
    expect(memory.errors().some((entry) => entry instanceof Error && entry.message.includes("app_admin"))).toBe(true)
    const dev = await asyncOf(true)
    expect(dev.async.user.error.message).toContain("app_admin")
  }
})

test("the server render shows the masked useAsyncData error, the same as the payload", async () => {
  type App = { asyncData: import("../app/async-data.ts").AsyncData }
  const failures: Record<string, () => never> = {
    user: () => {
      throw new Error('password authentication failed for user "app_admin"')
    },
    taken: () => {
      throw createError({ status: 409, message: "Taken" })
    },
  }
  const adapter = {
    render: async ({ app }: { app: App }) => {
      const lines: string[] = []
      for (const [key, fail] of Object.entries(failures)) {
        await app.asyncData.fetch(key, async () => fail()).promise
        const { error } = app.asyncData.get(key) as { error: { message: string; status: number } }
        lines.push(`<p>${error.message} (${error.status})</p>`)
      }
      return { body: lines.join("") }
    },
  } as never
  const run = async (dev: boolean) => {
    const memory = memoryLog()
    const handler = createAppHandler({
      routes: [route("index", "/")],
      adapter,
      rootId: "__hamur",
      dev,
      serverRoot: rootPlugins([memory.plugin]),
      writeLine: () => {},
    })
    const html = await (await handler.fetch(new Request("http://localhost/"))).text()
    return {
      html,
      logged: memory.errors(),
      async: payloadOf(html).data.$async as Record<string, { error: { status: number; message: string } }>,
    }
  }
  const production = await run(false)
  expect(production.html).toContain("<p>Internal Server Error (500)</p>")
  expect(production.html).toContain("<p>Taken (409)</p>")
  expect(production.html).not.toContain("app_admin")
  expect(production.async.user.error).toMatchObject({ status: 500, message: "Internal Server Error" })
  expect(production.logged).toHaveLength(1)
  expect((production.logged[0] as Error).message).toContain("app_admin")
  const dev = await run(true)
  expect(dev.html).toContain('<p>password authentication failed for user "app_admin" (500)</p>')
  expect(dev.async.user.error).toMatchObject({
    status: 500,
    message: 'password authentication failed for user "app_admin"',
  })
})

test("outside dev the error page and payload.error show a read's foreign error masked", async () => {
  const routes = [readRoute("index", "/", { rows: throwing(new Error("db secret")) })]
  const handler = createAppHandler({
    routes,
    adapter: throwingAdapter as never,
    rootId: "__hamur",
    errorPage: (props: { error: { message: string } }) => `<h1>${props.error.message}</h1>`,
  })
  const response = await quietly(() =>
    handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } })),
  )
  expect(response.status).toBe(500)
  const html = await response.text()
  expect(html).not.toContain("db secret")
  expect(html).toContain("<h1>Internal Server Error</h1>")
  expect(
    (parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as { error: { message: string } }).error.message,
  ).toBe("Internal Server Error")
})

test("a dynamic page's chunks are served from URLs without brackets", async () => {
  const { hamur, fetch } = await builtFetch({ "app/pages/post/[slug].ts": `export default () => "<h1>post</h1>";` })
  const html = await (await fetch("/post/a")).text()
  const urls = hamur.manifest.routes["post-slug"]!.js
  expect(urls.length).toBeGreaterThan(0)
  for (const url of urls) {
    expect(url).not.toMatch(/[[\]]/)
    expect(html).toContain(`<link rel="modulepreload" href="${url}" fetchpriority="low">`)
    expect((await fetch(url)).status).toBe(200)
  }
})

test("routeRules from hamur.config.ts reach the built server", async () => {
  const { fetch } = await builtFetch(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/": { noindex: true }, "/spa-rule": { redirect: "/" } } }));`,
  )
  expect((await fetch("/")).headers.get("x-robots-tag")).toBe("noindex")
  expect((await fetch("/spa-rule")).headers.get("location")).toBe("/")
})

test("trailingSlash: redirect answers 308 to the form without the slash, keeping base and query", async () => {
  const routes = [route("about", "/about"), route("index", "/")]
  const adapter = { render: async () => ({ body: "page" }) }
  const redirecting = createAppHandler({ routes, adapter, rootId: "r", trailingSlash: "redirect" })
  const moved = await redirecting.fetch(new Request("http://localhost/about/?a=1"))
  expect(moved.status).toBe(308)
  expect(moved.headers.get("location")).toBe("/about?a=1")
  expect((await redirecting.fetch(new Request("http://localhost/about"))).status).toBe(200)
  expect((await redirecting.fetch(new Request("http://localhost/"))).status).toBe(200)
  expect((await redirecting.fetch(new Request("http://localhost/missing/"))).status).toBe(404)

  const based = createAppHandler({ routes, adapter, rootId: "r", baseURL: "/app/", trailingSlash: "redirect" })
  expect((await based.fetch(new Request("http://localhost/app/about/"))).headers.get("location")).toBe("/app/about")

  const ignoring = createAppHandler({ routes, adapter, rootId: "r" })
  expect((await ignoring.fetch(new Request("http://localhost/about/"))).status).toBe(200)
})

test("trailingSlash: always answers 308 to the slash form, keeping base and query, and leaves files, handler routes and /_hamur/ alone", async () => {
  const routes = [route("about", "/about"), route("index", "/")]
  const adapter = { render: async () => ({ body: "page" }) }
  const serverRoutes = rawRoutes([
    { name: "ping", path: "/ping", method: "GET", handler: async () => ({ default: () => ({ ok: true }) }) as never },
  ])
  const always = createAppHandler({ routes, serverRoutes, adapter, rootId: "r", trailingSlash: "always" })
  const moved = await always.fetch(new Request("http://localhost/about?x=1"))
  expect(moved.status).toBe(308)
  expect(moved.headers.get("location")).toBe("/about/?x=1")
  expect((await always.fetch(new Request("http://localhost/about/"))).status).toBe(200)
  expect((await always.fetch(new Request("http://localhost/"))).status).toBe(200)
  expect((await always.fetch(new Request("http://localhost/missing"))).status).toBe(404)
  expect((await always.fetch(new Request("http://localhost/logo.png"))).headers.get("location")).toBeNull()
  expect((await always.fetch(new Request("http://localhost/ping"))).status).toBe(200)
  expect((await always.fetch(new Request("http://localhost/_hamur/data"))).headers.get("location")).toBeNull()

  const based = createAppHandler({ routes, adapter, rootId: "r", baseURL: "/app/", trailingSlash: "always" })
  expect((await based.fetch(new Request("http://localhost/app/about"))).headers.get("location")).toBe("/app/about/")
  expect((await based.fetch(new Request("http://localhost/app"))).headers.get("location")).toBeNull()
})

test("app.caseSensitive false answers 301 to the lower-case page path, keeping base, params and query; trailingSlash strict makes /about/ a 404", async () => {
  const routes = [route("about", "/about"), route("user", "/Users/:name"), route("index", "/")]
  const adapter = { render: async () => ({ body: "page" }) }
  try {
    const folded = createAppHandler({ routes, adapter, rootId: "r", caseSensitive: false })
    const moved = await folded.fetch(new Request("http://localhost/About?a=1"))
    expect([moved.status, moved.headers.get("location")]).toEqual([301, "/about?a=1"])
    expect((await folded.fetch(new Request("http://localhost/USERS/Ada"))).headers.get("location")).toBe("/users/Ada")
    expect((await folded.fetch(new Request("http://localhost/users/Ada"))).status).toBe(200)
    expect((await folded.fetch(new Request("http://localhost/about"))).status).toBe(200)
    expect((await folded.fetch(new Request("http://localhost/Missing"))).status).toBe(404)
    const based = createAppHandler({ routes, adapter, rootId: "r", baseURL: "/app/", caseSensitive: false })
    expect((await based.fetch(new Request("http://localhost/app/About"))).headers.get("location")).toBe("/app/about")

    const sensitive = createAppHandler({ routes, adapter, rootId: "r" })
    expect((await sensitive.fetch(new Request("http://localhost/About"))).status).toBe(404)

    const strict = createAppHandler({ routes, adapter, rootId: "r", trailingSlash: "strict" })
    expect((await strict.fetch(new Request("http://localhost/about"))).status).toBe(200)
    const slashed = await strict.fetch(new Request("http://localhost/about/"))
    expect([slashed.status, slashed.headers.get("location")]).toEqual([404, null])
    expect((await strict.fetch(new Request("http://localhost/"))).status).toBe(200)
  } finally {
    setRouteMatching()
  }
})

const tracking = {
  name: "track",
  handler: async () => ({
    default: (event: { response: { headers: Headers } }) => {
      event.response.headers.append("set-cookie", "visitor=abc; Path=/")
      event.response.headers.set("x-request-id", "r1")
    },
  }),
}

test("headers set by middleware reach redirects and error pages", async () => {
  const guarded = (name: string, path: string): LazyRoute => ({
    ...route(name, path),
    component: async () => ({ default: name, meta: { middleware: [() => redirect("/login")] } }),
  })
  const failing: LazyRoute = {
    ...route("boom", "/boom"),
    ...readsOf({
      denied: (_input, { event }) => {
        setHeader(event, "x-denied", "1")
        throw createError({ status: 403 })
      },
    }),
  }
  const plain = { render: async () => ({ body: "page" }) }
  const makeHandler = (errorPage?: unknown) =>
    createAppHandler({
      routes: [route("index", "/"), route("login", "/login"), guarded("admin", "/admin"), failing],
      serverMiddleware: [tracking],
      adapter: plain,
      rootId: "r",
      errorPage,
    })
  for (const handler of [makeHandler(() => "x"), makeHandler()]) {
    const get = (path: string) => quietly(() => handler.fetch(new Request(`http://localhost${path}`)))
    const expectTracked = (response: Response) => {
      expect(response.headers.getSetCookie()).toEqual(["visitor=abc; Path=/"])
      expect(response.headers.get("x-request-id")).toBe("r1")
    }
    const home = await get("/")
    expect(home.status).toBe(200)
    expectTracked(home)
    const moved = await get("/admin")
    expect([moved.status, moved.headers.get("location")]).toEqual([302, "/login"])
    expectTracked(moved)
    const missing = await get("/missing")
    expect(missing.status).toBe(404)
    expectTracked(missing)
    const denied = await get("/boom")
    expect(denied.status).toBe(403)
    expect(denied.headers.get("x-denied")).toBe("1")
    expectTracked(denied)
    expect(denied.headers.get("content-type")).toBe("text/html; charset=utf-8")
  }
})

test("negotiated answers carry Vary: Accept, appended once; plain routes carry none", async () => {
  const route = (name: string, path: string, respond: () => unknown) => ({
    name,
    path,
    method: "GET",
    handler: async () => ({ default: respond }) as never,
  })
  const handler = createAppHandler({
    routes: [
      readRoute("feed", "/feed", { items: () => "items" }),
      readRoute("origin", "/origin"),
      readRoute("twice", "/twice"),
    ],
    adapter: stringAdapter,
    rootId: "r",
    serverRoutes: rawRoutes([
      route("feed", "/feed", () => ({ feed: true })),
      route(
        "origin",
        "/origin",
        () => new Response("{}", { headers: { "content-type": "application/json", vary: "origin" } }),
      ),
      route(
        "twice",
        "/twice",
        () => new Response("{}", { headers: { "content-type": "application/json", vary: "Accept" } }),
      ),
      route("api-plain", "/api/plain", () => ({ plain: true })),
    ]),
    routeRules: { "/feed": { swr: 60 } },
  })
  const get = (path: string, accept: string) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept } }))
  const html = await get("/feed", "text/html")
  const json = await get("/feed", "application/json")
  expect([html.headers.get("content-type"), json.headers.get("content-type")]).toEqual([
    "text/html; charset=utf-8",
    "application/json; charset=utf-8",
  ])
  expect([html.headers.get("vary"), json.headers.get("vary")]).toEqual(["accept", "accept"])
  expect((await get("/api/missing", "application/json")).headers.get("vary")).toBe("accept")
  const errorPage = await get("/missing", "text/html")
  expect([errorPage.status, errorPage.headers.get("vary")]).toEqual([404, "accept"])
  expect((await get("/api/plain", "application/json")).headers.get("vary")).toBeNull()
  expect((await get("/origin", "application/json")).headers.get("vary")).toBe("origin, accept")
  expect((await get("/twice", "application/json")).headers.get("vary")).toBe("Accept")
})

const serverRoute = (name: string, path: string, run: (event: HamurEvent) => unknown) => ({
  name,
  path,
  handler: async () => ({ default: eventHandler(run) }),
})
const jsonRequest = (path: string) =>
  new Request(`http://localhost${path}`, { headers: { accept: "application/json" } })

test("getRouteRules gives the merged rule the handler matched, frozen, and {} where none matched or nothing routed", async () => {
  const read: Record<string, Readonly<RouteRule>> = {}
  const serverRoutes = rawRoutes([
    serverRoute("x", "/api/x", (event) => ((read.x = getRouteRules(event)), "ok")),
    serverRoute("other", "/other", (event) => ((read.other = getRouteRules(event)), "ok")),
    serverRoute("own", "/own", (event) => ((read.own = getRouteRules(event)), "ok")),
  ])
  const match = /x/g
  const routeRules = {
    "/api/**": { headers: { a: "1" } },
    "/api/x": { timeout: 5 },
    "/own": { mine: { list: ["a"], match } },
  }
  const handler = createAppHandler({ routes: [], serverRoutes, adapter: stringAdapter, rootId: "r", routeRules })
  expect((await handler.fetch(jsonRequest("/api/x"))).status).toBe(200)
  expect((await handler.fetch(jsonRequest("/other"))).status).toBe(200)
  expect(read.x).toEqual({ headers: { a: "1" }, timeout: 5 })
  expect(Object.isFrozen(read.x)).toBe(true)
  expect(Object.isFrozen(read.x!.headers)).toBe(true)
  expect(read.other).toEqual({})
  expect((await handler.fetch(jsonRequest("/own"))).status).toBe(200)
  const own = read.own as unknown as { mine: { list: string[]; match: RegExp } }
  expect(Object.isFrozen(own.mine) && Object.isFrozen(own.mine.list)).toBe(true)
  expect(own.mine.match).toBe(match)
  expect(Object.isFrozen(match)).toBe(false)
  expect(Object.isFrozen(routeRules["/own"].mine.list)).toBe(false)
  expect(getRouteRules(createEvent(new Request("http://localhost/api/x")))).toEqual({})
})

test("a local 404 FetchError from $fetch keeps its status, message and data in a route and in a read", async () => {
  const serverRoutes = rawRoutes([
    serverRoute("missing", "/api/missing", () => {
      throw createError({ status: 404, message: "upstream detail", data: { secret: 1 } })
    }),
    serverRoute("proxy", "/api/proxy", () => $fetch("/api/missing")),
  ])
  const routes = [readRoute("p", "/p", { missing: () => $fetch("/api/missing") })]
  for (const dev of [false, true]) {
    const handler = createAppHandler({ routes, serverRoutes, adapter: stringAdapter, rootId: "r", dev })
    const message = "upstream detail"
    const proxied = await quietly(() => handler.fetch(jsonRequest("/api/proxy")))
    expect(proxied.status).toBe(404)
    expect(await proxied.json()).toEqual({ status: 404, message, data: { secret: 1 } })
    const page = await quietly(() =>
      handler.fetch(new Request("http://localhost/p", { headers: { accept: "text/html" } })),
    )
    expect(page.status).toBe(404)
    expect(await page.text()).toContain("upstream detail")
  }
})

test("outside dev a page's useFetch of a local 4xx keeps its message and data unlogged; a local 5xx and a network FetchError stay masked and logged", async () => {
  const upstream = Bun.serve({ port: 0, fetch: () => Response.json({ secret: "upstream-secret" }, { status: 404 }) })
  const serverRoutes = rawRoutes([
    serverRoute("x", "/api/x", () => {
      throw createError({ status: 404, message: "nope", data: { id: 1 } })
    }),
    serverRoute("down", "/api/down", () => {
      throw createError({ status: 503, message: "db password leaked", data: { dsn: "postgres://admin" } })
    }),
  ])
  const urls = { local: "/api/x", down: "/api/down", network: `http://127.0.0.1:${upstream.port}/x` }
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = ctx.app as AppContext
      const lines: string[] = []
      for (const [key, url] of Object.entries(urls)) {
        await app.asyncData.fetch(key, () => app.fetch!(url)).promise
        const { error } = app.asyncData.get(key) as { error: { status: number; message: string; data?: unknown } }
        lines.push(`<p>${error.status} ${error.message} ${JSON.stringify(error.data ?? null)}</p>`)
      }
      return { body: lines.join("") }
    },
  } as never
  const memory = memoryLog()
  try {
    const handler = createAppHandler({
      routes: [route("index", "/")],
      serverRoutes,
      adapter,
      rootId: "r",
      dev: false,
      serverRoot: rootPlugins([memory.plugin]),
      writeLine: () => {},
    })
    const html = await (await handler.fetch(pageRequest("/"))).text()
    const logged = memory.errors()
    const $async = payloadOf(html).data.$async as Record<
      string,
      { error: { status: number; message: string; data?: unknown } }
    >
    expect($async.local!.error).toMatchObject({ status: 404, message: "nope", data: { id: 1 } })
    expect(html).toContain(`<p>404 nope {"id":1}</p>`)
    expect($async.down!.error).toMatchObject({ status: 503, message: "Service Unavailable" })
    expect($async.down!.error.data).toBeUndefined()
    expect($async.network!.error).toMatchObject({ status: 404, message: "Not Found" })
    expect($async.network!.error.data).toBeUndefined()
    for (const secret of ["db password leaked", "postgres://admin", "upstream-secret", "127.0.0.1"])
      expect(html).not.toContain(secret)
    const fetchErrors = logged.filter((entry): entry is FetchError => entry instanceof FetchError)
    expect(fetchErrors.map((error) => error.status).sort()).toEqual([404, 503])
    expect(fetchErrors.find((error) => error.status === 404)!.url).toBe(urls.network)
  } finally {
    upstream.stop(true)
  }
})

test("a local 4xx fetch error never puts the request's query or headers into the HTML or the payload, in production or dev", async () => {
  const serverRoutes = rawRoutes([
    serverRoute("x", "/api/x", () => {
      throw createError({ status: 401, data: { reason: "expired" } })
    }),
  ])
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = ctx.app as AppContext
      await app.asyncData.fetch("k", () =>
        app.fetch!("/api/x", { query: { apiKey: "SECRET_KEY" }, headers: { authorization: "Bearer SERVICE_TOKEN" } }),
      ).promise
      const { error } = app.asyncData.get("k") as { error: { status: number; message: string; data?: unknown } }
      return { body: `<p>${error.status} ${error.message} ${JSON.stringify(error.data)}</p>` }
    },
  } as never
  for (const dev of [false, true]) {
    const handler = createAppHandler({ routes: [route("index", "/")], serverRoutes, adapter, rootId: "r", dev })
    const html = await (await handler.fetch(pageRequest("/"))).text()
    expect(html).toContain(`<p>401 Unauthorized {"reason":"expired"}</p>`)
    expect(payloadOf(html).data.$async.k.error).toMatchObject({
      status: 401,
      message: "Unauthorized",
      data: { reason: "expired" },
    })
    for (const secret of ["SECRET_KEY", "apiKey", "SERVICE_TOKEN", "/api/x"]) expect(html).not.toContain(secret)
  }
})

describe("an error of a library with a status of its own", () => {
  class ApiError extends Error {
    readonly data = { key: "sk_live_secret" }
    constructor(
      readonly statusCode: number,
      readonly status?: number,
    ) {
      super("Invalid API key sk_live_secret")
    }
  }
  const thrown = [new ApiError(401), new ApiError(404, 404), { statusCode: 409 }, { status: 404 }, { status: 502 }]
  const silent = { adapter: throwingAdapter as never, rootId: "r", dev: false, writeLine: () => {} }
  const masked = { status: 500, message: "Internal Server Error" }
  const fails = async (handler: ReturnType<typeof createAppHandler>, request: Request) => {
    const response = await handler.fetch(request)
    const text = await response.text()
    expect([request.url, response.status]).toEqual([request.url, 500])
    expect(text).not.toContain("sk_live_secret")
    return text
  }

  test("is a 500 without its message in a raw handler, a handler, its own URL and server middleware", async () => {
    for (const error of thrown) {
      const handler = createAppHandler({
        ...silent,
        routes: [],
        serverRoutes: rawRoutes([serverRoute("raw", "/api/raw", throwing(error))]),
        serverFunctions: new Map([
          [
            "pay",
            {
              name: "pay",
              label: "pay.ts#pay",
              method: "GET",
              load: async () => defineHandler({ method: "GET", handler: throwing(error) }),
            },
          ],
        ]) as never,
      })
      expect(JSON.parse(await fails(handler, jsonRequest("/api/raw")))).toEqual(masked)
      await fails(handler, jsonRequest("/_hamur/fn/pay"))
      const gated = createAppHandler({
        ...silent,
        routes: [],
        serverMiddleware: [
          { name: "gate", handler: async () => ({ default: eventHandler(throwing(error)) }) as never },
        ],
      })
      expect(JSON.parse(await fails(gated, jsonRequest("/api/ok")))).toEqual(masked)
    }
  })

  test("is a 500 page from a read, route middleware and a render, and a 404 of it is not the not-found component's", async () => {
    for (const error of thrown) {
      const notFound = async () => ({ default: "NotFound" })
      const handler = createAppHandler({
        ...silent,
        routes: [
          readRoute("read", "/read", { x: throwing(error) }),
          { ...readRoute("covered", "/covered", { x: throwing(error) }), notFound },
          {
            ...route("guarded", "/guarded"),
            component: async () => ({ default: "x", meta: { middleware: [throwing(error)] } }),
          },
          { ...route("render", "/render"), component: async () => ({ default: throwing(error) }) },
        ],
      })
      for (const path of ["/read", "/covered", "/guarded", "/render"])
        expect(await fails(handler, pageRequest(path))).toContain("Internal Server Error")
    }
  })

  test("keeps the status in useAsyncData's error, and the page that throws that error is a 500", async () => {
    let rethrow = false
    const adapter = {
      render: async ({ app }: { app: AppContext }) => {
        await app.asyncData.fetch("k", async () => throwing(new ApiError(401))()).promise
        const { error } = app.asyncData.get("k") as { error: { status: number; message: string } }
        if (rethrow) throw error
        return { body: `<p>${error.status} ${error.message}</p>` }
      },
    } as never
    const handler = createAppHandler({ ...silent, adapter, routes: [route("index", "/")] })
    const shown = await handler.fetch(pageRequest("/"))
    const html = await shown.text()
    expect([shown.status, html.includes("<p>401 Unauthorized</p>")]).toEqual([200, true])
    expect(payloadOf(html).data.$async.k.error).toMatchObject({ status: 401, message: "Unauthorized" })
    expect(html).not.toContain("sk_live_secret")
    rethrow = true
    await fails(handler, pageRequest("/"))
  })

  test("an upstream's FetchError is a 500, and the app's own route keeps its status", async () => {
    const upstream = Bun.serve({ port: 0, fetch: () => Response.json({ message: "sk_live_secret" }, { status: 401 }) })
    try {
      const handler = createAppHandler({
        ...silent,
        routes: [],
        serverRoutes: rawRoutes([
          serverRoute("down", "/api/down", throwing(createError({ status: 503, message: "sk_live_secret" }))),
          serverRoute("own", "/api/own", () => $fetch("/api/down")),
          serverRoute("upstream", "/api/upstream", () => $fetch(`http://127.0.0.1:${upstream.port}/x`)),
        ]),
      })
      await fails(handler, jsonRequest("/api/upstream"))
      const own = await handler.fetch(jsonRequest("/api/own"))
      expect([own.status, await own.json()]).toEqual([503, { status: 503, message: "Service Unavailable" }])
    } finally {
      upstream.stop(true)
    }
  })
})

test("with app.baseURL $fetch, that of a read too, and AppContext.fetch reach routes below the base", async () => {
  let seen: AppContext | undefined
  const handler = createAppHandler({
    routes: [readRoute("p", "/p", { x: () => $fetch("/api/x") })],
    serverRoutes: rawRoutes([
      serverRoute("x", "/api/x", () => ({ x: 1 })),
      serverRoute("viaFetch", "/api/via", () => $fetch("/api/x")),
    ]),
    adapter: { render: async (ctx) => ((seen = ctx.app as AppContext), { body: "" }) },
    rootId: "r",
    baseURL: "/base/",
  })
  expect(await (await handler.fetch(jsonRequest("/base/api/x"))).json()).toEqual({ x: 1 })
  expect(await (await handler.fetch(jsonRequest("/base/api/via"))).json()).toEqual({ x: 1 })
  expect(await $fetch("/api/x")).toEqual({ x: 1 })
  expect(await $fetch("/base/api/x", { baseURL: "/" })).toEqual({ x: 1 })
  const page = await handler.fetch(new Request("http://localhost/base/p", { headers: { accept: "text/html" } }))
  expect(payloadOf(await page.text()).reads.p).toEqual({ x: { x: 1 } })
  expect(await seen!.fetch!("/api/x")).toEqual({ x: 1 })
  const original = globalThis.fetch
  const calls: string[] = []
  globalThis.fetch = (async (input: RequestInfo | URL) => (
    calls.push(String(input)),
    Response.json({ remote: true })
  )) as typeof fetch
  try {
    expect(await $fetch("https://example.com/a")).toEqual({ remote: true })
    expect(calls).toEqual(["https://example.com/a"])
  } finally {
    globalThis.fetch = original
  }
})

test("a path under /_hamur/data is an unknown path: a document and a JSON client both get a 404", async () => {
  const handler = createAppHandler({
    routes: [route("index", "/"), route("x", "/x")],
    adapter: stringAdapter,
    rootId: "r",
    errorPage: (props: { error: { message: string } }) => `<p>${props.error.message}</p>`,
  })
  const page = await quietly(() =>
    handler.fetch(new Request("http://localhost/_hamur/data/x", { headers: { accept: "text/html" } })),
  )
  expect(page.status).toBe(404)
  expect(await page.text()).toContain(`"status":404`)
  const json = await quietly(() =>
    handler.fetch(new Request("http://localhost/_hamur/data/x", { headers: { accept: "application/json" } })),
  )
  expect(json.status).toBe(404)
})

test("a server middleware returning false renders the error page with 404", async () => {
  const guarded: LazyRoute = {
    ...route("guarded", "/guarded"),
    component: async () => ({ default: "guarded", meta: { middleware: [() => false] } }),
  }
  const handler = createAppHandler({
    routes: [route("index", "/"), guarded],
    adapter: throwingAdapter,
    rootId: "r",
    errorPage: (props: { error: { message: string } }) => `<p>${props.error.message}</p>`,
  })
  const page = await quietly(() => handler.fetch(new Request("http://localhost/guarded?x=1")))
  expect(page.status).toBe(404)
  expect(await page.text()).toContain("<p>Page Not Found: /guarded</p>")
})

const csrfSecret = "a-csrf-secret-that-is-32-characters"
const sessionPassword = "a-password-that-is-32-chars-long"
const csrfRoutes = rawRoutes([
  serverRoute("csrf", "/api/csrf", async (event) => ({
    token: await csrf(event, { secret: csrfSecret, session: await useSession(event, { password: sessionPassword }) }),
  })),
  serverRoute("contact", "/api/contact", async (event) => {
    await csrf(event, { secret: csrfSecret, session: await useSession(event, { password: sessionPassword }) })
    return { ok: true }
  }),
  serverRoute("k", "/api/k", (event) => (setCookie(event, "k", "route"), { ok: true })),
])
const useFetchAdapter = (url: string, onRender?: () => void) => ({
  render: async (ctx: { app?: unknown }) => {
    onRender?.()
    const app = ctx.app as AppContext
    app.asyncData.fetch("fetched", () => app.fetch!(url))
    return { body: "<p>page</p>" }
  },
})
/** `run` is what the page's component does while it renders; its result is the page's text. */
const fetchingAdapter = (run: (app: AppContext, page: string) => Promise<unknown>) => ({
  render: async ({ app, route }: RenderContext) => ({
    body: `<p>${JSON.stringify(await run(app as AppContext, route.name))}</p>`,
  }),
})
const pageRequest = (path: string) => new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })
const cookieHeader = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ")
const submit = (handler: { fetch(request: Request): Promise<Response> }, cookie: string, token: string) =>
  quietly(() =>
    handler.fetch(
      new Request("http://localhost/api/contact", {
        method: "POST",
        headers: { cookie, "x-csrf-token": token, accept: "application/json" },
      }),
    ),
  )

test("a page's useFetch of /api/csrf sends the session and CSRF cookies, so the form's POST answers 200", async () => {
  const handler = createAppHandler({
    routes: [route("contact", "/contact")],
    serverRoutes: csrfRoutes,
    adapter: useFetchAdapter("/api/csrf"),
    rootId: "r",
  })
  const page = await handler.fetch(pageRequest("/contact"))
  expect(page.status).toBe(200)
  const names = page.headers.getSetCookie().map((line) => line.split("=")[0])
  expect(names.sort()).toEqual(["__Host-hamur-session", "hamur-csrf"])
  const { token } = payloadOf(await page.text()).data.$async.fetched.data
  expect((await submit(handler, cookieHeader(page), token)).status).toBe(200)
  expect((await submit(handler, "", token)).status).toBe(403)
})

test("a loader's ctx.fetch forwards the cookies on the page", async () => {
  const handler = createAppHandler({
    routes: [loaderRoute("contact", "/contact", ({ fetch }) => fetch("/api/csrf"))],
    serverRoutes: csrfRoutes,
    adapter: stringAdapter,
    rootId: "r",
  })
  const page = await handler.fetch(pageRequest("/contact"))
  expect(page.headers.getSetCookie()).toHaveLength(2)
  expect((await submit(handler, cookieHeader(page), payloadOf(await page.text()).data.contact.token)).status).toBe(200)
})

test("a forwarded cookie and the page's own setCookie of the same name keep one line, the later", async () => {
  const handler = createAppHandler({
    routes: [route("after", "/after"), route("before", "/before")],
    serverRoutes: csrfRoutes,
    adapter: fetchingAdapter(async ({ fetch, event }, name) => {
      if (name === "before") setCookie(event!, "k", "page")
      await fetch!("/api/k")
      if (name === "after") setCookie(event!, "k", "page")
    }),
    rootId: "r",
  })
  expect((await handler.fetch(pageRequest("/after"))).headers.getSetCookie()).toEqual(["k=page; Path=/"])
  expect((await handler.fetch(pageRequest("/before"))).headers.getSetCookie()).toEqual(["k=route; Path=/"])
})

test("an swr page with a forwarded cookie is never stored: two requests render twice and both set the cookie", async () => {
  let renders = 0
  const handler = createAppHandler({
    routes: [route("contact", "/contact")],
    serverRoutes: csrfRoutes,
    adapter: useFetchAdapter("/api/k", () => renders++),
    rootId: "r",
    routeRules: { "/contact": { swr: 60 } },
  })
  for (let i = 0; i < 2; i++) {
    const page = await handler.fetch(pageRequest("/contact"))
    expect(page.headers.getSetCookie()).toEqual(["k=route; Path=/"])
    expect(page.headers.get("cache-control")).toBeNull()
  }
  expect(renders).toBe(2)
})

test("a cookie set by a network call is never forwarded", async () => {
  using server = Bun.serve({
    port: 0,
    fetch: () => Response.json({ ok: true }, { headers: { "set-cookie": "net=1; Path=/" } }),
  })
  const handler = createAppHandler({
    routes: [route("p", "/p")],
    adapter: fetchingAdapter(({ fetch }) => fetch!(`http://localhost:${server.port}/api/k`)),
    rootId: "r",
  })
  const page = await handler.fetch(
    new Request(`http://localhost:${server.port}/p`, { headers: { accept: "text/html" } }),
  )
  expect(page.status).toBe(200)
  expect(page.headers.has("set-cookie")).toBe(false)
})

test("a proxy route rule's upstream cookie reaches a direct request but is never forwarded from an in-process call", async () => {
  using upstream = Bun.serve({
    port: 0,
    fetch: () => Response.json({ up: true }, { headers: { "set-cookie": "third=1; Path=/" } }),
  })
  const handler = createAppHandler({
    routes: [route("p", "/p")],
    serverRoutes: rawRoutes([
      serverRoute("seen", "/api/seen", (event) => ({ cookie: event.request.headers.get("cookie") })),
    ]),
    routeRules: { "/up/**": { proxy: `http://localhost:${upstream.port}/**` } },
    adapter: fetchingAdapter(async ({ fetch }) => (await fetch!("/up/x"), fetch!("/api/seen"))),
    rootId: "r",
  })
  expect((await handler.fetch(jsonRequest("/up/x"))).headers.getSetCookie()).toEqual(["third=1; Path=/"])
  const page = await handler.fetch(pageRequest("/p"))
  expect(page.headers.has("set-cookie")).toBe(false)
  expect(await page.text()).toContain('<p>{"cookie":null}</p>')
})

test("the error page carries the cookies a page's call got before it threw", async () => {
  const handler = createAppHandler({
    routes: [route("p", "/p")],
    serverRoutes: csrfRoutes,
    adapter: fetchingAdapter(
      async ({ fetch }) => (await fetch!("/api/k"), Promise.reject(createError({ status: 404 }))),
    ),
    rootId: "r",
  })
  const page = await quietly(() => handler.fetch(pageRequest("/p")))
  expect(page.status).toBe(404)
  expect(page.headers.getSetCookie()).toEqual(["k=route; Path=/"])
})

test("a call that ends after the response was built adds nothing and warns once in dev", async () => {
  let late: Promise<unknown> | undefined
  const handler = createAppHandler({
    routes: [route("p", "/p")],
    serverRoutes: csrfRoutes,
    adapter: {
      render: async (ctx: { app?: unknown }) => {
        const app = ctx.app as AppContext
        late = new Promise((resolve) => setTimeout(resolve, 10)).then(() => app.fetch!("/api/k"))
        return { body: "" }
      },
    },
    rootId: "r",
    dev: true,
  })
  const warned: unknown[] = []
  const original = console.warn
  console.warn = (...args: unknown[]) => void warned.push(args.join(" "))
  try {
    const page = await handler.fetch(pageRequest("/p"))
    await late
    expect(page.headers.has("set-cookie")).toBe(false)
    expect(warned).toEqual([
      "[hamur] " +
        diagnostic("HAMUR_W2009", "set-cookie from GET /api/k arrived after the response was sent; it was dropped"),
    ])
  } finally {
    console.warn = original
  }
})

test("a page without a default export answers 500 with the masked message and logs the page", async () => {
  const noDefault: LazyRoute = {
    name: "p3",
    path: "/p3",
    file: "app/pages/p3.tsx",
    children: [],
    component: async () => ({ x: 1 }) as never,
  }
  const logged: unknown[] = []
  const original = console.error
  console.error = (error: unknown) => void logged.push(error)
  let status: number
  let html: string
  try {
    const response = await createAppHandler({ routes: [noDefault], adapter: throwingAdapter, rootId: "r" }).fetch(
      new Request("http://localhost/p3", { headers: { accept: "text/html" } }),
    )
    status = response.status
    html = await response.text()
  } finally {
    console.error = original
  }
  expect(status).toBe(500)
  expect(html).toContain("Internal Server Error")
  expect(html).not.toContain("no default export")
  expect(logged.map(String).join("\n")).toContain(
    "The page app/pages/p3.tsx has no default export; export its component as default",
  )
})

test("a catch-all page does not answer a request that does not prefer HTML; a concrete page does", async () => {
  let loaded = 0
  const catchAll: LazyRoute = {
    name: "slug",
    path: "/**:slug",
    children: [],
    component: async () => {
      loaded++
      return { default: () => "<h1>catch-all</h1>" }
    },
  }
  const blog: LazyRoute = {
    name: "blog-slug",
    path: "/blog/:slug",
    children: [],
    component: async () => ({ default: () => "<h1>post</h1>" }),
  }
  const handler = createAppHandler({ routes: [catchAll, blog], adapter: throwingAdapter, rootId: "r" })
  const image = "image/avif,image/webp,*/*"
  for (const path of ["/favicon.ico", "/missing.png"]) {
    const response = await handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: image } }))
    expect(response.status).toBe(404)
    expect(response.headers.get("content-type")).toContain("application/json")
    expect(response.headers.get("vary")).toBe("accept")
    expect(await response.json()).toMatchObject({ status: 404 })
    const page = await handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
    expect(page.status).toBe(200)
    expect(await page.text()).toContain("<h1>catch-all</h1>")
  }
  expect(loaded).toBe(2)
  const post = await handler.fetch(new Request("http://localhost/blog/v1.2", { headers: { accept: "*/*" } }))
  expect(await post.text()).toContain("<h1>post</h1>")
  expect((await handler.fetch(new Request("http://localhost/about", { headers: { accept: image } }))).status).toBe(404)
})

test("a catch-all page answers a request that takes HTML; one that prefers JSON gets the JSON 404 for GET and POST", async () => {
  for (const path of ["/**:all", "/**:all?"]) {
    const catchAll: LazyRoute = {
      name: "all",
      path,
      children: [],
      component: async () => ({ default: () => "<h1>catch-all</h1>" }),
    }
    const about: LazyRoute = {
      name: "about",
      path: "/about",
      children: [],
      component: async () => ({ default: () => "<h1>about</h1>" }),
    }
    const handler = createAppHandler({ routes: [catchAll, about], adapter: throwingAdapter, rootId: "r" })
    const json = { accept: "application/json" }
    for (const method of ["GET", "POST"]) {
      const response = await handler.fetch(new Request("http://localhost/api/nope", { method, headers: json }))
      expect(response.status).toBe(404)
      expect(response.headers.get("allow")).toBeNull()
      expect(response.headers.get("content-type")).toContain("application/json")
      expect(await response.json()).toMatchObject({ status: 404 })
    }
    const concrete = await handler.fetch(new Request("http://localhost/about", { headers: json }))
    expect(concrete.status).toBe(200)
    expect(await concrete.text()).toContain("<h1>about</h1>")
    const asks: Record<string, string>[] = [
      { accept: "text/html" },
      { accept: "*/*" },
      { accept: "application/json, text/html" },
      {},
    ]
    for (const headers of asks) {
      const browser = await handler.fetch(new Request("http://localhost/api/nope", { headers }))
      expect([headers, browser.status]).toEqual([headers, 200])
      expect(await browser.text()).toContain("<h1>catch-all</h1>")
    }
  }
})

test("under a server route prefix a URL no page matches answers JSON unless HTML is preferred; a page path keeps the page", async () => {
  const handler = createAppHandler({
    routes: [route("index", "/")],
    notFound: async () => ({ default: () => "<h1>lost</h1>" }),
    adapter: throwingAdapter,
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "users",
        path: "/api/users/:id",
        method: "GET",
        handler: async () => ({ default: () => "user" }) as never,
      },
    ]),
  })
  const type = async (path: string, accept?: string) => {
    const answer = await handler.fetch(new Request(`http://localhost${path}`, accept ? { headers: { accept } } : {}))
    expect([path, accept, answer.status]).toEqual([path, accept, 404])
    return answer.headers.get("content-type")
  }
  for (const accept of [undefined, "*/*", "application/json"])
    expect(await type("/api/nope", accept)).toBe("application/json; charset=utf-8")
  expect(await type("/api/nope", "text/html")).toBe("text/html; charset=utf-8")
  for (const accept of [undefined, "*/*", "text/html"])
    expect(await type("/nope", accept)).toBe("text/html; charset=utf-8")
  expect(await type("/apis", "*/*")).toBe("text/html; charset=utf-8")
  const shared = createAppHandler({
    routes: [route("index", "/"), route("api-docs", "/api/docs")],
    notFound: async () => ({ default: () => "<h1>lost</h1>" }),
    adapter: throwingAdapter,
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "users",
        path: "/api/users/:id",
        method: "GET",
        handler: async () => ({ default: () => "user" }) as never,
      },
    ]),
  })
  const page = await shared.fetch(new Request("http://localhost/api/nope", { headers: { accept: "*/*" } }))
  expect([page.status, page.headers.get("content-type")]).toEqual([404, "text/html; charset=utf-8"])
})

test("a URL no page matches answers the not-found page to Accept */* and to no Accept, and JSON to a request that ranks another type above HTML", async () => {
  const handler = createAppHandler({
    routes: [route("index", "/")],
    notFound: async () => ({ default: () => "<h1>lost</h1>" }),
    adapter: throwingAdapter,
    rootId: "r",
  })
  const asks: Record<string, string>[] = [
    { accept: "*/*" },
    {},
    { accept: "text/html" },
    { accept: "application/json;q=0.5, */*" },
  ]
  for (const headers of asks) {
    const answer = await handler.fetch(new Request("http://localhost/nope", { headers }))
    expect([headers, answer.status, answer.headers.get("content-type")]).toEqual([
      headers,
      404,
      "text/html; charset=utf-8",
    ])
    expect(await answer.text()).toContain("<h1>lost</h1>")
  }
  for (const accept of ["application/json", "application/json, */*;q=0.1", "image/webp,*/*", "text/html;q=0"]) {
    const answer = await handler.fetch(new Request("http://localhost/nope", { headers: { accept } }))
    expect([accept, answer.status, answer.headers.get("content-type")]).toEqual([
      accept,
      404,
      "application/json; charset=utf-8",
    ])
    expect(await answer.json()).toMatchObject({ status: 404 })
  }
})

test("a HEAD to a cached server route does not empty the GET answer; invalidateRouteCache clears both", async () => {
  let swrRuns = 0
  let cacheRuns = 0
  const route = (name: string, path: string, respond: () => unknown) => ({
    name,
    path,
    method: "GET",
    handler: async () => ({ default: respond }) as never,
  })
  const handler = createAppHandler({
    routes: [readRoute("home", "/")],
    adapter: stringAdapter,
    rootId: "r",
    serverRoutes: rawRoutes([
      route("swr", "/api/c183-swr", () => ({ swr: ++swrRuns })),
      route("cached", "/api/c183-cache", () => ({ cache: ++cacheRuns })),
    ]),
    routeRules: { "/api/c183-swr": { swr: 1 }, "/api/c183-cache": { cache: { maxAge: 60 } } },
  })
  const send = (path: string, method: string) => handler.fetch(new Request(`http://localhost${path}`, { method }))
  for (const [path, runs] of [
    ["/api/c183-swr", () => swrRuns],
    ["/api/c183-cache", () => cacheRuns],
  ] as const) {
    const head = await send(path, "HEAD")
    expect([head.status, await head.text()]).toEqual([200, ""])
    const get = await send(path, "GET")
    expect(get.status).toBe(200)
    expect((await get.text()).length).toBeGreaterThan(0)
    expect(runs()).toBe(2)
    await send(path, "GET")
    await send(path, "HEAD")
    expect(runs()).toBe(2)
    await invalidateRouteCache(`http://localhost${path}`)
    await send(path, "GET")
    await send(path, "HEAD")
    expect(runs()).toBe(4)
  }
})

test("a page's in-process useFetch aborts with the client; under swr it finishes on the cache fork; neither logs", async () => {
  const pageWithSlowFetch = (routeRules?: Record<string, RouteRule>) => {
    const seen = { started: 0, aborted: 0, finished: 0 }
    const started = Promise.withResolvers<void>()
    const settled = Promise.withResolvers<void>()
    const handler = createAppHandler({
      routes: [route("index", "/")],
      adapter: {
        render: async (ctx: { app?: unknown }) => {
          const app = ctx.app as AppContext
          await app.asyncData.fetch("slow", () => app.fetch!("/api/slow")).promise
          return { body: "<p>page</p>" }
        },
      },
      rootId: "r",
      serverRoutes: rawRoutes([
        serverRoute("slow", "/api/slow", async (event) => {
          seen.started++
          started.resolve()
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, routeRules ? 100 : 10_000)
            event.request.signal.addEventListener("abort", () => (clearTimeout(timer), resolve()), { once: true })
          })
          if (event.request.signal.aborted) seen.aborted++
          else seen.finished++
          settled.resolve()
          return { slow: true }
        }),
      ]),
      ...(routeRules ? { routeRules } : {}),
    })
    const visit = (abortOnStart = false) => {
      const client = new AbortController()
      if (abortOnStart) void started.promise.then(() => client.abort(new Error("client left")))
      return handler
        .fetch(new Request("http://localhost/", { headers: { accept: "text/html" }, signal: client.signal }))
        .catch((error: unknown) => error)
    }
    return { seen, visit, settled: settled.promise }
  }
  const errors: unknown[] = []
  const original = console.error
  console.error = (...args: unknown[]) => void errors.push(args)
  try {
    const plain = pageWithSlowFetch()
    await plain.visit(true)
    await plain.settled
    expect(plain.seen).toEqual({ started: 1, aborted: 1, finished: 0 })

    const cached = pageWithSlowFetch({ "/": { swr: 60 } })
    await cached.visit(true)
    await cached.settled
    expect(cached.seen).toEqual({ started: 1, aborted: 0, finished: 1 })
    const again = (await cached.visit()) as Response
    expect(payloadOf(await again.text()).data.$async.slow.data).toEqual({ slow: true })
    expect(cached.seen.started).toBe(1)
  } finally {
    console.error = original
  }
  expect(errors).toEqual([])
})

test("a route reading an incomplete body answers 400 without the error hook or a log line; any other thrown 400 still reaches the hook", async () => {
  const dropped = () =>
    new Request("http://localhost/api/read", {
      method: "POST",
      headers: { "content-length": "1000", accept: "application/json" },
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("abc"))
        },
        pull() {
          throw new Error("aborted")
        },
      }),
      duplex: "half",
    } as RequestInit)
  const handler = createAppHandler({
    routes: [],
    adapter: stringAdapter,
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "read",
        path: "/api/read",
        method: "POST",
        handler: async () => ({ default: eventHandler((event) => readBodyBytes(event).then(() => "ok")) }) as never,
      },
      {
        name: "bad",
        path: "/api/bad",
        handler: async () =>
          ({
            default: eventHandler(() => {
              throw createError({ status: 400, message: "bad input" })
            }),
          }) as never,
      },
    ]),
  })
  const seen: unknown[] = []
  handler.hooks.hook("error", (error) => void seen.push(error))
  const logged: unknown[] = []
  const original = console.error
  console.error = (...args: unknown[]) => void logged.push(args)
  try {
    const response = await handler.fetch(dropped())
    expect([response.status, await response.json()]).toEqual([
      400,
      { status: 400, message: "Request body was not completed" },
    ])
    expect([seen.length, logged.length]).toEqual([0, 0])
    expect((await handler.fetch(jsonRequest("/api/bad"))).status).toBe(400)
    expect(seen).toHaveLength(1)
  } finally {
    console.error = original
  }
})

test("the page's stylesheets are preloaded before the import map, and not on a script-free page or without an import map", async () => {
  const answer = async (importMap: Record<string, string> | undefined, rules = {}) => {
    const handler = createAppHandler({
      routes: [route("post", "/post")],
      adapter: { render: async () => ({ body: "page" }) },
      rootId: "r",
      routeRules: rules,
      manifest: {
        entry: "/_hamur/e.js",
        css: ["/_hamur/global.css"],
        routes: { post: { js: ["/_hamur/post.js"], css: ["/_hamur/post.css", "/_hamur/global.css"] } },
        ...(importMap ? { importMap } : {}),
      },
    })
    return (await handler.fetch(new Request("http://localhost/post", { headers: { accept: "text/html" } }))).text()
  }
  const imports = { "#hamur-chunk/entry": "/_hamur/e.js" }
  const html = await answer(imports)
  expect(html).toContain(
    '<link rel="preload" as="style" href="/_hamur/global.css"><link rel="preload" as="style" href="/_hamur/post.css"><script type="importmap">',
  )
  expect(html.match(/<link rel="stylesheet"[^>]*>/g)).toHaveLength(2)
  expect(await answer(undefined)).not.toContain('rel="preload"')
  expect(await answer(imports, { "/post": { scripts: false } })).not.toContain('rel="preload"')
})

test("stylesheets are the global CSS, then root, layout and routes outermost first, each URL once, all but the global CSS with data-hamur-css", async () => {
  const child = route("parent-child", "/parent/child")
  const parent: LazyRoute = { ...route("parent", "/parent"), children: [child] }
  const manifest = {
    entry: "/_hamur/client-entry-e.js",
    css: ["/_hamur/global.css"],
    app: { js: ["/_hamur/app.js"], css: ["/_hamur/global.css"] },
    root: { js: ["/_hamur/root.js"], css: ["/_hamur/root.css"] },
    layouts: { default: { js: ["/_hamur/layout.js"], css: ["/_hamur/shared.css"] } },
    routes: {
      parent: { js: ["/_hamur/parent.js"], css: ["/_hamur/parent.css"] },
      "parent-child": { js: ["/_hamur/child.js"], css: ["/_hamur/shared.css", "/_hamur/global.css"] },
    },
  }
  const handler = createAppHandler({
    routes: [parent],
    layouts: { default: async () => ({ default: "layout" }) },
    appRoot: async () => ({ default: "root" }),
    adapter: { render: async () => ({ body: "page" }) },
    rootId: "r",
    manifest,
  })
  const html = await (
    await handler.fetch(new Request("http://localhost/parent/child", { headers: { accept: "text/html" } }))
  ).text()
  expect(html.match(/<link rel="stylesheet"[^>]*>/g)).toEqual([
    '<link rel="stylesheet" href="/_hamur/global.css">',
    '<link rel="stylesheet" href="/_hamur/root.css" data-hamur-css>',
    '<link rel="stylesheet" href="/_hamur/shared.css" data-hamur-css>',
    '<link rel="stylesheet" href="/_hamur/parent.css" data-hamur-css>',
  ])
  const preloads = html
    .match(/<link rel="modulepreload" href="[^"]+" fetchpriority="low">/g)!
    .map((tag) => tag.slice('<link rel="modulepreload" href="'.length, -'" fetchpriority="low">'.length))
  expect(preloads).toEqual([
    "/_hamur/client-entry-e.js",
    "/_hamur/app.js",
    "/_hamur/root.js",
    "/_hamur/layout.js",
    "/_hamur/parent.js",
    "/_hamur/child.js",
  ])
})

test("a page's document preloads the pending component covering it, after the page", async () => {
  const child = route("parent-child", "/parent/child")
  const parent: LazyRoute = { ...route("parent", "/parent"), children: [child] }
  const manifest = {
    entry: "/_hamur/client-entry-e.js",
    css: [],
    routes: { parent: { js: ["/_hamur/parent.js"], css: [] }, "parent-child": { js: ["/_hamur/child.js"], css: [] } },
    pending: { "parent-child": { js: ["/_hamur/pending.js"], css: ["/_hamur/pending.css"] } },
  }
  const handler = createAppHandler({
    routes: [parent],
    adapter: { render: async () => ({ body: "page" }) },
    rootId: "r",
    manifest,
  })
  const html = await (
    await handler.fetch(new Request("http://localhost/parent/child", { headers: { accept: "text/html" } }))
  ).text()
  const preloads = html
    .match(/<link rel="modulepreload" href="[^"]+" fetchpriority="low">/g)!
    .map((tag) => tag.slice('<link rel="modulepreload" href="'.length, -'" fetchpriority="low">'.length))
  expect(preloads).toEqual(["/_hamur/client-entry-e.js", "/_hamur/parent.js", "/_hamur/child.js", "/_hamur/pending.js"])
  expect(html).toContain('<link rel="stylesheet" href="/_hamur/pending.css" data-hamur-css>')
})

const preloadsOf = (html: string) =>
  (html.match(/<link rel="modulepreload" href="[^"]+" fetchpriority="low">/g) ?? []).map((tag) =>
    tag.slice('<link rel="modulepreload" href="'.length, -'" fetchpriority="low">'.length),
  )

test("a page's document preloads the client plugins, then the page and its shared loader", async () => {
  const manifest = {
    entry: "/_hamur/client-entry-e.js",
    css: [],
    app: { js: ["/_hamur/app.js"], css: [] },
    plugins: { js: ["/_hamur/plugin-dep.js", "/_hamur/plugin.js"], css: [] },
    routes: { post: { js: ["/_hamur/post.js"], css: [] }, other: { js: ["/_hamur/other.js"], css: [] } },
    loaders: { post: { js: ["/_hamur/post-load.js"], css: [] }, other: { js: ["/_hamur/other-load.js"], css: [] } },
  }
  const handler = createAppHandler({
    routes: [route("post", "/post"), route("other", "/other")],
    adapter: { render: async () => ({ body: "page" }) },
    rootId: "r",
    manifest,
  })
  const html = await (
    await handler.fetch(new Request("http://localhost/post", { headers: { accept: "text/html" } }))
  ).text()
  expect(preloadsOf(html)).toEqual([
    "/_hamur/client-entry-e.js",
    "/_hamur/app.js",
    "/_hamur/plugin-dep.js",
    "/_hamur/plugin.js",
    "/_hamur/post.js",
    "/_hamur/post-load.js",
  ])
})

test("a built app's document preloads the chunk of a client plugin and of the page's shared loader, not a server plugin's", async () => {
  const { hamur, fetch } = await builtFetch({
    "app/plugins/analytics.client.ts": `export default () => { (globalThis as any).analytics = "client"; };`,
    "app/plugins/seed.server.ts": `export default () => { (globalThis as any).seed = "server"; };`,
    "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
    "app/pages/index.load.ts": `export const load = () => ({ ok: true });`,
    "app/pages/plain.ts": `export default () => "<h1>plain</h1>";`,
  })
  const { plugins, loaders } = hamur.manifest!
  expect(plugins!.js.length).toBeGreaterThan(0)
  const home = preloadsOf(await (await fetch("/")).text())
  for (const js of [...plugins!.js, ...loaders!.index!.js]) expect(home).toContain(js)
  const plain = preloadsOf(await (await fetch("/plain")).text())
  for (const js of plugins!.js) expect(plain).toContain(js)
  for (const js of loaders!.index!.js)
    if (!hamur.manifest!.routes.plain!.js.includes(js)) expect(plain).not.toContain(js)
})

const SECURITY = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
}
const NO_SECURITY = { "x-content-type-options": null, "referrer-policy": null, "x-frame-options": null }
const securityOf = (response: Response) =>
  Object.fromEntries(Object.keys(SECURITY).map((name) => [name, response.headers.get(name)]))

function hardened(options: Partial<Parameters<typeof createAppHandler>[0]> = {}) {
  const ran: string[] = []
  const handler = createAppHandler({
    routes: [route("index", "/"), readRoute("boom", "/boom", { x: throwing(new Error("read failed")) })],
    adapter: stringAdapter,
    rootId: "r",
    errorPage: "E",
    files: { read: async (path) => (path === "robots.txt" ? { open: () => "ok", size: 2, mtimeMs: 0 } : undefined) },
    serverRoutes: rawRoutes([
      serverRoute("hello", "/api/hello", () => ({ hello: 1 })),
      serverRoute("framed", "/api/framed", (event) => (setHeader(event, "x-frame-options", "DENY"), "ok")),
      serverRoute("crash", "/api/crash", () => {
        throw new Error("crash")
      }),
      serverRoute(
        "echo",
        "/api/echo",
        async (event) => (ran.push(event.method), { method: event.method, body: await readBodyBytes(event) }),
      ),
      serverRoute("via", "/api/via", () =>
        $fetch("/api/echo", {
          method: "POST",
          body: "a=1",
          headers: { "content-type": "application/x-www-form-urlencoded" },
        }),
      ),
      { name: "ws", path: "/api/ws", websocket: true, handler: async () => ({ default: socket() }) as never },
    ]),
    routeRules: {
      "/old": { redirect: "/new" },
      "/deny/**": { headers: { "x-frame-options": "DENY" } },
      "/embed/**": { headers: { "x-frame-options": false } },
      "/api/open/**": { cors: true },
    },
    ...options,
  })
  const get = (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
  return { handler, get, ran }
}

test("by default a page, a server route, a static file, a 404, a 500 and a redirect rule carry the three security headers", async () => {
  const { get } = hardened()
  const html = { headers: { accept: "text/html" } }
  const answers = await quietly(async () => [
    await get("/", html),
    await get("/api/hello"),
    await get("/robots.txt"),
    await get("/missing", html),
    await get("/api/missing"),
    await get("/boom", html),
    await get("/api/crash"),
    await get("/old"),
  ])
  expect(answers.map((response) => response.status)).toEqual([200, 200, 200, 404, 404, 500, 500, 307])
  for (const response of answers) expect(securityOf(response)).toEqual(SECURITY)
})

test("a 101 upgrade carries none of the security headers", async () => {
  const { handler } = hardened()
  let sent: Headers | undefined
  await handler.fetch(
    new Request("http://localhost/api/ws", { headers: { upgrade: "websocket", connection: "Upgrade" } }),
    { upgrade: (_, headers) => ((sent = headers), true) },
  )
  expect(sent).toBeDefined()
  for (const name of Object.keys(SECURITY)) expect(sent!.has(name)).toBe(false)
})

test("the answer's own header and a proxied upstream's win over a default; a rule's headers replace or remove it", async () => {
  const upstream = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: () => new Response("up", { headers: { "x-frame-options": "DENY", "referrer-policy": "no-referrer" } }),
  })
  try {
    const { get } = hardened({
      routeRules: {
        "/up/**": { proxy: `http://127.0.0.1:${upstream.port}/**` },
        "/deny/**": { headers: { "x-frame-options": "DENY" } },
        "/embed/**": { headers: { "x-frame-options": false } },
      },
    })
    expect(securityOf(await get("/api/framed"))).toEqual({ ...SECURITY, "x-frame-options": "DENY" })
    expect(securityOf(await get("/up/x"))).toEqual({
      ...SECURITY,
      "x-frame-options": "DENY",
      "referrer-policy": "no-referrer",
    })
    expect(securityOf(await get("/deny/x", { headers: { accept: "text/html" } }))).toEqual({
      ...SECURITY,
      "x-frame-options": "DENY",
    })
    expect(securityOf(await get("/embed/x", { headers: { accept: "text/html" } }))).toEqual({
      ...SECURITY,
      "x-frame-options": null,
    })
  } finally {
    upstream.stop(true)
  }
})

test("server.securityHeaders false sends none; an object removes one and adds another", async () => {
  const off = hardened({ server: { securityHeaders: resolveSecurityHeaders(false) } })
  for (const path of ["/", "/api/hello", "/robots.txt"]) expect(securityOf(await off.get(path))).toEqual(NO_SECURITY)
  const changed = hardened({
    server: {
      securityHeaders: resolveSecurityHeaders({ "x-frame-options": false, "permissions-policy": "camera=()" }),
    },
  })
  const response = await changed.get("/")
  expect(securityOf(response)).toEqual({ ...SECURITY, "x-frame-options": null })
  expect(response.headers.get("permissions-policy")).toBe("camera=()")
})

test("hsts: true sends max-age=63072000 on an http answer of a build and none under hamur dev; permissionsPolicy sends camera=()", async () => {
  const built = hardened({
    server: { securityHeaders: resolveSecurityHeaders({ hsts: true, permissionsPolicy: { camera: [] } }) },
  })
  for (const path of ["/", "/api/hello", "/robots.txt"]) {
    const response = await built.get(path)
    expect([
      path,
      response.headers.get("strict-transport-security"),
      response.headers.get("permissions-policy"),
    ]).toEqual([path, "max-age=63072000", "camera=()"])
  }
  const dev = hardened({ server: { securityHeaders: resolveSecurityHeaders({ hsts: true }, true) } })
  expect((await dev.get("/")).headers.get("strict-transport-security")).toBeNull()
})

const formPost = (headers: Record<string, string>) => ({
  method: "POST",
  body: "to=mallory&amount=1000",
  headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
})

test("a cross-site form POST is refused with 403, JSON for Accept: application/json and the error page for HTML, before the route runs and with nothing logged", async () => {
  const { get, ran } = hardened()
  const logged = ["error", "warn", "log"].map((name) => spyOn(console, name as "error"))
  try {
    const json = await get(
      "/api/echo",
      formPost({ "sec-fetch-site": "cross-site", origin: "https://evil.example", accept: "application/json" }),
    )
    expect(json.status).toBe(403)
    expect(json.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(await json.json()).toMatchObject({ status: 403, message: "Cross-origin request blocked" })
    expect(securityOf(json)).toEqual(SECURITY)
    const page = await get("/api/echo", formPost({ origin: "https://evil.example", accept: "text/html" }))
    expect(page.status).toBe(403)
    expect(page.headers.get("content-type")).toBe("text/html; charset=utf-8")
    expect(await page.text()).toContain("<!DOCTYPE html>")
    const pagePost = await get("/", formPost({ "sec-fetch-site": "same-site", accept: "text/html" }))
    expect(pagePost.status).toBe(403)
    expect(ran).toEqual([])
    for (const spy of logged) expect(spy).not.toHaveBeenCalled()
  } finally {
    for (const spy of logged) spy.mockRestore()
  }
})

test("a same-origin POST, Sec-Fetch-Site same-origin, a JSON POST, a GET, a cors rule and an in-process $fetch POST pass", async () => {
  const { get, ran } = hardened()
  expect((await get("/api/echo", formPost({ origin: "http://localhost" }))).status).toBe(200)
  expect(
    (await get("/api/echo", formPost({ "sec-fetch-site": "same-origin", origin: "http://localhost" }))).status,
  ).toBe(200)
  expect((await get("/api/echo", formPost({}))).status).toBe(200)
  expect(
    (
      await get("/api/echo", {
        method: "POST",
        body: "{}",
        headers: { "content-type": "application/json", "sec-fetch-site": "cross-site", origin: "https://evil.example" },
      })
    ).status,
  ).toBe(200)
  expect(
    (await get("/api/hello", { headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" } })).status,
  ).toBe(200)
  expect(
    (await get("/api/via", { headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" } })).status,
  ).toBe(200)
  expect(ran).toEqual(["POST", "POST", "POST", "POST", "POST"])
  const open = hardened({ serverRoutes: rawRoutes([serverRoute("open", "/api/open/x", () => "ok")]) })
  expect(
    (await open.get("/api/open/x", formPost({ "sec-fetch-site": "cross-site", origin: "https://evil.example" })))
      .status,
  ).toBe(200)
})

test("originCheck false passes a cross-site form POST; allow lets one origin post", async () => {
  const off = hardened({ server: { originCheck: false } })
  expect(
    (await off.get("/api/echo", formPost({ "sec-fetch-site": "cross-site", origin: "https://evil.example" }))).status,
  ).toBe(200)
  const idp = hardened({ server: { originCheck: { allow: ["https://idp.example"] } } })
  expect(
    (await idp.get("/api/echo", formPost({ "sec-fetch-site": "cross-site", origin: "https://idp.example" }))).status,
  ).toBe(200)
  expect(
    (await idp.get("/api/echo", formPost({ "sec-fetch-site": "cross-site", origin: "https://evil.example" }))).status,
  ).toBe(403)
})

test("a form post to a handler without a form body type answers 415 with accept-post and the handler does not run; the origin check and csrf() are unchanged", async () => {
  const ran: unknown[] = []
  const add = defineHandler({ handler: (input: unknown) => ran.push(input) })
  const guarded = defineHandler({
    handler: async (_input: unknown, { event }) =>
      csrf(event, { secret: csrfSecret, session: await useSession(event, { password: sessionPassword }) }),
  })
  const todos: LazyRoute = {
    name: "todos",
    path: "/todos",
    children: [],
    component: async () => ({ default: "todos" }),
  }
  const serverFunctions = new Map([
    ["0123456789abcdef", { name: "todo.add", label: "todo.ts#add", method: "POST" as const, load: async () => add }],
    [
      "fedcba9876543210",
      { name: "todo.guarded", label: "todo.ts#guarded", method: "POST" as const, load: async () => guarded },
    ],
  ])
  const { get } = hardened({ routes: [todos], serverFunctions, server: { logLevel: "silent" } })
  const ACCEPT_POST = "application/x-www-form-urlencoded, multipart/form-data"
  const path = "/todos?_fn=0123456789abcdef"
  for (const headers of [{}, { "content-type": "text/plain" }, { "content-type": "application/xml" }] as Record<
    string,
    string
  >[]) {
    const response = await quietly(() =>
      get(path, { method: "POST", body: "title=x", headers: { accept: "application/json", ...headers } }),
    )
    expect([response.status, response.headers.get("accept-post")]).toEqual([415, ACCEPT_POST])
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(await response.json()).toMatchObject({ status: 415, message: "Unsupported Media Type" })
  }
  const page = await quietly(() =>
    get(path, { method: "POST", body: "x", headers: { accept: "text/html", "content-type": "text/plain" } }),
  )
  expect([page.status, page.headers.get("content-type"), page.headers.get("accept-post")]).toEqual([
    415,
    "text/html; charset=utf-8",
    ACCEPT_POST,
  ])
  expect(ran).toEqual([])
  for (const type of ["application/x-www-form-urlencoded", "Multipart/Form-Data ; boundary=b"]) {
    const body = type.startsWith("Multipart") ? "--b--\r\n" : "a=1"
    expect(
      (await get(path, { method: "POST", body, headers: { "content-type": type, accept: "text/html" } })).status,
    ).toBe(200)
  }
  expect(ran).toHaveLength(2)
  const crossSite = await get(path, {
    method: "POST",
    body: "x",
    headers: {
      "content-type": "text/plain",
      "sec-fetch-site": "cross-site",
      origin: "https://evil.example",
      accept: "application/json",
    },
  })
  expect([crossSite.status, crossSite.headers.get("accept-post")]).toEqual([403, null])
  const refused = await quietly(() =>
    get("/todos?_fn=fedcba9876543210", {
      method: "POST",
      body: "a=1",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    }),
  )
  expect(refused.status).toBe(403)
})

test("a text/plain POST to a server function answers 415 with accept-post and the function does not run", async () => {
  const ran: unknown[] = []
  const addTodo = defineHandler({ handler: (title: string) => ran.push(title) })
  const { get } = hardened({
    serverFunctions: new Map([
      [
        "0123456789abcdef",
        { name: "todo.addTodo", label: "todo.ts#addTodo", method: "POST", load: async () => addTodo },
      ],
    ]),
    server: { logLevel: "silent" },
  })
  const response = await get("/_hamur/fn/0123456789abcdef", {
    method: "POST",
    body: '"milk"',
    headers: { "content-type": "text/plain" },
  })
  expect([response.status, response.headers.get("accept-post"), response.headers.get("x-hamur-fn")]).toEqual([
    415,
    "application/json, multipart/form-data",
    "error",
  ])
  expect(ran).toEqual([])
  expect(
    (
      await get("/_hamur/fn/0123456789abcdef", {
        method: "POST",
        body: '"milk"',
        headers: { "content-type": "application/json" },
      })
    ).status,
  ).toBe(200)
  expect(ran).toEqual(["milk"])
})

const NONCE_APP = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/csp.ts": `export default () => "<h1>csp</h1>";`,
  "app/pages/bad.ts": `export default () => "<h1>bad</h1>";`,
  "app/pages/swr.ts": `let renders = 0; export default () => "<h1>swr " + ++renders + "</h1>";`,
  "app/error.ts": `export default () => "<h1>error</h1>";`,
  "middleware csp": `import { createNonce, setHeader } from "hamur/server";
export default (event) => {
  const path = event.url.pathname;
  if (path === "/bad") event.context.nonce = 'x"><script>';
  if (path !== "/csp" && path !== "/swr" && path !== "/missing") return;
  const nonce = path === "/csp" ? "Tk9OQ0Utbm9uY2Utbm9uY2UtMTI=" : createNonce();
  event.context.nonce = nonce;
  setHeader(event, "content-security-policy", "script-src 'nonce-" + nonce + "' 'strict-dynamic'");
};`,
  "plugin parts": `export default ({ hooks }) => { hooks.hook("render:html", (parts) => { parts.bodyAppend.push('<i data-parts-nonce="' + (parts.nonce ?? "none") + '"></i>'); }); };`,
  "POST /api/echo": `export default () => "posted";`,
}
const NONCE_CONFIG = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  app: { head: { script: [{ src: "/head.js" }, { src: "/own.js", nonce: "b3duLW5vbmNlLW93bi1ub25jZQ==" }] } },
  routeRules: { "/swr": { swr: 60 } },
  server: { securityHeaders: { "x-frame-options": false, "permissions-policy": "camera=()" }, originCheck: { allow: ["https://idp.example"] } },
}));`

test("with event.context.nonce set by server middleware every script and modulepreload of the document carries it, with the csp-nonce meta, no-store and the hook part", async () => {
  const N = "Tk9OQ0Utbm9uY2Utbm9uY2UtMTI="
  const { hamur, fetch } = await builtFetch(NONCE_APP, NONCE_CONFIG)
  const response = await fetch("/csp", { headers: { accept: "text/html" } })
  expect(response.status).toBe(200)
  expect(response.headers.get("cache-control")).toBe("no-store")
  const html = await response.text()
  const head = html.slice(html.indexOf("<head>") + 6, html.indexOf("</head>"))
  const meta = `<meta property="csp-nonce" nonce="${N}">`
  expect(head).toStartWith(
    `<meta charset="utf-8" data-hamur-head><meta name="viewport" content="width=device-width, initial-scale=1" data-hamur-head>${meta}<script type="importmap" nonce="${N}">`,
  )
  expect(html).toContain(`<script type="application/json" id="__hamur_payload" nonce="${N}">`)
  expect(html).toContain(
    `<script type="module" src="${hamur.manifest.entry}" nonce="${N}" fetchpriority="low"></script>`,
  )
  const preloads = html.match(/<link rel="modulepreload"[^>]*>/g)!
  expect(preloads.length).toBeGreaterThan(0)
  for (const tag of preloads) expect(tag).toEndWith(` nonce="${N}" fetchpriority="low">`)
  expect(html).toContain(`<script src="/head.js" nonce="${N}" data-hamur-head></script>`)
  expect(html).toContain(`<script src="/own.js" nonce="b3duLW5vbmNlLW93bi1ub25jZQ==" data-hamur-head></script>`)
  expect(html).toContain(`<i data-parts-nonce="${N}"></i>`)
  for (const tag of html.match(/<script[^>]*>/g)!) expect(tag).toContain("nonce=")

  const error = await fetch("/missing", { headers: { accept: "text/html" } })
  expect(error.status).toBe(404)
  expect(error.headers.get("cache-control")).toBe("no-store")
  for (const tag of (await error.text()).match(/<script[^>]*>|<link rel="modulepreload"[^>]*>/g)!)
    expect(tag).toContain("nonce=")
})

test("without a nonce the document has no nonce, meta or no-store; an invalid nonce writes none and warns once per process", async () => {
  const { fetch } = await builtFetch(NONCE_APP, NONCE_CONFIG)
  const plain = await fetch("/", { headers: { accept: "text/html" } })
  expect(plain.headers.get("cache-control")).toBeNull()
  const html = await plain.text()
  expect(html).not.toContain("csp-nonce")
  expect(html.match(/ nonce="[^"]*"/g)).toEqual([` nonce="b3duLW5vbmNlLW93bi1ub25jZQ=="`])
  expect(html).toContain(`<i data-parts-nonce="none"></i>`)
  const warn = spyOn(process.stderr, "write").mockImplementation(() => true)
  try {
    for (let i = 0; i < 2; i++) {
      const bad = await fetch("/bad", { headers: { accept: "text/html" } })
      expect(bad.headers.get("cache-control")).toBeNull()
      const text = await bad.text()
      expect(text).not.toContain("csp-nonce")
      expect(text).not.toContain('x"><script>')
    }
    const lines = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("event.context.nonce"))
    expect(lines.map((line) => JSON.parse(line).msg)).toEqual([
      diagnostic(
        "HAMUR_W2034",
        "event.context.nonce is not a base64 string of at least 22 characters; no nonce is written",
      ),
    ])
  } finally {
    warn.mockRestore()
  }
})

test("a page with a nonce under an swr rule is rendered again, with a new nonce, on the second request", async () => {
  const { fetch } = await builtFetch(NONCE_APP, NONCE_CONFIG)
  const nonces: string[] = []
  for (const expected of ["<h1>swr 1</h1>", "<h1>swr 2</h1>"]) {
    const response = await fetch("/swr", { headers: { accept: "text/html" } })
    expect(response.headers.get("cache-control")).toBe("no-store")
    const html = await response.text()
    expect(html).toContain(expected)
    nonces.push(html.match(/<meta property="csp-nonce" nonce="([^"]+)">/)![1]!)
  }
  expect(nonces[0]).not.toBe(nonces[1])
})

test("with event.context.nonce every stylesheet link and inline style of the page and the error page carries it", async () => {
  const N = "Tk9OQ0Utbm9uY2Utbm9uY2UtMTI="
  const nonceMiddleware = {
    name: "csp",
    handler: async () => ({ default: eventHandler((event) => void (event.context.nonce = N)) }),
  }
  const handler = createAppHandler({
    routes: [route("index", "/")],
    appRoot: async () => ({ default: "root" }),
    adapter: { render: async () => ({ body: "page" }) } as never,
    rootId: "r",
    errorPage: () => "x",
    serverMiddleware: [nonceMiddleware] as never,
    head: {
      style: [{ innerHTML: "h1{color:red}" }],
      link: [
        { rel: "stylesheet", href: "/head.css" },
        { rel: "icon", href: "/icon.png" },
        { rel: "stylesheet", href: "/own.css", nonce: "b3duLW5vbmNlLW93bi1ub25jZQ==" },
      ],
    },
    manifest: {
      entry: "/_hamur/e.js",
      css: ["/_hamur/global.css"],
      root: { js: [], css: ["/_hamur/root.css"] },
      routes: { index: { js: [], css: ["/_hamur/index.css"] } },
    },
  })
  const html = await (
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  ).text()
  const links = html.match(/<link rel="stylesheet"[^>]*>/g)!
  expect(links).toEqual([
    `<link rel="stylesheet" href="/head.css" nonce="${N}" data-hamur-head>`,
    `<link rel="stylesheet" href="/own.css" nonce="b3duLW5vbmNlLW93bi1ub25jZQ==" data-hamur-head>`,
    `<link rel="stylesheet" href="/_hamur/global.css" nonce="${N}">`,
    `<link rel="stylesheet" href="/_hamur/root.css" nonce="${N}" data-hamur-css>`,
    `<link rel="stylesheet" href="/_hamur/index.css" nonce="${N}" data-hamur-css>`,
  ])
  expect(html.match(/<style[^>]*>/g)).toEqual([`<style nonce="${N}" data-hamur-head>`])
  expect(html).toContain(`<link rel="icon" href="/icon.png" data-hamur-head>`)

  const error = await (
    await handler.fetch(new Request("http://localhost/missing", { headers: { accept: "text/html" } }))
  ).text()
  const styles = error.match(/<link rel="stylesheet"[^>]*>|<style[^>]*>/g)!
  expect(styles).toContain(`<link rel="stylesheet" href="/_hamur/global.css" nonce="${N}">`)
  for (const tag of styles) expect(tag).toContain(" nonce=")
})

test("no-store wins over a rule's cache-control and CDN header on a nonce page, with one dev warning; a page without a nonce keeps the rule's", async () => {
  const nonceMiddleware = {
    name: "csp",
    handler: async () => ({
      default: eventHandler(
        (event) => void (event.url.pathname === "/" && (event.context.nonce = "Tk9OQ0Utbm9uY2Utbm9uY2UtMTI=")),
      ),
    }),
  }
  const routes = [
    { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) },
    { name: "plain", path: "/plain", children: [], component: async () => ({ default: "plain" }) },
  ] as unknown as LazyRoute[]
  const cached = { headers: { "cache-control": "public, s-maxage=600", "cdn-cache-control": "max-age=600" } }
  const make = (dev: boolean) =>
    createAppHandler({
      routes,
      adapter: { render: async () => ({ body: "page" }) } as never,
      rootId: "r",
      dev,
      cdnCacheHeader: "cdn-cache-control",
      serverMiddleware: [nonceMiddleware] as never,
      routeRules: { "/": cached, "/plain": cached },
    })
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const dev = make(true)
    for (let i = 0; i < 2; i++) {
      const page = await dev.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
      expect(await page.text()).toContain('<meta property="csp-nonce" nonce="Tk9OQ0Utbm9uY2Utbm9uY2UtMTI=">')
      expect(page.headers.get("cache-control")).toBe("no-store")
      expect(page.headers.get("cdn-cache-control")).toBeNull()
    }
    const plain = await dev.fetch(new Request("http://localhost/plain", { headers: { accept: "text/html" } }))
    expect(plain.headers.get("cache-control")).toBe("public, s-maxage=600")
    expect(plain.headers.get("cdn-cache-control")).toBe("max-age=600")
    expect(warn.mock.calls).toEqual([
      [
        "[hamur] " +
          diagnostic(
            "HAMUR_W2025",
            "Route rule headers.cache-control is ignored on /: the page carries a CSP nonce and answers cache-control: no-store",
          ),
      ],
    ])
    const production = await make(false).fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
    expect(production.headers.get("cache-control")).toBe("no-store")
    expect(warn.mock.calls).toHaveLength(1)
  } finally {
    warn.mockRestore()
  }
})

test("the built server takes server.securityHeaders and server.originCheck from the config", async () => {
  const { fetch } = await builtFetch(NONCE_APP, NONCE_CONFIG)
  const page = await fetch("/")
  expect(securityOf(page)).toEqual({ ...SECURITY, "x-frame-options": null })
  expect(page.headers.get("permissions-policy")).toBe("camera=()")
  expect(
    (await fetch("/api/echo", formPost({ "sec-fetch-site": "cross-site", origin: "https://idp.example" }))).status,
  ).toBe(200)
  expect(
    (
      await fetch(
        "/api/echo",
        formPost({ "sec-fetch-site": "cross-site", origin: "https://evil.example", accept: "application/json" }),
      )
    ).status,
  ).toBe(403)
  expect((await fetch("/api/echo", formPost({ "sec-fetch-site": "same-origin" }))).status).toBe(200)
})

test("with build defaults a page, a server route and a public file make no request id, no header and no log line; a route that reads event.log gets one", async () => {
  const { fetch } = await builtFetch(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "/api/hello": `export default () => ({ hello: 1 });`,
      "/api/logged": `export default (event) => { void event.log; return "ok"; };`,
      "public/robots.txt": "User-agent: *\n",
    },
    undefined,
  )
  const ids = [spyOn(crypto, "randomUUID"), spyOn(crypto, "getRandomValues")]
  const writes = [
    spyOn(process.stdout, "write"),
    spyOn(process.stderr, "write"),
    ...(["log", "info", "warn", "error"] as const).map((name) => spyOn(console, name)),
  ]
  try {
    for (const path of ["/", "/api/hello", "/robots.txt"]) {
      const response = await fetch(path, { headers: { accept: path === "/" ? "text/html" : "*/*" } })
      expect([path, response.status, response.headers.get("x-request-id")]).toEqual([path, 200, null])
      await response.arrayBuffer()
    }
    for (const spy of [...ids, ...writes]) expect(spy).not.toHaveBeenCalled()
    const logged = await fetch("/api/logged")
    expect(logged.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/)
    expect(ids[0]).toHaveBeenCalledTimes(1)
    for (const spy of writes) expect(spy).not.toHaveBeenCalled()
  } finally {
    for (const spy of [...ids, ...writes]) spy.mockRestore()
  }
})

test("a JSON error carries a stack only in dev and only from errorStack, never for a status below 500", async () => {
  const serverRoutes = rawRoutes([
    serverRoute("boom", "/api/boom", () => {
      throw new Error("route boom")
    }),
    serverRoute("gone", "/api/gone", () => {
      throw createError({ status: 404 })
    }),
  ])
  const errorStack = async () => ["at boom (server/api/boom.ts:4:9)"]
  for (const options of [{}, { errorStack }, { dev: true }]) {
    const handler = createAppHandler({ routes: [], serverRoutes, adapter: stringAdapter, rootId: "r", ...options })
    const boom = await quietly(() => handler.fetch(jsonRequest("/api/boom")))
    expect(boom.status).toBe(500)
    expect("stack" in ((await boom.json()) as object)).toBe(false)
  }
  const dev = createAppHandler({ routes: [], serverRoutes, adapter: stringAdapter, rootId: "r", dev: true, errorStack })
  const boom = await quietly(() => dev.fetch(jsonRequest("/api/boom")))
  expect(await boom.json()).toEqual({ status: 500, message: "route boom", stack: ["at boom (server/api/boom.ts:4:9)"] })
  const gone = await dev.fetch(jsonRequest("/api/gone"))
  expect("stack" in ((await gone.json()) as object)).toBe(false)
})

type Reported = { error: unknown; event: HamurEvent; ctx: ErrorContext }

function reporting(options: Partial<Parameters<typeof createAppHandler>[0]> = {}) {
  const memory = memoryLog()
  const seen: Reported[] = []
  const waits: Promise<unknown>[] = []
  const reporter = {
    name: "reporter",
    load: async () =>
      ({
        default: (server: HamurServer) =>
          void server.hooks.hook("error", (error, event, ctx) => void seen.push({ error, event, ctx })),
      }) as never,
  }
  const handler = createAppHandler({
    routes: [],
    adapter: stringAdapter,
    rootId: "r",
    errorPage: "E",
    writeLine: () => {},
    server: { logLevel: "debug" },
    ...options,
    serverRoot: [...rootPlugins([memory.plugin, reporter]), ...(options.serverRoot ?? [])],
  })
  const get = (path: string, init?: RequestInit) =>
    handler.fetch(new Request(`http://localhost${path}`, init), { waitUntil: (promise) => void waits.push(promise) })
  const settle = async () => {
    while (waits.length) await Promise.all(waits.splice(0))
  }
  const html = { headers: { accept: "text/html" } }
  const json = { headers: { accept: "application/json" } }
  return { handler, get, seen, settle, memory, html, json }
}

const throwing = (error: unknown) => () => {
  throw error
}

test("a server middleware throw reaches the hook with phase middleware, the raw value and the masked answer; production shows the generic message and dev the message", async () => {
  const secret = new Error("db password leaked")
  const serverMiddleware = [{ name: "m", handler: async () => ({ default: eventHandler(throwing(secret)) }) as never }]
  for (const dev of [false, true]) {
    const { get, seen, json } = reporting({
      serverMiddleware,
      dev,
      serverRoutes: rawRoutes([serverRoute("x", "/api/x", () => "ok")]),
    })
    const response = await get("/api/x", json)
    const masked = { status: 500, message: dev ? "db password leaked" : "Internal Server Error" }
    expect(await response.json()).toEqual(masked)
    expect(seen).toHaveLength(1)
    expect(seen[0]!.error).toBe(secret)
    expect(seen[0]!.ctx).toMatchObject({ phase: "middleware", handled: true, masked })
    expect(seen[0]!.ctx.requestId).toBe(response.headers.get("x-request-id")!)
    expect("traceId" in seen[0]!.ctx).toBe(false)
    expect("spanId" in seen[0]!.ctx).toBe(false)
  }
})

test("a route throw reaches the hook with phase function and the matched pattern; the client gets only the masked answer", async () => {
  const { get, seen, json } = reporting({
    serverRoutes: rawRoutes([serverRoute("x", "/api/x", throwing(new Error("select * from secret_table")))]),
  })
  const response = await get("/api/x", json)
  expect([response.status, await response.json()]).toEqual([500, { status: 500, message: "Internal Server Error" }])
  expect(seen).toHaveLength(1)
  expect((seen[0]!.error as Error).message).toBe("select * from secret_table")
  expect(seen[0]!.ctx).toMatchObject({
    phase: "function",
    route: "/api/x",
    handled: true,
    masked: { status: 500, message: "Internal Server Error" },
  })
  expect(seen[0]!.ctx.requestId).toBe(response.headers.get("x-request-id")!)
})

test("a throw of a read is phase function from a handler and phase loader from a function of app/", async () => {
  const boom = new Error("read secret")
  const own: LazyRoute = {
    ...route("own", "/own"),
    component: async () => ({ default: "own", reads: { x: { fn: throwing(boom) } } }) as unknown as PageModule,
    reads: { x: { code: true } },
  }
  for (const [page, phase] of [
    [readRoute("boom", "/boom", { x: throwing(boom) }), "function"],
    [own, "loader"],
  ] as const) {
    const { get, seen, html } = reporting({ routes: [page] })
    const answer = await get(page.path, html)
    expect(answer.status).toBe(500)
    expect(await answer.text()).not.toContain("read secret")
    expect(seen).toHaveLength(1)
    expect(seen[0]!.error).toBe(boom)
    expect(seen[0]!.ctx).toMatchObject({
      phase,
      route: page.path,
      handled: true,
      masked: { status: 500, message: "Internal Server Error" },
    })
  }
})

test("a render throw is phase render; a failing error page adds phase error-page with the status the client got", async () => {
  const failure = new Error("render secret")
  const adapter = { render: async () => Promise.reject(failure) } as never
  const { get, seen, html } = reporting({ routes: [route("index", "/")], adapter })
  const response = await get("/", html)
  expect(response.status).toBe(500)
  expect(await response.text()).not.toContain("render secret")
  expect(seen.map((entry) => entry.ctx.phase)).toEqual(["render", "error-page"])
  expect(seen[0]!.error).toBe(failure)
  expect(seen[1]!.ctx.masked).toEqual({ status: 500, message: "Internal Server Error" })
  expect(seen[1]!.ctx.handled).toBe(true)
})

test("a proxy rule to a closed port is phase request, masked 502, and the upstream address stays out of the answer", async () => {
  const closed = Bun.serve({ port: 0, fetch: () => new Response("x") })
  const port = closed.port
  closed.stop(true)
  const { get, seen, memory } = reporting({ routeRules: { "/up/**": { proxy: `http://127.0.0.1:${port}/**` } } })
  const response = await get("/up/x", { headers: { accept: "application/json" } })
  expect(response.status).toBe(502)
  expect(await response.text()).not.toContain("127.0.0.1")
  expect(seen).toHaveLength(1)
  expect(seen[0]!.ctx).toMatchObject({
    phase: "request",
    handled: true,
    masked: { status: 502, message: "Bad Gateway" },
  })
  expect(memory.records.filter((record) => record.level === "error")).toHaveLength(1)
})

test("a rejected event.waitUntil promise reaches the hook through waitUntil with phase background and handled false", async () => {
  const failure = new Error("send failed")
  const { get, seen, settle } = reporting({
    serverRoutes: rawRoutes([
      serverRoute("bg", "/api/bg", (event) => (event.waitUntil(Promise.reject(failure)), "ok")),
    ]),
  })
  const response = await get("/api/bg")
  expect(response.status).toBe(200)
  await settle()
  expect(seen).toHaveLength(1)
  expect(seen[0]!.error).toBe(failure)
  expect(seen[0]!.ctx).toMatchObject({
    phase: "background",
    handled: false,
    route: "/api/bg",
    masked: { status: 500, message: "Internal Server Error" },
  })
  expect(seen[0]!.ctx.requestId).toBe(response.headers.get("x-request-id")!)
})

test("captureError: a route that catches an error reaches the hook with phase user and its tags, logs once with redaction, and still answers its own response", async () => {
  const caught = createError({ status: 503, message: "queue down", data: { token: "abc123", queue: "mail" } })
  const { get, seen, settle, memory } = reporting({
    serverRoutes: rawRoutes([
      serverRoute(
        "cap",
        "/api/cap",
        (event) => (captureError(event, caught, { tags: { area: "mail" } }), { ok: true }),
      ),
    ]),
  })
  const response = await get("/api/cap", { headers: { accept: "application/json" } })
  await settle()
  expect([response.status, await response.json()]).toEqual([200, { ok: true }])
  expect(seen).toHaveLength(1)
  expect(seen[0]!.error).toBe(caught)
  expect(seen[0]!.ctx).toMatchObject({
    phase: "user",
    handled: false,
    route: "/api/cap",
    tags: { area: "mail" },
    masked: { status: 503 },
  })
  const logged = memory.records.filter((record) => record.level === "error")
  expect(logged).toHaveLength(1)
  expect(logged[0]!.fields).toMatchObject({ phase: "user", tags: { area: "mail" } })
  expect(JSON.stringify(logged[0]!.err)).not.toContain("abc123")
})

test("an afterResponse or beforeResponse hook throw is phase hook with handled false", async () => {
  const late = new Error("after failed")
  const early = new Error("before failed")
  const hooks = {
    name: "late",
    load: async () =>
      ({
        default: (server: HamurServer) => {
          server.hooks.hook("afterResponse", throwing(late))
          server.hooks.hook("beforeResponse", throwing(early))
        },
      }) as never,
  }
  const { get, seen, settle } = reporting({
    serverRoutes: rawRoutes([serverRoute("ok", "/api/ok", () => "ok")]),
    serverRoot: rootPlugins([hooks]),
  })
  expect((await get("/api/ok")).status).toBe(200)
  await settle()
  expect(seen.map((entry) => [entry.error, entry.ctx.phase, entry.ctx.handled])).toEqual([
    [early, "hook", false],
    [late, "hook", false],
  ])
})

test("an event stream callback that throws is phase stream with handled false", async () => {
  const failure = new Error("closed callback failed")
  const { get, seen, settle } = reporting({
    serverRoutes: rawRoutes([
      serverRoute("sse", "/api/sse", (event) => {
        const stream = createEventStream(event)
        stream.onClosed(throwing(failure))
        queueMicrotask(() => stream.close())
        return stream.send()
      }),
    ]),
  })
  const response = await get("/api/sse")
  await response.body?.cancel()
  await settle()
  expect(seen).toHaveLength(1)
  expect(seen[0]!.error).toBe(failure)
  expect(seen[0]!.ctx).toMatchObject({ phase: "stream", handled: false, route: "/api/sse" })
})

test("a background revalidation that throws is phase cache with handled false while the client gets the stale answer", async () => {
  mountStorage("c218-cache", memoryDriver())
  let runs = 0
  const failure = new Error("refresh failed")
  const cached = cachedHandler(
    () => {
      if (++runs > 1) throw failure
      return "fresh"
    },
    { maxAge: 10, base: "c218-cache" },
  )
  const { get, seen, settle } = reporting({
    serverRoutes: rawRoutes([{ name: "swr", path: "/api/swr", handler: async () => ({ default: cached }) as never }]),
  })
  setSystemTime(new Date("2026-01-01T00:00:00Z"))
  try {
    expect(await (await get("/api/swr")).text()).toBe("fresh")
    setSystemTime(new Date("2026-01-01T00:00:30Z"))
    const stale = await get("/api/swr")
    expect([stale.status, await stale.text()]).toEqual([200, "fresh"])
    await settle()
  } finally {
    setSystemTime()
  }
  expect(seen).toHaveLength(1)
  expect(seen[0]!.error).toBe(failure)
  expect(seen[0]!.ctx).toMatchObject({ phase: "cache", handled: false, route: "/api/swr" })
})

test("a 404 createError reaches the hook with masked.status 404 and is logged at debug; a 500 is logged once at error with phase, route, status and err, and console.error is never called", async () => {
  const failure = new Error("exploded")
  const { get, seen, memory, json } = reporting({
    serverRoutes: rawRoutes([
      serverRoute("gone", "/api/gone", throwing(createError({ status: 404 }))),
      serverRoute("x", "/api/x", throwing(failure)),
    ]),
  })
  const spies = ["error", "warn", "log"].map((name) => spyOn(console, name as "error"))
  try {
    expect((await get("/api/gone", json)).status).toBe(404)
    expect(seen).toHaveLength(1)
    expect(seen[0]!.ctx).toMatchObject({
      phase: "function",
      handled: true,
      masked: { status: 404, message: "Not Found" },
    })
    expect(memory.records.map((record) => [record.level, record.fields])).toEqual([
      ["debug", { phase: "function", route: "/api/gone", status: 404 }],
    ])

    memory.records.length = 0
    expect((await get("/api/x", json)).status).toBe(500)
    expect(memory.records).toHaveLength(1)
    expect(memory.records[0]).toMatchObject({
      level: "error",
      msg: "exploded",
      fields: { phase: "function", route: "/api/x", status: 500 },
      err: failure,
    })
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  } finally {
    for (const spy of spies) spy.mockRestore()
  }
})

test("an incomplete body and an aborted request reach neither the hook nor the log", async () => {
  const dropped = new Request("http://localhost/api/read", {
    method: "POST",
    headers: { "content-length": "1000", accept: "application/json" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("abc"))
      },
      pull() {
        throw new Error("aborted")
      },
    }),
    duplex: "half",
  } as RequestInit)
  const controller = new AbortController()
  let started!: () => void
  const running = new Promise<void>((resolve) => (started = resolve))
  const { handler, seen, memory } = reporting({
    serverRoutes: rawRoutes([
      {
        name: "read",
        path: "/api/read",
        method: "POST",
        handler: async () => ({ default: eventHandler((event) => readBodyBytes(event).then(() => "ok")) }) as never,
      },
      serverRoute(
        "slow",
        "/api/slow",
        (event) =>
          new Promise(
            (_resolve, reject) => (
              started(),
              event.request.signal.addEventListener("abort", () => reject(event.request.signal.reason))
            ),
          ),
      ),
    ]),
  })
  expect((await handler.fetch(dropped)).status).toBe(400)
  const pending = handler.fetch(
    new Request("http://localhost/api/slow", { signal: controller.signal, headers: { accept: "application/json" } }),
  )
  await running
  controller.abort()
  await pending
  expect(seen).toEqual([])
  expect(memory.records).toEqual([])
})

test("a hook that throws is logged with phase hook and is not called again for it", async () => {
  const calls: string[] = []
  const hookError = new Error("reporter down")
  const hooks = {
    name: "bad",
    load: async () =>
      ({
        default: (server: HamurServer) => {
          server.hooks.hook("error", () => {
            calls.push("first")
            throw hookError
          })
        },
      }) as never,
  }
  const { get, memory, json } = reporting({
    serverRoutes: rawRoutes([serverRoute("x", "/api/x", throwing(new Error("original")))]),
    serverRoot: rootPlugins([hooks]),
  })
  expect((await get("/api/x", json)).status).toBe(500)
  expect(calls).toEqual(["first"])
  const failed = memory.records.filter((record) => record.fields?.phase === "hook")
  expect(failed).toHaveLength(1)
  expect(failed[0]).toMatchObject({ level: "error", err: hookError })
  expect(memory.records.filter((record) => record.fields?.phase === "function")).toHaveLength(1)
})

test("a hook with two parameters still compiles and runs", async () => {
  const seen: string[] = []
  const hooks = {
    name: "two",
    load: async () =>
      ({
        default: (server: HamurServer) =>
          server.hooks.hook(
            "error",
            (error: unknown, event: HamurEvent) => void seen.push(`${(error as Error).message} ${event.url.pathname}`),
          ),
      }) as never,
  }
  const { get, json } = reporting({
    serverRoutes: rawRoutes([serverRoute("x", "/api/x", throwing(new Error("two args")))]),
    serverRoot: rootPlugins([hooks]),
  })
  await get("/api/x", json)
  expect(seen).toEqual(["two args /api/x"])
})

test("with build defaults and no error hook a 404 makes no request id and sends no header; a hook that reads context.requestId gets the id and the answer carries it", async () => {
  let read = ""
  const make = (hook: boolean) =>
    createAppHandler({
      routes: [],
      adapter: stringAdapter,
      rootId: "r",
      writeLine: () => {},
      serverRoutes: rawRoutes([serverRoute("x", "/api/x", () => "ok")]),
      serverRoot: rootPlugins(
        hook
          ? [
              {
                name: "reader",
                load: async () =>
                  ({
                    default: (server: HamurServer) =>
                      void server.hooks.hook("error", (_error, _event, ctx) => void (read = ctx.requestId)),
                  }) as never,
              },
            ]
          : [],
      ),
    })
  const ids = spyOn(crypto, "randomUUID")
  try {
    const quiet = await make(false).fetch(
      new Request("http://localhost/api/missing", { headers: { accept: "application/json" } }),
    )
    expect([quiet.status, quiet.headers.get("x-request-id")]).toEqual([404, null])
    expect(ids).not.toHaveBeenCalled()
    const loud = await make(true).fetch(
      new Request("http://localhost/api/missing", { headers: { accept: "application/json" } }),
    )
    expect(read).toMatch(/^[0-9a-f-]{36}$/)
    expect(loud.headers.get("x-request-id")).toBe(read)
  } finally {
    ids.mockRestore()
  }
})

test("navigateTo in a route middleware during SSR answers its redirectCode and Location", async () => {
  const guarded: LazyRoute = {
    ...route("guarded", "/guarded"),
    component: async () => ({
      default: "guarded",
      meta: { middleware: [() => navigateTo("/login", { redirectCode: 301 })] },
    }),
  }
  const handler = createAppHandler({
    routes: [guarded],
    adapter: stringAdapter,
    rootId: "r",
  })
  const response = await handler.fetch(new Request("http://localhost/guarded"))
  expect([response.status, response.headers.get("location")]).toEqual([301, "/login"])
})

test("with tracing and server.asyncContext off, withSpan calls fn once with NOOP_SPAN, and a request runs no async context, reads no traceparent and sends none", async () => {
  const contexts: unknown[] = []
  const asyncContext = () => {
    const context = new AsyncLocalStorage<RequestStore>()
    contexts.push(context)
    return context
  }
  const calls: unknown[] = []
  const network: Array<string | null> = []
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (_input: string, init?: RequestInit) => {
    network.push(new Headers(init?.headers).get("traceparent"))
    return new Response("{}", { headers: { "content-type": "application/json" } })
  }) as unknown as typeof fetch)
  try {
    for (const tracing of [undefined, false] as const) {
      calls.length = 0
      network.length = 0
      const handler = createAppHandler({
        routes: [],
        adapter: stringAdapter,
        rootId: "r",
        asyncContext,
        server: { tracing, asyncContext: false },
        serverRoutes: rawRoutes([
          serverRoute("echo", "/api/echo", (event) => ({ traceparent: event.request.headers.get("traceparent") })),
          serverRoute("work", "/api/work", async (event) => {
            const result = await withSpan("x", (span) => (calls.push(span), 7), { event })
            await withSpan("y", (span) => void calls.push(span))
            const local = await $fetch("/api/echo")
            await createFetch({ event }).raw("https://api.example/a")
            await $fetch("https://api.example/b")
            return { result, local }
          }),
        ]),
      })
      const request = new Request("http://localhost/api/work", {
        headers: { traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01" },
      })
      const get = spyOn(request.headers, "get")
      const response = await handler.fetch(request)
      expect(await response.json()).toEqual({ result: 7, local: { traceparent: null } })
      expect(calls).toHaveLength(2)
      expect(calls[0]).toBe(NOOP_SPAN)
      expect(calls[1]).toBe(NOOP_SPAN)
      expect(network).toEqual([null, null])
      expect(
        get.mock.calls.filter(([name]) => name.toLowerCase() === "traceparent" || name.toLowerCase() === "tracestate"),
      ).toEqual([])
      expect(contexts).toEqual([])
    }
  } finally {
    fetchSpy.mockRestore()
  }
})

test("a build sends no server-timing by default and calls performance.now() no more often for a route that uses setServerTiming", async () => {
  const { fetch } = await builtFetch(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "/api/plain": `export default () => ({ ok: 1 });`,
      "/api/timed": `import { setServerTiming } from "hamur/server";\nexport default (event) => { setServerTiming(event, "db", 3); setServerTiming(event, "bad name", 1); return { ok: 1 }; };`,
    },
    undefined,
  )
  const counts: number[] = []
  for (const path of ["/api/plain", "/api/timed", "/"]) {
    const now = spyOn(performance, "now")
    try {
      const response = await fetch(path, { headers: { accept: path === "/" ? "text/html" : "*/*" } })
      expect([path, response.status, response.headers.get("server-timing")]).toEqual([path, 200, null])
      await response.arrayBuffer()
      counts.push(now.mock.calls.length)
    } finally {
      now.mockRestore()
    }
  }
  expect(counts[1]).toBe(counts[0]!)
  expect(counts[0]).toBe(0)
})

test("serverTiming answers mw, loader, render and total for a page and mw, handler and total for a server route, one decimal each", async () => {
  const handler = createAppHandler({
    routes: [loaderRoute("blog-slug", "/blog/:slug", () => ({ post: 1 }))],
    adapter: stringAdapter,
    rootId: "r",
    server: { serverTiming: true },
    serverRoutes: rawRoutes([serverRoute("hello", "/api/hello", () => ({ hello: 1 }))]),
  })
  const page = await handler.fetch(pageRequest("/blog/a"))
  expect(page.status).toBe(200)
  expect(page.headers.get("server-timing")).toMatch(
    /^mw;dur=\d+\.\d, loader;dur=\d+\.\d;desc="blog-slug", render;dur=\d+\.\d, total;dur=\d+\.\d$/,
  )
  const api = await handler.fetch(jsonRequest("/api/hello"))
  expect(api.headers.get("server-timing")).toMatch(
    /^mw;dur=\d+\.\d, function;dur=\d+\.\d, handler;dur=\d+\.\d, total;dur=\d+\.\d$/,
  )
})

test('a route-rule cache hit adds cache;desc="hit", a route\'s own Server-Timing stays first, setServerTiming entries are escaped and capped at 20', async () => {
  let runs = 0
  const handler = createAppHandler({
    routes: [],
    adapter: stringAdapter,
    rootId: "r",
    server: { serverTiming: true },
    routeRules: { "/api/cached": { cache: { maxAge: 60 } } },
    serverRoutes: rawRoutes([
      serverRoute("cached", "/api/cached", () => ({ runs: ++runs })),
      serverRoute("own", "/api/own", () => new Response("x", { headers: { "server-timing": "edge;dur=1" } })),
      serverRoute("app", "/api/app", (event) => {
        setServerTiming(event, "db", 3.14159, 'users "x"')
        expect(() => setServerTiming(event, "bad name", 1)).toThrow(
          diagnostic("HAMUR_E2422", 'setServerTiming: name must match /^[A-Za-z0-9_-]{1,32}$/ (got "bad name")'),
        )
        for (let i = 0; i < 25; i++) setServerTiming(event, `n${i}`, i)
        return "ok"
      }),
    ]),
  })
  const first = await handler.fetch(jsonRequest("/api/cached"))
  expect(first.headers.get("server-timing")).not.toContain("cache;")
  const hit = await handler.fetch(jsonRequest("/api/cached"))
  expect(await hit.json()).toEqual({ runs: 1 })
  expect(hit.headers.get("server-timing")).toMatch(
    /^mw;dur=\d+\.\d, cache;desc="hit", handler;dur=\d+\.\d, total;dur=\d+\.\d$/,
  )
  const own = await handler.fetch(jsonRequest("/api/own"))
  expect(own.headers.get("server-timing")).toMatch(
    /^edge;dur=1, mw;dur=\d+\.\d, function;dur=\d+\.\d, handler;dur=\d+\.\d, total;dur=\d+\.\d$/,
  )
  const app = (await handler.fetch(jsonRequest("/api/app"))).headers.get("server-timing")!.split(", ")
  expect(app[1]).toBe('db;dur=3.1;desc="users \\"x\\""')
  expect(app.map((entry) => entry.split(";")[0])).toEqual([
    "mw",
    "db",
    ...Array.from({ length: 18 }, (_, i) => `n${i}`),
    "function",
    "handler",
    "total",
  ])
})

test("HAMUR_SERVER_TIMING=1 turns it on in a build and 0 turns it off in dev", async () => {
  const saved = process.env.HAMUR_SERVER_TIMING
  try {
    const make = (dev: boolean) =>
      createAppHandler({
        routes: [],
        adapter: stringAdapter,
        rootId: "r",
        dev,
        server: { requestLog: false },
        serverRoutes: rawRoutes([serverRoute("hello", "/api/hello", () => "ok")]),
      })
    process.env.HAMUR_SERVER_TIMING = "1"
    expect((await make(false).fetch(jsonRequest("/api/hello"))).headers.get("server-timing")).toMatch(
      /total;dur=\d+\.\d$/,
    )
    process.env.HAMUR_SERVER_TIMING = "0"
    expect((await make(true).fetch(jsonRequest("/api/hello"))).headers.get("server-timing")).toBeNull()
    delete process.env.HAMUR_SERVER_TIMING
    expect((await make(true).fetch(jsonRequest("/api/hello"))).headers.get("server-timing")).toMatch(/total;dur=/)
    expect((await make(false).fetch(jsonRequest("/api/hello"))).headers.get("server-timing")).toBeNull()
  } finally {
    if (saved === undefined) delete process.env.HAMUR_SERVER_TIMING
    else process.env.HAMUR_SERVER_TIMING = saved
  }
})

test("with createMetrics and server.metrics a plugin's exporter gets the request histogram by route pattern at close; a cached page keeps its route; the scrape is not counted", async () => {
  const snapshots: MetricsSnapshot[] = []
  const handler = createAppHandler({
    routes: [readRoute("post", "/posts/:id", { ok: () => 1 }), route("cached", "/cached")],
    adapter: stringAdapter,
    rootId: "r",
    createMetrics: createServerMetrics,
    server: { metrics: { prometheus: { token: false } } },
    routeRules: { "/cached": { cache: { maxAge: 60 } } },
    serverRoutes: rawRoutes([serverRoute("user", "/api/users/:id", () => ({ ok: 1 }))]),
    serverRoot: rootPlugins([
      {
        name: "exporter",
        load: async () => ({
          default: (server: HamurServer) =>
            void server.addMetricExporter({ export: async (snapshot) => void snapshots.push(snapshot) }),
        }),
      },
    ]),
  })
  for (const path of ["/api/users/1", "/api/users/2", "/api/none"]) await handler.fetch(jsonRequest(path))
  await handler.fetch(pageRequest("/posts/7"))
  await handler.fetch(pageRequest("/cached"))
  await handler.fetch(pageRequest("/cached"))
  expect((await handler.fetch(new Request("http://localhost/_hamur/metrics"))).status).toBe(200)
  await handler.close()
  expect(snapshots).toHaveLength(1)
  const points = snapshots[0]!.metrics.find((metric) => metric.name === "http.server.request.duration")!.points
  expect(points.map((point) => [point.attributes, point.count])).toEqual([
    [{ "http.request.method": "GET", "http.route": "/api/users/:id", "http.response.status_code": 200 }, 2],
    [{ "http.request.method": "GET", "http.response.status_code": 404 }, 1],
    [{ "http.request.method": "GET", "http.route": "/posts/:id", "http.response.status_code": 200 }, 1],
    [{ "http.request.method": "GET", "http.route": "/cached", "http.response.status_code": 200 }, 2],
  ])
  expect(snapshots[0]!.metrics.find((metric) => metric.name === "http.server.active_requests")!.points).toEqual([
    { attributes: {}, value: 0 },
  ])
})

test("without createMetrics server.metrics does nothing and addMetricExporter is never called", async () => {
  let exported = 0
  const handler = createAppHandler({
    routes: [],
    adapter: stringAdapter,
    rootId: "r",
    server: { metrics: { prometheus: { token: false } } },
    serverRoutes: rawRoutes([serverRoute("hello", "/api/hello", () => "ok")]),
    serverRoot: rootPlugins([
      {
        name: "exporter",
        load: async () => ({
          default: (server: HamurServer) => void server.addMetricExporter({ export: async () => void exported++ }),
        }),
      },
    ]),
  })
  expect((await handler.fetch(jsonRequest("/api/hello"))).status).toBe(200)
  expect((await handler.fetch(jsonRequest("/_hamur/metrics"))).status).toBe(404)
  await handler.close()
  expect(exported).toBe(0)
})

test("useGlobalCss gives a server route and a cached handler manifest.css, not a route's CSS; AppHandlerOptions.globalCss wins", async () => {
  const manifest = { entry: "/_a/e.js", css: ["/_a/g.css"], routes: { index: { js: [], css: ["/_a/r.css"] } } }
  const make = (base: string, globalCss?: () => string[]) => {
    mountStorage(base, memoryDriver())
    const serverRoutes = rawRoutes([
      serverRoute("plain", "/api/plain", (event) => useGlobalCss(event)),
      {
        name: "cached",
        path: "/api/cached",
        handler: async () =>
          ({ default: cachedHandler((event) => useGlobalCss(event), { maxAge: 10, base }) }) as never,
      },
    ])
    return createAppHandler({
      routes: [route("index", "/")],
      serverRoutes,
      adapter: stringAdapter,
      rootId: "r",
      manifest,
      globalCss,
    })
  }
  const handler = make("c258-a")
  for (const path of ["/api/plain", "/api/cached"])
    expect(await (await handler.fetch(jsonRequest(path))).json()).toEqual(["/_a/g.css"])
  const override = make("c258-b", () => ["/_bun/asset/x.css"])
  for (const path of ["/api/plain", "/api/cached"])
    expect(await (await override.fetch(jsonRequest(path))).json()).toEqual(["/_bun/asset/x.css"])
})

test("an app path is its dependency as written with the query applied; any other target is its href", () => {
  expect(fetchDependency("/api/x")).toBe("/api/x")
  expect(fetchDependency("/api/x", { query: { a: 1 } })).toBe("/api/x?a=1")
  expect(fetchDependency("/api/x?a=1&b=2#top", { query: { a: [3, 4], c: undefined } })).toBe("/api/x?b=2&a=3&a=4")
  expect(fetchDependency("https://api.example.test/v1/items", { query: { page: 2 } })).toBe(
    "https://api.example.test/v1/items?page=2",
  )
  expect(fetchDependency("/items", { baseURL: "https://api.example.test/v1/" })).toBe(
    "https://api.example.test/v1/items",
  )
})

/** `admin` layout with a loader (redirects to `/login` unless `authed`), pages `a` and `b` in it, `c` with a loader that awaits `parent()`, `plain` with no layout. */
function layoutApp() {
  const state = { authed: true, layout: 0, page: 0 }
  const page = (name: string, extra: Partial<LazyRoute> = {}): LazyRoute => ({
    name,
    path: `/${name}`,
    children: [],
    component: async () => ({ default: name, meta: { layout: "admin" } }),
    ...extra,
  })
  const routes: LazyRoute[] = [
    page("a", { loader: async () => ({ load: typedLoad(() => ({ page: ++state.page })) }) }),
    page("b"),
    page("c", { loader: async () => ({ load: typedLoad(async ({ parent }) => ({ up: await parent() })) }) }),
    {
      name: "plain",
      path: "/plain",
      children: [],
      component: async () => ({ default: "plain", meta: { layout: false } }),
    },
    route("login", "/login"),
  ]
  const parents: unknown[] = []
  const routesSeen: string[] = []
  const layoutLoaders = {
    admin: async () => ({
      load: typedLoad(async ({ depends, parent, route, query }) => {
        depends("user")
        parents.push(await parent())
        routesSeen.push(route.name)
        if ("broken" in query) throw createError({ status: 503, message: "Down" })
        if (!state.authed) throw redirect("/login")
        return { user: "ada", run: ++state.layout }
      }),
    }),
  }
  const handler = createAppHandler({
    routes,
    layouts: { admin: async () => ({ default: "admin" }) },
    layoutLoaders,
    adapter: stringAdapter,
    rootId: "r",
    server: { logLevel: "silent" },
  })
  const get = async (path: string) =>
    parse(await (await handler.fetch(jsonRequest(path))).text()) as Record<string, any>
  const document = (path: string) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
  return { state, parents, routesSeen, get, document }
}

test("the payload of a page with reads carries the server time they were asked for; one without data carries none", async () => {
  const handler = createAppHandler({
    routes: [readRoute("a", "/a", { page: () => 1 }), route("plain", "/plain")],
    adapter: stringAdapter,
    rootId: "r",
  })
  const document = (path: string) => handler.fetch(pageRequest(path))
  const before = Date.now()
  const payload = payloadOf(await (await document("/a")).text()) as { loadedAt?: number }
  expect(payload.loadedAt).toBeGreaterThanOrEqual(before)
  expect(payload.loadedAt).toBeLessThanOrEqual(Date.now())
  expect(payloadOf(await (await document("/plain")).text())).not.toHaveProperty("loadedAt")
})

test("the payload carries what the layout's and the page's load read from the URL; a load left out of the payload has none", async () => {
  const docs = (extra: Record<string, unknown> = {}): LazyRoute => ({
    name: "doc",
    path: "/docs/:lang/:slug",
    children: [],
    component: async () => ({ default: "doc", meta: { layout: "docs" } }),
    loader: async () => ({
      load: typedLoad(({ params, query }) => ({ slug: params.slug, page: query.page })),
      ...extra,
    }),
  })
  const app = (route: LazyRoute) =>
    createAppHandler({
      routes: [route],
      layouts: { docs: async () => ({ default: "docs" }) },
      layoutLoaders: { docs: async () => ({ load: typedLoad(({ params }) => ({ tree: params.lang })) }) },
      adapter: stringAdapter,
      rootId: "r",
      server: { logLevel: "silent" },
    })
  const page = async (route: LazyRoute) =>
    payloadOf(
      await (
        await app(route).fetch(
          new Request("http://localhost/docs/en/a?page=2&tab=x", { headers: { accept: "text/html" } }),
        )
      ).text(),
    ) as { data: Record<string, unknown>; urlReads?: unknown; omitted?: string[] }
  const payload = await page(docs())
  expect(payload.data).toEqual({ "layout:docs": { tree: "en" }, doc: { slug: "a", page: "2" } })
  expect(payload.urlReads).toEqual({
    "layout:docs": { params: ["lang"], search: [] },
    doc: { params: ["slug"], search: ["page"] },
  })
  const omitted = await page(docs({ serialization: "never" }))
  expect(omitted.omitted).toEqual(["doc"])
  expect(omitted.urlReads).toEqual({ "layout:docs": { params: ["lang"], search: [] } })
})

test("a page loader with no loader above it gets the layout's data from parent(), in the document", async () => {
  const { document } = layoutApp()
  const payload = payloadOf(await (await document("/c")).text())
  expect(payload.data).toEqual({ "layout:admin": { user: "ada", run: 1 }, c: { up: { user: "ada", run: 1 } } })
})

test("a loader with searchKeys sees only those keys in ctx.query, ctx.url.search and ctx.search; one without sees the whole query", async () => {
  const seen: Record<string, unknown[]> = { posts: [], plain: [], layout: [] }
  const look = (name: string) =>
    typedLoad(({ query, url, search }) => (seen[name]!.push({ query, search: url.search, validated: search }), name))
  const routes: LazyRoute[] = [
    {
      name: "posts",
      path: "/posts",
      children: [],
      searchKeys: ["page"],
      component: async () => ({ default: "posts", meta: { layout: "admin" } }),
      loader: async () => ({ load: look("posts") }),
    },
    {
      name: "plain",
      path: "/plain",
      children: [],
      component: async () => ({ default: "plain" }),
      loader: async () => ({ load: look("plain") }),
    },
  ]
  const handler = createAppHandler({
    routes,
    layouts: { admin: async () => ({ default: "admin" }) },
    layoutLoaders: { admin: async () => ({ load: look("layout") }) },
    layoutSearchKeys: { admin: ["tab", "x"] },
    adapter: stringAdapter,
    rootId: "r",
    server: { logLevel: "silent" },
  })
  await handler.fetch(
    new Request("http://localhost/posts?utm_source=x&page=2&tab=a", { headers: { accept: "text/html" } }),
  )
  await handler.fetch(new Request("http://localhost/posts?page=3&utm_source=y", { headers: { accept: "text/html" } }))
  await handler.fetch(new Request("http://localhost/plain?utm_source=x&page=2", { headers: { accept: "text/html" } }))
  expect(seen.posts).toEqual([
    { query: { page: "2" }, search: "?page=2", validated: { page: "2" } },
    { query: { page: "3" }, search: "?page=3", validated: { page: "3" } },
  ])
  expect(seen.layout).toEqual([
    { query: { tab: "a" }, search: "?tab=a", validated: { tab: "a" } },
    { query: {}, search: "", validated: {} },
  ])
  expect(seen.plain).toEqual([
    {
      query: { utm_source: "x", page: "2" },
      search: "?utm_source=x&page=2",
      validated: { utm_source: "x", page: "2" },
    },
  ])
})

test("a loader with searchKeys sees ctx.route.query, ctx.route.search and ctx.route.fullPath narrowed the same way", async () => {
  const seen: unknown[] = []
  const routes: LazyRoute[] = [
    {
      name: "doc",
      path: "/doc",
      children: [],
      searchKeys: ["page"],
      component: async () => ({ default: "doc" }),
      loader: async () => ({
        load: typedLoad(
          ({ route }) => (seen.push({ query: route.query, search: route.search, fullPath: route.fullPath }), 1),
        ),
      }),
    },
  ]
  const handler = createAppHandler({ routes, adapter: stringAdapter, rootId: "r", server: { logLevel: "silent" } })
  await handler.fetch(new Request("http://localhost/doc?share=tok&page=2", { headers: { accept: "text/html" } }))
  await handler.fetch(new Request("http://localhost/doc?preview=1&page=3", { headers: { accept: "text/html" } }))
  expect(seen).toEqual([
    { query: { page: "2" }, search: { page: "2" }, fullPath: "/doc?page=2" },
    { query: { page: "3" }, search: { page: "3" }, fullPath: "/doc?page=3" },
  ])
})

test("a built app reads searchKeys of a page and of a layout loader into both bundles' route records", async () => {
  const { app, fetch } = await builtFetch({
    "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
    "app/pages/posts.ts": `export default () => "<h1>posts</h1>";`,
    "app/pages/posts.load.ts": `export const searchKeys = ["page"] as const;\nexport const load = ({ query, url }: { query: object; url: URL }) => ({ query, search: url.search });`,
    "app/layouts/default.ts": `export default ({ children }: { children: string }) => children;`,
    "app/layouts/default.load.ts": `export const searchKeys = ['tab'];\nexport const load = ({ query }: { query: object }) => ({ query });`,
  })
  const answer = payloadOf(
    await (await fetch("/posts?utm_source=x&page=2&tab=t", { headers: { accept: "text/html" } })).text(),
  )
  expect(answer.data).toEqual({
    "layout:default": { query: { tab: "t" } },
    posts: { query: { page: "2" }, search: "?page=2" },
  })
  const files = await Array.fromAsync(new Bun.Glob("**/*.js").scan(join(app.root, ".output/public")))
  const client = (await Promise.all(files.map((file) => Bun.file(join(app.root, ".output/public", file)).text()))).join(
    "\n",
  )
  expect(client).toMatch(/searchKeys:\s*\["page"\]/)
  expect(client).toMatch(/default:\s*\["tab"\]/)
})

test("in dev a payload holding a private runtime config value logs once per page and key; a production server logs nothing", async () => {
  const run = async (dev: boolean) => {
    const lines: string[] = []
    const handler = createAppHandler({
      routes: [
        readRoute("secret", "/secret", {
          token: () => "sk_live_abcdef",
          short: () => "abc",
          site: () => "https://demo.test",
        }),
      ],
      adapter: stringAdapter,
      rootId: "r",
      dev,
      runtimeConfig: { apiKey: "sk_live_abcdef", pin: "abc", public: { site: "https://demo.test" } },
      writeLine: (_level, line) => void lines.push(line),
    })
    for (let index = 0; index < 2; index++) await handler.fetch(new Request("http://localhost/secret"))
    return lines.filter((line) => line.includes("payload"))
  }
  expect(await run(true)).toEqual([
    "[hamur] " +
      diagnostic(
        "HAMUR_W2011",
        "the payload of /secret holds the value of runtimeConfig.apiKey: load returns what the browser may see",
      ),
  ])
  expect(await run(false)).toEqual([])
})

test("app.modulePayload goes out as payload.modules beside state, absent when empty, kept by clearState, and a bad value names payload.modules.<name>", async () => {
  const writing = (value: unknown) => ({
    render: async (ctx: { app: AppContext }) => {
      ctx.app.state.set("kept", 1)
      ctx.app.modulePayload.mod = value
      clearState(ctx.app)
      return { body: "<p>page</p>" }
    },
  })
  const page = (adapter: object, dev = false) =>
    createAppHandler({ routes: [route("index", "/")], adapter: adapter as never, rootId: "r", dev }).fetch(
      pageRequest("/"),
    )
  const written = payloadOf(await (await page(writing({ at: new Date(5), text: "x" }))).text()) as Record<string, any>
  expect(written.modules).toEqual({ mod: { at: new Date(5), text: "x" } })
  expect(written.state).toEqual({})
  const plain = payloadOf(await (await page(stringAdapter)).text()) as Record<string, any>
  expect("modules" in plain).toBe(false)
  const bad = await quietly(() => page(writing({ save() {} }), true))
  expect(bad.status).toBe(500)
  expect(await bad.text()).toContain("payload.modules.mod.save")
})

test("the error page's payload carries payload.modules", async () => {
  const adapter = {
    render: async (ctx: { app: AppContext; tree: { components: Array<{ component: unknown; props?: object }> } }) => {
      ctx.app.modulePayload.mod = "from the error page"
      return throwingAdapter.render(ctx)
    },
  }
  const handler = createAppHandler({
    routes: [thrower(() => createError({ status: 404 }))],
    adapter,
    rootId: "r",
    errorPage: () => "x",
  })
  const response = await handler.fetch(pageRequest("/"))
  expect(response.status).toBe(404)
  expect((payloadOf(await response.text()) as Record<string, any>).modules).toEqual({ mod: "from the error page" })
})

test("entries a streamed body writes after the payload script follow in #__hamur_modules, only the late ones, escaped; none when nothing is late", async () => {
  const hostile = "</script><script>alert(1)</script>"
  const streaming = (late: boolean) => ({
    render: async (ctx: { app: AppContext }) => {
      ctx.app.modulePayload.i18n = { "d|en|{}": { "1": "early" } }
      const encoder = new TextEncoder()
      let step = 0
      return {
        body: new ReadableStream<Uint8Array>({
          pull(controller) {
            if (step++ === 0) return controller.enqueue(encoder.encode("<p>shell</p>"))
            if (late) {
              ;(ctx.app.modulePayload.i18n as Record<string, Record<string, string>>)["d|en|{}"]!["2"] = hostile
              ctx.app.modulePayload.other = { at: new Date(9) }
            }
            controller.enqueue(encoder.encode("<p>boundary</p>"))
            controller.close()
          },
        }),
      }
    },
  })
  const page = (late: boolean) =>
    createAppHandler({ routes: [route("index", "/")], adapter: streaming(late) as never, rootId: "r" }).fetch(
      pageRequest("/"),
    )
  const html = await (await page(true)).text()
  expect((payloadOf(html) as Record<string, any>).modules).toEqual({ i18n: { "d|en|{}": { "1": "early" } } })
  const tail = html.match(/<script type="application\/json" id="__hamur_modules">(.*?)<\/script>/)
  expect(html.indexOf("<p>boundary</p>")).toBeLessThan(html.indexOf("__hamur_modules"))
  expect(tail![1]).not.toContain("</script>")
  expect(parse(tail![1]!)).toEqual({ i18n: { "d|en|{}": { "2": hostile } }, other: { at: new Date(9) } })
  expect(await (await page(false)).text()).not.toContain("__hamur_modules")
})

test("site.indexable false puts X-Robots-Tag and the robots meta on every HTML answer and replaces a robots meta of the head", async () => {
  const { fetch } = await builtFetch(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", site: { indexable: false }, app: { head: { meta: [{ name: "robots", content: "index, follow" }] } } }));`,
  )
  for (const path of ["/", "/spa"]) {
    const response = await fetch(path, { headers: { accept: "text/html" } })
    expect(response.headers.get("content-type"), path).toContain("text/html")
    expect(response.headers.get("x-robots-tag"), path).toBe("noindex, nofollow")
    const html = await response.text()
    expect(html, path).toContain('<meta name="robots" content="noindex, nofollow">')
    expect(html, path).not.toContain("index, follow")
  }
})

test("an indexable site sends neither the header nor the robots meta, and a route rule noindex keeps its own header", async () => {
  const { fetch } = await builtFetch(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/spa": { noindex: true } } }));`,
  )
  const home = await fetch("/", { headers: { accept: "text/html" } })
  expect(home.headers.get("x-robots-tag")).toBeNull()
  expect(await home.text()).not.toContain('name="robots"')
  expect((await fetch("/spa", { headers: { accept: "text/html" } })).headers.get("x-robots-tag")).toBe("noindex")
})

describe("route boundaries", () => {
  type Entry = { id: string; component: unknown; props?: { error?: { status: number; message: string } } }
  const nestingAdapter = {
    render: async (ctx: { tree: { components: Entry[] } }) => ({
      body: ctx.tree.components
        .map((entry) =>
          entry.props?.error
            ? `[${entry.id} ${entry.component} ${entry.props.error.status} ${entry.props.error.message}]`
            : `[${entry.id}]`,
        )
        .join(""),
    }),
  }
  const boundary = async () => ({ default: "DashError" })
  const dash = (child: Partial<LazyRoute>, covered = true): LazyRoute[] => [
    {
      ...readRoute("dash", "/dash", { nav: () => "dash-nav" }),
      ...(covered ? { error: boundary } : {}),
      children: [{ ...route("dash-broken", "/dash/broken"), ...(covered ? { error: boundary } : {}), ...child }],
    },
  ]
  const throwing = (error: () => unknown): Partial<LazyRoute> =>
    readsOf({
      x: () => {
        throw error()
      },
    })
  const errorPage = "ErrorPage"
  const get = (handler: ReturnType<typeof createAppHandler>, path: string) =>
    quietly(() => handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })))

  test("the error of a child's read renders the boundary in the child's place, below the parent with its reads, with the error's status", async () => {
    const errors: unknown[] = []
    const handler = createAppHandler({
      routes: dash(throwing(() => createError({ status: 500, message: "broken" }))),
      adapter: nestingAdapter,
      rootId: "r",
      errorPage,
    })
    handler.hooks.hook("page:error", (error) => void errors.push(error))
    const response = await get(handler, "/dash/broken")
    expect(response.status).toBe(500)
    const html = await response.text()
    expect(html).toContain('<div id="r">[dash][dash-broken:error DashError 500 broken]</div>')
    const payload = payloadOf(html) as unknown as {
      reads: Record<string, unknown>
      status: number
      boundary: unknown
      error?: unknown
    }
    expect(payload.reads).toEqual({ dash: { nav: "dash-nav" } })
    expect(payload.status).toBe(500)
    expect(payload.boundary).toEqual({
      id: "dash-broken:error",
      error: { status: 500, message: "broken", route: "dash-broken", url: "/dash/broken" },
    })
    expect(payload.error).toBeUndefined()
    expect(errors).toHaveLength(1)
  })

  test("a value that is not a HamurError is masked as for the error page", async () => {
    const handler = createAppHandler({
      routes: dash(throwing(() => new Error("db password"))),
      adapter: nestingAdapter,
      rootId: "r",
      errorPage,
    })
    const html = await (await get(handler, "/dash/broken")).text()
    expect(html).toContain("[dash-broken:error DashError 500 Internal Server Error]")
    expect(html).not.toContain("db password")
  })

  test("a route middleware's throw renders the boundary of its route; the parent's read still runs, the failing route's does not", async () => {
    let ran = false
    const child: Partial<LazyRoute> = {
      component: async () => ({
        default: "broken",
        meta: {
          middleware: [
            () => {
              throw createError({ status: 403, message: "no" })
            },
          ],
        },
      }),
      ...readsOf({ ran: () => (ran = true) }),
    }
    const handler = createAppHandler({ routes: dash(child), adapter: nestingAdapter, rootId: "r", errorPage })
    const response = await get(handler, "/dash/broken")
    expect(response.status).toBe(403)
    const html = await response.text()
    expect(html).toContain("[dash][dash-broken:error DashError 403 no]")
    expect(payloadOf(html).reads).toEqual({ dash: { nav: "dash-nav" } })
    expect(ran).toBe(false)
  })

  test("a redirect from the same read is followed, not caught", async () => {
    const handler = createAppHandler({
      routes: dash(throwing(() => redirect("/login"))),
      adapter: nestingAdapter,
      rootId: "r",
      errorPage,
    })
    const response = await get(handler, "/dash/broken")
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/login")
  })

  test("a fatal error, or a route no boundary covers, answers the app error page byte for byte as without boundaries", async () => {
    for (const error of [
      () => createError({ status: 500, message: "fatal", fatal: true }),
      () => createError({ status: 418, message: "tea" }),
    ]) {
      const fatal = error().fatal
      const withBoundary = createAppHandler({
        routes: fatal ? dash(throwing(error)) : [{ ...dash(throwing(error), false)[0]!, error: boundary }],
        adapter: nestingAdapter,
        rootId: "r",
        errorPage,
      })
      const without = createAppHandler({
        routes: dash(throwing(error), false),
        adapter: nestingAdapter,
        rootId: "r",
        errorPage,
      })
      const [a, b] = [await get(withBoundary, "/dash/broken"), await get(without, "/dash/broken")]
      expect(a.status).toBe(b.status)
      const html = await a.text()
      expect(html).toBe(await b.text())
      expect(html).toContain("[error ErrorPage")
      expect(html).not.toContain(":error ")
    }
  })

  describe("of a slot", () => {
    type Nested = Entry & { outlets?: Record<string, { components: Nested[] }> }
    const shown = (entries: Nested[]): string =>
      entries
        .map((entry) => {
          const { error } = entry.props ?? {}
          const outlets = Object.values(entry.outlets ?? {}).map((outlet) => `{${shown(outlet.components)}}`)
          return `[${entry.id}${error ? ` ${entry.component} ${error.status} ${error.message}` : ""}]${outlets.join("")}`
        })
        .join("")
    const slotted = (failing: Partial<LazyRoute>): LazyRoute[] => [
      {
        ...readRoute("dash", "/dash", { nav: () => "dash-nav" }),
        children: [readRoute("dash-a", "/dash/a", { main: () => "a" })],
        slots: {
          team: {
            routes: [
              {
                ...readRoute("dash@team", "/dash", { team: () => "top" }),
                children: [{ ...route("dash@team-a", "/dash/a"), ...failing }],
              },
            ],
          },
        },
      },
    ]
    const slotHandler = (
      failing: Partial<LazyRoute>,
      routeRules: Parameters<typeof createAppHandler>[0]["routeRules"] = {},
    ) =>
      createAppHandler({
        routes: slotted(failing),
        adapter: {
          render: async (ctx: { tree: { components: Nested[] } }) => ({ body: shown(ctx.tree.components) }),
        },
        rootId: "r",
        errorPage,
        routeRules,
      })
    const down = () => createError({ status: 503, message: "team down" })

    test("a failing read renders the boundary in that outlet below the slot's entries above it; the page keeps its status and reads", async () => {
      const handler = slotHandler({ ...throwing(down), error: boundary })
      const seen: string[] = []
      handler.hooks.hook("error", (error) => void seen.push(`error ${(error as Error).message}`))
      handler.hooks.hook("page:error", (error) => void seen.push(`page:error ${(error as Error).message}`))
      const response = await get(handler, "/dash/a")
      const html = await response.text()
      expect(response.status).toBe(200)
      expect(html).toContain("[dash]{[dash@team][dash@team-a:error DashError 503 team down]}[dash-a]</div>")
      const payload = payloadOf(html) as unknown as Record<string, unknown>
      expect(payload.reads).toEqual({
        dash: { nav: "dash-nav" },
        "dash-a": { main: "a" },
        "dash@team": { team: "top" },
      })
      expect(payload.slotErrors).toEqual({
        "dash@team": {
          id: "dash@team-a:error",
          error: { status: 503, message: "team down", route: "dash@team-a", url: "/dash/a" },
        },
      })
      expect(payload.status).toBeUndefined()
      expect(payload.boundary).toBeUndefined()
      expect(seen).toEqual(["error team down", "page:error team down"])
    })

    test("its error is masked, and a 404 takes the not-found component first", async () => {
      const masked = await get(slotHandler({ ...throwing(() => new Error("db password")), error: boundary }), "/dash/a")
      const html = await masked.text()
      expect(html).toContain("[dash@team-a:error DashError 500 Internal Server Error]")
      expect(html).not.toContain("db password")
      const missing = { ...throwing(() => createError({ status: 404, message: "No team" })), error: boundary }
      const response = await get(
        slotHandler({ ...missing, notFound: async () => ({ default: "TeamMissing" }) }),
        "/dash/a",
      )
      expect(response.status).toBe(200)
      expect(await response.text()).toContain("[dash@team-a:not-found TeamMissing 404 No team]")
    })

    test("a failure nothing covers answers the app error page, and a redirect redirects", async () => {
      const uncovered = await get(slotHandler(throwing(down)), "/dash/a")
      expect(uncovered.status).toBe(503)
      expect(await uncovered.text()).toContain("[error ErrorPage 503 team down]")
      const redirected = await get(slotHandler({ ...throwing(() => redirect("/login")), error: boundary }), "/dash/a")
      expect(redirected.status).toBe(302)
      expect(redirected.headers.get("location")).toBe("/login")
    })

    test("no cache keeps the page with a failed slot, and a prerender of it fails", async () => {
      let failing = true
      const child = {
        ...readsOf({
          team: () => {
            if (failing) throw down()
            return "up"
          },
        }),
        error: boundary,
      }
      const handler = slotHandler(child, { "/dash/a": { isr: 60 } })
      const first = await get(handler, "/dash/a")
      expect(first.status).toBe(200)
      expect(first.headers.get("cache-control")).toBe("private, no-store")
      expect(await first.text()).toContain("[dash@team-a:error")
      failing = false
      expect(await (await get(handler, "/dash/a")).text()).toContain("{[dash@team][dash@team-a]}")
      failing = true
      const asked = markPrerender(new Request("http://localhost/dash/a", { headers: { accept: "text/html" } }))
      const built = await quietly(() => slotHandler(child).fetch(asked))
      expect(built.status).toBe(503)
    })
  })
})

describe("not-found components", () => {
  type Entry = {
    id: string
    component: unknown
    caught?: string
    props?: { error?: { status: number; message: string } }
  }
  const nestingAdapter = {
    render: async (ctx: { tree: { components: Entry[] } }) => ({
      body: ctx.tree.components
        .map((entry) =>
          entry.props?.error
            ? `[${entry.id}${entry.caught ? ` ${entry.caught}` : ""} ${entry.component} ${entry.props.error.status} ${entry.props.error.message}]`
            : `[${entry.id}]`,
        )
        .join(""),
    }),
  }
  const shopNotFound = async () => ({ default: "ShopNotFound" })
  const rootNotFound = async () => ({ default: "RootNotFound" })
  const boundary = async () => ({ default: "Boundary" })
  const routes = (): LazyRoute[] => [
    {
      ...readRoute("shop", "/shop", { nav: () => "shop-nav" }),
      notFound: rootNotFound,
      outletNotFound: shopNotFound,
      children: [
        {
          ...readRoute("shop-id", "/shop/:id", {
            product: {
              fn: ({ id }) => {
                if (id === "7") notFound("No product 7")
                throw createError({ status: 500, message: "down" })
              },
              input: { id: fromParam("id") },
            },
          }),
          notFound: shopNotFound,
          error: boundary,
        },
        { ...readRoute("shop-sold", "/shop/sold/:id", { sold: () => forbidden() }), notFound: shopNotFound },
      ],
    },
    { ...route("docs", "/docs"), children: [route("docs-a", "/docs/a")], notFound: rootNotFound },
  ]
  const layouts = { default: async () => ({ default: "L" }) }
  const handlerOf = (notFoundMode?: "root" | "fuzzy", withRoot = true) =>
    createAppHandler({
      routes: routes(),
      layouts,
      adapter: nestingAdapter,
      rootId: "r",
      errorPage: "ErrorPage",
      ...(withRoot ? { notFound: rootNotFound } : {}),
      ...(notFoundMode ? { notFoundMode } : {}),
    })
  const get = (handler: ReturnType<typeof createAppHandler>, path: string) =>
    quietly(() => handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })))

  test("notFound() in a read renders the nearest not-found component in its place, before the route boundary, with 404 and the parent's reads", async () => {
    const response = await get(handlerOf(), "/shop/7")
    expect(response.status).toBe(404)
    const html = await response.text()
    expect(html).toContain("[layout:default][shop][shop-id:not-found not-found ShopNotFound 404 No product 7]")
    expect(payloadOf(html) as unknown as Record<string, unknown>).toMatchObject({
      status: 404,
      reads: { shop: { nav: "shop-nav" } },
      boundary: { id: "shop-id:not-found", error: { status: 404, message: "No product 7", route: "shop-id" } },
    })
  })

  test("another status takes the route boundary; a status a not-found component alone covers reaches the app error page", async () => {
    const handler = handlerOf()
    const broken = await get(handler, "/shop/8")
    expect(broken.status).toBe(500)
    expect(await broken.text()).toContain("[shop][shop-id:error error Boundary 500 down]")
    const sold = await get(handler, "/shop/sold/1")
    expect(sold.status).toBe(403)
    expect(await sold.text()).toContain("[error ErrorPage 403 Forbidden]")
  })

  test('a URL no page matches renders app/pages/_not-found in the default layout with 404 under "root", not the app error page', async () => {
    const errors: unknown[] = []
    const handler = handlerOf()
    handler.hooks.hook("page:error", (error) => void errors.push(error))
    const response = await get(handler, "/unknown")
    expect(response.status).toBe(404)
    const html = await response.text()
    expect(html).toContain('<div id="r">[layout:default][:not-found not-found RootNotFound 404 Not Found]</div>')
    expect(html).not.toContain("ErrorPage")
    expect(payloadOf(html) as unknown as Record<string, unknown>).toMatchObject({
      status: 404,
      boundary: { id: ":not-found", error: { status: 404, message: "Not Found" } },
    })
    expect(
      (payloadOf(html) as unknown as { boundary: { error: Record<string, unknown> } }).boundary.error.route,
    ).toBeUndefined()
    expect(errors).toHaveLength(1)
    expect(await (await get(handler, "/shop/7/x")).text()).toContain(
      "[layout:default][:not-found not-found RootNotFound 404 Not Found]",
    )
  })

  test('"fuzzy" renders the deepest parent whose path is a prefix, with its reads, and its outlet not-found component; else the root one', async () => {
    const handler = handlerOf("fuzzy")
    const response = await get(handler, "/shop/7/x")
    expect(response.status).toBe(404)
    const html = await response.text()
    expect(html).toContain("[layout:default][shop][shop:outlet-not-found not-found ShopNotFound 404 Not Found]")
    expect(payloadOf(html) as unknown as Record<string, unknown>).toMatchObject({
      reads: { shop: { nav: "shop-nav" } },
      boundary: { id: "shop:outlet-not-found" },
    })
    expect(await (await get(handler, "/docs/missing")).text()).toContain(
      "[layout:default][:not-found not-found RootNotFound 404 Not Found]",
    )
  })

  test('under "fuzzy" a parent whose own read throws a 404 renders its not-found component in its place, with an id apart from the outlet entry', async () => {
    const handler = createAppHandler({
      routes: [
        {
          ...readRoute("item", "/item/:id", {
            item: {
              fn: ({ id }) => (id === "999" ? notFound("No item") : { id }),
              input: { id: fromParam("id") },
            },
          }),
          notFound: shopNotFound,
          outletNotFound: shopNotFound,
          children: [route("item-a", "/item/:id/a")],
        },
      ],
      layouts,
      adapter: nestingAdapter,
      rootId: "r",
      errorPage: "ErrorPage",
      notFound: rootNotFound,
      notFoundMode: "fuzzy",
    })
    const own = await (await get(handler, "/item/999/zzz")).text()
    expect(own).toContain('<div id="r">[layout:default][item:not-found not-found ShopNotFound 404 No item]</div>')
    expect((payloadOf(own) as unknown as { boundary: { id: string } }).boundary.id).toBe("item:not-found")
    const outlet = await (await get(handler, "/item/1/zzz")).text()
    expect(outlet).toContain(
      '<div id="r">[layout:default][item][item:outlet-not-found not-found ShopNotFound 404 Not Found]</div>',
    )
    expect((payloadOf(outlet) as unknown as { boundary: { id: string } }).boundary.id).toBe("item:outlet-not-found")
  })

  test("with ssr: false a URL no page matches under app/pages/_not-found answers 404 and reports it once to the error hook and page:error", async () => {
    const handler = createAppHandler({
      routes: routes(),
      layouts,
      adapter: nestingAdapter,
      rootId: "r",
      errorPage: "ErrorPage",
      notFound: rootNotFound,
      ssr: false,
    })
    const seen: unknown[] = []
    handler.hooks.hook("error", (error) => void seen.push(["error", (error as { status: number }).status]))
    handler.hooks.hook("page:error", (error) => void seen.push(["page:error", (error as { status: number }).status]))
    const response = await get(handler, "/unknown")
    expect(response.status).toBe(404)
    expect(seen).toEqual([
      ["error", 404],
      ["page:error", 404],
    ])
  })

  test("without app/pages/_not-found the app error page answers a URL no page matches, as before", async () => {
    const response = await get(handlerOf("fuzzy", false), "/unknown")
    expect(response.status).toBe(404)
    expect(await response.text()).toContain("[error ErrorPage 404")
  })

  test("a client asking for JSON still gets the 404 JSON answer", async () => {
    const response = await quietly(() =>
      handlerOf().fetch(new Request("http://localhost/unknown", { headers: { accept: "application/json" } })),
    )
    expect(response.status).toBe(404)
    expect(response.headers.get("content-type")).toContain("json")
  })
})

describe("status helpers", () => {
  type Entry = { id: string; component: unknown; props?: { error?: { status: number; message: string } } }
  const nestingAdapter = {
    render: async (ctx: { tree: { components: Entry[] } }) => ({
      body: ctx.tree.components
        .map((entry) =>
          entry.props?.error
            ? `[${entry.id} ${entry.component} ${entry.props.error.status} ${entry.props.error.message}]`
            : `[${entry.id}]`,
        )
        .join(""),
    }),
  }
  const boundary = async () => ({ default: "Boundary" })
  const guarded = (name: string, path: string, middleware: Middleware[]): LazyRoute => ({
    ...route(name, path),
    component: async () => ({ default: name, meta: { middleware } }),
  })
  const get = (handler: ReturnType<typeof createAppHandler>, path: string, accept = "text/html") =>
    quietly(() => handler.fetch(new Request(`http://localhost${path}`, { headers: { accept } })))

  test("a read's forbidden() answers 403 with the app error page; its notFound() under a route boundary renders the boundary in its place with 404", async () => {
    const handler = createAppHandler({
      routes: [
        readRoute("admin", "/admin", { x: () => forbidden() }),
        {
          ...readRoute("shop", "/shop", { nav: () => "shop-nav" }),
          error: boundary,
          children: [
            { ...readRoute("shop-id", "/shop/:id", { product: () => notFound("No product 7") }), error: boundary },
          ],
        },
      ],
      adapter: nestingAdapter,
      rootId: "r",
      errorPage: "ErrorPage",
    })
    const denied = await get(handler, "/admin")
    expect(denied.status).toBe(403)
    expect(await denied.text()).toContain("[error ErrorPage 403 Forbidden]")
    const missing = await get(handler, "/shop/7")
    expect(missing.status).toBe(404)
    const html = await missing.text()
    expect(html).toContain("[shop][shop-id:error Boundary 404 No product 7]")
    expect(payloadOf(html) as unknown as Record<string, unknown>).toMatchObject({
      status: 404,
      reads: { shop: { nav: "shop-nav" } },
      boundary: { id: "shop-id:error", error: { status: 404, message: "No product 7", route: "shop-id" } },
    })
  })

  test("a route middleware's unauthorized() answers 401 through the boundary of its route, and through the app error page where none covers it", async () => {
    const handler = createAppHandler({
      routes: [
        { ...guarded("account", "/account", [() => unauthorized("Sign in first")]), error: boundary },
        guarded("settings", "/settings", [() => unauthorized()]),
      ],
      adapter: nestingAdapter,
      rootId: "r",
      errorPage: "ErrorPage",
    })
    const covered = await get(handler, "/account")
    expect(covered.status).toBe(401)
    expect(await covered.text()).toContain("[account:error Boundary 401 Sign in first]")
    const plain = await get(handler, "/settings")
    expect(plain.status).toBe(401)
    expect(await plain.text()).toContain("[error ErrorPage 401 Unauthorized]")
  })

  test("permanentRedirect answers 308 with its Location from a read, returned or thrown, and from a route middleware, under baseURL", async () => {
    const make = (baseURL: string) =>
      createAppHandler({
        routes: [
          route("x", "/x"),
          readRoute("returned", "/returned", { go: () => permanentRedirect("/x") }),
          readRoute("thrown", "/thrown", { go: throwing(permanentRedirect("/x")) }),
          guarded("moved", "/moved", [() => permanentRedirect("/x")]),
        ],
        adapter: stringAdapter,
        rootId: "r",
        baseURL,
      })
    for (const [baseURL, prefix] of [
      ["/", ""],
      ["/docs/", "/docs"],
    ] as const) {
      const handler = make(baseURL)
      for (const path of ["/returned", "/thrown", "/moved"]) {
        const response = await get(handler, `${prefix}${path}`)
        expect([response.status, response.headers.get("location")], path).toEqual([308, `${prefix}/x`])
      }
    }
  })

  test("a server route's notFound(), forbidden() and unauthorized() answer their status and message as JSON", async () => {
    const serverRoutes = rawRoutes([
      serverRoute("post", "/api/post", () => notFound("No post")),
      serverRoute("admin", "/api/admin", () => forbidden()),
      serverRoute("me", "/api/me", () => unauthorized()),
    ])
    const handler = createAppHandler({ routes: [], serverRoutes, adapter: stringAdapter, rootId: "r" })
    const answers: unknown[] = []
    for (const path of ["/api/post", "/api/admin", "/api/me"]) {
      const response = await get(handler, path, "application/json")
      answers.push([response.status, await response.json()])
    }
    expect(answers).toEqual([
      [404, { status: 404, message: "No post" }],
      [403, { status: 403, message: "Forbidden" }],
      [401, { status: 401, message: "Unauthorized" }],
    ])
  })
})

describe("the headers export of a load file", () => {
  type Mod = import("../app/loader.ts").LoaderModule
  const record = (name: string, path: string, mod: Mod, children: LazyRoute[] = [], file?: string): LazyRoute => ({
    name,
    path,
    children,
    component: async () => ({ default: name }),
    loader: async () => mod,
    sharedLoader: async () => mod,
    ...(file ? { loaderFile: file } : {}),
  })
  const html = (handler: ReturnType<typeof createAppHandler>, path: string) =>
    quietly(() => handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })))
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  for (const [slow, label] of [
    ["parent", "the parent's"],
    ["child", "the child's"],
  ] as const) {
    test(`the deepest result wins whichever load finishes first (${label} load is slow)`, async () => {
      const parent = record(
        "dash",
        "/dash",
        {
          load: async () => (slow === "parent" && (await sleep(20)), { n: 1 }),
          headers: () => ({ "cache-control": "max-age=60", "x-parent": "1" }),
        },
        [
          record("dash-x", "/dash/x", {
            load: async () => (slow === "child" && (await sleep(20)), { n: 2 }),
            headers: ({ data, parentHeaders }) => {
              const merged = new Headers(parentHeaders)
              merged.set("cache-control", "max-age=10")
              merged.set("x-n", String((data as { n: number }).n))
              return merged
            },
          }),
        ],
      )
      const response = await html(
        createAppHandler({ routes: [parent], adapter: stringAdapter, rootId: "r" }),
        "/dash/x",
      )
      expect([
        response.headers.get("cache-control"),
        response.headers.get("x-parent"),
        response.headers.get("x-n"),
      ]).toEqual(["max-age=10", "1", "2"])
    })
  }

  test("a route without the export keeps what an earlier result set", async () => {
    const parent = record("dash", "/dash", { load: () => 1, headers: () => ({ "cache-control": "max-age=60" }) }, [
      record("dash-x", "/dash/x", { load: () => 2 }),
    ])
    const response = await html(createAppHandler({ routes: [parent], adapter: stringAdapter, rootId: "r" }), "/dash/x")
    expect(response.headers.get("cache-control")).toBe("max-age=60")
  })

  test("set-cookie in a result fails the answer and sets no cookie", async () => {
    const route = record(
      "index",
      "/",
      { load: () => 1, headers: () => ({ "set-cookie": "a=1" }) },
      [],
      "/srv/app/pages/index.load.ts",
    )
    const lines: string[] = []
    const response = await html(
      createAppHandler({
        routes: [route],
        adapter: stringAdapter,
        rootId: "r",
        writeLine: (_level, line) => void lines.push(line),
      }),
      "/",
    )
    expect(response.status).toBe(500)
    expect(response.headers.get("set-cookie")).toBeNull()
    expect(lines.some((line) => line.includes("HAMUR_E2107 headers() of "))).toBe(true)
  })

  test("a route boundary stops the chain at the failing route, whose headers gets error and no data", async () => {
    const seen: unknown[] = []
    const boundary = async () => ({ default: "DashError" })
    const parent = record(
      "dash",
      "/dash",
      { load: () => ({ nav: 1 }), headers: ({ data }) => (seen.push(["dash", data]), { "x-from": "dash" }) },
      [
        {
          ...record("dash-x", "/dash/x", {
            load: () => {
              throw createError({ status: 500, message: "broken" })
            },
            headers: ({ data, error, parentHeaders }) => (
              seen.push(["dash-x", data, error?.status, parentHeaders.get("x-from")]),
              { "cache-control": "no-store" }
            ),
          }),
          error: boundary,
        },
      ],
    )
    const response = await html(
      createAppHandler({
        routes: [{ ...parent, error: boundary }],
        adapter: stringAdapter,
        rootId: "r",
        errorPage: "ErrorPage",
      }),
      "/dash/x",
    )
    expect([response.status, response.headers.get("cache-control"), response.headers.get("x-from")]).toEqual([
      500,
      "no-store",
      "dash",
    ])
    expect(seen).toEqual([
      ["dash", { nav: 1 }],
      ["dash-x", undefined, 500, "dash"],
    ])
  })
})

describe("answer hooks", () => {
  const meta = '<meta name="x">'
  const injecting = (handler: ReturnType<typeof createAppHandler>) =>
    handler.hooks.hook("render:stream", (stream) => stream.pipeThrough(injectBefore("</head>", meta)))
  const pageAdapter = {
    render: async (ctx: RenderContext) => ({ body: ctx.stream ? streamOf(["<p>", "page</p>"]) : "<p>page</p>" }),
  }

  test('a render:stream hook adding <meta name="x"> before </head> shows in a streamed react body, and a bot\'s buffered answer is read through it whole', async () => {
    const handler = createAppHandler({ routes: [route("feed", "/feed")], adapter: suspenseAdapter(), rootId: "r" })
    injecting(handler)
    using server = Bun.serve({ port: 0, fetch: (request) => handler.fetch(request) })
    const get = (agent: string) =>
      fetch(new URL("/feed", server.url), { headers: { accept: "text/html", "user-agent": agent } })
    const streamed = await get("Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0")
    expect(streamed.headers.get("content-length")).toBeNull()
    const html = await streamed.text()
    expect(headOf(html)).toEndWith(meta)
    expect(html.split(meta)).toHaveLength(2)
    expect(html).toContain('<div id="r"><p>shell</p><p>child</p></div>')
    const bot = await get("facebookexternalhit/1.1")
    const botHtml = await bot.text()
    expect(bot.headers.get("content-length")).toBe(String(new TextEncoder().encode(botHtml).byteLength))
    expect(headOf(botHtml)).toContain("og:title")
    expect(headOf(botHtml)).toEndWith(meta)
  })

  test("through a render:stream hook a deferred page ends after its last resolve script, masks a late rejection, and an abort closes the document", async () => {
    const handler = createAppHandler({
      routes: [
        readRoute("page", "/", {
          slow: { fn: () => delay(100, 2), lazy: true },
          bad: { fn: () => delay(50, undefined).then(throwing(new Error("secret detail"))), lazy: true },
        }),
      ],
      adapter: deferredAdapter(),
      rootId: "r",
      manifest: ENTRY_MANIFEST,
      writeLine: () => {},
    })
    injecting(handler)
    const html = await (
      await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
    ).text()
    expect(headOf(html)).toEndWith(meta)
    expect(html).not.toContain("secret detail")
    expect(html).toContain("<script>(self.__hamur_resolve||=[]).push([1,1,")
    expect(html.endsWith('<script>(self.__hamur_resolve||=[]).push([0,0,"2"])</script></body></html>')).toBe(true)

    const pending = createAppHandler({
      routes: [readRoute("page", "/", { slow: { fn: () => new Promise(() => {}), lazy: true } })],
      adapter: deferredAdapter(),
      rootId: "r",
      manifest: ENTRY_MANIFEST,
      writeLine: () => {},
    })
    injecting(pending)
    const controller = new AbortController()
    const response = await pending.fetch(
      new Request("http://localhost/", { signal: controller.signal, headers: { accept: "text/html" } }),
    )
    controller.abort()
    const closed = await response.text()
    expect(headOf(closed)).toEndWith(meta)
    expect(closed).not.toContain("__hamur_resolve")
    expect(closed.endsWith("</body></html>")).toBe(true)
  })

  test("a reader that cancels a document a render:stream hook replaced cancels the adapter's stream", async () => {
    const cancelled = Promise.withResolvers<unknown>()
    const handler = createAppHandler({
      routes: [route("index", "/")],
      adapter: {
        render: async () => ({
          body: new ReadableStream<Uint8Array>({
            pull: () => new Promise(() => {}),
            cancel: (reason) => cancelled.resolve(reason),
          }),
        }),
      },
      rootId: "r",
    })
    injecting(handler)
    const reader = (await handler.fetch(new Request("http://localhost/"))).body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toStartWith("<!DOCTYPE html>")
    await reader.cancel("left")
    await cancelled.promise
  })

  test("each hook runs once per page answer with its arguments: html is absent for a stream; a server route and a /_hamur/ path get no render:response", async () => {
    const calls: string[] = []
    const rendered: Array<{ html?: string; payload: Record<string, unknown>; route: { name: string } }> = []
    const spy = {
      name: "spy",
      load: async () => ({
        default: (app: AppContext) => void app.hooks.hook("app:rendered", (ctx) => void rendered.push(ctx)),
      }),
    }
    const handler = createAppHandler({
      routes: [route("feed", "/feed")],
      serverRoutes: rawRoutes([serverRoute("api", "/api/x", () => ({ x: 1 }))]),
      adapter: pageAdapter,
      rootId: "r",
      errorPage: "E",
      plugins: [spy],
      writeLine: () => {},
    })
    handler.hooks.hook(
      "render:stream",
      (_stream, { event, route }) => void calls.push(`stream ${event.url.pathname} ${route.name}`),
    )
    handler.hooks.hook(
      "render:response",
      (response, { event }) => void calls.push(`response ${event.url.pathname} ${response.status}`),
    )
    const get = (path: string, accept = "text/html", agent = "") =>
      handler
        .fetch(new Request(`http://localhost${path}`, { headers: { accept, "user-agent": agent } }))
        .then((response) => response.text())

    expect(await get("/feed")).toContain('<div id="r"><p>page</p></div>')
    expect(calls.splice(0)).toEqual(["stream /feed feed", "response /feed 200"])
    expect(rendered).toHaveLength(1)
    expect("html" in rendered[0]!).toBe(false)
    expect(rendered[0]!.route.name).toBe("feed")
    expect(rendered[0]!.payload.route).toBe("feed")

    await get("/feed", "text/html", "facebookexternalhit/1.1")
    expect(calls.splice(0)).toEqual(["stream /feed feed", "response /feed 200"])
    expect(rendered[1]!.html).toBe("<p>page</p>")

    await get("/missing")
    expect(calls.splice(0)).toEqual(["response /missing 404"])
    expect(rendered).toHaveLength(3)
    expect(rendered[2]!.html).toBe("<p>page</p>")

    await get("/api/x", "application/json")
    await get("/_hamur/nothing")
    expect(calls).toEqual([])
  })

  test("render:response runs on every answer of a cached page, render:stream only when the entry is filled", async () => {
    const calls: string[] = []
    const handler = createAppHandler({
      routes: [route("c586", "/c586")],
      adapter: pageAdapter,
      rootId: "r",
      routeRules: { "/c586": { swr: 60 } },
    })
    handler.hooks.hook("render:stream", () => void calls.push("stream"))
    handler.hooks.hook("render:response", () => void calls.push("response"))
    for (let i = 0; i < 2; i++)
      await (await handler.fetch(new Request("http://localhost/c586", { headers: { accept: "text/html" } }))).text()
    expect(calls).toEqual(["stream", "response", "response"])
  })

  /** A streamed page whose adapter stream never ends and whose deferred value never settles: `stopped` waits for the stream's cancel, then checks that `app.streamTimeout` never rejected the value. */
  function leakProbe(options: Partial<Parameters<typeof createAppHandler>[0]> = {}) {
    const cancelled = Promise.withResolvers<unknown>()
    let slow: Promise<unknown> | undefined
    const adapter = {
      render: async (ctx: RenderContext) => {
        slow = (ctx.payload.reads as Record<string, Record<string, Promise<unknown>>>).page!.slow
        return {
          body: new ReadableStream<Uint8Array>({
            start: (controller) => controller.enqueue(new TextEncoder().encode("<p>shell</p>")),
            pull: () => new Promise(() => {}),
            cancel: (reason) => void cancelled.resolve(reason),
          }),
        }
      },
    }
    const handler = createAppHandler({
      routes: [readRoute("page", "/", { slow: { fn: () => new Promise(() => {}), lazy: true } })],
      adapter,
      rootId: "r",
      manifest: ENTRY_MANIFEST,
      streamTimeout: 150,
      writeLine: () => {},
      ...options,
    })
    const get = () => handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
    const stopped = async () => {
      await cancelled.promise
      await delay(250, undefined)
      expect(slow).toBeInstanceOf(Promise)
      expect(settledOf(slow!)).toBeUndefined()
    }
    return { handler, get, stopped }
  }

  test("a render:response hook that replaces a streamed document cancels it: the adapter's stream is cancelled and the deferred timers stop", async () => {
    const { handler, get, stopped } = leakProbe()
    handler.hooks.hook(
      "render:response",
      (response) => new Response("<p>other</p>", { status: response.status, headers: response.headers }),
    )
    expect(await (await get()).text()).toBe("<p>other</p>")
    await stopped()
  })

  test("a render:response hook that builds its Response on the answer's own body keeps the whole document", async () => {
    const handler = createAppHandler({ routes: [route("feed", "/feed")], adapter: pageAdapter, rootId: "r" })
    handler.hooks.hook("render:response", (response) => new Response(response.body, response))
    expect(
      await (await handler.fetch(new Request("http://localhost/feed", { headers: { accept: "text/html" } }))).text(),
    ).toMatch(/<div id="r"><p>page<\/p><\/div>.*<\/html>$/s)
  })

  test("a render:response hook that reads the body and then throws answers the error page; the adapter's stream is cancelled and the deferred timers stop", async () => {
    const { handler, get, stopped } = leakProbe()
    handler.hooks.hook("render:response", async (response) => {
      await response.body!.getReader().read()
      throw new Error("hook read and failed")
    })
    expect((await get()).status).toBe(500)
    await stopped()
  })

  test("a render:stream hook that returns a stream not built from its input cancels the input: the adapter's stream is cancelled and the deferred timers stop", async () => {
    const { handler, get, stopped } = leakProbe()
    handler.hooks.hook("render:stream", () => streamOf(["<p>own</p>"]))
    expect(await (await get()).text()).toBe("<p>own</p>")
    await stopped()
  })

  test("a render:stream hook that pipes its input and then throws answers the error page; the adapter's stream is cancelled and the deferred timers stop", async () => {
    const { handler, get, stopped } = leakProbe()
    handler.hooks.hook("render:stream", (stream) => {
      stream.pipeThrough(new TransformStream<Uint8Array, Uint8Array>())
      throw new Error("hook piped and failed")
    })
    expect((await get()).status).toBe(500)
    await stopped()
  })

  test("an app:rendered hook that throws answers the error page; the adapter's stream is cancelled and the deferred timers stop", async () => {
    const failing = {
      name: "failing",
      load: async () => ({
        default: (app: AppContext) =>
          void app.hooks.hook("app:rendered", () => {
            throw new Error("app:rendered failed")
          }),
      }),
    }
    const { get, stopped } = leakProbe({ plugins: [failing] })
    expect((await get()).status).toBe(500)
    await stopped()
  })

  test("a Response render:response returns replaces the answer; a hook that throws is reported with phase hook and leaves it", async () => {
    const failure = new Error("hook failed")
    const { handler, get, seen, settle, html } = reporting({ routes: [route("index", "/")] })
    handler.hooks.hook("render:response", throwing(failure))
    handler.hooks.hook(
      "render:response",
      async (response) => new Response((await response.text()).replace("<p>page</p>", "<p>replaced</p>"), response),
    )
    const response = await get("/", html)
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
    expect(await response.text()).toContain('<div id="r"><p>replaced</p></div>')
    await settle()
    expect(seen.map((entry) => [entry.error, entry.ctx.phase, entry.ctx.handled])).toEqual([[failure, "hook", false]])
  })
})

describe("server islands", () => {
  const silent = { dev: false, warn: () => {} }
  const savedKey = process.env.HAMUR_KEY
  // The handler reads HAMUR_KEY from the env when it is created, so the key goes there, not only into configureAppKey.
  beforeEach(() => {
    process.env.HAMUR_KEY = createAppKey()
    mountStorage("cache", memoryDriver())
  })
  afterEach(() => {
    if (savedKey === undefined) delete process.env.HAMUR_KEY
    else process.env.HAMUR_KEY = savedKey
    configureAppKey(undefined, silent)
  })

  const islandAdapter = {
    async render(ctx: RenderContext) {
      const entry = ctx.tree.components.at(-1)!
      if (typeof entry.component === "function") return { body: String(await entry.component(entry.props ?? {}, ctx)) }
      const { attributes } = renderServerIsland(ctx.app, "cart", "Cart", { item: "tea" })
      const written = Object.entries(await attributes)
        .map(([name, value]) => ` ${name}="${value}"`)
        .join("")
      return { body: `<main><hamur-server-island${written}><p>loading cart</p></hamur-server-island></main>` }
    },
  }

  function islandApp(
    options: {
      routeRules?: RouteRuleTable
      render?: (props: Record<string, unknown>, ctx: RenderContext) => string
      serverMiddleware?: never[]
    } = {},
  ) {
    let renders = 0
    const render = options.render ?? ((props) => `<p>${String(props.item)} in your cart</p>`)
    const handler = createAppHandler({
      routes: [route("shop", "/shop")],
      adapter: islandAdapter,
      rootId: "r",
      serverIslands: new Map([
        [
          "Cart",
          async () => ({
            default: (props: Record<string, unknown>, ctx: RenderContext) => (renders++, render(props, ctx)),
          }),
        ],
      ]),
      ...(options.routeRules ? { routeRules: options.routeRules } : {}),
      ...(options.serverMiddleware ? { serverMiddleware: options.serverMiddleware } : {}),
    })
    const sealedOf = async () => (await (await handler.fetch(pageRequest("/shop"))).text()).match(/ p="([^"]+)"/)![1]!
    const island = (query: string, init?: RequestInit) =>
      handler.fetch(
        new Request(`http://localhost/_hamur/islands/Cart${query}`, {
          headers: { accept: "application/json" },
          ...init,
        }),
      )
    return { handler, sealedOf, island, renders: () => renders }
  }

  test("the page answer holds the fallback inside the element; the island request answers its HTML, private by default", async () => {
    const { handler, island, renders } = islandApp()
    const page = await (await handler.fetch(pageRequest("/shop"))).text()
    expect(page).toMatch(
      /<hamur-server-island name="Cart" uid="s0" p="[\w.-]+"><p>loading cart<\/p><\/hamur-server-island>/,
    )
    expect(page).not.toContain("tea")
    expect(renders()).toBe(0)
    const sealed = page.match(/ p="([^"]+)"/)![1]!
    const answer = await island(`?p=${sealed}`)
    expect(answer.status).toBe(200)
    expect(answer.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(answer.headers.get("cache-control")).toBe("private, no-store")
    expect(await answer.json()).toEqual({ html: "<p>tea in your cart</p>", css: [] })
    const posted = await island("", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ p: sealed }),
    })
    expect(((await posted.json()) as { html: string }).html).toBe("<p>tea in your cart</p>")
  })

  test("the endpoints answer the stylesheets the manifest lists for their name, and no page links them", async () => {
    const handler = createAppHandler({
      routes: [route("shop", "/shop")],
      adapter: islandAdapter,
      rootId: "r",
      manifest: {
        entry: "/_hamur/e.js",
        css: [],
        routes: { shop: { js: [], css: [] } },
        serverStyles: { components: { Note: ["/_hamur/note.css"] }, islands: { Cart: ["/_hamur/cart.css"] } },
      },
      serverComponents: new Map([["Note", async () => ({ default: () => "<p>note</p>" })]]),
      serverIslands: new Map([["Cart", async () => ({ default: () => "<p>cart</p>" })]]),
    })
    const at = (path: string) =>
      handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "application/json" } }))
    expect(await (await at("/_hamur/components/Note")).json()).toEqual({
      html: "<p>note</p>",
      css: ["/_hamur/note.css"],
    })
    expect(await (await at("/_hamur/islands/Cart")).json()).toEqual({ html: "<p>cart</p>", css: ["/_hamur/cart.css"] })
    const page = await (await handler.fetch(pageRequest("/shop"))).text()
    expect(page).not.toContain("note.css")
    expect(page).not.toContain("cart.css")
  })

  test("a changed byte in p answers 400; an unknown island 404; another method 405", async () => {
    const { sealedOf, island, handler } = islandApp()
    const sealed = await sealedOf()
    const at = sealed.length - 8
    const changed = `${sealed.slice(0, at)}${sealed[at] === "A" ? "B" : "A"}${sealed.slice(at + 1)}`
    const refused = await quietly(() => island(`?p=${changed}`))
    expect(refused.status).toBe(400)
    expect(((await refused.json()) as { message: string }).message).toBe("Invalid server island props")
    const unknown = await quietly(() =>
      handler.fetch(new Request("http://localhost/_hamur/islands/Nope", { headers: { accept: "application/json" } })),
    )
    expect(unknown.status).toBe(404)
    expect(((await unknown.json()) as { message: string }).message).toBe("Unknown server island Nope")
    expect((await quietly(() => island(`?p=${sealed}`, { method: "DELETE" }))).status).toBe(405)
  })

  test('routeRules["/_hamur/islands/Cart"].swr: 60 gives a cache hit on the second request', async () => {
    const { sealedOf, island, renders } = islandApp({ routeRules: { "/_hamur/islands/Cart": { swr: 60 } } })
    const sealed = await sealedOf()
    const first = await island(`?p=${sealed}`)
    expect(((await first.json()) as { html: string }).html).toBe("<p>tea in your cart</p>")
    const second = await island(`?p=${sealed}`)
    expect(((await second.json()) as { html: string }).html).toBe("<p>tea in your cart</p>")
    expect(renders()).toBe(1)
    expect(second.headers.get("cache-control")).toStartWith("public, s-maxage=60")
  })

  test("two page renders seal the same props differently and still share one cache entry; a p that does not open is never kept", async () => {
    const { sealedOf, island, renders } = islandApp({ routeRules: { "/_hamur/islands/Cart": { swr: 60 } } })
    const first = await sealedOf()
    const second = await sealedOf()
    expect(first).not.toBe(second)
    expect(((await (await island(`?p=${first}`)).json()) as { html: string }).html).toBe("<p>tea in your cart</p>")
    expect(((await (await island(`?p=${second}`)).json()) as { html: string }).html).toBe("<p>tea in your cart</p>")
    expect(renders()).toBe(1)
    for (let i = 0; i < 2; i++) expect((await quietly(() => island("?p=x"))).status).toBe(400)
    expect(renders()).toBe(1)
  })

  test("a cached island renders without the context server middleware set for the visitor who filled it", async () => {
    const users = {
      name: "users",
      handler: async () => ({
        default: eventHandler((event) => {
          event.context.user = event.request.headers.get("x-user") ?? undefined
        }),
      }),
    }
    const { sealedOf, island } = islandApp({
      routeRules: { "/_hamur/islands/Cart": { swr: 60 } },
      serverMiddleware: [users] as never[],
      render: (_, ctx) => `<p>${String(useRequestEvent(ctx.app)?.context.user ?? "guest")}</p>`,
    })
    const sealed = await sealedOf()
    const as = (user: string) => island(`?p=${sealed}`, { headers: { accept: "application/json", "x-user": user } })
    expect(((await (await as("ada")).json()) as { html: string }).html).toBe("<p>guest</p>")
    expect(((await (await as("bob")).json()) as { html: string }).html).toBe("<p>guest</p>")
    const { island: uncached } = islandApp({
      serverMiddleware: [users] as never[],
      render: (_, ctx) => `<p>${String(useRequestEvent(ctx.app)?.context.user)}</p>`,
    })
    expect(
      (
        (await (
          await uncached(`?p=${sealed}`, { headers: { accept: "application/json", "x-user": "ada" } })
        ).json()) as { html: string }
      ).html,
    ).toBe("<p>ada</p>")
  })

  test("server middleware runs on the island request, which may set a cookie", async () => {
    const seen: string[] = []
    const cookies = {
      name: "cookies",
      handler: async () => ({
        default: eventHandler((event) => {
          seen.push(new URL(event.request.url).pathname)
          setCookie(event, "visited", "1")
        }),
      }),
    }
    const { sealedOf, island } = islandApp({ serverMiddleware: [cookies] as never[] })
    const answer = await island(`?p=${await sealedOf()}`)
    expect(answer.headers.getSetCookie()).toEqual(["visited=1; Path=/"])
    expect(answer.headers.get("cache-control")).toBe("private, no-store")
    expect(seen).toEqual(["/shop", "/_hamur/islands/Cart"])
  })

  test("an island that throws answers a masked 500", async () => {
    const { sealedOf, island } = islandApp({
      render: () => {
        throw new Error("the cart database password is hunter2")
      },
    })
    const answer = await quietly(async () => island(`?p=${await sealedOf()}`))
    expect(answer.status).toBe(500)
    expect(await answer.text()).not.toContain("hunter2")
  })
})

describe("shells", () => {
  const silent = { dev: false, warn: () => {} }
  const savedKey = process.env.HAMUR_KEY
  beforeEach(() => {
    process.env.HAMUR_KEY = createAppKey()
    mountStorage("cache", memoryDriver())
  })
  afterEach(() => {
    if (savedKey === undefined) delete process.env.HAMUR_KEY
    else process.env.HAMUR_KEY = savedKey
    configureAppKey(undefined, silent)
  })

  const who = (event: HamurEvent | undefined) =>
    /(?:^|;\s*)user=(\w+)/.exec(event?.request.headers.get("cookie") ?? "")?.[1] ?? "guest"
  const encoder = new TextEncoder()

  /** Renders the greeting as Await would and a server island; a streamed render ends once the greeting settles, or at once when it is held, as a streaming library does; `late` comes 100 ms after the rest. */
  const shellAdapter = (late = "") => ({
    async render(ctx: RenderContext) {
      const entry = ctx.tree.components.at(-1)!
      if (typeof entry.component === "function") return { body: String(await entry.component(entry.props ?? {}, ctx)) }
      const greeting = (ctx.payload.reads as Record<string, Record<string, Promise<unknown>>>).page?.greeting
      const settled = greeting && settledOf(greeting)
      const { attributes } = renderServerIsland(ctx.app, "user", "User", { tone: "warm" })
      const written = Object.entries(await attributes)
        .map(([name, value]) => ` ${name}="${value}"`)
        .join("")
      const html = `<main><p>${settled ? (settled.status === "fulfilled" ? String(settled.value) : "failed") : "loading"}</p><hamur-server-island${written}><p>who</p></hamur-server-island></main>`
      if (!ctx.stream) return { body: html }
      return {
        body: new ReadableStream<Uint8Array>({
          async start(controller) {
            controller.enqueue(encoder.encode(html))
            if (late) controller.enqueue(encoder.encode(await delay(100, late)))
            if (greeting && !settled && !isHeld(greeting)) await greeting.catch(() => {})
            controller.close()
          },
        }),
      }
    },
  })

  function shellApp(
    options: {
      shells?: ShellTable
      greeting?: (event: HamurEvent) => unknown
      scripts?: boolean
      late?: string
      rule?: RouteRule
      document?: string
    } = {},
  ) {
    const greeting = options.greeting ?? ((event: HamurEvent) => delay(300, `Hello ${who(event)}`))
    const page = readRoute("page", "/product", {
      title: () => "Lamp",
      greeting: { fn: (_input, { event }) => greeting(event), lazy: true },
    })
    return createAppHandler({
      routes: [
        options.document
          ? { ...page, component: async () => ({ default: "page", meta: { document: "wrapped" } }) }
          : page,
      ],
      adapter: shellAdapter(options.late),
      rootId: "r",
      manifest: ENTRY_MANIFEST,
      routeRules: { "/product": { prerender: "shell", ...options.rule } },
      ...(options.document ? { documents: { wrapped: options.document } } : {}),
      serverIslands: new Map([
        [
          "User",
          async () => ({
            default: (props: Record<string, unknown>, ctx: RenderContext) =>
              `<p>${String(props.tone)} ${who(useRequestEvent(ctx.app))}</p>`,
          }),
        ],
      ]),
      writeLine: () => {},
      ...(options.shells ? { shells: options.shells } : {}),
      ...(options.scripts === false ? { scripts: false } : {}),
    })
  }

  async function builtShell(options: Parameters<typeof shellApp>[0] = {}): Promise<Shell> {
    const asked = markPrerender(new Request("http://localhost/product", { headers: { accept: "text/html" } }))
    const building = collectShell(asked)
    const response = await shellApp(options).fetch(asked)
    expect(response.status).toBe(200)
    const text = await response.text()
    expect(building.shell).toBeDefined()
    expect(text).toBe(`${building.shell!.html}${building.shell!.end}`)
    return building.shell!
  }

  /** `release.run` is called once the text read so far holds `release.after`, so the test decides what has arrived when a value settles. */
  async function chunks(response: Response, release?: { after: string; run: () => void }) {
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    const first = await reader.read()
    const head = new TextDecoder().decode(first.value)
    let rest = ""
    let released = release === undefined
    const check = () => {
      if (!released && (head + rest).includes(release!.after)) ((released = true), release!.run())
    }
    check()
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      rest += decoder.decode(chunk.value, { stream: true })
      check()
    }
    return { first: head, rest }
  }

  test("the build renders the shell with the deferred value pending and the server island as its fallback, and lists both holes", async () => {
    const shell = await builtShell()
    expect(shell.html).toContain('<div id="r"><main><p>loading</p><hamur-server-island name="User" uid="s0" p="')
    expect(shell.html).toContain('"greeting":["$Q",0]')
    expect(shell.html).toContain('"title":"Lamp"')
    expect(shell.html).not.toContain("Hello")
    expect(shell.html).not.toContain("</body>")
    expect(shell.end).toBe("</body></html>")
    expect(shell.holes).toEqual([
      { kind: "deferred", id: 0, route: "page", key: "greeting", read: true },
      { kind: "server-island", uid: "s0", name: "User", p: expect.any(String) },
    ])
  })

  test("a request gets the stored shell bytes as its first chunk, then its own island HTML and, once the greeting settles, its resolve script, then the close", async () => {
    const shell = await builtShell()
    for (const user of ["Ada", "Grace"]) {
      const greeting = gate<string>()
      const handler = shellApp({ shells: { "/product": shell }, greeting: () => greeting.promise })
      const response = await handler.fetch(
        new Request("http://localhost/product", { headers: { accept: "text/html", cookie: `user=${user}` } }),
      )
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
      expect(response.headers.get("cache-control")).toBe("private, no-store")
      const island = `<template data-hamur-island="s0" name="User"><p>warm ${user}</p></template>`
      const { first, rest } = await chunks(response, { after: island, run: () => greeting.resolve(`Hello ${user}`) })
      expect(first).toBe(shell.html)
      const script = `<script>(self.__hamur_resolve||=[]).push([0,0,${JSON.stringify(JSON.stringify(`Hello ${user}`))}])</script>`
      expect(rest).toContain(island)
      expect(rest).toContain(script)
      expect(rest.indexOf(island)).toBeLessThan(rest.indexOf(script))
      expect(rest.endsWith(`${script}</body></html>`)).toBe(true)
      expect(rest).not.toContain(user === "Ada" ? "Grace" : "Ada")
    }
  })

  test("a rejected or missing hole value is sent masked, and the answer still closes", async () => {
    const shell = await builtShell()
    const handler = shellApp({
      shells: { "/product": shell },
      greeting: () => new Promise((_, reject) => setTimeout(() => reject(new Error("secret detail")), 20)),
    })
    const { first, rest } = await chunks(
      await handler.fetch(new Request("http://localhost/product", { headers: { accept: "text/html" } })),
    )
    expect(first).toBe(shell.html)
    expect(rest).toContain("(self.__hamur_resolve||=[]).push([0,1,")
    expect(rest).not.toContain("secret detail")
    expect(rest.endsWith("</body></html>")).toBe(true)
  })

  test("a bot, a HEAD request and a path without a stored shell are answered as before", async () => {
    const shell = await builtShell()
    const handler = shellApp({ shells: { "/product": shell } })
    const bot = await handler.fetch(
      new Request("http://localhost/product", {
        headers: { accept: "text/html", cookie: "user=Ada", "user-agent": "facebookexternalhit/1.1" },
      }),
    )
    expect(await bot.text()).toContain("<p>Hello Ada</p>")
    const head = await handler.fetch(
      new Request("http://localhost/product", { method: "HEAD", headers: { accept: "text/html" } }),
    )
    expect(head.status).toBe(200)
    expect(await head.text()).toBe("")
    const { first } = await chunks(
      await shellApp().fetch(
        new Request("http://localhost/product", { headers: { accept: "text/html", cookie: "user=Ada" } }),
      ),
    )
    expect(first).not.toBe(shell.html)
  })

  test("the build reads the render to its end, however long a part not held takes", async () => {
    const shell = await builtShell({ late: "<p>after a pause</p>" })
    expect(shell.html).toContain("<p>after a pause</p>")
  })

  test("a rule's or middleware's cache-control never reaches a shell answer", async () => {
    const shell = await builtShell()
    const handler = shellApp({
      shells: { "/product": shell },
      rule: { headers: { "cache-control": "public, max-age=600" } },
    })
    const response = await handler.fetch(new Request("http://localhost/product", { headers: { accept: "text/html" } }))
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    await response.body?.cancel()
  })

  test("no CDN cache header a rule sets reaches a shell answer", async () => {
    const shell = await builtShell()
    const cdn = {
      "cdn-cache-control": "max-age=600",
      "vercel-cdn-cache-control": "max-age=600",
      "netlify-cdn-cache-control": "durable, max-age=600",
      "cloudflare-cdn-cache-control": "max-age=600",
      "surrogate-control": "max-age=600",
    }
    const handler = shellApp({ shells: { "/product": shell }, rule: { headers: { ...cdn, "x-kept": "1" } } })
    const response = await handler.fetch(new Request("http://localhost/product", { headers: { accept: "text/html" } }))
    for (const name of Object.keys(cdn)) expect(response.headers.get(name)).toBeNull()
    expect(response.headers.get("x-kept")).toBe("1")
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    await response.body?.cancel()
  })

  test("a value the request's lazy read gives at once where the build held a promise fills the hole as settled", async () => {
    const shell = await builtShell()
    const handler = shellApp({ shells: { "/product": shell }, greeting: (event) => `Hi ${who(event)}` })
    const { rest } = await chunks(
      await handler.fetch(
        new Request("http://localhost/product", { headers: { accept: "text/html", cookie: "user=Ada" } }),
      ),
    )
    expect(rest).toContain(`(self.__hamur_resolve||=[]).push([0,0,${JSON.stringify(JSON.stringify("Hi Ada"))}])`)
  })

  test("a query string is rendered for its request, not answered with the shell", async () => {
    const shell = await builtShell()
    const handler = shellApp({ shells: { "/product": shell } })
    const { first, rest } = await chunks(
      await handler.fetch(
        new Request("http://localhost/product?ref=mail", { headers: { accept: "text/html", cookie: "user=Ada" } }),
      ),
    )
    expect(first).not.toBe(shell.html)
    expect(first + rest).toContain("Hello Ada")
  })

  test("a document template whose body marker is not followed by </body> cannot be a shell", async () => {
    const asked = markPrerender(new Request("http://localhost/product", { headers: { accept: "text/html" } }))
    const building = collectShell(asked)
    const document =
      "<!doctype html><html><head><!--hamur-head--></head><body><main><!--hamur-body--></main></body></html>"
    const response = await shellApp({ document }).fetch(asked)
    expect(response.status).toBe(500)
    expect(building.refused).toBe(
      '/product uses document "wrapped", whose body marker is not followed by </body>; the holes of a shell stream after it, as children of <body>',
    )
  })

  test("a script-free page cannot be a shell", async () => {
    const asked = markPrerender(new Request("http://localhost/product", { headers: { accept: "text/html" } }))
    const building = collectShell(asked)
    const response = await shellApp({ scripts: false }).fetch(asked)
    expect(response.status).toBe(500)
    expect(building.refused).toBe("/product is script-free, and the holes of a shell are filled by scripts")
    expect(building.shell).toBeUndefined()
  })
})

describe("ensureStatic", () => {
  type Run = Parameters<typeof readHandler>[0]
  const adapter = { render: async () => ({ body: "<p>page</p>" }) }
  const route = (run: Run, lazy?: true): LazyRoute => ({
    name: "x",
    path: "/x",
    file: "/srv/app/pages/x.ts",
    children: [],
    component: async () => ({ default: "x" }),
    ...readsOf({ value: { fn: run, ...(lazy ? { lazy } : {}) } }),
  })
  const reading: Run = (_input, { event }) => ({ cookie: getCookie(event, "x") })
  const request = () => new Request("http://localhost/x", { headers: { accept: "text/html" } })
  const handlerOf = (run: Run, rule: RouteRule, dev = false, lines: string[] = []) =>
    createAppHandler({
      routes: [route(run)],
      adapter,
      rootId: "r",
      manifest: ENTRY_MANIFEST,
      routeRules: { "/x": rule },
      dev,
      writeLine: (_level, line) => void lines.push(line),
    })

  test("a prerender request reads the cookie, a header and the client address: each throws and is listed with the page file", async () => {
    const reads = async (run: Run) => {
      const asked = markPrerender(request())
      const list = collectStaticReads(asked)
      const response = await handlerOf(run, { ensureStatic: true }).fetch(asked)
      await response.text()
      return { status: response.status, list }
    }
    const cookie = await reads(reading)
    expect(cookie.status).toBe(500)
    expect(cookie.list).toEqual(['app/pages/x.ts reads the cookie "x"; a static page cannot read the request'])
    expect((await reads((_input, { event }) => ({ h: getRequestHeader(event, "x-token") }))).list).toEqual([
      'app/pages/x.ts reads the header "x-token"; a static page cannot read the request',
    ])
    expect((await reads((_input, { event }) => ({ ip: getRequestIP(event) }))).list).toEqual([
      "app/pages/x.ts reads the client address; a static page cannot read the request",
    ])
  })

  test("a page without the rule, or a request that is not a prerender, reads freely", async () => {
    const asked = markPrerender(request())
    const list = collectStaticReads(asked)
    expect((await handlerOf(reading, {}).fetch(asked)).status).toBe(200)
    expect(list).toEqual([])
    expect((await handlerOf(reading, { ensureStatic: true }).fetch(request())).status).toBe(200)
  })

  test("in dev the read warns once with the same line and the page answers", async () => {
    const lines: string[] = []
    const handler = handlerOf(reading, { ensureStatic: true }, true, lines)
    for (let index = 0; index < 2; index++) expect((await handler.fetch(request())).status).toBe(200)
    expect(lines.filter((line) => line.includes("a static page cannot read the request"))).toEqual([
      "[hamur] " +
        diagnostic("HAMUR_W2021", 'app/pages/x.ts reads the cookie "x"; a static page cannot read the request'),
    ])
  })

  const READS = [
    "const keep = (value) => ({ value: String(value) })",
    'export const get = (_input, { event }) => keep(event.request.headers.get("X-Tenant"))',
    'export const has = (_input, { event }) => keep(event.request.headers.has("x-tenant"))',
    "export const entries = (_input, { event }) => keep([...event.request.headers.entries()])",
    "export const keys = (_input, { event }) => keep([...event.request.headers.keys()])",
    "export const values = (_input, { event }) => keep([...event.request.headers.values()])",
    "export const forEach = (_input, { event }) => keep(event.request.headers.forEach(() => {}))",
    "export const iteration = (_input, { event }) => keep(Object.fromEntries(event.request.headers))",
    "export const getSetCookie = (_input, { event }) => keep(event.request.headers.getSetCookie())",
    "export const clone = (_input, { event }) => keep(event.request.clone().url)",
    "export const copy = (_input, { event }) => keep(new Request(event.request).url)",
    "export const url = (_input, { event }) => keep(new URL(event.request.url).pathname + event.request.method)",
    "export const nothing = () => ({ ok: true })",
    "const wait = (ms) => new Promise((done) => setTimeout(done, ms))",
    'export const late = async (_input, { event }) => { await wait(40); return keep(event.request.headers.get("x-tenant")) }',
    "export const slow = async () => { await wait(40); return { ok: true } }",
    "export const quick = async () => { await wait(10); return { ok: true } }",
    "export const lib = (_input, { event }) => keep(user(event.request))",
    'export const me = (fetchOf) => async (_input, { event }) => keep(await fetchOf(event)("/api/me").catch(() => null))',
    'import { user } from "../../node_modules/auth-lib/index.js"',
    'export const tail = (_input, { event }) => event.request.headers.get("x-tenant")',
    "export const guarded = (check) => async (_input, { event }) => { await check(event); return { ok: true } }",
  ].join("\n")
  const directReads = async () => {
    const app = await createApp({
      "app/lib/reads.ts": READS,
      "node_modules/auth-lib/index.js":
        'export const user = (request) => {\n  const cookie = request.headers.get("cookie")\n  return cookie\n}',
    })
    apps.push(app)
    return (await import(join(app.root, "app/lib/reads.ts"))) as Record<string, Run>
  }
  const directHandler = (
    run: Run,
    dev = false,
    lines: string[] = [],
    options: {
      lazy?: true
      slot?: Run
      render?: (ctx: RenderContext) => Promise<{ body: string }>
      trustProxy?: true
      noContext?: true
    } = {},
  ) => {
    const page = route(run, options.lazy)
    if (options.slot) page.slots = { side: { routes: [{ ...route(options.slot), name: "x@side" }] } }
    return createAppHandler({
      routes: [page],
      ...(options.noContext ? {} : { asyncContext: () => new AsyncLocalStorage<RequestStore>() }),
      server: { asyncContext: !options.noContext, ...(options.trustProxy ? { trustProxy: true } : {}) },
      adapter: options.render ? { render: options.render } : adapter,
      rootId: "r",
      manifest: ENTRY_MANIFEST,
      routeRules: { "/x": { ensureStatic: true } },
      dev,
      writeLine: (_level, line) => void lines.push(line),
    })
  }
  const prerendered = async (handler: ReturnType<typeof directHandler>, headers: Record<string, string> = {}) => {
    const asked = markPrerender(new Request("http://localhost/x", { headers: { accept: "text/html", ...headers } }))
    const list = collectStaticReads(asked)
    const response = await handler.fetch(asked)
    await response.text()
    return { status: response.status, list }
  }
  const warned = async (
    handler: ReturnType<typeof directHandler>,
    lines: string[],
    headers: Record<string, string> = {},
  ) => {
    await (
      await handler.fetch(new Request("http://localhost/x", { headers: { accept: "text/html", ...headers } }))
    ).text()
    return lines.filter((text) => text.includes("a static page cannot read the request"))
  }
  const READ = (what: string, at: string) =>
    `app/pages/x.ts reads ${what}; a static page cannot read the request (at ${at})`

  test.each([
    ["get", 2, 'the header "x-tenant"'],
    ["has", 3, 'the header "x-tenant"'],
    ["entries", 4, "the request headers"],
    ["keys", 5, "the request headers"],
    ["values", 6, "the request headers"],
    ["forEach", 7, "the request headers"],
    ["iteration", 8, "the request headers"],
    ["getSetCookie", 9, 'the header "set-cookie"'],
    ["clone", 10, "the request"],
    ["copy", 11, "the request headers"],
  ] as const)("a read's own %s of event.request fails the prerender and warns in dev", async (name, line, what) => {
    const reads = await directReads()
    const message = `app/pages/x.ts reads ${what}; a static page cannot read the request (at ${name} app/lib/reads.ts:${line})`
    const asked = markPrerender(request())
    const list = collectStaticReads(asked)
    const response = await directHandler(reads[name]!).fetch(asked)
    await response.text()
    expect(response.status).toBe(500)
    expect(list).toEqual([message])
    const lines: string[] = []
    expect((await directHandler(reads[name]!, true, lines).fetch(request())).status).toBe(200)
    expect(lines.filter((text) => text.includes("a static page cannot read the request"))).toEqual([
      "[hamur] " + diagnostic("HAMUR_W2021", message),
    ])
  })

  test("a read of the request during the prerender fails it with its code", async () => {
    const reads = await directReads()
    const lines: string[] = []
    const response = await directHandler(reads.get!, false, lines).fetch(markPrerender(request()))
    await response.text()
    expect(response.status).toBe(500)
    expect(lines.some((line) => line.includes("HAMUR_E2108 app/pages/x.ts reads"))).toBe(true)
  })

  test("a read that takes only the url and the method, or nothing, prerenders", async () => {
    const reads = await directReads()
    for (const name of ["url", "nothing"]) {
      const asked = markPrerender(request())
      const list = collectStaticReads(asked)
      expect((await directHandler(reads[name]!).fetch(asked)).status).toBe(200)
      expect(list).toEqual([])
    }
  })

  test("a slot's read that reads the request after the page's reads ended still counts", async () => {
    const reads = await directReads()
    const message = READ('the header "x-tenant"', "app/lib/reads.ts:15")
    expect((await prerendered(directHandler(reads.quick!, false, [], { slot: reads.late! }))).list).toEqual([message])
    const lines: string[] = []
    expect(await warned(directHandler(reads.quick!, true, lines, { slot: reads.late! }), lines)).toEqual([
      "[hamur] " + diagnostic("HAMUR_W2021", message),
    ])
  })

  test("the guard ends with the last of the page's and the slot's reads, so the render reads freely", async () => {
    const reads = await directReads()
    const render = async (ctx: RenderContext) => ({ body: `<p>${getCookie(ctx.app.event!, "theme") ?? ""}</p>` })
    const built = await prerendered(directHandler(reads.quick!, false, [], { slot: reads.slow!, render }))
    expect(built).toEqual({ status: 200, list: [] })
  })

  test("a lazy read that reads the request after its first await still counts", async () => {
    const reads = await directReads()
    const message = READ('the header "x-tenant"', "app/lib/reads.ts:15")
    expect((await prerendered(directHandler(reads.late!, false, [], { lazy: true }))).list).toEqual([message])
    const lines: string[] = []
    expect(await warned(directHandler(reads.late!, true, lines, { lazy: true }), lines)).toEqual([
      "[hamur] " + diagnostic("HAMUR_W2021", message),
    ])
  })

  test("a lazy read still pending while the page renders leaves the render's reads alone", async () => {
    const reads = await directReads()
    const render = async (ctx: RenderContext) => ({ body: `<p>${getCookie(ctx.app.event!, "theme") ?? ""}</p>` })
    const built = await prerendered(directHandler(reads.slow!, false, [], { lazy: true, render }))
    expect(built).toEqual({ status: 200, list: [] })
  })

  test("a read of the request in a tail call, which Bun drops from the stack, still counts", async () => {
    const reads = await directReads()
    expect((await prerendered(directHandler(reads.tail!))).list).toEqual([
      expect.stringContaining('app/pages/x.ts reads the header "x-tenant"; a static page cannot read the request'),
    ])
  })

  test("without an async context a pending lazy read's direct read of the request still counts", async () => {
    const reads = await directReads()
    const built = await prerendered(directHandler(reads.late!, false, [], { lazy: true, noContext: true }))
    expect(built.list).toEqual([READ('the header "x-tenant"', "app/lib/reads.ts:15")])
  })

  test("a cached function a read calls reads only the headers its fork copies, which is not a read for the visitor", async () => {
    mountStorage("static-guard-cache", memoryDriver())
    const getPosts = defineCachedFunction(async () => ({ posts: 1 }), { maxAge: 60, base: "static-guard-cache" })
    const built = await prerendered(
      directHandler(() => getPosts(), false, [], { trustProxy: true }),
      {
        "x-forwarded-host": "a.example",
        "x-forwarded-proto": "https",
      },
    )
    expect(built).toEqual({ status: 200, list: [] })
  })

  test.each([
    [
      "requireBasicAuth",
      (event: HamurEvent) => requireBasicAuth(event, { username: "u", password: "p" }),
      'the header "authorization"',
    ],
    [
      "requireBearerToken",
      (event: HamurEvent) => requireBearerToken(event, { token: "t" }),
      'the header "authorization"',
    ],
    [
      "requireJWT",
      (event: HamurEvent) => requireJWT(event, { key: "k".repeat(32), algorithms: ["HS256"] }),
      'the header "authorization"',
    ],
    ["getChunkedCookie", (event: HamurEvent) => getChunkedCookie(event, "big"), 'the cookie "big"'],
    ["accepts", (event: HamurEvent) => accepts(event, "language", ["en"]), 'the header "accept-language"'],
    [
      "getRequestFingerprint",
      (event: HamurEvent) => getRequestFingerprint(event, { ip: false, userAgent: true }),
      'the header "user-agent"',
    ],
  ] as const)("%s called from an app's read counts", async (_name, check, what) => {
    const reads = await directReads()
    const guarded = reads.guarded as unknown as (check: (event: HamurEvent) => unknown) => Run
    const built = await prerendered(directHandler(guarded(check)), { authorization: "Bearer t", cookie: "big=1" })
    expect(built.list).toEqual([
      expect.stringContaining(`app/pages/x.ts reads ${what}; a static page cannot read the request`),
    ])
  })

  test("a library under node_modules that reads the cookie for a read counts", async () => {
    const reads = await directReads()
    const message = READ('the header "cookie"', "lib app/lib/reads.ts:18")
    expect((await prerendered(directHandler(reads.lib!))).list).toEqual([message])
  })

  test("a fetch on the event forwarding the visitor's cookie or authorization counts", async () => {
    const reads = await directReads()
    const me = reads.me as unknown as (fetchOf: (event: HamurEvent) => ReturnType<typeof createFetch>) => Run
    const handler: ReturnType<typeof directHandler> = directHandler(
      me((event) => createFetch({ event, local: () => (request) => handler.fetch(request) })),
    )
    const forwarded = async (header: string, value: string) => (await prerendered(handler, { [header]: value })).list
    expect(await forwarded("cookie", "sid=1")).toEqual([
      expect.stringContaining('app/pages/x.ts reads the header "cookie"; a static page cannot read the request'),
    ])
    expect(await forwarded("authorization", "Bearer t")).toEqual([
      expect.stringContaining('app/pages/x.ts reads the header "authorization"; a static page cannot read the request'),
    ])
    expect(await forwarded("x-other", "1")).toEqual([])
  })
})

describe("server.etag and validators", () => {
  const routes = () =>
    rawRoutes([
      serverRoute("data", "/api/data", () => ({ n: 1 })),
      serverRoute("text", "/api/text", () => "plain text"),
      serverRoute(
        "stream",
        "/api/stream",
        () =>
          new ReadableStream({
            start: (controller) => (controller.enqueue(new TextEncoder().encode("s")), controller.close()),
          }),
      ),
      serverRoute("cookie", "/api/cookie", (event) => (setHeader(event, "set-cookie", "a=1"), { n: 1 })),
      serverRoute("nostore", "/api/nostore", (event) => (setHeader(event, "cache-control", "no-store"), { n: 1 })),
      serverRoute("own", "/api/own", (event) =>
        handleCacheHeaders(event, { etag: '"v1"', modifiedTime: 0, maxAge: 5 }) ? null : { n: 1 },
      ),
      serverRoute(
        "ownCookie",
        "/api/own-cookie",
        (event) => (setHeader(event, "set-cookie", "a=1"), setHeader(event, "etag", '"v1"'), { n: 1 }),
      ),
    ])

  test("server.etag true: a JSON answer gets a weak etag and a matching If-None-Match gets 304 without a body", async () => {
    const { get } = hardened({ serverRoutes: routes(), server: { etag: "weak" } })
    const first = await get("/api/data")
    const etag = first.headers.get("etag")!
    expect(etag).toMatch(/^W\/"[0-9a-f]{32}"$/)
    expect(await first.json()).toEqual({ n: 1 })
    const second = await get("/api/data", { headers: { "if-none-match": etag } })
    expect(second.status).toBe(304)
    expect(await second.text()).toBe("")
    expect(second.headers.get("etag")).toBe(etag)
    expect(second.headers.get("x-content-type-options")).toBe("nosniff")
    expect((await get("/api/data", { headers: { "if-none-match": '"other"' } })).status).toBe(200)
  })

  test("strong gives a quoted etag; off (the default) gives none", async () => {
    const strong = await hardened({ serverRoutes: routes(), server: { etag: "strong" } }).get("/api/text")
    expect(strong.headers.get("etag")).toMatch(/^"[0-9a-f]{32}"$/)
    expect(await strong.text()).toBe("plain text")
    expect((await hardened({ serverRoutes: routes() }).get("/api/data")).headers.has("etag")).toBe(false)
  })

  test("a stream, a cookie, no-store and a body over 1 MiB get no etag", async () => {
    const big = rawRoutes([serverRoute("big", "/api/big", () => "x".repeat(1024 * 1024 + 1))])
    const { get } = hardened({ serverRoutes: routes(), server: { etag: "weak" } })
    for (const path of ["/api/stream", "/api/cookie", "/api/nostore"])
      expect((await get(path)).headers.has("etag")).toBe(false)
    const large = await hardened({ serverRoutes: big, server: { etag: "weak" } }).get("/api/big")
    expect([large.status, large.headers.has("etag"), (await large.text()).length]).toEqual([
      200,
      false,
      1024 * 1024 + 1,
    ])
  })

  test("an answer with its own etag gets 304 whatever server.etag says, except one that sets a cookie", async () => {
    const { get } = hardened({ serverRoutes: routes() })
    const first = await get("/api/own")
    expect([first.status, first.headers.get("etag"), first.headers.get("cache-control")]).toEqual([
      200,
      '"v1"',
      "max-age=5",
    ])
    const second = await get("/api/own", { headers: { "if-none-match": '"v1"' } })
    expect([second.status, await second.text()]).toEqual([304, ""])
    const since = await get("/api/own", { headers: { "if-modified-since": new Date(1000).toUTCString() } })
    expect(since.status).toBe(304)
    expect((await get("/api/own-cookie", { headers: { "if-none-match": '"v1"' } })).status).toBe(200)
  })
})

function hinting(
  server: { earlyHints?: boolean } | undefined,
  extra: Partial<Parameters<typeof createAppHandler>[0]> = {},
) {
  const sent: string[][] = []
  const handler = createAppHandler({
    routes: [route("index", "/"), route("cached", "/cached")],
    appRoot: async () => ({ default: "root" }),
    adapter: { render: async () => ({ body: "page" }) } as never,
    rootId: "r",
    errorPage: () => "x",
    server,
    routeRules: { "/cached": { cache: { maxAge: 60 } } },
    manifest: {
      entry: "/_hamur/e.js",
      css: ["/_hamur/global.css"],
      app: { js: ["/_hamur/app.js"], css: [] },
      root: { js: [], css: ["/_hamur/root.css"] },
      routes: { index: { js: ["/_hamur/index.js"], css: ["/_hamur/index.css"] }, cached: { js: [], css: [] } },
    },
    ...extra,
  })
  const get = (path: string, accept = "text/html", method = "GET") =>
    handler.fetch(new Request(`http://localhost${path}`, { method, headers: { accept } }), {
      earlyHints: (link) => void sent.push(link),
    })
  return { get, sent }
}

test("with server.earlyHints a page sends a 103 and answers with the same Link header, stylesheets first", async () => {
  const { get, sent } = hinting({ earlyHints: true })
  const response = await get("/")
  const link = [
    "</_hamur/global.css>; rel=preload; as=style",
    "</_hamur/root.css>; rel=preload; as=style",
    "</_hamur/index.css>; rel=preload; as=style",
    "</_hamur/e.js>; rel=modulepreload; crossorigin",
    "</_hamur/app.js>; rel=modulepreload; crossorigin",
    "</_hamur/index.js>; rel=modulepreload; crossorigin",
  ]
  expect(sent).toEqual([link])
  expect(response.headers.get("link")).toBe(link.join(", "))
})

test("by default a page sends no 103 and carries no Link header", async () => {
  const { get, sent } = hinting(undefined)
  const response = await get("/")
  expect(sent).toEqual([])
  expect(response.headers.get("link")).toBeNull()
})

test("without a 103-capable preset the answer still carries Link", async () => {
  const plain = await createAppHandler({
    routes: [route("index", "/")],
    adapter: { render: async () => ({ body: "page" }) } as never,
    rootId: "r",
    server: { earlyHints: true },
    manifest: { entry: "/_hamur/e.js", css: [], routes: { index: { js: [], css: [] } } },
  }).fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  expect(plain.headers.get("link")).toBe("</_hamur/e.js>; rel=modulepreload; crossorigin")
})

test("a redirect, a cached page, a HEAD request and a no-store page get no Link header", async () => {
  const { get, sent } = hinting({ earlyHints: true })
  for (const answer of [await get("/cached"), await get("/cached")]) expect(answer.headers.get("link")).toBeNull()
  expect((await get("/", "text/html", "HEAD")).headers.get("link")).toBeNull()
  expect(sent).toEqual([])
  const noStore = hinting(
    { earlyHints: true },
    {
      serverMiddleware: [
        {
          name: "no-store",
          handler: async () => ({
            default: eventHandler((event) => void setHeader(event, "cache-control", "no-store")),
          }),
        },
      ] as never,
    },
  )
  expect((await noStore.get("/")).headers.get("link")).toBeNull()
})

test("page:data gets the route and the values of its reads by route and name once, before page:start and the render", async () => {
  const calls: string[] = []
  const watcher = {
    name: "watcher",
    load: async () => ({
      default: (app: AppContext) => {
        app.hooks.hook("page:data", (ctx) => void calls.push("data " + ctx.route.name + " " + JSON.stringify(ctx.data)))
        app.hooks.hook("page:start", () => void calls.push("start"))
      },
    }),
  }
  const adapter = { render: async () => (calls.push("render"), { body: "<p>page</p>" }) }
  const handler = createAppHandler({
    routes: [
      {
        ...route("blog-slug", "/blog/:slug"),
        reads: { post: { i: { slug: { "~p": "slug" } }, code: true }, rows: { h: "rows" } },
        readHandlers: { rows: async () => async () => [1, 2] },
        component: async () => ({
          default: "page",
          reads: { post: { fn: ({ slug }: { slug: string }) => ({ slug }) } },
        }),
      },
      route("plain", "/plain"),
    ],
    adapter,
    rootId: "r",
    manifest: ENTRY_MANIFEST,
    plugins: [watcher],
    writeLine: () => {},
  })
  const get = async (path: string) =>
    (await handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))).text()
  await get("/blog/a")
  await get("/plain")
  expect(calls).toEqual([
    'data blog-slug {"blog-slug":{"post":{"slug":"a"},"rows":[1,2]}}',
    "start",
    "render",
    "data plain {}",
    "start",
    "render",
  ])
})

describe("server.health", () => {
  test("it answers 503 starting until the server plugins have run, then 200, before the request hook, with no request log record", async () => {
    const lines: string[] = []
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const handler = createAppHandler({
      routes: [route("home", "/")],
      adapter: stringAdapter,
      rootId: "r",
      baseURL: "/app/",
      server: { health: { path: "/up" }, requestLog: true },
      serverRoot: rootPlugins([{ name: "slow", load: async () => ({ default: async () => void (await gate) }) }]),
      writeLine: (line: string) => void lines.push(line),
    })
    handler.hooks.hook("request", () => {
      throw createError({ status: 401 })
    })
    const get = (path: string, method = "GET") => handler.fetch(new Request(`http://localhost${path}`, { method }))
    const starting = await get("/app/up")
    expect([starting.status, starting.headers.get("cache-control"), await starting.json()]).toEqual([
      503,
      "no-store",
      { status: "starting" },
    ])
    release()
    await Bun.sleep(10)
    const ok = await get("/app/up")
    expect([ok.status, await ok.json()]).toEqual([200, { status: "ok" }])
    const head = await get("/app/up", "HEAD")
    expect([head.status, await head.text()]).toEqual([200, ""])
    const post = await get("/app/up", "POST")
    expect([post.status, post.headers.get("allow")]).toEqual([405, "GET, HEAD"])
    expect((await get("/up")).status).not.toBe(200)
    expect(lines.filter((line) => line.includes("/app/up"))).toEqual([])
  })

  test("it is off when server.health is unset", async () => {
    const handler = createAppHandler({
      routes: [route("home", "/")],
      adapter: stringAdapter,
      rootId: "r",
      writeLine: () => {},
    })
    expect((await handler.fetch(new Request("http://localhost/_hamur/health"))).status).toBe(404)
  })
})

describe("a page whose stream ends within the turn", () => {
  const encoder = new TextEncoder()
  const page = (
    body: () => ReadableStream<Uint8Array> | string,
    options: Partial<Parameters<typeof createAppHandler>[0]> = {},
  ) =>
    createAppHandler({
      routes: [route("index", "/")],
      adapter: { render: async () => ({ body: body() }) },
      rootId: "r",
      ...options,
    })
  const get = (handler: ReturnType<typeof createAppHandler>, init?: RequestInit) =>
    handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" }, ...init }))
  const gapped = (first: string, rest: string, gate: Promise<void>) =>
    new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(encoder.encode(first))
        await gate
        controller.enqueue(encoder.encode(rest))
        controller.close()
      },
    })

  test("is sent as one body with a content-length, in the order of its chunks, as the string page is", async () => {
    const chunks = ["<p>a", "b", "</p><i>c</i>"]
    const drained = await get(page(() => streamOf(chunks)))
    expect([isReadyBody(drained), isStreamBody(drained), isBufferedBody(drained)]).toEqual([true, false, false])
    const reader = drained.body!.getReader()
    const one = await reader.read()
    expect((await reader.read()).done).toBe(true)
    const text = new TextDecoder().decode(one.value)
    expect(text).toBe(await (await get(page(() => chunks.join("")))).text())
    expect(text).toContain('<div id="r"><p>ab</p><i>c</i></div>')
    const handler = page(() => streamOf(chunks))
    using server = Bun.serve({ port: 0, fetch: (request) => handler.fetch(request) })
    const wire = await fetch(server.url, { headers: { accept: "text/html" } })
    const html = await wire.text()
    expect(wire.headers.get("content-length")).toBe(String(encoder.encode(html).byteLength))
    const head = await fetch(server.url, { method: "HEAD", headers: { accept: "text/html" } })
    expect([head.status, head.headers.get("content-type")]).toEqual([200, wire.headers.get("content-type")])
    expect(await head.text()).toBe("")
  })

  test("a string page carries the ready-body mark", async () => {
    const answer = await get(page(() => "<p>x</p>"))
    expect([isReadyBody(answer), isStreamBody(answer), isBufferedBody(answer)]).toEqual([true, false, false])
  })

  test("a stream with a gap hands on its first chunk before the gap ends", async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const answer = await get(page(() => gapped("<p>shell</p>", "<p>rest</p>", gate)))
    expect([isReadyBody(answer), isStreamBody(answer)]).toEqual([false, true])
    const reader = answer.body!.getReader()
    let text = ""
    while (!text.includes("<p>shell</p>")) text += new TextDecoder().decode((await reader.read()).value)
    expect(text).not.toContain("<p>rest</p>")
    release()
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
      text += new TextDecoder().decode(chunk.value)
    expect(text).toContain('<div id="r"><p>shell</p><p>rest</p></div>')
  })

  test("a page with a deferred value streams", async () => {
    const handler = createAppHandler({
      routes: [readRoute("page", "/", { slow: { fn: () => delay(20, 2), lazy: true } })],
      adapter: { render: async () => ({ body: streamOf(["<p>page</p>"]) }) },
      rootId: "r",
      manifest: ENTRY_MANIFEST,
    })
    const answer = await get(handler)
    expect([isReadyBody(answer), isStreamBody(answer)]).toEqual([false, true])
    expect(await answer.text()).toContain("__hamur_resolve")
  })

  test("a page under a render:stream hook streams", async () => {
    const handler = page(() => streamOf(["<p>page</p>"]))
    handler.hooks.hook("render:stream", (stream) => stream.pipeThrough(injectBefore("</head>", '<meta name="x">')))
    const answer = await get(handler)
    expect([isReadyBody(answer), isStreamBody(answer)]).toEqual([false, true])
    expect(await answer.text()).toContain('<meta name="x"></head>')
  })

  test("a source that fails within the turn answers as one that fails after it", async () => {
    const reason = new Error("render broke")
    const failing = (wait: () => Promise<unknown>) => () => {
      let pulls = 0
      return new ReadableStream<Uint8Array>(
        {
          async pull(controller) {
            if (pulls++ === 0) return controller.enqueue(encoder.encode("<p>a</p>"))
            await wait()
            throw reason
          },
        },
        { highWaterMark: 0 },
      )
    }
    const outcome = async (wait: () => Promise<unknown>) => {
      const answer = await get(page(failing(wait)))
      const reader = answer.body!.getReader()
      let text = ""
      let failure: unknown
      try {
        let chunk = await reader.read()
        while (!chunk.done) {
          text += new TextDecoder().decode(chunk.value)
          chunk = await reader.read()
        }
      } catch (error) {
        failure = error
      }
      return { status: answer.status, stream: isStreamBody(answer), ready: isReadyBody(answer), text, failure }
    }
    const within = await outcome(() => Promise.resolve())
    expect(within).toEqual(await outcome(() => delay(5, undefined)))
    expect([within.status, within.stream, within.ready]).toEqual([200, true, false])
    expect(within.text).toStartWith("<!DOCTYPE html>")
    expect(within.text).toContain("<p>a</p>")
  })

  test("with server.etag a dynamic page has no etag while a server route's string answer has one", async () => {
    const handler = page(() => streamOf(["<p>page</p>"]), {
      server: { etag: "weak" },
      serverRoutes: rawRoutes([serverRoute("text", "/api/text", () => "plain text")]),
    })
    const answer = await get(handler)
    expect(answer.status).toBe(200)
    expect(answer.headers.has("etag")).toBe(false)
    const text = await handler.fetch(new Request("http://localhost/api/text"))
    expect(text.headers.get("etag")).toMatch(/^W\/"[0-9a-f]{32}"$/)
  })
})

describe("kept imports", () => {
  afterEach(() => keepImports(false))

  const counted = () => {
    const seen = { route: 0, loader: 0 }
    const [record] = rawRoutes([serverRoute("text", "/api/text", () => "ok")])
    const handler = createAppHandler({
      routes: [
        {
          ...loaderRoute("page", "/"),
          loader: async () => (seen.loader++, { load: () => ({ n: 1 }) }),
        },
      ],
      adapter: stringAdapter,
      rootId: "r",
      serverRoutes: [{ ...record!, handler: () => (seen.route++, record!.handler()) }],
    })
    return { seen, handler }
  }
  const twice = async (handler: ReturnType<typeof createAppHandler>) => {
    for (let i = 0; i < 2; i++) {
      expect((await handler.fetch(new Request("http://localhost/api/text"))).status).toBe(200)
      expect((await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))).status).toBe(
        200,
      )
    }
  }

  test("two requests import a server route once, and a load file once when kept and twice when not", async () => {
    const off = counted()
    await twice(off.handler)
    expect(off.seen).toEqual({ route: 1, loader: 2 })
    keepImports(true)
    const on = counted()
    await twice(on.handler)
    expect(on.seen).toEqual({ route: 1, loader: 1 })
  })

  test("a rejected import is tried again by the next request", async () => {
    keepImports(true)
    let calls = 0
    const [record] = rawRoutes([serverRoute("text", "/api/text", () => "ok")])
    const handler = createAppHandler({
      routes: [],
      adapter: stringAdapter,
      rootId: "r",
      writeLine: () => {},
      serverRoutes: [
        {
          ...record!,
          handler: () => (++calls === 1 ? Promise.reject(new Error("chunk failed")) : record!.handler()),
        },
      ],
    })
    expect((await handler.fetch(new Request("http://localhost/api/text"))).status).toBe(500)
    expect((await handler.fetch(new Request("http://localhost/api/text"))).status).toBe(200)
    expect((await handler.fetch(new Request("http://localhost/api/text"))).status).toBe(200)
    expect(calls).toBe(2)
  })
})

describe("page scripts in the document", () => {
  const Counter = markIsland(() => "", "islands/Counter")
  const copy = { type: "module", src: "/_hamur/copy.js", "data-hamur-script": "" } as const
  const TAG = '<script type="module" src="/_hamur/copy.js" data-hamur-script="" data-hamur-head></script>'
  const LINK = '<link rel="modulepreload" href="/_hamur/copy.js" data-hamur-script="" data-hamur-head>'
  const manifest: Manifest = {
    publicPath: "/_hamur/",
    entry: "/_hamur/e.js",
    css: [],
    routes: {},
    importMap: { "#hamur-chunk/entry": "/_hamur/e.js" },
    islands: {
      runtime: "/_hamur/islands.js",
      js: [],
      chunks: {
        "islands/Counter": { js: ["/_hamur/counter.js"], css: [] },
        "island-app": { js: ["/_hamur/island-app.js"], css: [] },
        swap: { js: ["/_hamur/swap.js"], css: [] },
      },
      appLibraries: [],
    },
  }
  const page = (name: string, meta?: PageModule["meta"], extra: Partial<LazyRoute> = {}): LazyRoute => ({
    name,
    path: `/${name}`,
    children: [],
    component: async () => ({ default: name, ...(meta ? { meta } : {}) }) as PageModule,
    ...extra,
  })
  const text = async (path: string, options: Partial<Parameters<typeof createAppHandler>[0]> = {}) => {
    const handler = createAppHandler({
      routes: [
        page("full"),
        page("spa", { ssr: false }),
        page("island", undefined, { islands: true }),
        page("empty", undefined, { islands: true }),
        page("bare", { scripts: false }),
        page("boom", undefined, {
          ...readsOf({ x: throwing(createError({ status: 500, message: "no" })) }),
        }),
      ],
      adapter: {
        renderComponent: async () => ({ html: "<p>own</p>" }),
        render: async (ctx: RenderContext) => {
          if (ctx.route.name === "island") renderIsland(ctx.app, ":r0:", Counter, { start: 1 })
          for (let i = 0; i < 10; i++) ctx.head.push({ script: [copy] })
          return { body: "<main>page</main>" }
        },
      },
      adapterName: "react",
      rootId: "r",
      errorPage: () => "<h1>error</h1>",
      manifest,
      writeLine: () => {},
      ...options,
    })
    return (await handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))).text()
  }
  const written = (html: string) => html.match(/<[a-z]+ [^>]*data-hamur-script[^>]*>(?:<\/script>)?/g) ?? []

  test("a script-free page and an island page hold one tag, whatever the number of components that name it", async () => {
    for (const path of ["/bare", "/island", "/empty"]) expect([path, written(await text(path))]).toEqual([path, [TAG]])
    expect((await text("/bare")).match(/<script\b/g)).toHaveLength(1)
    const island = await text("/island")
    expect(island).toContain("<main>page</main>")
    expect(island).toContain('src="/_hamur/islands.js"')
  })

  test("a page the client hydrates, its error page and its 404 page hold a modulepreload and no tag", async () => {
    for (const path of ["/full", "/boom", "/nope"]) expect([path, written(await text(path))]).toEqual([path, [LINK]])
  })

  test("the error page and the 404 page of an app without scripts hold the tag", async () => {
    for (const path of ["/boom", "/nope"])
      expect([path, written(await text(path, { scripts: false }))]).toEqual([path, [TAG]])
  })

  test("a resumed page, its error page and its 404 page hold the tag, as nothing hydrates", async () => {
    for (const path of ["/full", "/boom", "/nope"])
      expect([path, written(await text(path, { resumes: true }))]).toEqual([path, [TAG]])
  })

  test("an ssr: false page holds neither, as no component rendered", async () => {
    expect(written(await text("/spa"))).toEqual([])
  })

  test("the tag and the link carry the document's nonce", async () => {
    for (const path of ["/full", "/island", "/bare"]) {
      const html = await text(path, { server: { csp: resolveCsp({ mode: "nonce" }) } })
      expect(written(html)[0], path).toMatch(/ nonce="[^"]+"/)
    }
  })
})

describe("a resumable adapter's document", () => {
  const TRIGGER = "function t(n,e,b){}"
  const resumedManifest = {
    entry: "/_hamur/e.js",
    css: ["/_hamur/app.css"],
    routes: { index: { js: ["/_hamur/index.js"], css: [] } },
    importMap: { "#hamur-chunk/entry": "/_hamur/e.js", "#hamur-chunk/index": "/_hamur/index.js" },
  }
  const resumedHandler = (options: Partial<Parameters<typeof createAppHandler>[0]> = {}) =>
    createAppHandler({
      routes: [
        {
          ...route("index", "/"),
          component: async () => ({ default: "index", meta: { title: "Home", track: () => {} } }) as PageModule,
        },
      ],
      adapter: stringAdapter,
      rootId: "r",
      manifest: resumedManifest,
      resumes: true,
      startTrigger: TRIGGER,
      ...options,
    })
  const html = (path = "/?q=1") => new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })
  const payloadOf = (text: string) =>
    parse(text.match(/<script type="application\/json" id="__hamur_payload"[^>]*>(.*?)<\/script>/s)![1]!) as {
      route: unknown
    }
  const call = `(${TRIGGER})("__hamur_start","/_hamur/e.js","/",null,[{"url":"/_hamur/e.js"}])`

  test("has no entry script and no modulepreload, keeps the import map and the stylesheets, and carries the trigger after the payload; the payload's route is its meta without functions and its search", async () => {
    const text = await (await resumedHandler().fetch(html())).text()
    expect(text).not.toContain('<script type="module"')
    expect(text).not.toContain("modulepreload")
    expect(text).toContain('<script type="importmap">')
    expect(text).toContain('<link rel="stylesheet" href="/_hamur/app.css">')
    expect(text).toContain(`<script>${call}</script>`)
    expect(text.indexOf(`<script>${call}`)).toBeGreaterThan(text.indexOf('id="__hamur_payload"'))
    expect(text).not.toContain("__hamur_scroll")
    expect(payloadOf(text).route).toEqual({ meta: { title: "Home" }, params: {}, search: { q: "1" } })
  })

  test("the trigger carries the request's nonce, and a hash document lists its hash", async () => {
    const nonced = await (await resumedHandler({ server: { csp: resolveCsp({}) } }).fetch(html())).text()
    expect(nonced).toMatch(new RegExp(`<script nonce="[^"]+">${call.replace(/[()[\]{}.*+?^$|\\]/g, "\\$&")}</script>`))
    const hashed = await resumedHandler({ server: { csp: resolveCsp({ mode: "hash" }) } }).fetch(html())
    expect(hashed.headers.get("content-security-policy")).toContain(await cspHash(call))
    expect(await hashed.text()).toContain(`<script>${call}</script>`)
  })

  test("with build.sri the import map's integrity covers the entry the trigger imports", async () => {
    const text = await (
      await resumedHandler({
        manifest: { ...resumedManifest, integrity: { "/_hamur/e.js": "sha384-ZW50cnk=" } },
      }).fetch(html())
    ).text()
    expect(text).toContain('"integrity":{"/_hamur/e.js":"sha384-ZW50cnk="}')
  })

  describe("with a chunk graph", () => {
    const EARLY = "function earlyImport(n,g,p){}"
    const graphManifest = {
      ...resumedManifest,
      importMap: { ...resumedManifest.importMap, "#hamur-chunk/graph": "/_hamur/g.js" },
    }
    const early = `(${EARLY})("__hamur_import","/_hamur/g.js","#hamur-chunk/","__hamur_payload")`
    const graphPrefetch = (integrity?: string) =>
      JSON.stringify({ url: "/_hamur/g.js", as: "fetch", ...(integrity ? { integrity } : {}) })
    const graphHandler = (options: Partial<Parameters<typeof createAppHandler>[0]> = {}) =>
      resumedHandler({ manifest: graphManifest, earlyImport: EARLY, ...options })

    describe("the files the trigger preloads once the page is idle", () => {
      const preloadManifest = {
        ...graphManifest,
        publicPath: "/_hamur/",
        importMap: {
          ...graphManifest.importMap,
          "#hamur-chunk/a": "/_hamur/a.js",
          "#hamur-chunk/b": "/_hamur/b.js",
        },
      }
      const triggerArgs = async (options: Partial<Parameters<typeof createAppHandler>[0]> = {}) => {
        const text = await (
          await graphHandler({
            manifest: preloadManifest,
            entryImports: ["#hamur-chunk/b", "#hamur-chunk/a"],
            ...options,
          }).fetch(html())
        ).text()
        const start = text.indexOf(`<script>(${TRIGGER})(`)
        expect(start).toBeGreaterThan(-1)
        return text.slice(start + `<script>(${TRIGGER})(`.length, text.indexOf(")</script>", start))
      }

      test("are the entry, its static imports in order and the chunk graph's file as a fetch, each with its integrity under build.sri", async () => {
        expect(await triggerArgs()).toBe(
          `"__hamur_start","/_hamur/e.js","/",null,[{"url":"/_hamur/e.js"},{"url":"/_hamur/b.js"},{"url":"/_hamur/a.js"},${graphPrefetch()}]`,
        )
        expect(
          await triggerArgs({
            manifest: {
              ...preloadManifest,
              integrity: {
                "/_hamur/e.js": "sha384-ZQ==",
                "/_hamur/a.js": "sha384-YQ==",
                "/_hamur/g.js": "sha384-Zw==",
              },
            },
            crossOrigin: "anonymous",
          }),
        ).toBe(
          `"__hamur_start","/_hamur/e.js","/",null,[{"url":"/_hamur/e.js","integrity":"sha384-ZQ=="},{"url":"/_hamur/b.js"},{"url":"/_hamur/a.js","integrity":"sha384-YQ=="},${graphPrefetch("sha384-Zw==")}],"anonymous"`,
        )
      })

      test("move with a run-time app.cdnURL and carry the Vercel deployment pin", async () => {
        expect(await triggerArgs({ siteEnv: { HAMUR_APP_CDN_URL: "https://cdn.test/" } })).toBe(
          '"__hamur_start","https://cdn.test/_hamur/e.js","/",null,[{"url":"https://cdn.test/_hamur/e.js"},{"url":"https://cdn.test/_hamur/b.js"},{"url":"https://cdn.test/_hamur/a.js"},{"url":"https://cdn.test/_hamur/g.js","as":"fetch"}]',
        )
        expect(await triggerArgs({ manifest: { ...preloadManifest, deploymentId: "dpl_1" } })).toBe(
          '"__hamur_start","/_hamur/e.js?dpl=dpl_1","/",null,[{"url":"/_hamur/e.js?dpl=dpl_1"},{"url":"/_hamur/b.js?dpl=dpl_1"},{"url":"/_hamur/a.js?dpl=dpl_1"},{"url":"/_hamur/g.js?dpl=dpl_1","as":"fetch"}]',
        )
      })

      test("are none with app.link.prefetch false", async () => {
        expect(await triggerArgs({ link: { prefetch: false } })).toBe('"__hamur_start","/_hamur/e.js","/",null,[]')
      })

      test("hold the app modules chunk and the client plugins the entry imports when it starts, with their static imports", async () => {
        expect(
          await triggerArgs({
            manifest: {
              ...preloadManifest,
              app: { js: ["/_hamur/app.js"], css: [] },
              plugins: { js: ["/_hamur/plugin.js"], css: [] },
              chunks: {
                urls: ["/_hamur/a.js", "/_hamur/app.js", "/_hamur/plugin.js", "/_hamur/shared.js"],
                keys: ["a", "", "", ""],
                imports: [[], [3], [0], []],
              },
            },
          }),
        ).toBe(
          `"__hamur_start","/_hamur/e.js","/",null,[{"url":"/_hamur/e.js"},{"url":"/_hamur/b.js"},{"url":"/_hamur/a.js"},{"url":"/_hamur/shared.js"},{"url":"/_hamur/app.js"},{"url":"/_hamur/plugin.js"},${graphPrefetch()}]`,
        )
      })
    })

    describe("with render imports", () => {
      const ATTRIBUTE = /<script(?: nonce="[^"]+")? data-hamur-render="([^"]*)">/
      const keysOf = (text: string) => {
        const found = ATTRIBUTE.exec(text)
        return found ? (JSON.parse(found[1]!.replaceAll("&quot;", '"')) as string[]) : undefined
      }
      const preloading = (options: Partial<Parameters<typeof createAppHandler>[0]> = {}) =>
        graphHandler({ renderPreload: true, ...options })

      test("the trigger's tag lists the chain, the app root and the layout, and its call passes the graph's URL last", async () => {
        const text = await (
          await preloading({
            routes: [
              {
                ...route("docs", "/docs"),
                component: async () => ({ default: "docs", meta: { layout: "guide" } }) as PageModule,
              },
            ],
            layouts: { guide: async () => ({ default: "guide" }) },
          }).fetch(html("/docs"))
        ).text()
        expect(keysOf(text)).toEqual(["docs", "app:root", "layout:guide"])
        expect(text).toContain(`[{"url":"/_hamur/e.js"},${graphPrefetch()}],null,"/_hamur/g.js")</script>`)
      })

      test("two pages' trigger scripts have one text and one hash", async () => {
        const handler = preloading({
          server: { csp: resolveCsp({ mode: "hash" }) },
          routes: [
            { ...route("index", "/"), component: async () => ({ default: "index" }) as PageModule },
            { ...route("about", "/about"), component: async () => ({ default: "about" }) as PageModule },
          ],
        })
        const [one, two] = await Promise.all([handler.fetch(html("/")), handler.fetch(html("/about"))])
        const script = (text: string) => /data-hamur-render="[^"]*">([^<]*)<\/script>/.exec(text)![1]!
        const [first, second] = [await one.text(), await two.text()]
        expect(keysOf(first)).toEqual(["index", "app:root"])
        expect(keysOf(second)).toEqual(["about", "app:root"])
        expect(script(first)).toBe(script(second))
        const hash = await cspHash(script(first))
        expect(one.headers.get("content-security-policy")).toContain(hash)
        expect(two.headers.get("content-security-policy")).toContain(hash)
      })

      test("is absent without render imports, with app.link.prefetch false and for an error document", async () => {
        expect(keysOf(await (await graphHandler().fetch(html())).text())).toBeUndefined()
        const off = await (await preloading({ link: { prefetch: false } }).fetch(html())).text()
        expect(off).toContain("__hamur_start")
        expect(keysOf(off)).toBeUndefined()
        const failing = await preloading({
          routes: [
            {
              ...route("index", "/"),
              component: async () => {
                throw createError({ status: 500, message: "down" })
              },
            },
          ],
          errorPage: () => "<h1>error</h1>",
        }).fetch(html())
        expect(failing.status).toBe(500)
        expect(keysOf(await failing.text())).toBeUndefined()
      })
    })

    test("the core's early chunk importer follows the import map, before the payload, with the request's nonce or listed by its hash", async () => {
      const text = await (await graphHandler().fetch(html())).text()
      const map = text.indexOf('<script type="importmap">')
      const tag = `<script>${early}</script>`
      expect(map).toBeGreaterThan(-1)
      expect(text.indexOf(tag)).toBe(text.indexOf("</script>", map) + "</script>".length)
      expect(text.indexOf(tag)).toBeLessThan(text.indexOf('id="__hamur_payload"'))
      const nonced = await (await graphHandler({ server: { csp: resolveCsp({}) } }).fetch(html())).text()
      const nonce = /<script type="importmap" nonce="([^"]+)">/.exec(nonced)![1]!
      expect(nonced).toContain(`<script nonce="${nonce}">${early}</script>`)
      const hashed = await graphHandler({ server: { csp: resolveCsp({ mode: "hash" }) } }).fetch(html())
      expect(hashed.headers.get("content-security-policy")).toContain(await cspHash(early))
      expect(await hashed.text()).toContain(tag)
    })

    test("a page that runs no script carries no early importer, and a build without one or without a graph writes none", async () => {
      const bare = await (
        await graphHandler({
          routes: [
            {
              ...route("index", "/"),
              component: async () => ({ default: "index", meta: { scripts: false } }) as PageModule,
            },
          ],
        }).fetch(html())
      ).text()
      expect(bare).not.toContain("earlyImport")
      expect(await (await graphHandler({ earlyImport: undefined }).fetch(html())).text()).not.toContain("earlyImport")
      expect(await (await resumedHandler({ earlyImport: EARLY }).fetch(html())).text()).not.toContain("earlyImport")
    })

    test("a document that loads the entry preloads the entry and its route's chunks, never the graph; one the trigger starts preloads none", async () => {
      const scripted = await (
        await graphHandler({
          startTrigger: undefined,
          manifest: {
            ...graphManifest,
            integrity: { "/_hamur/e.js": "sha384-ZW50cnk=", "/_hamur/g.js": "sha384-Zw==" },
          },
        }).fetch(html())
      ).text()
      const links = [...scripted.matchAll(/<link rel="modulepreload"[^>]*>/g)].map(([tag]) => tag)
      expect(links).toEqual([
        '<link rel="modulepreload" href="/_hamur/e.js" integrity="sha384-ZW50cnk=" fetchpriority="low">',
        '<link rel="modulepreload" href="/_hamur/index.js" fetchpriority="low">',
      ])
      expect(scripted).not.toContain('href="/_hamur/g.js"')
      const triggered = await (await graphHandler().fetch(html())).text()
      expect(triggered).not.toContain("modulepreload")
    })
  })

  test("a page the server did not render keeps the entry script and writes the route's name", async () => {
    const text = await (await resumedHandler({ ssr: false }).fetch(html())).text()
    expect(text).toContain('<script type="module" src="/_hamur/e.js" fetchpriority="low"></script>')
    expect(text).not.toContain("__hamur_start")
    expect(payloadOf(text).route).toBe("index")
  })

  test("without the trigger the entry script is back and the payload still carries the route; a non-resumable adapter writes the route's name", async () => {
    const scripted = await (await resumedHandler({ startTrigger: undefined }).fetch(html())).text()
    expect(scripted).toContain('<script type="module" src="/_hamur/e.js" fetchpriority="low"></script>')
    expect(scripted).toContain('<link rel="modulepreload" href="/_hamur/e.js" fetchpriority="low">')
    expect(payloadOf(scripted).route).toEqual({ meta: { title: "Home" }, params: {}, search: { q: "1" } })
    const plain = await (await resumedHandler({ resumes: false, startTrigger: undefined }).fetch(html())).text()
    expect(payloadOf(plain).route).toBe("index")
  })

  test("a meta key holding a function at any depth is left out of the payload's route; the page renders", async () => {
    const response = await resumedHandler({
      routes: [
        {
          ...route("index", "/"),
          component: async () =>
            ({
              default: "index",
              meta: { title: "Home", middleware: [() => {}], extra: { hook: () => {} }, tags: ["a"] },
            }) as unknown as PageModule,
        },
      ],
    }).fetch(html())
    expect(response.status).toBe(200)
    expect(payloadOf(await response.text()).route).toEqual({
      meta: { title: "Home", tags: ["a"] },
      params: {},
      search: { q: "1" },
    })
  })

  test("the payload's route carries the params the page's schemas validated", async () => {
    const id = { "~standard": { version: 1, vendor: "test", validate: (value: unknown) => ({ value: Number(value) }) } }
    const text = await (
      await resumedHandler({
        routes: [
          {
            ...route("user", "/u/:id"),
            component: async () => ({ default: "user", meta: { params: { id } } }) as unknown as PageModule,
          },
        ],
      }).fetch(html("/u/12"))
    ).text()
    expect(payloadOf(text).route).toEqual({ meta: {}, params: { id: 12 }, search: {} })
  })

  test("a meta value an app payload reducer writes stays in the payload's route", async () => {
    class Money {
      constructor(readonly cents: number) {}
    }
    const text = await (
      await resumedHandler({
        routes: [
          {
            ...route("index", "/"),
            component: async () => ({ default: "index", meta: { price: new Money(5) } }) as unknown as PageModule,
          },
        ],
        plugins: [
          {
            name: "money",
            load: async () => ({
              default: (app: AppContext) =>
                definePayloadReducer(app, "Money", (value) => value instanceof Money && { c: value.cents }),
            }),
          },
        ],
      }).fetch(html())
    ).text()
    expect(text).toContain('"price":["$P","Money",{"c":5}]')
  })

  test("a streamed page whose async data redirected after the stream began keeps the entry script, so the client follows the redirect on load", async () => {
    const response = await resumedHandler({
      adapter: {
        render: async (ctx: RenderContext) => {
          ctx.app.asyncData.fetch("k", async () => {
            await delay(20, undefined)
            throw redirect("/login")
          })
          return { body: streamOf(["<p>x</p>"]) }
        },
      },
    }).fetch(html())
    const text = await response.text()
    expect(response.status).toBe(200)
    expect(text).toContain('<script type="module" src="/_hamur/e.js" fetchpriority="low"></script>')
    expect(text).not.toContain("__hamur_start")
  })

  test("a data-only page keeps the entry script, so its page mounts on load", async () => {
    const text = await (
      await resumedHandler({
        routes: [
          {
            ...route("index", "/"),
            component: async () => ({ default: "index", meta: { ssr: "data-only" } }) as PageModule,
          },
        ],
      }).fetch(html())
    ).text()
    expect(text).toContain('<script type="module" src="/_hamur/e.js" fetchpriority="low"></script>')
    expect(text).not.toContain("__hamur_start")
  })
})

describe("preloads walked from manifest.chunks", () => {
  /** A record's list as the manifest held it before `chunks`: each file's static closure, dependencies first and the file last, without the entry. */
  const listedOf = (manifest: Manifest, js: string[]) => {
    const { urls, imports } = manifest.chunks!
    const order: string[] = []
    for (const url of js) {
      const seen = new Set<number>()
      const visit = (at: number) => {
        if (seen.has(at)) return
        seen.add(at)
        for (const to of imports[at]!) visit(to)
        order.push(urls[at]!)
      }
      const at = urls.indexOf(url)
      if (at === -1) order.push(url)
      else visit(at)
    }
    return order
  }

  test("every route of basic-react preloads, in its document and its early hints, the entry and the closure of its start's roots, never the chunk graph, and its payload's chunk table names each root the import map does not", async () => {
    const fixture = await buildFixture("basic-react", { config: { server: { earlyHints: true } } })
    try {
      const manifest = (await Bun.file(join(fixture.root, ".output/server/manifest.json")).json()) as Manifest
      const graph = manifest.importMap!["#hamur-chunk/graph"]!
      expect(graph).toMatch(/^\/_hamur\/[0-9a-f]{16}\.json$/)
      expect(manifest.chunks!.urls.length).toBeGreaterThan(Object.keys(manifest.routes).length)
      for (const [name, record] of Object.entries(manifest.routes)) expect(record.js, name).toHaveLength(1)
      for (const [name, path] of [
        ["index", "/"],
        ["about", "/about"],
      ] as const) {
        const roots = [...manifest.app!.js, ...(manifest.root?.js ?? []), ...manifest.routes[name]!.js]
        const listed = [
          ...listedOf(manifest, manifest.app!.js),
          ...listedOf(manifest, manifest.root?.js ?? []),
          ...listedOf(manifest, manifest.routes[name]!.js),
        ]
        const expected = [...new Set([manifest.entry, ...listed])]
        expect(expected).toEqual([manifest.entry, ...chunkClosure(manifest, roots)])
        expect(expected.length).toBeGreaterThan(2)
        const response = await fixture.fetch(path, { headers: { accept: "text/html" } })
        const hints = (response.headers.get("link") ?? "")
          .split(", ")
          .filter((link) => link.includes("rel=modulepreload"))
          .map((link) => link.slice(1, link.indexOf(">")))
        const html = await response.text()
        const preloads = preloadsOf(html)
        expect(preloads).toEqual(expected)
        expect(preloads).toHaveLength(expected.length)
        expect(hints).toEqual(expected)
        expect(html).not.toContain(`href="${graph}"`)
        expect(response.headers.get("link") ?? "").not.toContain(graph)

        const { chunks } = parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as {
          chunks?: Record<string, string>
        }
        const keyOf = (url: string) => manifest.chunks!.keys[manifest.chunks!.urls.indexOf(url)]
        const wanted = Object.fromEntries(
          roots.flatMap((url) => {
            const key = keyOf(url)
            return key && !(`#hamur-chunk/${key}` in manifest.importMap!) ? [[`#hamur-chunk/${key}`, url]] : []
          }),
        )
        expect(Object.keys(wanted)).toContain(`#hamur-chunk/${keyOf(manifest.routes[name]!.js[0]!)}`)
        expect(chunks).toEqual(wanted)
      }
    } finally {
      await fixture.close()
    }
  }, 180_000)

  test("a URL a build:manifest hook added to two records is preloaded once, with no imports", async () => {
    const handler = createAppHandler({
      routes: [route("index", "/")],
      adapter: { render: async () => ({ body: "page" }) } as never,
      rootId: "r",
      manifest: {
        entry: "/_hamur/e.js",
        css: [],
        app: { js: ["/_hamur/app.js", "/extra.js"], css: [] },
        routes: { index: { js: ["/extra.js", "/_hamur/index.js"], css: [] } },
        chunks: {
          urls: ["/_hamur/app.js", "/_hamur/index.js", "/_hamur/shared.js"],
          keys: ["", "", ""],
          imports: [[2], [2], []],
        },
      },
    })
    const html = await (
      await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
    ).text()
    expect(preloadsOf(html)).toEqual([
      "/_hamur/e.js",
      "/_hamur/shared.js",
      "/_hamur/app.js",
      "/extra.js",
      "/_hamur/index.js",
    ])
  })

  test("a handler given the build's buildId never hashes the manifest, and the payload carries that id", async () => {
    const hashed = spyOn(buildIds, "buildIdOf")
    try {
      const handler = createAppHandler({
        routes: [route("index", "/")],
        adapter: { render: async () => ({ body: "page" }) } as never,
        rootId: "r",
        manifest: { entry: "/_hamur/e.js", css: [], routes: { index: { js: [], css: [] } } },
        buildId: "0123456789abcdef",
      })
      const html = await (
        await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
      ).text()
      expect(html).toMatch(/buildId\W+0123456789abcdef/)
      expect(hashed).not.toHaveBeenCalled()
    } finally {
      hashed.mockRestore()
    }
  })

  test("a production build's payload, version file and payload list carry the id of the manifest the build wrote", async () => {
    const fixture = await buildFixture("basic-react")
    try {
      const manifest = await Bun.file(join(fixture.root, ".output/server/manifest.json")).json()
      const id = await buildIds.buildIdOf(manifest)
      const html = await (await fixture.fetch("/", { headers: { accept: "text/html" } })).text()
      expect(html.match(/buildId\W+([0-9a-f]{16})/)?.[1]).toBe(id)
      expect((await Bun.file(join(fixture.root, ".output/public/_version.json")).json()).buildId).toBe(id)
      expect((await Bun.file(join(fixture.root, ".output/public/_payloads.json")).json()).buildId).toBe(id)
      expect(await Bun.file(join(fixture.root, ".output/server/index.mjs")).text()).toContain(`"${id}"`)
    } finally {
      await fixture.close()
    }
  }, 180_000)
})

test("a file-only page whose file this server cannot read answers the error page with 500 and logs the missing file each time", async () => {
  const lines: string[] = []
  const handler = createAppHandler({
    routes: [
      {
        name: "about",
        path: "/about",
        children: [],
        component: () => import("../shared/file-only.ts") as Promise<PageModule>,
      },
    ],
    adapter: stringAdapter,
    rootId: "r",
    errorPage: "E",
    files: { read: async () => undefined },
    writeLine: (_level, line) => void lines.push(line),
  })
  const html = { headers: { accept: "text/html" } }
  for (const path of ["/about", "/about?x=1", "/about"]) {
    const answer = await handler.fetch(new Request(`http://localhost${path}`, html))
    expect([path, answer.status]).toEqual([path, 500])
    expect(await answer.text()).toContain("<p>page</p>")
  }
  const logged = lines.filter((line) => line.includes("HAMUR_E2122"))
  expect(logged).toHaveLength(3)
  expect(logged[0]).toContain(
    diagnostic(
      "HAMUR_E2122",
      "/about is a prerendered page whose file this server could not read; its code is not in this server bundle. Deploy .output/public with .output/server",
    ),
  )
})

const fileOnlyPage = () => import("../shared/file-only.ts") as Promise<PageModule>
const writtenFiles = (written: Record<string, string>) => ({
  read: async (path: string) => {
    const text = written[path]
    return text === undefined ? undefined : { size: text.length, mtimeMs: 0, open: () => text }
  },
})

test("at a layout's address that its optional child answers, the page comes before a GET handler of that address for a browser only", async () => {
  const page = (name: string, path: string, children: LazyRoute[] = []): LazyRoute => ({
    name,
    path,
    children,
    component: async () => ({ default: name }),
  })
  const handler = createAppHandler({
    routes: [
      page("shop", "/shop", [page("shop-view", "/shop/:view?")]),
      page("docs", "/docs", [page("docs-path", "/docs/**:path?")]),
    ],
    serverRoutes: rawRoutes([
      { name: "list", path: "/shop", method: "GET", handler: async () => ({ default: () => ({ ok: true }) }) },
    ]),
    adapter: stringAdapter,
    rootId: "r",
  })
  const get = (path: string, accept: string) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept } }))
  expect(await (await get("/shop", "text/html")).text()).toContain("<p>page</p>")
  expect(await (await get("/shop", "application/json")).json()).toEqual({ ok: true })
  expect((await get("/docs", "application/json")).status).toBe(200)
  expect((await get("/docs/a", "application/json")).status).toBe(404)
})

test("a file-only page with dynamicParams = false answers a param its entries did not list with 404, not with a missing file", async () => {
  const lines: string[] = []
  const handler = createAppHandler({
    routes: [{ name: "post-slug", path: "/post/:slug", children: [], component: fileOnlyPage }],
    adapter: stringAdapter,
    rootId: "r",
    errorPage: "E",
    files: writtenFiles({ "post/a/index.html": "<p>a</p>" }),
    fixedParams: { "post-slug": { names: ["slug"], sets: [["a"]] } },
    writeLine: (_level, line) => void lines.push(line),
  })
  const html = { headers: { accept: "text/html" } }
  const listed = await handler.fetch(new Request("http://localhost/post/a", html))
  expect([listed.status, await listed.text()]).toEqual([200, "<p>a</p>"])
  expect((await handler.fetch(new Request("http://localhost/post/b", html))).status).toBe(404)
  expect(lines.filter((line) => line.includes("HAMUR_E2122"))).toEqual([])
})

test("an unlisted param of a file-only page under a not-found component answers the 404 an untrimmed page answers: the layout, the page above with its reads and headers, and the component", async () => {
  const adapter = {
    render: async (ctx: {
      tree: {
        components: Array<{ id: string; component: unknown; props?: { error?: { status: number; message: string } } }>
      }
    }) => ({
      body: ctx.tree.components
        .map(
          (entry) =>
            `[${entry.id} ${String(entry.component)}${entry.props?.error ? ` ${entry.props.error.status} ${entry.props.error.message}` : ""}]`,
        )
        .join(""),
    }),
  }
  const guide = readsOf({
    nav: async (_input, { event }) => {
      setHeader(event, "x-guide", "1")
      return "guide-nav"
    },
  })
  const handlerOf = (trimmed: boolean) => {
    const slug: LazyRoute = trimmed
      ? {
          name: "guide-slug",
          path: "/guide/:slug",
          children: [],
          component: fileOnlyPage,
          fileOnly: true,
        }
      : {
          name: "guide-slug",
          path: "/guide/:slug",
          children: [],
          component: async () => ({ default: "Slug" }),
          ...readsOf({ post: () => 1 }),
        }
    return createAppHandler({
      routes: [
        {
          name: "guide",
          path: "/guide",
          children: [{ ...slug, notFound: async () => ({ default: "GuideNotFound" }) }],
          component: async () => ({ default: "Guide" }),
          ...guide,
        },
      ],
      layouts: { default: async () => ({ default: "Layout" }) },
      adapter,
      rootId: "r",
      errorPage: "E",
      files: writtenFiles({ "guide/a/index.html": "<p>guide a</p>" }),
      fixedParams: { "guide-slug": { names: ["slug"], sets: [["a"]] } },
    })
  }
  const html = { headers: { accept: "text/html" } }
  setSystemTime(new Date("2026-01-01T00:00:00Z"))
  const answers = await Promise.all(
    [false, true].map(async (trimmed) => {
      const answer = await quietly(() => handlerOf(trimmed).fetch(new Request("http://localhost/guide/zzz", html)))
      return { status: answer.status, headers: [...answer.headers], body: await answer.text() }
    }),
  ).finally(() => setSystemTime())
  expect(answers[0]!.status).toBe(404)
  expect(answers[0]!.body).toContain(
    "[layout:default Layout][guide Guide][guide-slug:not-found GuideNotFound 404 Page Not Found: /guide/zzz]",
  )
  expect(answers[0]!.body).toContain('"reads":{"guide":{"nav":"guide-nav"}}')
  expect(new Headers(answers[0]!.headers).get("x-guide")).toBe("1")
  expect(answers[1]).toEqual(answers[0]!)
  const listed = await handlerOf(true).fetch(new Request("http://localhost/guide/a", html))
  expect([listed.status, await listed.text()]).toEqual([200, "<p>guide a</p>"])
})

test("under caseSensitive false a file-only page reached in another case answers the file of its lower-case path", async () => {
  try {
    const handler = createAppHandler({
      routes: [{ name: "about", path: "/about", children: [], component: fileOnlyPage }],
      adapter: stringAdapter,
      rootId: "r",
      errorPage: "E",
      baseURL: "/app/",
      caseSensitive: false,
      routeRules: { "/old": { rewrite: "/About" } },
      files: writtenFiles({ "about/index.html": "<p>about</p>" }),
    })
    const answer = await handler.fetch(new Request("http://localhost/app/old", { headers: { accept: "text/html" } }))
    expect([answer.status, answer.headers.get("location"), await answer.text()]).toEqual([200, null, "<p>about</p>"])
  } finally {
    setRouteMatching()
  }
})

describe("the chunk table of an island page's payload", () => {
  const Counter = markIsland(() => "", "islands/Counter")
  const Shown = markIsland(() => "", "islands/vue/Shown", "vue", {
    renderComponent: async () => ({ html: "<p>vue</p>" }),
  })
  const Clock = markIsland(() => "", "islands/html/Clock", "html", {
    renderComponent: async () => ({ html: "<p>html</p>" }),
  })
  const tableManifest: Manifest = {
    publicPath: "/_hamur/",
    entry: "/_hamur/e.js",
    css: [],
    routes: Object.fromEntries(
      ["post", "waiting", "empty", "bare", "full", "html"].map((name) => [name, { js: [], css: [] }]),
    ),
    importMap: { "#hamur-chunk/entry": "/_hamur/e.js", "#hamur-chunk/graph": "/_hamur/g.js" },
    foreignIslands: ["full"],
    islands: {
      runtime: "/_hamur/islands.js",
      js: [],
      chunks: {
        "islands/Counter": { js: ["/_hamur/counter.js"], css: [] },
        "islands/vue/Shown": { js: ["/_hamur/shown.js"], css: [] },
        "islands/Unused": { js: ["/_hamur/unused.js"], css: [] },
        "island-libraries/vue": { js: ["/_hamur/vue.js"], css: [] },
        "island-libraries/svelte": { js: ["/_hamur/svelte.js"], css: [] },
        "islands/html/Clock": { js: ["/_hamur/clock.js"], css: [] },
        "island-libraries/html": { js: ["/_hamur/html.js"], css: [] },
        "island-directives/visible": { js: ["/_hamur/visible.js"], css: [] },
        "island-directives/idle": { js: ["/_hamur/idle.js"], css: [] },
        "islands-runtime": { js: ["/_hamur/islands-runtime.js"], css: [] },
        "islands-start": { js: ["/_hamur/islands-start.js"], css: [] },
        "island-app": { js: ["/_hamur/island-app.js"], css: [] },
        swap: { js: ["/_hamur/swap.js"], css: [] },
      },
      appLibraries: ["react", "vue", "svelte"],
    },
  }
  const tableHandler = (options: Partial<Parameters<typeof createAppHandler>[0]> = {}) =>
    createAppHandler({
      routes: [
        { ...route("post", "/post"), islands: true },
        { ...route("waiting", "/waiting"), islands: true },
        { ...route("empty", "/empty"), islands: true },
        {
          ...route("bare", "/bare"),
          islands: true,
          component: async () => ({ default: "bare", meta: { scripts: false } }) as PageModule,
        },
        route("full", "/full"),
        { ...route("html", "/html"), islands: true },
      ],
      adapter: {
        renderComponent: async () => ({ html: "<p>own</p>" }),
        render: async (ctx: RenderContext) => {
          if (ctx.route.name === "post" || ctx.route.name === "bare") {
            renderIsland(ctx.app, ":r0:", Counter, { start: 1 })
            renderIsland(ctx.app, ":r1:", Shown, { start: 2 }, "visible")
          }
          if (ctx.route.name === "waiting") renderIsland(ctx.app, ":r0:", Shown, { start: 2 }, "visible")
          if (ctx.route.name === "full") renderIsland(ctx.app, ":r0:", Shown, { start: 3 })
          if (ctx.route.name === "html") renderIsland(ctx.app, ":r0:", Clock, { start: 4 })
          return { body: `<main>${ctx.route.name}</main>` }
        },
      },
      adapterName: "react",
      rootId: "r",
      manifest: tableManifest,
      ...options,
    })
  const page = async (path: string, options: Partial<Parameters<typeof createAppHandler>[0]> = {}) =>
    (
      await tableHandler(options).fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
    ).text()
  const payloadOf = (text: string) => {
    const found = text.match(/<script type="application\/json" id="__hamur_payload"[^>]*>(.*?)<\/script>/s)
    return found ? (parse(found[1]!) as { islands?: boolean; chunks?: Record<string, string> }) : undefined
  }
  const preloads = (text: string) =>
    [...text.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(([, href]) => href!)
  const table = (base: string, query = "") => ({
    "#hamur-chunk/islands/Counter": `${base}counter.js${query}`,
    "#hamur-chunk/islands/vue/Shown": `${base}shown.js${query}`,
    "#hamur-chunk/island-libraries/vue": `${base}vue.js${query}`,
    "#hamur-chunk/island-directives/visible": `${base}visible.js${query}`,
    "#hamur-chunk/island-app": `${base}island-app.js${query}`,
    "#hamur-chunk/swap": `${base}swap.js${query}`,
  })

  test("the speculation rules leave out the links a swap takes on a page that rendered an island only", async () => {
    const options = {
      speculationRules: { prefetch: "moderate" },
      paths: { server: [], public: [], proxy: [], redirect: [] },
    } as const
    const rules = async (path: string) =>
      /<script type="speculationrules"[^>]*>([^<]*)<\/script>/.exec(
        await page(path, options as unknown as Partial<Parameters<typeof createAppHandler>[0]>),
      )![1]!
    expect(await rules("/post")).toContain("data-hamur-swap")
    for (const path of ["/empty", "/bare", "/full"]) expect(await rules(path)).not.toContain("data-hamur-swap")
    expect(await rules("/post")).not.toContain("data-hamur-reload")
  })

  test("holds the rendered islands, their library entries, their directives, the islands' app and swap only, and the document preloads no chunk graph", async () => {
    const text = await page("/post")
    const payload = payloadOf(text)!
    expect(payload.islands).toBe(true)
    expect(payload.chunks).toEqual(table("/_hamur/"))
    expect(preloads(text)).toContain("/_hamur/counter.js")
    expect(preloads(text)).not.toContain("/_hamur/g.js")
  })

  test("the islands' app is preloaded beside an island that starts at load, and not on a page whose islands all wait for a directive", async () => {
    expect(preloads(await page("/post"))).toContain("/_hamur/island-app.js")
    const waiting = await page("/waiting")
    expect(payloadOf(waiting)!.chunks!["#hamur-chunk/island-app"]).toBe("/_hamur/island-app.js")
    expect(preloads(waiting)).toContain("/_hamur/visible.js")
    expect(preloads(waiting)).not.toContain("/_hamur/island-app.js")
  })

  test("an island page whose load islands are all of a library that does not read the islands' app preloads no island-app, and its table still names it", async () => {
    const html = await page("/html")
    expect(preloads(html)).toContain("/_hamur/clock.js")
    expect(preloads(html)).toContain("/_hamur/html.js")
    expect(preloads(html)).not.toContain("/_hamur/island-app.js")
    expect(payloadOf(html)!.chunks!["#hamur-chunk/island-app"]).toBe("/_hamur/island-app.js")
    const react = await page("/post")
    expect(preloads(react)).toContain("/_hamur/island-app.js")
    expect(payloadOf(react)!.chunks!["#hamur-chunk/island-app"]).toBe("/_hamur/island-app.js")
  })

  test("lists the page's island plugins, carries authz and their payload keys only, preloads their chunks and tells app:rendered", async () => {
    const plugins = [
      { file: "i18n.ts", payload: ["i18n", "i18nCatalog"], js: ["/_hamur/i18n.js"], keys: ["islands/Counter"] },
      { file: "rows.ts", payload: ["serverOnly"], js: ["/_hamur/rows.js"], keys: ["islands/Other"] },
    ]
    const told: Array<readonly string[] | undefined> = []
    const pageWith = async (table?: typeof plugins) => {
      const handler = tableHandler({
        manifest: { ...tableManifest, islands: { ...tableManifest.islands!, ...(table ? { plugins: table } : {}) } },
        adapter: {
          renderComponent: async () => ({ html: "<p>own</p>" }),
          render: async (ctx: RenderContext) => {
            ctx.app.hooks.hook("app:rendered", ({ islandPlugins }) => void told.push(islandPlugins))
            Object.assign(ctx.app.modulePayload, { i18n: { locale: "fr" }, serverOnly: { rows: [1, 2] } })
            renderIsland(ctx.app, ":r0:", Counter, { start: 1 })
            return { body: "<main>post</main>" }
          },
        },
      })
      const text = await (
        await handler.fetch(new Request("http://localhost/post", { headers: { accept: "text/html" } }))
      ).text()
      return { text, payload: payloadOf(text) as { modules?: Record<string, unknown>; plugins?: string[] } }
    }
    const listed = await pageWith(plugins)
    expect(listed.payload.plugins).toEqual(["i18n.ts"])
    expect(listed.payload.modules).toEqual({ i18n: { locale: "fr" } })
    expect(preloads(listed.text)).toContain("/_hamur/i18n.js")
    expect(preloads(listed.text)).not.toContain("/_hamur/rows.js")
    const none = await pageWith()
    expect(none.payload.plugins).toBeUndefined()
    expect(none.payload.modules).toBeUndefined()
    expect(told).toEqual([["i18n.ts"], []])
  })

  test("the CSS of the rendered islands is linked after the global CSS and before the app root's and the page's, each file once", async () => {
    const css = (name: string) => `/_hamur/${name}.css`
    const manifest: Manifest = {
      ...tableManifest,
      css: [css("global")],
      root: { js: [], css: [css("root")] },
      routes: {
        ...tableManifest.routes,
        post: { js: [], css: [css("card"), css("post")] },
        full: { js: [], css: [css("full")] },
      },
      islands: {
        ...tableManifest.islands!,
        chunks: {
          ...tableManifest.islands!.chunks,
          "islands/Counter": { js: ["/_hamur/counter.js"], css: [css("card"), css("counter")] },
          "islands/vue/Shown": { js: ["/_hamur/shown.js"], css: [css("shown")] },
          "islands/Unused": { js: ["/_hamur/unused.js"], css: [css("unused")] },
        },
      },
    }
    const linked = async (path: string) =>
      [...(await page(path, { manifest })).matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(([, href]) => href!)
    expect(await linked("/post")).toEqual(["global", "counter", "shown", "root", "card", "post"].map(css))
    expect(await linked("/empty")).toEqual(["global", "root"].map(css))
    expect(await linked("/full")).toEqual(["global", "shown", "root", "full"].map(css))
    expect(await linked("/post")).toEqual(["global", "counter", "shown", "root", "card", "post"].map(css))
  })

  test("its URLs follow HAMUR_APP_CDN_URL and the ?dpl= pin as the modulepreload links do", async () => {
    const moved = await page("/post", { siteEnv: { HAMUR_APP_CDN_URL: "https://cdn.test/" } })
    expect(payloadOf(moved)!.chunks).toEqual(table("https://cdn.test/_hamur/"))
    expect(preloads(moved)).toContain("https://cdn.test/_hamur/counter.js")
    const pinned = await page("/post", { manifest: { ...tableManifest, deploymentId: "dpl_1" } })
    expect(payloadOf(pinned)!.chunks).toEqual(table("/_hamur/", "?dpl=dpl_1"))
    expect(preloads(pinned)).toContain("/_hamur/counter.js?dpl=dpl_1")
  })

  test("a prerender request of a fully hydrated page collects the keys of its foreign islands that start at once; an island page collects none", async () => {
    const collected = async (path: string, options: Partial<Parameters<typeof createAppHandler>[0]> = {}) => {
      const request = markPrerender(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
      const keys = collectIslandKeys(request)
      const text = await (await tableHandler(options).fetch(request)).text()
      return { keys: [...keys].sort(), text }
    }
    const full = await collected("/full")
    expect(full.keys).toEqual(["island-libraries/vue", "islands/vue/Shown"])
    expect(full.text).not.toContain("islandKeys")
    const waiting = await collected("/full", {
      adapter: {
        renderComponent: async () => ({ html: "<p>own</p>" }),
        render: async (ctx: RenderContext) => {
          renderIsland(ctx.app, ":r0:", Shown, { start: 3 }, "visible")
          return { body: "<main>full</main>" }
        },
      },
    })
    expect(waiting.keys).toEqual(["island-directives/visible"])
    for (const path of ["/post", "/bare", "/empty"]) expect((await collected(path)).keys, path).toEqual([])
  })

  test('a URL no page matches renders the root not-found component as an island page when notFoundHydrate is "islands"', async () => {
    const answer = async (
      meta: PageModule["meta"],
      island: boolean,
      accept: string,
      options: Partial<Parameters<typeof createAppHandler>[0]> = {},
    ) => {
      const response = await tableHandler({
        ...options,
        notFound: async () => ({ default: "lost", ...(meta ? { meta } : {}) }) as PageModule,
        adapter: {
          renderComponent: async () => ({ html: "<p>own</p>" }),
          render: async (ctx: RenderContext) => {
            if (island) renderIsland(ctx.app, ":r0:", Counter, { start: 1 })
            return { body: "<main>lost</main>" }
          },
        },
      }).fetch(new Request("http://localhost/nope", { headers: { accept } }))
      return { status: response.status, text: await response.text() }
    }
    const islands = { notFoundHydrate: "islands" } as const
    for (const accept of ["*/*", "text/html"]) {
      const lost = await answer(undefined, true, accept, islands)
      expect([accept, lost.status]).toEqual([accept, 404])
      expect(lost.text).toContain("<main>lost</main>")
      expect(payloadOf(lost.text)!.islands).toBe(true)
      expect(payloadOf(lost.text)!.chunks?.["#hamur-chunk/islands/Counter"]).toBe("/_hamur/counter.js")
      expect(lost.text).toContain('<script type="module" src="/_hamur/islands.js"')
      expect(lost.text).not.toContain('src="/_hamur/e.js"')
      expect(preloads(lost.text)).not.toContain("/_hamur/e.js")
    }
    const plain = await answer(undefined, false, "*/*", islands)
    expect(plain.text).toContain("<main>lost</main>")
    expect(plain.text).not.toContain("__hamur_payload")
    expect(plain.text).not.toContain('src="/_hamur/e.js"')
    const bare = await answer({ scripts: false }, false, "*/*")
    expect(bare.text).not.toContain("__hamur_payload")
    expect(bare.text).not.toContain('src="/_hamur/e.js"')
    const spaRule = await answer(undefined, true, "*/*", { ...islands, routeRules: { "/**": { ssr: false } } })
    expect(spaRule.text).toContain("<main>lost</main>")
    const full = await answer(undefined, false, "*/*", { notFoundHydrate: "full" })
    expect(payloadOf(full.text)!.islands).toBeUndefined()
    expect(full.text).toContain('src="/_hamur/e.js"')
    const marked = await tableHandler({
      notFoundHydrate: "islands",
      notFound: async () => ({ default: "lost" }) as PageModule,
      adapter: {
        renderComponent: async () => ({ html: "<p>own</p>" }),
        render: async (ctx: RenderContext) => {
          renderIsland(ctx.app, ":r0:", Counter, { start: 1 })
          return { body: "<main>lost</main>" }
        },
      },
    }).fetch(
      markNotFound(markPrerender(new Request("http://localhost/404.html", { headers: { accept: "text/html" } }))),
    )
    const page404 = await marked.text()
    expect(payloadOf(page404)!.islands).toBe(true)
    expect(page404).not.toContain('src="/_hamur/e.js"')
  })

  test("the last record of the chain decides: a full page below an island page hydrates, an island page below a full one does not", async () => {
    const parent = (name: string, islands: boolean, child: LazyRoute): LazyRoute => ({
      ...route(name, `/${name}`),
      ...(islands ? { islands: true as const } : {}),
      children: [child],
    })
    const routes = [
      parent("docs", true, route("docs-live", "/docs/live")),
      parent("app", false, { ...route("app-text", "/app/text"), islands: true }),
    ]
    const live = await page("/docs/live", { routes })
    expect(live).toContain('src="/_hamur/e.js"')
    expect(payloadOf(live)!.islands).toBeUndefined()
    const text = await page("/app/text", { routes })
    expect(text).toContain("<main>app-text</main>")
    expect(text).not.toContain('src="/_hamur/e.js"')
    expect(text).not.toContain("__hamur_payload")
  })

  test("an island page renders on the server whatever a route rule says", async () => {
    for (const ssr of [false, "data-only"] as const) {
      const text = await page("/post", { routeRules: { "/post": { ssr } } })
      expect(text).toContain("<main>post</main>")
      expect(payloadOf(text)!.islands).toBe(true)
      expect(text).not.toContain('src="/_hamur/e.js"')
    }
  })

  test('a read that throws answers the app error page as an island page when its meta.hydrate is "islands"', async () => {
    const failing: LazyRoute = {
      ...route("bad", "/bad"),
      ...readsOf({ x: throwing(createError({ status: 500, message: "boom" })) }),
    }
    const read: unknown[] = []
    const answer = async (meta: PageModule["meta"], island: boolean) => {
      const response = await tableHandler({
        routes: [failing],
        errorPage: "broken",
        errorPageMeta: meta,
        adapter: {
          renderComponent: async () => ({ html: "<p>own</p>" }),
          render: async (ctx: RenderContext) => {
            read.push(ctx.app.error?.get()?.message)
            if (island && ctx.route.name === "error") renderIsland(ctx.app, ":r0:", Counter, { start: 1 })
            return { body: `<main>${ctx.route.name}</main>` }
          },
        },
      }).fetch(new Request("http://localhost/bad", { headers: { accept: "text/html" } }))
      return { status: response.status, text: await response.text() }
    }
    const rendered = await answer({ hydrate: "islands" }, true)
    expect(rendered.status).toBe(500)
    expect(rendered.text).toContain("<main>error</main>")
    expect(payloadOf(rendered.text)).toMatchObject({
      islands: true,
      error: { status: 500, message: "boom", url: "/bad" },
    })
    expect(payloadOf(rendered.text)!.chunks?.["#hamur-chunk/islands/Counter"]).toBe("/_hamur/counter.js")
    expect(rendered.text).toContain('<script type="module" src="/_hamur/islands.js"')
    expect(rendered.text).not.toContain('src="/_hamur/e.js"')
    expect(preloads(rendered.text)).not.toContain("/_hamur/e.js")
    const idle = await answer({ hydrate: "islands" }, false)
    expect(idle.status).toBe(500)
    expect(idle.text).toContain("<main>error</main>")
    expect(idle.text).not.toContain("__hamur_payload")
    expect(idle.text).not.toContain("/_hamur/islands.js")
    expect(idle.text).not.toContain('src="/_hamur/e.js"')
    const bare = await answer({ scripts: false }, false)
    expect(bare.status).toBe(500)
    expect(bare.text).not.toContain("__hamur_payload")
    expect(bare.text).not.toContain('src="/_hamur/e.js"')
    expect(bare.text).not.toContain("/_hamur/islands.js")
    const full = await answer(undefined, false)
    expect(full.status).toBe(500)
    expect(payloadOf(full.text)!.islands).toBeUndefined()
    expect(payloadOf(full.text)).toMatchObject({ error: { status: 500 } })
    expect(full.text).toContain('src="/_hamur/e.js"')
    expect(read).toEqual(["boom", "boom", undefined, undefined])
    const loaded = await tableHandler({
      routes: [failing],
      loadErrorPage: async () => ({ default: "broken", meta: { hydrate: "islands" } }),
      adapter: {
        renderComponent: async () => ({ html: "<p>own</p>" }),
        render: async (ctx: RenderContext) => {
          renderIsland(ctx.app, ":r0:", Counter, { start: 1 })
          return { body: `<main>${ctx.route.name}</main>` }
        },
      },
    }).fetch(new Request("http://localhost/bad", { headers: { accept: "text/html" } }))
    const text = await loaded.text()
    expect(payloadOf(text)!.islands).toBe(true)
    expect(text).not.toContain('src="/_hamur/e.js"')
  })

  test("a page that starts on an event loads islands-start beside the trigger when it rendered a foreign island, and one without stays as it was", async () => {
    const start = '<script type="module" src="/_hamur/islands-start.js"'
    const resumed = { resumes: true, startTrigger: "function trigger(){}", buildId: "0123456789abcdef" }
    const full = await page("/full", resumed)
    expect(full).toContain(start)
    expect(full).not.toContain('<script type="module" src="/_hamur/e.js"')
    expect(full.indexOf(start)).toBeGreaterThan(full.indexOf("function trigger(){}"))
    expect(preloads(full)).toContain("/_hamur/shown.js")
    expect(preloads(full)).toContain("/_hamur/islands-runtime.js")
    expect(await page("/full")).not.toContain("islands-start")
    const routes = [route("none", "/none")]
    const none = await page("/none", { ...resumed, routes })
    expect(none).toContain("<main>none</main>")
    expect(none).not.toContain('<script type="module"')
    expect(none).toBe(
      await page("/none", { ...resumed, routes, manifest: { ...tableManifest, foreignIslands: ["none"] } }),
    )
  })

  test("a fully hydrated page with a foreign island names its islands, islands-runtime, the islands' app and swap; a script-free island page and an island page with no island write none", async () => {
    const full = await page("/full")
    expect(full).toContain("<main>full</main>")
    expect(payloadOf(full)!.chunks).toMatchObject({
      "#hamur-chunk/islands/vue/Shown": "/_hamur/shown.js",
      "#hamur-chunk/island-libraries/vue": "/_hamur/vue.js",
      "#hamur-chunk/islands-runtime": "/_hamur/islands-runtime.js",
      "#hamur-chunk/island-app": "/_hamur/island-app.js",
      "#hamur-chunk/swap": "/_hamur/swap.js",
    })
    expect(full).not.toContain('href="/_hamur/g.js"')
    for (const path of ["/bare", "/empty"]) {
      const text = await page(path)
      expect(text, path).toContain(`<main>${path.slice(1)}</main>`)
      expect(text, path).not.toContain('"chunks"')
    }
  })
})

describe("the registration script of the service worker", () => {
  const Counter = markIsland(() => "", "islands/Counter")
  const manifest: Manifest = {
    publicPath: "/_hamur/",
    entry: "/_hamur/e.js",
    css: [],
    registerSW: "/_hamur/reg.js",
    routes: Object.fromEntries(
      ["full", "serverOnly", "dataOnly", "spa", "island", "empty", "bare"].map((name) => [name, { js: [], css: [] }]),
    ),
    importMap: {
      "#hamur-chunk/entry": "/_hamur/e.js",
      "#hamur-chunk/shared": "/_hamur/shared.js",
      "#hamur-chunk/other": "/_hamur/other.js",
    },
    chunks: {
      urls: ["/_hamur/reg.js", "/_hamur/shared.js", "/_hamur/other.js"],
      keys: ["", "shared", "other"],
      imports: [[1], [], []],
    },
    islands: {
      runtime: "/_hamur/islands.js",
      js: [],
      chunks: {
        "islands/Counter": { js: ["/_hamur/counter.js"], css: [] },
        "island-app": { js: ["/_hamur/island-app.js"], css: [] },
        swap: { js: ["/_hamur/swap.js"], css: [] },
      },
      appLibraries: [],
    },
  }
  const page = (name: string, path: string, meta?: PageModule["meta"], extra: Partial<LazyRoute> = {}): LazyRoute => ({
    ...route(name, path),
    component: async () => ({ default: name, ...(meta ? { meta } : {}) }) as PageModule,
    ...extra,
  })
  const handlerOf = (options: Partial<Parameters<typeof createAppHandler>[0]> = {}) =>
    createAppHandler({
      routes: [
        page("full", "/full"),
        page("serverOnly", "/server-only", { serverOnly: true }),
        page("dataOnly", "/data-only", { ssr: "data-only" }),
        page("spa", "/spa", { ssr: false }),
        page("island", "/island", undefined, { islands: true }),
        page("empty", "/empty", undefined, { islands: true }),
        page("bare", "/bare", { scripts: false }),
        {
          ...route("boom", "/boom"),
          ...readsOf({ x: throwing(createError({ status: 500, message: "no" })) }),
        },
      ],
      adapter: {
        renderComponent: async () => ({ html: "<p>own</p>" }),
        render: async (ctx: RenderContext) => {
          if (ctx.route.name === "island") renderIsland(ctx.app, ":r0:", Counter, { start: 1 })
          return { body: `<main>${ctx.route.name}</main>` }
        },
      },
      adapterName: "react",
      rootId: "r",
      errorPage: () => "<h1>error</h1>",
      notFound: async () => ({ default: "lost" }) as PageModule,
      manifest,
      ...options,
    })
  const get = async (path: string, options: Partial<Parameters<typeof createAppHandler>[0]> = {}) =>
    handlerOf(options).fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
  const text = async (path: string, options: Partial<Parameters<typeof createAppHandler>[0]> = {}) =>
    (await get(path, options)).text()
  const scripts = (html: string) => [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map(([, src]) => src!)

  test("a fully hydrated page, a server-only page, a data-only page and the SPA shell load it after the entry", async () => {
    for (const path of ["/full", "/server-only", "/data-only", "/spa"])
      expect([path, scripts(await text(path))]).toEqual([path, ["/_hamur/e.js", "/_hamur/reg.js"]])
  })

  test("an island page loads it after the islands runtime, with an island rendered or not", async () => {
    expect(scripts(await text("/island"))).toEqual(["/_hamur/islands.js", "/_hamur/reg.js"])
    expect(scripts(await text("/empty"))).toEqual(["/_hamur/reg.js"])
  })

  test("an island page with no island writes the import map of the chunks the script imports alone, and no payload under the build's base", async () => {
    const html = await text("/empty")
    expect(html).toContain('<script type="importmap">{"imports":{"#hamur-chunk/shared":"/_hamur/shared.js"}}</script>')
    expect(html).not.toContain("#hamur-chunk/entry")
    expect(html).not.toContain("__hamur_payload")
    expect(html.indexOf("importmap")).toBeLessThan(html.indexOf("/_hamur/reg.js"))
  })

  test("under a moved base an island page with no island carries the base for the script", async () => {
    const html = await text("/moved/empty", { runtimeBaseURL: true, siteEnv: { HAMUR_APP_BASE_URL: "/moved/" } })
    expect(html).toContain('id="__hamur_payload"')
    expect(html).toContain('"baseURL":"/moved/"')
    expect(html).toContain("reg.js")
  })

  test("the error page and the root not-found page load it, and a script-free page does not", async () => {
    expect(scripts(await quietly(() => text("/boom")))).toEqual(["/_hamur/e.js", "/_hamur/reg.js"])
    expect(scripts(await text("/nope"))).toEqual(["/_hamur/e.js", "/_hamur/reg.js"])
    const bare = await text("/bare")
    expect(bare).toContain("<main>bare</main>")
    expect(bare).not.toContain("reg.js")
    expect(bare).not.toContain("importmap")
  })

  test("a build with no registration script writes none", async () => {
    const { registerSW: _, ...without } = manifest
    for (const path of ["/full", "/island", "/empty"])
      expect(scripts(await text(path, { manifest: without })), path).not.toContain("/_hamur/reg.js")
  })

  test("it carries the entry script's nonce on a nonce document", async () => {
    for (const path of ["/full", "/island", "/empty"]) {
      const html = await text(path, { server: { csp: resolveCsp({}) } })
      const nonce = html.match(/<script type="module" src="\/_hamur\/reg\.js"[^>]*nonce="([^"]+)"/)?.[1]
      expect(nonce, path).toBeDefined()
      const first = path === "/full" ? "e" : path === "/island" ? "islands" : undefined
      if (first) expect(html, path).toContain(`src="/_hamur/${first}.js" nonce="${nonce}"`)
      else expect(html, path).toContain(`<script type="importmap" nonce="${nonce}">`)
    }
  })

  test("with build.sri it carries its digest, and a hash document lists it with the digests of what it imports", async () => {
    const sri = {
      ...manifest,
      integrity: {
        "/_hamur/e.js": "sha384-ZW50cnk=",
        "/_hamur/reg.js": "sha384-cmVn",
        "/_hamur/shared.js": "sha384-c2hhcmVk",
        "/_hamur/islands.js": "sha384-aXNsYW5kcw==",
      },
    }
    for (const path of ["/full", "/island", "/empty"]) {
      const response = await get(path, { manifest: sri, server: { csp: resolveCsp({ mode: "hash" }) } })
      const policy = response.headers.get("content-security-policy")!
      expect(policy, path).toContain("'sha384-cmVn'")
      expect(policy, path).toContain("'sha384-c2hhcmVk'")
      expect(await response.text(), path).toMatch(
        /<script type="module" src="\/_hamur\/reg\.js" integrity="sha384-cmVn"/,
      )
    }
    const empty = await get("/empty", { manifest: sri, server: { csp: resolveCsp({ mode: "hash" }) } })
    const map =
      '{"imports":{"#hamur-chunk/shared":"/_hamur/shared.js"},"integrity":{"/_hamur/shared.js":"sha384-c2hhcmVk","/_hamur/reg.js":"sha384-cmVn"}}'
    expect(empty.headers.get("content-security-policy")).toContain(await cspHash(map))
    expect(await empty.text()).toContain(`<script type="importmap">${map}</script>`)
  })
})

describe("site head on the error page", () => {
  const site = siteBase({ url: "https://example.com", name: "Example" }, "production")
  const own = { link: [{ rel: "canonical", href: "https://example.com/own" }] }
  const handlerOf = (options: { notFound?: boolean; page?: object } = {}) =>
    createAppHandler({
      routes: [route("index", "/")],
      adapter: {
        render: async (ctx) => {
          if (options.page) (ctx.head as { push(input: object): unknown }).push(options.page)
          return { body: "<main></main>" }
        },
      },
      rootId: "r",
      site,
      errorPage: () => "<p>error</p>",
      ...(options.notFound ? { notFound: async () => ({ default: "NotFound" }) } : {}),
    })
  const get = async (handler: ReturnType<typeof createAppHandler>, request: Request) => {
    const response = await quietly(() => handler.fetch(request))
    return { status: response.status, html: await response.text() }
  }
  const html = (path: string) => new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })

  test("a page that exists is written with its canonical and og:url", async () => {
    const { html: body } = await get(handlerOf({ notFound: true }), html("/"))
    expect(body).toContain('<link rel="canonical" href="https://example.com/"')
    expect(body).toContain('property="og:url" content="https://example.com/"')
  })

  test("a server 404 answered by the not-found component writes neither, and keeps the other site tags", async () => {
    const { status, html: body } = await get(handlerOf({ notFound: true }), html("/missing"))
    expect(status).toBe(404)
    expect(body).toContain('"boundary":{"id":":not-found"')
    expect(body).not.toContain("canonical")
    expect(body).not.toContain("og:url")
    expect(body).toContain('property="og:site_name" content="Example"')
  })

  test("a server 404 answered by the app error page writes neither", async () => {
    const { status, html: body } = await get(handlerOf(), html("/missing"))
    expect(status).toBe(404)
    expect(body).toContain('"error":{"status":404')
    expect(body).not.toContain("canonical")
    expect(body).not.toContain("og:url")
  })

  test("the prerendered 404 file, with or without a not-found component, writes neither", async () => {
    for (const notFound of [true, false]) {
      const { status, html: body } = await get(handlerOf({ notFound }), markNotFound(html("/")))
      expect(status).toBe(404)
      expect(body).not.toContain("canonical")
      expect(body).not.toContain("og:url")
    }
  })

  test("a canonical and an og:url the not-found page sets itself stay", async () => {
    const page = { ...own, meta: [{ property: "og:url", content: "https://example.com/own" }] }
    const { status, html: body } = await get(handlerOf({ notFound: true, page }), html("/missing"))
    expect(status).toBe(404)
    expect(body.match(/rel="canonical"/g)).toHaveLength(1)
    expect(body).toContain('href="https://example.com/own"')
    expect(body).toContain('property="og:url" content="https://example.com/own"')
    expect(body).not.toContain("https://example.com/missing")
  })
})
