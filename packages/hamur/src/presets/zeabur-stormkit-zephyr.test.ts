import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { createServer, type Server } from "node:http"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { getPreset, selectPreset } from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "public/img/a.png": "png",
  "/api/echo": `export default async (event) => Response.json({ url: event.request.url, method: event.request.method, body: await event.request.text() })`,
  "/api/cookies": `export default () => new Response("ok", { headers: [["set-cookie", "a=1"], ["set-cookie", "b=2"]] })`,
  "/api/bin": `export default () => new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "application/octet-stream" } })`,
}

const config = (preset: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}" }));`
const list = async (dir: string) =>
  (await readdir(dir, { recursive: true })).map((entry) => entry.split("\\").join("/")).toSorted()
const built = async (preset: string, files: Record<string, string> = FILES) => {
  const app = await createApp(files, config(preset))
  await build(await createContext({ rootDir: app.root }), { buildRefused: preset !== "zephyr" })
  return app
}

describe("the zeabur preset", () => {
  let app: FakeApp
  let server: Server
  let origin: string

  beforeAll(async () => {
    app = await built("zeabur")
    const listener = (await import(join(app.root, ".zeabur/output/functions/__hamur.func/index.mjs"))).default
    server = createServer(listener)
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
    origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  }, 60_000)

  afterAll(async () => {
    server.close()
    await app.cleanup()
  })

  test("ZEABUR selects the preset, a node target that serves no file itself", () => {
    expect(selectPreset({ ZEABUR: "1" })).toBe("zeabur")
    expect(selectPreset({})).toBe("bun")
    expect({ target: getPreset("zeabur").serverTarget, serveStatic: getPreset("zeabur").serveStatic }).toEqual({
      target: "node",
      serveStatic: false,
    })
  })

  test("the tree is config.json, functions/__hamur.func/ and static/", async () => {
    const root = join(app.root, ".zeabur/output")
    expect((await list(root)).filter((entry) => !entry.includes("/"))).toEqual(["config.json", "functions", "static"])
    expect(await Bun.file(join(root, "config.json")).json()).toEqual({
      containerized: false,
      routes: [{ src: ".*", dest: "/__hamur" }],
    })
    expect(await list(join(root, "functions"))).toEqual(
      expect.arrayContaining(["__hamur.func", "__hamur.func/index.mjs", "__hamur.func/package.json"]),
    )
    expect(await Bun.file(join(root, "functions/__hamur.func/package.json")).json()).toEqual({ type: "module" })
    expect(await list(join(root, "static"))).toEqual(expect.arrayContaining(["robots.txt", "img/a.png"]))
  })

  test("index.mjs default-exports a Node (req, res) function that answers a page and an echo", async () => {
    const page = await fetch(`${origin}/`)
    expect(page.status).toBe(200)
    expect(await page.text()).toContain("<h1>home</h1>")
    const echo = await fetch(`${origin}/api/echo?a=1`, { method: "POST", body: "hello" })
    expect(await echo.json()).toEqual({ url: `${origin}/api/echo?a=1`, method: "POST", body: "hello" })
  })
})

describe("the zeabur-static preset", () => {
  let app: FakeApp

  beforeAll(async () => {
    app = await built("zeabur-static")
  }, 60_000)

  afterAll(() => app.cleanup())

  test("it is a static variant that no environment selects", () => {
    const preset = getPreset("zeabur-static")
    expect({ target: preset.serverTarget, prerender: preset.prerender, runtime: preset.runtime }).toEqual({
      target: "bun",
      prerender: { crawl: true },
      runtime: "static",
    })
    expect(selectPreset({ HAMUR_PRESET: "" })).toBe("bun")
  })

  test("the tree is config.json and static/ with the prerendered page and no function", async () => {
    const root = join(app.root, ".zeabur/output")
    expect((await list(root)).filter((entry) => !entry.includes("/"))).toEqual(["config.json", "static"])
    expect(await Bun.file(join(root, "config.json")).json()).toEqual({
      containerized: false,
      routes: [{ src: ".*", dest: "/__hamur" }],
    })
    expect(await list(join(root, "static"))).toEqual(expect.arrayContaining(["index.html", "robots.txt", "img/a.png"]))
    expect(await Bun.file(join(root, "static/index.html")).text()).toContain("<h1>home</h1>")
  })
})

