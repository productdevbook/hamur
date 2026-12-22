import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import type { IncomingMessage } from "node:http"
import { join } from "node:path"
import { createApp, freePort, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { build } from "../build/build.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { after } from "../server/after.ts"
import type { HamurEvent } from "../server/event.ts"
import { createStream } from "../server/stream.ts"
import { edgeOneRoutes } from "./edgeone-output.ts"
import serve from "./edgeone.ts"
import { getPreset, selectPreset } from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "public/img/a.png": "png",
  "/api/echo": `export default async (event) => Response.json({ url: event.request.url, body: await event.request.text() })`,
}

const CONFIG = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  preset: "edgeone-pages",
  routeRules: {
    "/about": { headers: { "x-a": "1" } },
    "/old/**": { redirect: "/new/**" },
    "/gone": { redirect: { to: "/home", status: 301 } },
    "/by/:name": { redirect: "/to/:name" },
  },
}));`

const HARNESS = `import { createServer } from "node:http";
import handler from "./.edgeone/cloud-functions/ssr-node/handler.js";

createServer(async (req, res) => {
  const response = await handler(req);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(Number(process.argv[2]), "127.0.0.1");
`

const list = async (dir: string) =>
  (await readdir(dir, { recursive: true })).map((entry) => entry.split("\\").join("/")).toSorted()

describe("the edgeone-pages preset", () => {
  let app: FakeApp

  beforeAll(async () => {
    app = await createApp(FILES, CONFIG)
    await build(await createContext({ rootDir: app.root }), { buildRefused: true })
  }, 60_000)

  afterAll(() => app.cleanup())

  test("EO_PAGES_CI selects the preset, a node target that serves no file itself", () => {
    expect(selectPreset({ EO_PAGES_CI: "1" })).toBe("edgeone-pages")
    expect(selectPreset({})).toBe("bun")
    const preset = getPreset("edgeone-pages")
    expect({ target: preset.serverTarget, serveStatic: preset.serveStatic }).toEqual({
      target: "node",
      serveStatic: false,
    })
  })

  test("the tree is assets/ and cloud-functions/ssr-node/ with handler.js and config.json, and no meta.json", async () => {
    expect(await list(join(app.root, ".edgeone"))).toEqual(
      expect.arrayContaining([
        "assets",
        "assets/robots.txt",
        "assets/img/a.png",
        "cloud-functions",
        "cloud-functions/ssr-node/handler.js",
        "cloud-functions/ssr-node/config.json",
        "cloud-functions/ssr-node/server/index.mjs",
      ]),
    )
    expect(
      (await list(join(app.root, ".edgeone/cloud-functions/ssr-node"))).filter((entry) => !entry.includes("/")),
    ).toEqual(["config.json", "handler.js", "package.json", "server"])
    expect((await list(join(app.root, ".edgeone"))).filter((entry) => entry.endsWith("meta.json"))).toEqual([])
    expect(await Bun.file(join(app.root, ".edgeone/assets/robots.txt")).text()).toBe("User-agent: *\n")
  })

  test("config.json is version 3 routes of Vercel's syntax: rule headers, then the files, then the function; redirects stay in the function", async () => {
    const config = await Bun.file(join(app.root, ".edgeone/cloud-functions/ssr-node/config.json")).json()
    expect(Object.keys(config)).toEqual(["version", "routes"])
    expect(config.version).toBe(3)
    const routes = config.routes as Array<Record<string, unknown>>
    expect(routes.at(-2)).toEqual({ handle: "filesystem" })
    expect(routes.at(-1)).toEqual({ src: "^/.*$" })
    for (const route of routes)
      expect(["src", "headers", "status", "continue", "handle"]).toEqual(expect.arrayContaining(Object.keys(route)))
    expect(routes).toContainEqual({ src: "^/about/?$", headers: { "x-a": "1" }, continue: true })
    expect(
      routes.some((route) => route.status !== undefined || (route.headers && "Location" in (route.headers as object))),
    ).toBe(false)
  })

  test("node: handler.js default-exports (req) => Response that answers a page, and an echo under the public host", async () => {
    await Bun.write(join(app.root, "harness.mjs"), HARNESS)
    const port = freePort()
    const child = track(
      Bun.spawn(["node", join(app.root, "harness.mjs"), String(port)], {
        cwd: app.root,
        stdout: "pipe",
        stderr: "pipe",
      }),
    )
    try {
      let page: Response | undefined
      for (let attempt = 0; attempt < 100 && !page; attempt++) {
        page = await fetch(`http://127.0.0.1:${port}/`).catch(async () => (await Bun.sleep(100), undefined))
      }
      expect(page?.status).toBe(200)
      expect(await page!.text()).toContain("<h1>home</h1>")
      const echo = await fetch(`http://127.0.0.1:${port}/api/echo?a=1`, {
        method: "POST",
        body: "hello",
        headers: { "x-forwarded-host": "example.com", "x-forwarded-proto": "https" },
      })
      expect(await echo.json()).toEqual({ url: "https://example.com/api/echo?a=1", body: "hello" })
      const bad = await fetch(`http://127.0.0.1:${port}/api/echo`, { headers: { "x-forwarded-host": "evil.test/x y" } })
      expect((await bad.json()).url).toBe("http://127.0.0.1:" + port + "/api/echo")
    } finally {
      child.kill()
      await child.exited
    }
  }, 30_000)
})

