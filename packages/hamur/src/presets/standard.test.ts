import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { getPreset, selectPreset } from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

describe("the standard preset", () => {
  let app: FakeApp
  let entry: { fetch(request: Request, ctx?: { waitUntil(promise: Promise<unknown>): void }): Promise<Response> }

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "public/robots.txt": "User-agent: *\n",
        "/api/later": `export default (event) => { event.waitUntil(Promise.resolve("later")); return { ok: true }; }`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "standard" }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    entry = (await import(join(app.root, ".output/server/index.mjs"))).default
  }, 60_000)

  afterAll(() => app.cleanup())

  test("the preset is a browser target that serves no files and is never detected", () => {
    const preset = getPreset("standard")
    expect({ target: preset.serverTarget, serveStatic: preset.serveStatic }).toEqual({
      target: "browser",
      serveStatic: false,
    })
    expect(selectPreset({ HAMUR_PRESET: "", VERCEL: "", NETLIFY: "", CF_PAGES: "", WORKERS_CI: "" })).toBe("bun")
  })

  test("the entry default-exports fetch only and answers a page with 200", async () => {
    expect(Object.keys(entry)).toEqual(["fetch"])
    const response = await entry.fetch(new Request("http://x/"))
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<h1>home</h1>")
  })

  test("it serves no public file", async () => {
    expect((await entry.fetch(new Request("http://x/robots.txt"))).status).toBe(404)
    expect(await Bun.file(join(app.root, ".output/public/robots.txt")).exists()).toBe(true)
  })

  test("ctx.waitUntil receives the work a handler hands over, and ctx may be left out", async () => {
    const waited: Promise<unknown>[] = []
    expect(
      (await entry.fetch(new Request("http://x/api/later"), { waitUntil: (promise) => void waited.push(promise) }))
        .status,
    ).toBe(200)
    expect(waited.length).toBeGreaterThan(0)
    expect((await entry.fetch(new Request("http://x/api/later"))).status).toBe(200)
  })

  test("no file of the server output imports a node: module", async () => {
    const server = join(app.root, ".output/server")
    const files = (await readdir(server, { recursive: true })).filter((file) => /\.(mjs|js)$/.test(file))
    expect(files).toContain("index.mjs")
    for (const file of files) {
      const source = await Bun.file(join(server, file)).text()
      expect({ file, imports: source.match(/(?:from|import)\s*\(?\s*["']node:[^"']+["']/g) ?? [] }).toEqual({
        file,
        imports: [],
      })
    }
  })
})