describe("the stormkit preset", () => {
  let app: FakeApp
  let handler: (
    event: object,
    context?: object,
    callback?: (error: Error | null, result: unknown) => void,
  ) => Promise<{ statusCode: number; headers: Record<string, string | string[]>; body?: string; buffer?: string }>

  beforeAll(async () => {
    app = await built("stormkit")
    handler = (await import(join(app.root, ".stormkit/server/index.mjs"))).handler
  }, 60_000)

  afterAll(() => app.cleanup())

  test("STORMKIT selects the preset, a node target that serves no file itself", () => {
    expect(selectPreset({ STORMKIT: "1" })).toBe("stormkit")
    expect(selectPreset({})).toBe("bun")
    expect({ target: getPreset("stormkit").serverTarget, serveStatic: getPreset("stormkit").serveStatic }).toEqual({
      target: "node",
      serveStatic: false,
    })
  })

  test("the tree is .stormkit/public/ and .stormkit/server/index.mjs", async () => {
    expect((await list(join(app.root, ".stormkit"))).filter((entry) => !entry.includes("/"))).toEqual([
      "public",
      "server",
    ])
    expect(await list(join(app.root, ".stormkit/public"))).toEqual(expect.arrayContaining(["robots.txt", "img/a.png"]))
    expect(await Bun.file(join(app.root, ".stormkit/server/index.mjs")).exists()).toBe(true)
  })

  test("handler(event, context) answers { statusCode, headers, body } for text, buffer for binary, and set-cookie as a list", async () => {
    const page = await handler({ url: "/", path: "/", method: "GET", headers: { host: "example.com" } }, {})
    expect(page.statusCode).toBe(200)
    expect(page.body).toContain("<h1>home</h1>")
    expect(page.buffer).toBeUndefined()
    const echo = await handler(
      {
        url: "/api/echo?a=1",
        path: "/api/echo",
        method: "POST",
        body: "hello",
        headers: { host: "example.com", "x-forwarded-proto": "https" },
      },
      {},
    )
    expect(JSON.parse(echo.body!)).toEqual({ url: "https://example.com/api/echo?a=1", method: "POST", body: "hello" })
    const bin = await handler({ url: "/api/bin", path: "/api/bin", method: "GET", headers: {} }, {})
    expect(bin.body).toBeUndefined()
    expect(bin.buffer).toBe(Buffer.from([1, 2, 3]).toString("base64"))
    const cookies = await handler({ url: "/api/cookies", path: "/api/cookies", method: "GET", headers: {} }, {})
    expect(cookies.headers["set-cookie"]).toEqual(["a=1", "b=2"])
  })

  test("a callback receives the same answer", async () => {
    let seen: unknown
    const result = await handler(
      { url: "/", path: "/", method: "GET", headers: {} },
      {},
      (error, answer) => (seen = [error, answer]),
    )
    expect(seen).toEqual([null, result])
  })
})

describe("the zephyr preset", () => {
  let app: FakeApp
  let entry: { fetch(request: Request): Promise<Response> }

  beforeAll(async () => {
    app = await built("zephyr")
    entry = (await import(join(app.root, ".output/server/index.mjs"))).default
  }, 60_000)

  afterAll(() => app.cleanup())

  test("a ZEPHYR_ variable selects the preset, a browser target", () => {
    expect(selectPreset({ ZEPHYR_AUTH_TOKEN: "x" })).toBe("zephyr")
    expect(selectPreset({ NOT_ZEPHYR_X: "x" })).toBe("bun")
    expect(getPreset("zephyr").serverTarget).toBe("browser")
  })

  test("the output is the standard one: .output/public/ and a server whose default export is { fetch }", async () => {
    expect(await list(join(app.root, ".output/public"))).toEqual(expect.arrayContaining(["robots.txt", "img/a.png"]))
    expect(Object.keys(entry)).toEqual(["fetch"])
    const response = await entry.fetch(new Request("http://x/"))
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<h1>home</h1>")
  })
})