test("a streamed answer is sent before its after work, and ends once that work is done", async () => {
  const log: string[] = []
  const { handler } = serve(
    createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      serverRoutes: rawRoutes([
        {
          name: "stream",
          path: "/stream",
          handler: async () => ({
            default: (event: HamurEvent) => {
              after(event, async () => {
                await Bun.sleep(20)
                log.push("after")
              })
              return createStream(event, async (s) => {
                await s.write("a")
                await s.write("b")
              })
            },
          }),
        },
      ]),
    }),
  )
  const response = await handler({
    method: "GET",
    url: "/stream",
    headers: {},
    rawHeaders: [],
    socket: {},
  } as unknown as IncomingMessage)
  for await (const chunk of response.body!) log.push(new TextDecoder().decode(chunk))
  expect(log).toEqual(["a", "b", "after"])
}, 5_000)

const ruleContext = (routeRules: unknown) =>
  ({
    routeRules,
    options: {
      app: { baseURL: "/", buildAssetsDir: "/_hamur/", caseSensitive: true },
      server: { securityHeaders: {}, csp: false },
    },
  }) as unknown as HamurContext

test("no route with a cache header matches a path under an access rule, and each src is RE2", () => {
  const headers = { "cdn-cache-control": "max-age=60" }
  const ipRestriction = { allow: ["10.0.0.0/8"] }
  const srcs = (rules: Record<string, unknown>) =>
    (edgeOneRoutes(ruleContext(rules)) as Array<{ src?: string; headers?: Record<string, string> }>)
      .filter((route) => Object.keys(route.headers ?? {}).some((name) => name.includes("cache")))
      .map(({ src }) => src!)
  expect(srcs({ "/_hamur/fn/**": { ipRestriction } })).toEqual([])
  expect(srcs({ "/**": { headers }, "/_hamur/fn/**": { ipRestriction } })).toEqual([])
  const found = srcs({ "/blog/**": { headers }, "/admin/**": { ipRestriction } })
  expect(found).toHaveLength(2)
  for (const src of found) {
    expect(src).not.toContain("(?!")
    for (const path of ["/admin", "/blog/%2e%2e/admin", "/blog/../admin", "/_hamur/../admin", "/_hamur/%2e%2e/admin"])
      expect([src, path, new RegExp(src).test(path)]).toEqual([src, path, false])
  }
  expect(found.some((src) => new RegExp(src).test("/blog/a"))).toBe(true)
  expect(srcs({ "/blog/**": { headers } }).some((src) => new RegExp(src).test("/_hamur/entry-1a2b3c4d.js"))).toBe(true)
})
