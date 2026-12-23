import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { PARTS, writeManyPages, writeManyPagesAndIsland } from "./utils/many-pages.ts"
import { staticGraph } from "./utils/static-graph.ts"

const RUNTIME = "#hamur/islands"
const APP = "hamur/src/runtime/island-app.ts"
const LIBRARY = "adapter-react/src/runtime/island.ts"
/** What an island page has loaded at each step, by the end of each chunk's entry point: the island app and the library load before an island of React. */
const ISLAND_STEPS = [
  [RUNTIME],
  [RUNTIME, APP],
  [RUNTIME, APP, LIBRARY],
  [RUNTIME, APP, LIBRARY, "app/islands/Box.jsx"],
]

function loadedModules({ outputs }: Bun.BuildMetafile, entries: readonly string[]): Set<string> {
  const name = (path: string) => path.replace(/^\.\//, "")
  const chunks = new Map(Object.entries(outputs).map(([path, chunk]) => [name(path), chunk]))
  const loaded = new Set(
    entries.map((entry) => {
      const found = [...chunks].find(([, { entryPoint }]) => entryPoint?.endsWith(entry))
      if (!found) throw new Error(`no chunk for ${entry}`)
      return found[0]
    }),
  )
  for (const path of loaded)
    for (const { path: to, kind } of chunks.get(path)!.imports)
      if (kind === "import-statement" && chunks.has(name(to))) loaded.add(name(to))
  const modules = [...loaded].flatMap((path) =>
    Object.entries(chunks.get(path)!.inputs).flatMap(([input, { bytesInOutput }]) => (bytesInOutput ? [input] : [])),
  )
  return new Set(modules.filter((input) => !input.includes("#hamur/core-")))
}

test("the core gives an island's chunks no module they did not load without it", async () => {
  const build = spyOn(Bun, "build")
  const clients: Bun.BuildMetafile[] = []
  let app: Fixture | undefined
  try {
    app = await buildFixture("basic-react", {
      prepare: writeManyPagesAndIsland,
      config: { build: { minChunkSize: 0 } },
    })
    for (const { value } of build.mock.results) {
      const { metafile } = (await value) as Bun.BuildOutput
      if (Object.values(metafile?.outputs ?? {}).some(({ entryPoint }) => entryPoint?.endsWith("#hamur/islands")))
        clients.push(metafile!)
    }
  } finally {
    build.mockRestore()
    await app?.close()
  }
  expect(clients).toHaveLength(2)
  for (const step of ISLAND_STEPS) {
    const [before, after] = clients.map((metafile) => loadedModules(metafile, step))
    expect(
      [...after!].filter((input) => !before!.has(input)),
      step.at(-1),
    ).toEqual([])
  }
}, 240_000)

describe("an app of many pages that share modules", () => {
  let app: Fixture
  let metafile: Bun.BuildMetafile
  beforeAll(async () => {
    app = await buildFixture("basic-react", {
      prepare: writeManyPages,
      config: { hooks: { "build:done": ({ client }) => void (metafile = client.metafile!) } },
    })
  }, 240_000)
  afterAll(() => app?.close())

  test("a page's document loads a few scripts, not one for each shared module", async () => {
    for (const path of ["/", "/p1", "/p23"]) {
      const files = await staticGraph(app.root, await app.html(path))
      expect(files.length, files.map(({ url }) => url).join("\n")).toBeLessThan(PARTS)
    }
  })

  test("a page links the app's stylesheets once each and no other", async () => {
    const html = await app.html("/p1")
    const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((match) => match[1]!)
    const texts = await Promise.all(links.map(async (url) => (await app.fetch(url)).text()))
    expect(texts.join("\n").match(/color:/g)).toHaveLength(2)
  })

  test("nothing of the build's own modules is published", async () => {
    expect(Object.values(metafile.outputs).map(({ entryPoint }) => entryPoint)).not.toContain(
      "hamur-virtual:#hamur/core-libraries",
    )
  })
})
