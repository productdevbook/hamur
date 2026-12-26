import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import { defineModule } from "hamur/kit"
import { buildFixture, type Fixture } from "../../../tests/utils/app.ts"
import { builtClient, mappingOf, releaseBuild, type BuildState, type Segment } from "./build-state.ts"
import { compileLibrary } from "./library.ts"
import { RENDER_CONTEXTS, renderImports } from "./segments.ts"

const ADAPTER = join(import.meta.dir, "..")
const CORE_FILE = /@qwik\.dev[\\/]core[\\/]dist[\\/](core[^\\/]*\.mjs)$/

let fixture: Fixture
let buildDir = ""
let state: BuildState
let symbols: NonNullable<ReturnType<typeof mappingOf>>
let clientMeta: Bun.BuildMetafile
let graphUrl: string | undefined
let serverMeta: Bun.BuildMetafile | undefined
let html = ""

const probe = defineModule({
  meta: { name: "qwik-build-probe" },
  setup(_options, hamur) {
    hamur.hooks.hook("build:manifest", (manifest, client) => {
      buildDir = hamur.options.buildDir
      clientMeta = client.metafile
      graphUrl = manifest.importMap?.["#hamur-chunk/graph"]
    })
    hamur.hooks.hook("build:server:config", (config) => {
      config.metafile = true
    })
    hamur.hooks.hook("build:done", (outputs) => {
      serverMeta = outputs.server.metafile
    })
  },
})

beforeAll(async () => {
  fixture = await buildFixture("qwik-build", {
    config: { use: [probe()] },
    async prepare(root) {
      const compiled = await compileLibrary(join(root, "qwik-badge"), ADAPTER)
      const dist = join(root, "node_modules/qwik-badge/dist")
      await mkdir(dist, { recursive: true })
      await writeFile(
        join(root, "node_modules/qwik-badge/package.json"),
        await readFile(join(root, "qwik-badge/package.json")),
      )
      await writeFile(join(dist, "badge.qwik.mjs"), compiled.get(join(root, "qwik-badge/src/badge.tsx"))!)
    },
  })
  state = builtClient(buildDir)!
  symbols = mappingOf(buildDir)!
  releaseBuild(buildDir)
  html = await fixture.html("/")
}, 180_000)

afterAll(async () => {
  await fixture?.close()
})

const segments = (): Segment[] => [...state.segments.values()]

async function filesBelow(dir: string, pattern: RegExp): Promise<string[]> {
  const names = (await readdir(dir, { recursive: true })) as string[]
  return names.filter((name) => pattern.test(name)).map((name) => join(dir, name))
}

test("the client metafile keeps its render imports after the project closes", () => {
  expect(builtClient(buildDir)).toBeUndefined()
  const imports = renderImports({ metafile: clientMeta, cwd: process.cwd() })
  expect(Object.keys(imports).some((key) => key.endsWith("/app/pages/index.tsx"))).toBe(true)
})

test("the fixture builds with a root other than the working directory", () => {
  expect(resolve(fixture.root)).not.toBe(process.cwd())
  expect(buildDir).toStartWith(fixture.root)
})

test("both builds take the core's production file and no other core file", () => {
  const coreInputs = (meta: Bun.BuildMetafile) =>
    [...new Set(Object.keys(meta.inputs).flatMap((key) => CORE_FILE.exec(key)?.[1] ?? []))].sort()
  expect(coreInputs(clientMeta)).toEqual(["core.prod.qwik.mjs"])
  expect(serverMeta).toBeDefined()
  expect(coreInputs(serverMeta!)).toEqual(["core.prod.qwik.mjs"])
  expect(Object.keys(serverMeta!.inputs).some((key) => key.endsWith("server.prod.mjs"))).toBe(true)
})

