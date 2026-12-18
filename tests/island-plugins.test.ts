import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { basename, join } from "node:path"
import { parse } from "../packages/hamur/src/shared/serialize.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { staticGraph, type GraphFile } from "./utils/static-graph.ts"

const I18N = "@hamur/i18n/src/runtime/plugin.ts"
const CONTENT = "@hamur/content/src/runtime/page-plugin.ts"
const SEO = "@hamur/seo/src/runtime/schema-plugin.ts"
const PROSE = "@hamur/content/src/runtime/prose-plugin.ts"

/** An input of the client metafile from the source of `@hamur/i18n`. */
const I18N_SOURCE = /\/i18n\/src\//

interface IslandPayload {
  plugins?: string[]
  modules?: Record<string, unknown>
}

const payloadOf = (html: string): IslandPayload => {
  const text = /<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)?.[1]
  if (text === undefined) throw new Error("the document has no payload")
  return parse(text) as IslandPayload
}

const preloads = (html: string) =>
  [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(([, href]) => basename(href!))

describe("an island page runs the client plugins its islands can read · i18n, content and seo", () => {
  let app: Fixture
  let metafile: Bun.BuildMetafile

  beforeAll(async () => {
    app = await buildFixture("island-plugins", {
      config: { hooks: { "build:done": ({ client }) => void (metafile = client.metafile!) } },
    })
  }, 240_000)
  afterAll(() => app?.close())

  const outputs = () => new Map(Object.entries(metafile.outputs).map(([path, output]) => [basename(path), output]))

  /** The chunks `entry` reaches through static imports, itself included. */
  const reached = (entry: string, seen = new Set<string>()) => {
    if (seen.has(entry)) return seen
    seen.add(entry)
    for (const { path, kind } of outputs().get(entry)?.imports ?? [])
      if (kind === "import-statement") reached(basename(path), seen)
    return seen
  }

  /** The chunks only the three plugins' own chunks reach: the code no island and no runtime loads. */
  const pluginOwned = () => {
    const plugins = [I18N, CONTENT, SEO].map(pluginChunk)
    const others = new Set(
      [...outputs()]
        .filter(([name, output]) => output.entryPoint && name.endsWith(".js") && !plugins.includes(name))
        .flatMap(([name]) => [...reached(name)]),
    )
    return [...new Set(plugins.flatMap((name) => [...reached(name)]))].filter((name) => !others.has(name))
  }

  /** `file:input` for each file of the graph whose output holds an input of `@hamur/i18n`. */
  const i18nInputs = (files: GraphFile[]) =>
    files.flatMap(({ url }) =>
      Object.keys(outputs().get(basename(url))?.inputs ?? {})
        .filter((input) => I18N_SOURCE.test(input.replaceAll("\\", "/")))
        .map((input) => `${url}:${input}`),
    )

  /** The file names of the chunks whose inputs are the islands' messages of a locale (`#hamur/i18n/<code>/_islands`). */
  const messageChunks = () =>
    Object.entries(metafile.outputs)
      .filter(([, output]) =>
        Object.keys(output.inputs).some((input) => /\/i18n\/[^/]+\/_islands(?:\.\w+)?$/.test(input)),
      )
      .map(([path]) => basename(path))

  /** The file name of the chunk whose entry point is the plugin `file` names. */
  const pluginChunk = (file: string) => {
    const tail = file.replace(/^@hamur\//, "/")
    const found = Object.entries(metafile.outputs).find(
      ([path, output]) => path.endsWith(".js") && output.entryPoint?.replaceAll("\\", "/").endsWith(tail),
    )
    if (!found) throw new Error(`no chunk has the entry point ${tail}`)
    return basename(found[0])
  }

  test("a page whose island reads none of them ships none of their code, no plugin, no module data and no messages", async () => {
    const html = await app.html("/plain")
    expect(html).toContain('component="#hamur-chunk/islands/Counter"')
    const payload = payloadOf(html)
    expect(payload.plugins).toBeUndefined()
    expect(Object.keys(payload.modules ?? {})).not.toContain("i18n")
    expect(Object.keys(payload.modules ?? {})).not.toContain("i18nCatalog")
    const graph = await staticGraph(app.root, html)
    expect(pluginOwned()).toContain(pluginChunk(CONTENT))
    expect(graph.map(({ url }) => basename(url)).filter((name) => pluginOwned().includes(name))).toEqual([])
    expect(i18nInputs(graph)).toEqual([])
    expect(messageChunks().length).toBeGreaterThan(0)
    expect(preloads(html).filter((name) => messageChunks().includes(name))).toEqual([])
  })

  test("an island that calls useI18n gets the i18n plugin and its messages", async () => {
    const html = await app.html("/fr/translated")
    const payload = payloadOf(html)
    expect(payload.plugins).toEqual([I18N])
    const graph = (await staticGraph(app.root, html)).map(({ url }) => basename(url))
    expect(graph).toContain(pluginChunk(I18N))
    expect(graph).not.toContain(pluginChunk(SEO))
    expect(graph).not.toContain(pluginChunk(CONTENT))
    expect(preloads(html).filter((name) => messageChunks().includes(name))).toHaveLength(1)
  })

  test("an island that renders a Link gets the i18n plugin only, and the server wrote the localized path", async () => {
    const html = await app.html("/fr/linked")
    expect(payloadOf(html).plugins).toEqual([I18N])
    expect(html).toMatch(/<a [^>]*href="\/fr\/plain"/)
    expect((await staticGraph(app.root, html)).map(({ url }) => basename(url))).toContain(pluginChunk(I18N))
  })

  test("an island that calls useSchemaOrg gets the seo plugin only", async () => {
    const html = await app.html("/schema")
    expect(payloadOf(html).plugins).toEqual([SEO])
    const graph = (await staticGraph(app.root, html)).map(({ url }) => basename(url))
    expect(graph).toContain(pluginChunk(SEO))
    expect(graph).not.toContain(pluginChunk(I18N))
  })

  test("an island that calls useSearchCollection renders on the server with the status idle", async () => {
    const response = await app.fetch("/search", { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('<p id="status">idle</p>')
  })

  test("a page with a server island gets every plugin an island can read, since its answer brings islands", async () => {
    const html = await app.html("/shared")
    expect([...(payloadOf(html).plugins ?? [])].sort()).toEqual([CONTENT, I18N, PROSE, SEO].sort())
  })
})

describe("an html island page of an app with content.search", () => {
  let app: Fixture
  let metafile: Bun.BuildMetafile

  beforeAll(async () => {
    app = await buildFixture("islands-html-search", {
      config: { hooks: { "build:done": ({ client }) => void (metafile = client.metafile!) } },
    })
  }, 240_000)
  afterAll(() => app?.close())

  test("runs no plugin for the search and loads neither the islands' app nor the index at start", async () => {
    const html = await app.html("/")
    expect(html).toContain('component="#hamur-chunk/islands/Search"')
    expect(payloadOf(html).plugins).toBeUndefined()
    const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as {
      islands: { chunks: Record<string, { js: string[] }> }
    }
    const graph = (await staticGraph(app.root, html)).map(({ url }) => url)
    expect(graph).toContain(manifest.islands.chunks["islands/Search"]!.js[0]!)
    expect(graph).not.toContain(manifest.islands.chunks["island-app"]!.js[0]!)
    const indexes = Object.entries(metafile.outputs)
      .filter(([, output]) =>
        Object.keys(output.inputs).some((input) =>
          /\/content\/search-index\/docs\.json/.test(input.replaceAll("\\", "/")),
        ),
      )
      .map(([path]) => basename(path))
    expect(indexes).not.toEqual([])
    expect(graph.map((url) => basename(url)).filter((name) => indexes.includes(name))).toEqual([])
  })

  /** The files under `.output/<dir>` with `text` in them. */
  const holding = async (dir: string, text: string) => {
    const root = join(app.root, ".output", dir)
    const files = (await readdir(root, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
    const texts = await Promise.all(
      files.map(async ({ name, parentPath }) => ({ name, text: await readFile(join(parentPath, name), "utf8") })),
    )
    return texts.filter((file) => file.text.includes(text)).map(({ name }) => name)
  }

  test("the index is in the client build and in no file of the server build", async () => {
    expect(await holding("server", "Zebrafinch")).not.toEqual([])
    // Only the index folds its terms to lower case.
    expect(await holding("public", "zebrafinch")).not.toEqual([])
    expect(await holding("server", "zebrafinch")).toEqual([])
  })

  test("a search on the server rejects with HAMUR_E5390", async () => {
    expect(await app.html("/on-server")).toContain('<p id="code">HAMUR_E5390</p>')
  })
})
