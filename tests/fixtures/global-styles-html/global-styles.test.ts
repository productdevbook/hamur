import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { staticGraph } from "../../utils/static-graph.ts"

const FONT = join(import.meta.dir, "../fonts-global/app/assets/fonts")

let app: Fixture

beforeAll(async () => {
  app = await buildFixture("global-styles-html", {
    prepare: async (root) => {
      await mkdir(join(root, "app/assets/fonts"), { recursive: true })
      await cp(FONT, join(root, "app/assets/fonts"), { recursive: true })
    },
  })
}, 180_000)
afterAll(() => app?.close())

test("plugins that only import stylesheets are no island plugins and load nothing", async () => {
  const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as {
    islands: { plugins?: unknown[]; chunks: Record<string, { js: string[] }> }
  }
  expect(manifest.islands.plugins).toBeUndefined()
  const graph = (await staticGraph(app.root, await app.html("/"))).map(({ url }) => url)
  expect(graph).toContain(manifest.islands.chunks["islands/Counter"]!.js[0]!)
  expect(graph).not.toContain(manifest.islands.chunks["island-app"]!.js[0]!)
})
