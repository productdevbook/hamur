import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import type { AddressInfo } from "node:net"
import { join } from "node:path"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { droppedByStatic } from "./static.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const BUILD_TIMEOUT = 120_000
const apps: FakeApp[] = []
let upstream: ReturnType<typeof Bun.serve>
let origin = ""
const asked: string[] = []

beforeAll(() => {
  upstream = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url)
      asked.push(`${request.method} ${url.pathname}${url.search}`)
      const body = request.method === "GET" ? "" : ` ${await request.text()}`
      return new Response(`upstream ${url.pathname}${url.search}${body}`, { headers: { "content-type": "text/html" } })
    },
  })
  origin = `http://127.0.0.1:${upstream.port}`
})

afterAll(async () => {
  await upstream.stop(true)
  await Promise.all(apps.map((app) => app.cleanup()))
})

const HONO = [
  `import { defineHandler, fromWebHandler } from "hamur/server";`,
  `const app = {`,
  `  routes: new Map([["/hello", (url) => new Response("hello from " + url.pathname + url.search)]]),`,
  `  fetch(request, env, ctx) {`,
  `    const url = new URL(request.url);`,
  `    const route = this.routes.get(url.pathname);`,
  `    if (typeof ctx?.waitUntil !== "function") return new Response("no waitUntil", { status: 500 });`,
  `    return route ? route(url) : new Response("hono 404 " + url.pathname, { status: 404 });`,
  `  },`,
  `};`,
  `export const hono = defineHandler({ route: "/api/hono/**:path", method: "*", raw: true, handler: (_, { event }) => fromWebHandler(app)(event) });`,
  `export const onlyGet = defineHandler({ route: "/api/only", method: "GET", raw: true, handler: () => "only" });`,
  "",
].join("\n")

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
  "server/index.ts": `export { hono, onlyGet } from "./hono.ts";\n`,
  "server/hono.ts": HONO,
}

async function built(files: Record<string, string>, preset: string): Promise<FakeApp> {
  const app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, server: { fallbackProxy: ${JSON.stringify(origin)} } }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  return app
}

const html = { accept: "text/html" }

for (const runtime of ["bun", "node"] as const) {
  describe(`fromWebHandler and server.fallbackProxy on ${runtime}`, () => {
    let served: ServedOutput

    beforeAll(async () => {
      served = await serveOutput((await built(FILES, runtime)).root, runtime)
    }, BUILD_TIMEOUT)

    afterAll(() => served?.stop())

    const get = (path: string, init?: RequestInit) => fetch(`${served.origin}${path}`, init)

    test("a Hono-shaped fetch app under /api/hono/**:path answers /api/hono/hello from its /hello, query kept", async () => {
      const hello = await get("/api/hono/hello?x=1")
      expect([hello.status, await hello.text()]).toEqual([200, "hello from /hello?x=1"])
      const own = await get("/api/hono/other", { headers: html })
      expect([own.status, await own.text()]).toEqual([404, "hono 404 /other"])
    })

    test("/legacy/x returns the upstream body and /about renders locally", async () => {
      const before = asked.length
      const legacy = await get("/legacy/x?a=1", { headers: html })
      expect([legacy.status, await legacy.text()]).toEqual([200, "upstream /legacy/x?a=1"])
      const posted = await get("/legacy/form", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: "sent",
      })
      expect(await posted.text()).toBe("upstream /legacy/form sent")
      const about = await get("/about", { headers: html })
      expect([about.status, await about.text()]).toEqual([200, expect.stringContaining("<h1>about</h1>")])
      expect(asked.slice(before)).toEqual(["GET /legacy/x?a=1", "POST /legacy/form"])
    })

    test("a 405 and a mounted app's own 404 are not proxied", async () => {
      const before = asked.length
      const wrong = await get("/api/only", { method: "DELETE" })
      expect(wrong.status).toBe(405)
      expect((await get("/api/hono/missing")).status).toBe(404)
      expect(asked.length).toBe(before)
    })
  })
}

describe("a catch-all page app", () => {
  let served: ServedOutput

  beforeAll(async () => {
    served = await serveOutput(
      (await built({ ...FILES, "app/pages/[...slug].ts": `export default () => "<h1>catch-all</h1>";` }, "bun")).root,
      "bun",
    )
  }, BUILD_TIMEOUT)

  afterAll(() => served?.stop())

  test("still proxies /legacy/x, and /about renders locally", async () => {
    const legacy = await fetch(`${served.origin}/legacy/x`, { headers: html })
    expect(await legacy.text()).toBe("upstream /legacy/x")
    const about = await fetch(`${served.origin}/about`, { headers: html })
    expect(await about.text()).toContain("<h1>about</h1>")
  })
})

describe("beside node-middleware", () => {
  test(
    "the proxy is tried before next()",
    async () => {
      const app = await built(FILES, "node-middleware")
      const entry = (await import(join(app.root, ".output/server/index.mjs"))) as {
        middleware(options?: {
          fallthrough?: boolean
        }): (req: IncomingMessage, res: ServerResponse, next?: () => void) => Promise<void>
        close(): Promise<void>
      }
      let nexts = 0
      const middleware = entry.middleware({ fallthrough: true })
      const server = createServer((req, res) =>
        middleware(req, res, () => {
          nexts++
          res.statusCode = 418
          res.end("host")
        }),
      )
      const base = await new Promise<string>((resolve) =>
        server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)),
      )
      try {
        expect(await (await fetch(`${base}/legacy/x`, { headers: html })).text()).toBe("upstream /legacy/x")
        expect(nexts).toBe(0)
      } finally {
        await new Promise<void>((resolve) => (server.close(() => resolve()), server.closeAllConnections()))
        await entry.close()
      }
    },
    BUILD_TIMEOUT,
  )
})

test("the static preset lists server.fallbackProxy as dropped", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", server: { fallbackProxy: "https://legacy.example" } }));`,
  )
  apps.push(app)
  expect(await droppedByStatic(await createContext({ rootDir: app.root }))).toEqual(["server.fallbackProxy"])
})
