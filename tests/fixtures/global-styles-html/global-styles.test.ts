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

/** The text of every stylesheet the document links or holds, in order. */
async function stylesOf(html: string): Promise<string> {
  const urls = [...html.matchAll(/<link\b[^>]*>|<style\b[^>]*>/g)].flatMap(([tag]) => {
    const url = tag.startsWith("<style")
      ? /data-hamur-href="([^"]+)"/.exec(tag)?.[1]
      : /rel="stylesheet"/.test(tag)
        ? /href="([^"]+)"/.exec(tag)?.[1]
        : undefined
    return url ? [url] : []
  })
  const texts = await Promise.all(urls.map((url) => Bun.file(join(app.root, ".output/public", url)).text()))
  return texts.join("\n")
}

const count = (text: string, part: string) => text.split(part).length - 1

test("a page links the font faces, the plugin's stylesheet and the shared one once, with an island and without", async () => {
  for (const path of ["/", "/text"]) {
    const css = await stylesOf(await app.html(path))
    expect(css).toContain("@font-face")
    expect(count(css, ".global-main")).toBe(1)
    expect(count(css, ".global-plugin")).toBe(1)
  }
})

test("plugins that only import stylesheets are no island plugins and load nothing", async () => {
  const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as {
    islands: { plugins?: unknown[]; chunks: Record<string, { js: string[] }> }
  }
  expect(manifest.islands.plugins).toBeUndefined()
  const graph = (await staticGraph(app.root, await app.html("/"))).map(({ url }) => url)
  expect(graph).toContain(manifest.islands.chunks["islands/Counter"]!.js[0]!)
  expect(graph).not.toContain(manifest.islands.chunks["island-app"]!.js[0]!)
})