test("the mapping names a client chunk for every segment of the client graph, the app's and the library's", () => {
  const manifest = symbols
  const chunks = new Set(Object.keys(clientMeta.outputs).map((key) => key.replace(/^\.\//, "")))
  const inGraph = new Set(Object.keys(clientMeta.inputs).map((key) => resolve(process.cwd(), key)))
  const graphSegments = [...state.segments].filter(([path]) => inGraph.has(path))
  expect(graphSegments.length).toBeGreaterThan(0)
  for (const [, segment] of graphSegments) {
    expect(chunks.has(manifest.mapping[segment.symbol]!), segment.symbol).toBe(true)
    const output = clientMeta.outputs[`./${manifest.mapping[segment.symbol]}`]!
    expect(output.exports, segment.symbol).toContain(segment.symbol)
  }
  const origins = new Set(graphSegments.map(([, segment]) => segment.origin))
  expect(origins).toContain("app/pages/index.tsx")
  expect(origins).toContain("node_modules/qwik-badge/dist/badge.qwik.mjs")
  expect(manifest.manifestHash).toMatch(/^[0-9a-f]{8}$/)
})

test("a file or folder whose name holds .. builds, its segments in the mapping", () => {
  const { mapping } = symbols
  for (const origin of ["app/pages/[...slug].tsx", "app/pages/gallery/@modal/(..)photo/[id].tsx"]) {
    const symbols = segments()
      .filter((segment) => segment.origin === origin)
      .map((segment) => segment.symbol)
    expect(symbols.length, origin).toBeGreaterThan(1)
    for (const symbol of symbols) expect(mapping[symbol], `${origin} ${symbol}`).toMatch(/\.js$/)
  }
})

test("a default-exported component$ gets the segment <file>_<folder>_component_<hash>.js", () => {
  const names = [...state.segments]
    .filter(([, segment]) => segment.origin === "app/pages/index.tsx")
    .map(([file]) => basename(file))
  expect(
    names.some((name) => /^index\.tsx_pages_component_\w+\.js$/.test(name)),
    names.join(", "),
  ).toBe(true)
})

test("renderImports maps the page to its render segment and that segment to the child it imports by name, and lists no onClick$ segment", () => {
  const imports = renderImports({ metafile: clientMeta, cwd: process.cwd() })
  const keyOf = (path: string) => Object.keys(clientMeta.inputs).find((key) => resolve(process.cwd(), key) === path)
  const all = [...state.segments]
  const of = (origin: string, pick: (segment: Segment) => boolean) =>
    all.filter(([, segment]) => segment.origin === origin && pick(segment)).map(([path]) => keyOf(path)!)
  const render = (origin: string) => of(origin, (segment) => segment.ctxName === "component$")
  const fileOf = (origin: string) => keyOf(all.find(([, segment]) => segment.origin === origin)![1].file)!
  expect(render("app/pages/index.tsx")).toHaveLength(1)
  expect(imports[fileOf("app/pages/index.tsx")]).toEqual(render("app/pages/index.tsx"))
  expect(render("app/pages/_Editor.tsx")).toHaveLength(1)
  expect(imports[render("app/pages/index.tsx")[0]!]).toContain(render("app/pages/_Editor.tsx")[0]!)
  expect(imports[fileOf("app/pages/_Editor.tsx")]).toBeUndefined()
  const clicks = of("app/pages/index.tsx", (segment) => segment.ctxKind === "eventHandler")
  expect(clicks.length).toBeGreaterThan(0)
  const listed = Object.values(imports).flat()
  for (const click of clicks) expect(listed).not.toContain(click)
  for (const [path, segment] of all)
    if (listed.includes(keyOf(path)!)) expect(RENDER_CONTEXTS.has(segment.ctxName), segment.ctxName).toBe(true)
})

test("a page that imports one component from an export * barrel of three lists that one render segment; a page that imports all lists the three", () => {
  const imports = renderImports({ metafile: clientMeta, cwd: process.cwd() })
  const keyOf = (path: string) => Object.keys(clientMeta.inputs).find((key) => resolve(process.cwd(), key) === path)
  const all = [...state.segments]
  const renderOf = (origin: string) =>
    all
      .filter(([, segment]) => segment.origin === origin && segment.ctxName === "component$")
      .map(([path]) => keyOf(path)!)
  const shelf = ["One", "Two", "Three"].map((name) => renderOf(`app/components/shelf/${name}.tsx`)[0]!)
  const listed = (page: string) =>
    (imports[renderOf(`app/pages/${page}.tsx`)[0]!] ?? []).filter((key) => shelf.includes(key)).sort()
  expect(listed("shelf-one")).toEqual([shelf[0]!])
  expect(listed("shelf-all")).toEqual([...shelf].sort())
})

test("the chunk graph holds the render edges and the chunk of the index route", async () => {
  expect(graphUrl).toBeDefined()
  const response = await fixture.fetch(graphUrl!)
  expect(response.headers.get("content-type")).toContain("application/json")
  const graph = (await response.json()) as {
    render?: Record<string, number[]>
    routes?: Record<string, number>
  }
  expect(graph.routes?.index).toBeNumber()
  expect(graph.render?.[String(graph.routes!.index)]?.length).toBeGreaterThan(0)
})

test("a _ component file beside a page, with no default export, builds and renders", () => {
  expect(html).toContain('id="editor"')
})

test("the library's .qwik.mjs is split again into segments of its own", () => {
  const library = segments().filter((segment) => segment.origin.endsWith("qwik-badge/dist/badge.qwik.mjs"))
  expect(library.length).toBeGreaterThan(1)
})

test("the server renders with the manifest set, and every chunk#symbol it wrote is in the mapping", () => {
  const manifest = symbols
  expect(html).toContain("<hamur-app")
  expect(html).toContain(`q:manifest-hash="${manifest.manifestHash}"`)
  const written = [...html.matchAll(/q-[ewd]:[\w-]+="([^"]+)"/g)].flatMap(([, value]) =>
    [...value!.matchAll(/([\w.-]+\.js)#(s_\w+)/g)].map(([, chunk, symbol]) => ({ chunk: chunk!, symbol: symbol! })),
  )
  expect(written.length).toBeGreaterThan(0)
  for (const { chunk, symbol } of written) expect(manifest.mapping[symbol], symbol).toBe(chunk)
})

test("no __EXPERIMENTAL__.<name> read is left in either output", async () => {
  const files = [
    ...(await filesBelow(join(fixture.root, ".output/public"), /\.js$/)),
    ...(await filesBelow(join(fixture.root, ".output/server"), /\.mjs$/)),
  ]
  expect(files.length).toBeGreaterThan(1)
  for (const file of files) expect(await readFile(file, "utf8"), file).not.toMatch(/__EXPERIMENTAL__\.\w/)
})

test("the production client registers no dev symbol", async () => {
  const files = await filesBelow(join(fixture.root, ".output/public"), /\.js$/)
  expect(files.length).toBeGreaterThan(1)
  for (const file of files) {
    const text = await readFile(file, "utf8")
    expect(text, file).not.toContain("registerSymbols")
    expect(text, file).not.toContain("__hamurQwik")
    expect(text, file).not.toContain("/_hamur/qwik/")
  }
})
