import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, freePort, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { getPreset, selectPreset } from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "public/img/a.png": "png",
}

const config = (extra = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "aws-amplify"${extra} }));`
const manifestOf = (app: FakeApp) => Bun.file(join(app.root, ".amplify-hosting/deploy-manifest.json")).json()

const TARGET_KEYS = ["kind", "src", "cacheControl"]
const ROUTE_KEYS = ["path", "target", "fallback"]

describe("the aws-amplify preset output", () => {
  let app: FakeApp

  beforeAll(async () => {
    app = await createApp(FILES, config())
    await build(await createContext({ rootDir: app.root }), { buildRefused: true })
  }, 60_000)

  afterAll(() => app.cleanup())

  test("the manifest keys are the ones of Amplify's deployment specification", async () => {
    const manifest = await manifestOf(app)
    expect(Object.keys(manifest).sort()).toEqual(["computeResources", "framework", "routes", "version"])
    expect(manifest.version).toBe(1)
    expect(Object.keys(manifest.framework).sort()).toEqual(["name", "version"])
    expect(manifest.framework.version).toMatch(/^\d+\.\d+\.\d+/)
    expect(manifest.computeResources).toEqual([{ name: "default", runtime: "nodejs26.x", entrypoint: "index.mjs" }])
    expect(manifest.routes.length).toBeLessThanOrEqual(25)
    for (const route of manifest.routes) {
      expect(ROUTE_KEYS).toEqual(expect.arrayContaining(Object.keys(route)))
      for (const target of [route.target, route.fallback].filter(Boolean)) {
        expect(TARGET_KEYS).toEqual(expect.arrayContaining(Object.keys(target)))
        expect(["Static", "Compute"]).toContain(target.kind)
        if (target.kind === "Compute") expect(target.src).toBe("default")
      }
    }
    expect(manifest.routes.at(-1)).toEqual({ path: "/*", target: { kind: "Compute", src: "default" } })
  })

  test("the routes are the build assets and the paths with an extension (both falling back to compute) and the catch-all, and no public file", async () => {
    const { routes } = await manifestOf(app)
    expect(routes).toEqual([
      {
        path: "/_hamur/*",
        target: { kind: "Static", cacheControl: "public, max-age=31536000, immutable" },
        fallback: { kind: "Compute", src: "default" },
      },
      { path: "/*.*", target: { kind: "Static" }, fallback: { kind: "Compute", src: "default" } },
      { path: "/*", target: { kind: "Compute", src: "default" } },
    ])
  })

  test("the public files are under static/ and the server bundle sits beside the compute entry", async () => {
    expect(await Bun.file(join(app.root, ".amplify-hosting/static/robots.txt")).text()).toBe("User-agent: *\n")
    expect(await Bun.file(join(app.root, ".amplify-hosting/static/img/a.png")).exists()).toBe(true)
    const compute = await readdir(join(app.root, ".amplify-hosting/compute/default"))
    expect(compute.sort()).toEqual(["index.mjs", "public", "server"])
  })

  test("node compute/default/index.mjs answers a page and a public file", async () => {
    const port = freePort()
    const child = track(
      Bun.spawn(["node", join(app.root, ".amplify-hosting/compute/default/index.mjs")], {
        cwd: join(app.root, ".amplify-hosting/compute/default"),
        env: { ...process.env, HOST: "127.0.0.1", PORT: String(port) },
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
      expect(await (await fetch(`http://127.0.0.1:${port}/robots.txt`)).text()).toBe("User-agent: *\n")
    } finally {
      child.kill()
      await child.exited
    }
  }, 30_000)

  test("AWS_APP_ID selects the preset, and the preset serves its own files as a node target", () => {
    expect(selectPreset({ AWS_APP_ID: "d1abc" })).toBe("aws-amplify")
    expect(selectPreset({})).toBe("bun")
    const preset = getPreset("aws-amplify")
    expect({ target: preset.serverTarget, serveStatic: preset.serveStatic }).toEqual({
      target: "node",
      serveStatic: true,
    })
  })
})

describe("a base path", () => {
  let app: FakeApp

  beforeAll(async () => {
    app = await createApp(FILES, config(`, app: { baseURL: "/r/" }`))
    await build(await createContext({ rootDir: app.root }), { buildRefused: true })
  }, 60_000)

  afterAll(() => app.cleanup())

  test("the files go under static/r/ and the first two paths carry the base, not the catch-all", async () => {
    expect(await Bun.file(join(app.root, ".amplify-hosting/static/r/robots.txt")).exists()).toBe(true)
    expect(await Bun.file(join(app.root, ".amplify-hosting/static/robots.txt")).exists()).toBe(false)
    const { routes } = await manifestOf(app)
    expect(routes.map((route: { path: string }) => route.path)).toEqual(["/r/_hamur/*", "/r/*.*", "/*"])
  })
})
