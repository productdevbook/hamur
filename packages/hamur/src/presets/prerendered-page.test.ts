import { afterEach, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { PRESETS } from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

/** The text of every `about/index.html` a build with `config` writes below the app's root. */
async function prerenderedPages(config: string): Promise<string[]> {
  const app = await createApp(
    { "app/pages/about.ts": `export default () => "<h1>about</h1>";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ${config}, routeRules: { "/about": { prerender: true } } }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }), { buildRefused: true })
  const files = await Array.fromAsync(new Bun.Glob("**/about/index.html").scan({ cwd: app.root, dot: true }))
  return Promise.all(files.map((file) => Bun.file(join(app.root, file)).text()))
}

describe("a build prerenders a page, whatever the preset's entry exports", () => {
  test.each([
    ...PRESETS.filter((preset) => !preset.prerender).map(({ name }) => [`preset: "${name}"`]),
    [`preset: "vercel", vercel: { runtime: "bun" }`],
    [`preset: "vercel", vercel: { runtime: "bun" }, prerender: { workers: 2 }`],
    [`preset: "vercel", vercel: { runtime: "edge" }`],
    [`preset: "aws-lambda", awsLambda: { streaming: true }`],
  ])(
    "%s",
    async (config) => {
      const pages = await prerenderedPages(config)
      expect(pages.length).toBeGreaterThan(0)
      for (const page of pages) expect(page).toContain("<h1>about</h1>")
    },
    60_000,
  )
})
