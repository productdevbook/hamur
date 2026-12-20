import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { checkCeiling, gzipSizes, staticGraph } from "./utils/static-graph.ts"

/** JS gzipped file by file, the document's static graph, of a react app with `ssr: false` and one page. */
const REACT_PAGE_CEILING = 170_000

/** What runs a `load` and what shows the HTML of a server-only component, which this app has none of. */
const LEFT_OUT = [
  "hamur/src/app/client-loader.ts",
  "hamur/src/app/loader.ts",
  "hamur/src/app/loader-cache.ts",
  "hamur/src/app/url-reads.ts",
  "hamur/src/app/server-component.ts",
  "adapter-react/src/runtime/component-client.ts",
]

describe("a static react app of one page with ssr: false", () => {
  let app: Fixture
  let metafile: Bun.BuildMetafile

  beforeAll(async () => {
    app = await buildFixture("static-spa-react", {
      config: { hooks: { "build:done": ({ client }) => void (metafile = client.metafile!) } },
    })
  }, 240_000)
  afterAll(() => app?.close())

  test("its client holds no code of the parts it does not use", () => {
    const held = new Set(
      Object.values(metafile.outputs).flatMap(({ inputs }) =>
        Object.entries(inputs).flatMap(([path, { bytesInOutput }]) =>
          bytesInOutput > 0 ? [path.replaceAll("\\", "/")] : [],
        ),
      ),
    )
    expect([...held].some((path) => path.endsWith("hamur/src/runtime/client.ts"))).toBe(true)
    expect(LEFT_OUT.filter((left) => [...held].some((path) => path.endsWith(left)))).toEqual([])
  })

  test("its page stays under the ceiling", async () => {
    const graph = await staticGraph(app.root, await app.html("/"))
    expect(graph.length).toBeGreaterThan(0)
    const sum = gzipSizes(graph).reduce((total, { bytes }) => total + bytes, 0)
    console.log(`size: react ssr: false /: ${graph.length} files, ${sum} B gzipped`)
    checkCeiling("/", graph, REACT_PAGE_CEILING)
  })
})
