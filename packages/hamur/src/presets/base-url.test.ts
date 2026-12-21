import { afterAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { textOutput } from "../../../../tests/utils/cli-output.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { startPreview } from "../cli/commands/preview.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

const basicAuth = { username: "admin", password: "a-literal-password" }

async function built(preset: string, routeRules: object = {}): Promise<{ app: FakeApp; warnings: string }> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
      "public/robots.txt": "robots",
      "public/private/plan.txt": "plan",
      "public/_redirects": "/app/old /app/about 301\n",
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, app: { baseURL: "/app/" }, prerender: { routes: ["/", "/about"] }, routeRules: ${JSON.stringify(routeRules)} }));`,
  )
  apps.push(app)
  const lines: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void lines.push(line)
  try {
    await build(await createContext({ rootDir: app.root }))
  } finally {
    console.warn = warn
  }
  return { app, warnings: lines.join("\n") }
}

describe("app.baseURL in what a platform publishes", () => {
  for (const [preset, dir] of [
    ["netlify", "dist"],
    ["netlify-edge", "dist"],
    ["netlify-static", "dist"],
    ["vercel", ".vercel/output/static"],
    ["vercel-static", ".vercel/output/static"],
    ["cloudflare-static", ".output/public"],
    ["cloudflare-pages-static", ".output/public"],
  ] as const)
    test(`${preset} has the files below the base only`, async () => {
      const { app } = await built(preset)
      const has = (path: string) => existsSync(join(app.root, dir, path))
      for (const path of ["robots.txt", "index.html", "about/index.html", "_hamur"])
        expect([path, has(`app/${path}`), has(path)]).toEqual([path, true, false])
      expect([has("app/_redirects"), has("_redirects")]).toEqual([false, true])
      if (preset === "netlify-static" || preset === "vercel-static") expect(has("404.html")).toBe(true)
    }, 60_000)

  for (const [preset, dir] of [
    ["netlify", "dist"],
    ["netlify-edge", "dist"],
    ["vercel", ".vercel/output/static"],
  ] as const)
    test(`${preset} keeps a prerendered page and a file under an access rule out of its files, below the base too`, async () => {
      const { app } = await built(preset, { "/private/**": { basicAuth }, "/about": { basicAuth } })
      const has = (path: string) => existsSync(join(app.root, dir, path))
      expect([has("app/private/plan.txt"), has("app/about/index.html"), has("app/robots.txt")]).toEqual([
        false,
        false,
        true,
      ])
      // the build imported the empty table when it prerendered
      const table = (await import(`${join(app.root, ".output/server/guarded-files.mjs")}?filled`)).default
      const paths = Object.keys(table)
      expect(paths).toEqual(expect.arrayContaining(["about/index.html", "private/plan.txt"]))
      expect(paths.filter((path) => !/^(about|private)\//.test(path))).toEqual([])
    }, 60_000)

  test("hamur preview serves a static Cloudflare build below the base", async () => {
    const { app } = await built("cloudflare-static")
    const server = await startPreview({ rootDir: app.root, port: 0, out: textOutput() })
    if ("unsupported" in server) throw new Error(server.unsupported.join("\n"))
    try {
      expect(await (await fetch(`${server.origin}/about`)).text()).toContain("<h1>about</h1>")
      expect((await fetch(`${server.url}robots.txt`)).status).toBe(404)
    } finally {
      await server.close()
    }
  }, 60_000)
})
