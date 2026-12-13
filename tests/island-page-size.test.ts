import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { checkCeiling, hamurInputs, staticGraph } from "./utils/static-graph.ts"

/** JS gzipped file by file, the document's static graph, of an html app's page with one html island that starts at load. */
const HTML_PAGE_CEILING = 10_000

describe("the JS an html app's island page loads", () => {
  let app: Fixture
  let metafile: Bun.BuildMetafile

  beforeAll(async () => {
    app = await buildFixture("islands-html", {
      config: { hooks: { "build:done": ({ client }) => void (metafile = client.metafile!) } },
    })
  }, 240_000)
  afterAll(() => app?.close())

  test("a page with one html island that starts at load stays under 10 KB gzipped", async () => {
    const html = await app.html("/single")
    expect(html).toContain('component="#hamur-chunk/islands/Counter"')
    checkCeiling("/single", await staticGraph(app.root, html), HTML_PAGE_CEILING)
  })

  test("the page loads neither the islands' app nor the app's modules", async () => {
    const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as {
      islands: { chunks: Record<string, { js: string[] }>; appLibraries: string[] }
    }
    expect(manifest.islands.appLibraries).toEqual([])
    const graph = await staticGraph(app.root, await app.html("/single"))
    expect(graph.map(({ url }) => url)).not.toContain(manifest.islands.chunks["island-app"]!.js[0]!)
    expect(
      hamurInputs(metafile, graph, [
        "app/app.ts",
        "app/head.ts",
        "app/fetch.ts",
        "runtime/preload.ts",
        "adapter/index.ts",
      ]),
    ).toEqual([])
  })
})
