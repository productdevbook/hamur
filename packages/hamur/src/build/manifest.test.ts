import { afterEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join, resolve } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import {
  APP_MODULES_INPUT,
  CLIENT_ENTRY_INPUT,
  createManifest,
  entryImports,
  noVirtualOutput,
  unlinkRepeatedStyles,
} from "./manifest.ts"
import { chunkClosure } from "../runtime/chunk-closure.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { Manifest } from "./context.ts"
import type { ChunkGraph } from "../runtime/preload.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const files = {
  "app/plugins/theme.ts": `import "../assets/global.css"; export default () => {};`,
  "app/assets/global.css": `html{--global-mark:1}`,
  "app/assets/main.css": `h1{--main-mark:1}`,
  "app/assets/about.css": `.about-only{--about-mark:1}`,
  "app/layouts/default.ts": `import "../assets/main.css"; export default ({ children }: { children: string }) => children;`,
  "app/layouts/alt.ts": `export default ({ children }: { children: string }) => children;`,
  "app/pages/about.ts": `import "../assets/about.css"; export default () => "about";`,
  "app/pages/alt.ts": `export const meta = { layout: "alt" }; export default () => "alt";`,
}

async function build(extra: Record<string, string> = {}, minChunkSize = 0) {
  const app = await createApp(
    { ...files, ...extra },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { minChunkSize: ${minChunkSize} } }));`,
  )
  apps.push(app)
  return { app, build: async () => buildClient(await createContext({ rootDir: app.root })) }
}

const MARKS = ["--global-mark", "--main-mark", "--about-mark"]

/** Each CSS key of the chunk graph the build wrote, and the URL of its file. */
async function graphCss(root: string, manifest: Manifest): Promise<Record<string, string>> {
  const url = manifest.importMap!["#hamur-chunk/graph"]!
  const graph = (await Bun.file(join(root, ".output/public", url)).json()) as ChunkGraph
  return Object.fromEntries(Object.entries(graph.css).map(([key, at]) => [key, `/_hamur/${graph.styles[at]}.css`]))
}

test.each([0, 16384])(
  "the global CSS is the app modules' bundle, and each layout and route links only its own chunk's CSS (minChunkSize %d)",
  async (minChunkSize) => {
    const { app, build: run } = await build({}, minChunkSize)
    const { manifest } = await run()
    const read = async (urls: string[]) => {
      expect(urls).toHaveLength(1)
      const text = await Bun.file(join(app.root, ".output/public", urls[0]!)).text()
      return MARKS.filter((mark) => text.includes(mark))
    }
    expect(manifest.css).toEqual(manifest.app!.css)
    expect(await read(manifest.css)).toEqual(["--global-mark"])
    expect(await read(manifest.layouts!.default!.css)).toEqual(["--main-mark"])
    expect(await read(manifest.routes.about!.css)).toEqual(["--about-mark"])
    expect(manifest.layouts!.alt!.css).toEqual([])
    expect(manifest.routes.alt!.css).toEqual([])
    expect(manifest.app!.js.length).toBeGreaterThan(0)
    expect(manifest.app!.js).not.toContain(manifest.entry)

    const output = await readdir(join(app.root, ".output/public/_hamur"))
    const listed = new Set(
      [
        ...manifest.css,
        ...Object.values(manifest.layouts!).flatMap((layout) => layout.css),
        ...Object.values(manifest.routes).flatMap((route) => route.css),
      ].map((url) => url.split("/").at(-1)),
    )
    expect(output.filter((file) => file.endsWith(".css")).filter((file) => !listed.has(file))).toEqual([])

    const css = await graphCss(app.root, manifest)
    expect(css.app).toBe(manifest.css[0]!)
    expect(css["layout/default"]).toBe(manifest.layouts!.default!.css[0]!)
    expect(css["route/about"]).toBe(manifest.routes.about!.css[0]!)
    expect(Object.keys(css).sort()).toEqual(["app", "layout/default", "route/about"])
    expect(Object.values(manifest.importMap!).some((url) => url.endsWith(".css"))).toBe(false)
  },
)

test("a pending component's chunk and CSS are listed under each route it covers", async () => {
  const { app, build: run } = await build({
    "app/assets/pending.css": `.pending-only{--pending-mark:1}`,
    "app/pages/dash.ts": `export default ({ children }: { children: string }) => children;`,
    "app/pages/dash/_pending.ts": `import "../../assets/pending.css"; export default () => "loading";`,
    "app/pages/dash/a.ts": `export default () => "a";`,
  })
  const { manifest } = await run()
  expect(Object.keys(manifest.pending ?? {})).toEqual(["dash-a"])
  const assets = manifest.pending!["dash-a"]!
  expect(assets.js.length).toBeGreaterThan(0)
  expect(assets.js).not.toEqual(manifest.routes["dash-a"]!.js)
  expect(await Bun.file(join(app.root, ".output/public", assets.css[0]!)).text()).toContain("--pending-mark")
  expect((await graphCss(app.root, manifest))["pending/dash-a"]).toBe(assets.css[0]!)
})

test.each([0, 16384])("the manifest lists the chunk of each client plugin (minChunkSize %d)", async (minChunkSize) => {
  const { build: run } = await build(
    {
      "app/plugins/analytics.client.ts": `export default () => { (globalThis as any).analytics = "client"; };`,
      "app/plugins/seed.server.ts": `export default () => { (globalThis as any).seed = "server"; };`,
    },
    minChunkSize,
  )
  const { manifest } = await run()
  expect(manifest.plugins!.js.length).toBeGreaterThan(0)
  expect(manifest.plugins!.js).not.toContain(manifest.entry)
  expect(manifest.plugins!.css).toEqual([])
})

test.each([0, 16384])(
  "the manifest lists the chunk of each shared loader the browser awaits (minChunkSize %d)",
  async (minChunkSize) => {
    const { build: run } = await build(
      {
        "app/pages/post.ts": `export default () => "post";`,
        "app/pages/post.load.ts": `export const load = () => ({ title: "post" }); export const head = () => ({ title: "post" });`,
        "app/layouts/wide.ts": `export default ({ children }: { children: string }) => children;`,
        "app/layouts/wide.load.ts": `export const load = () => ({ wide: true });`,
      },
      minChunkSize,
    )
    const { manifest } = await run()
    expect(manifest.loaders!.post!.js.length).toBeGreaterThan(0)
    expect(manifest.loaders!["layout:wide"]!.js.length).toBeGreaterThan(0)
    expect(Object.keys(manifest.loaders!).sort()).toEqual(["layout:wide", "post"])
    expect(manifest.loaders!.post!.js).not.toEqual(manifest.routes.post!.js)
  },
)

test.each([0, 16384])(
  "CSS that the client entry reaches through static imports fails the build (minChunkSize %d)",
  async (minChunkSize) => {
    const { build: run } = await build(
      {
        "node_modules/@hamur/adapter-fake/client.js": `import "./runtime.js"; export const hydrate = () => {}; export const mount = () => {}; export const update = () => {};`,
        "node_modules/@hamur/adapter-fake/runtime.js": `import "./runtime.css"; export const x = 1;`,
        "node_modules/@hamur/adapter-fake/runtime.css": `.runtime{color:red}`,
      },
      minChunkSize,
    )
    await expect(run()).rejects.toThrow(
      "HAMUR_E1441 The client entry imports node_modules/@hamur/adapter-fake/runtime.css through node_modules/@hamur/adapter-fake/runtime.js; import CSS from a plugin, layout or page.",
    )
  },
)

test("a client build with no output for a virtual entry names each entry point Bun reported", () => {
  const metafile = {
    inputs: {},
    outputs: {
      "./a.js": { bytes: 1, inputs: {}, imports: [], exports: [], entryPoint: "app/registration.ts" },
      "./b.js": { bytes: 1, inputs: {}, imports: [], exports: [], entryPoint: "hamur-virtual:#hamur/route-chunks" },
      "./c.js": { bytes: 1, inputs: {}, imports: [], exports: [] },
    },
  } as unknown as Bun.BuildMetafile
  expect(noVirtualOutput(metafile, CLIENT_ENTRY_INPUT)).toBe(
    "The client build produced no output for #hamur/client-entry: no output has the entry point hamur-virtual:#hamur/client-entry; Bun reported the entry points app/registration.ts, hamur-virtual:#hamur/route-chunks.",
  )
})

describe("records of their own files and the chunk table", () => {
  type Outputs = Bun.BuildMetafile["outputs"]
  const output = (imports: Array<[string, Bun.ImportKind]>, entryPoint?: string): Outputs[string] => ({
    bytes: 1,
    inputs: {},
    exports: [],
    imports: imports.map(([path, kind]) => ({ path, kind })),
    ...(entryPoint ? { entryPoint } : {}),
  })
  const page = (name: string): RouteRecord => ({
    name,
    path: `/${name}`,
    file: resolve(`/app/pages/${name}.ts`),
    children: [],
  })

  test("on a diamond each record lists its own file, and chunks lists each edge once in first import order", () => {
    const outputs: Outputs = {
      "./entry.js": output(
        [
          ["./app.js", "import-statement"],
          ["./a.js", "dynamic-import"],
        ],
        CLIENT_ENTRY_INPUT,
      ),
      "./app.js": output([], APP_MODULES_INPUT),
      "./a.js": output(
        [
          ["./c.js", "import-statement"],
          ["./b.js", "import-statement"],
          ["./c.js", "import-statement"],
          ["./entry.js", "import-statement"],
        ],
        resolve("/app/pages/a.ts"),
      ),
      "./b.js": output([["./d.js", "import-statement"]]),
      "./c.js": output([["./d.js", "import-statement"]]),
      "./d.js": output([]),
      "./lazy.js": output([["./d.js", "import-statement"]], resolve("/app/utils/lazy.ts")),
    }
    const manifest = createManifest({
      metafile: { inputs: {}, outputs },
      routes: [page("a")],
      publicPath: "/_hamur/",
    })
    expect(manifest.app).toEqual({ js: ["/_hamur/app.js"], css: [] })
    expect(manifest.routes).toEqual({ a: { js: ["/_hamur/a.js"], css: [] } })
    expect(manifest.chunks).toEqual({
      urls: ["/_hamur/a.js", "/_hamur/app.js", "/_hamur/b.js", "/_hamur/c.js", "/_hamur/d.js"],
      keys: ["", "", "", "", ""],
      imports: [[3, 2], [], [4], [4], []],
    })
    expect(chunkClosure(manifest, manifest.routes.a!.js)).toEqual([
      "/_hamur/d.js",
      "/_hamur/c.js",
      "/_hamur/b.js",
      "/_hamur/a.js",
    ])
  })

  test("serverStyles names the CSS file of each style-only entry, none for an entry with no CSS, and is absent when no entry has any", () => {
    const entry = (css?: string) => ({ ...output([], undefined), ...(css ? { cssBundle: css } : {}) })
    const outputs: Outputs = {
      "./entry.js": output([], CLIENT_ENTRY_INPUT),
      "./app.js": output([], APP_MODULES_INPUT),
      "./note.js": { ...entry("./note.css"), entryPoint: resolve("/app/.hamur/server-styles/component-Note.js") },
      "./cart.js": { ...entry("./cart.css"), entryPoint: resolve("/app/.hamur/server-styles/island-Cart.js") },
      "./bare.js": { ...entry(), entryPoint: resolve("/app/.hamur/server-styles/island-Bare.js") },
    }
    const styled = (names: Array<"Note" | "Cart" | "Bare">) =>
      createManifest({
        metafile: { inputs: {}, outputs },
        routes: [],
        publicPath: "/_hamur/",
        serverStyles: names.map((name) => ({
          kind: name === "Note" ? "component" : "island",
          name,
          file: resolve(`/app/.hamur/server-styles/${name === "Note" ? "component" : "island"}-${name}.js`),
        })),
      })
    expect(styled(["Note", "Cart", "Bare"]).serverStyles).toEqual({
      components: { Note: ["/_hamur/note.css"] },
      islands: { Cart: ["/_hamur/cart.css"] },
    })
    expect(styled(["Bare"]).serverStyles).toBeUndefined()
    expect(styled([]).serverStyles).toBeUndefined()
  })

  test("documentComponents is absent without component files, and empty when the client build holds no list of them", () => {
    const outputs: Outputs = {
      "./entry.js": output([], CLIENT_ENTRY_INPUT),
      "./app.js": output([], APP_MODULES_INPUT),
    }
    const named = (documentComponents: Array<{ name: string; file: string }>) =>
      createManifest({ metafile: { inputs: {}, outputs }, routes: [], publicPath: "/_hamur/", documentComponents })
        .documentComponents
    expect(named([])).toBeUndefined()
    expect(named([{ name: "alert", file: resolve("/app/components/content/Alert.ts") }])).toEqual({})
  })

  test("a document component named constructor gets its stylesheet when the client holds no chunk of it", () => {
    const file = resolve("/app/.hamur/server-styles/document-constructor.js")
    const manifest = createManifest({
      metafile: {
        inputs: {},
        outputs: {
          "./entry.js": output([], CLIENT_ENTRY_INPUT),
          "./app.js": output([], APP_MODULES_INPUT),
          "./constructor.js": { ...output([], file), cssBundle: "./constructor.css" },
        },
      },
      routes: [],
      publicPath: "/_hamur/",
      serverStyles: [{ kind: "document", name: "constructor", file }],
    })
    expect(Object.entries(manifest.documentComponents!)).toEqual([
      ["constructor", { js: [], css: ["/_hamur/constructor.css"] }],
    ])
  })

  test("the app record lists, after the app chunk, each chunk the entry imports statically and no chunk the entry imports with import()", () => {
    const outputs: Outputs = {
      "./entry.js": output(
        [
          ["./app.js", "dynamic-import"],
          ["./shared.js", "import-statement"],
          ["./lazy.js", "dynamic-import"],
        ],
        CLIENT_ENTRY_INPUT,
      ),
      "./app.js": output([], APP_MODULES_INPUT),
      "./shared.js": output([["./base.js", "import-statement"]]),
      "./base.js": output([]),
      "./lazy.js": output([["./shared.js", "import-statement"]], resolve("/app/utils/lazy.ts")),
      "./a.js": output([["./base.js", "import-statement"]], resolve("/app/pages/a.ts")),
    }
    const manifest = createManifest({
      metafile: { inputs: {}, outputs },
      routes: [page("a")],
      publicPath: "/_hamur/",
    })
    expect(manifest.app).toEqual({ js: ["/_hamur/app.js", "/_hamur/shared.js"], css: [] })
    expect(chunkClosure(manifest, [...manifest.app!.js, ...manifest.routes.a!.js])).toEqual([
      "/_hamur/app.js",
      "/_hamur/base.js",
      "/_hamur/shared.js",
      "/_hamur/a.js",
    ])
  })

  test("chunks.keys holds by position each file's chunk key, the specifier after #<appId>-chunk/, and an empty key for a file without one", () => {
    const outputs: Outputs = {
      "./entry.js": output([["./app.js", "import-statement"]], CLIENT_ENTRY_INPUT),
      "./app.js": output([["./shared.js", "import-statement"]], APP_MODULES_INPUT),
      "./a.js": output([["./shared.js", "import-statement"]], resolve("/app/pages/a.ts")),
      "./shared.js": output([]),
    }
    const manifest = createManifest({
      metafile: { inputs: {}, outputs },
      routes: [page("a")],
      publicPath: "/_hamur/",
      chunkURLs: {
        "#my-chunk-chunk/entry": "/_hamur/entry.js",
        "#my-chunk-chunk/1a2b3c4d": "/_hamur/a.js",
        "#my-chunk-chunk/islands/vue/Card": "/_hamur/shared.js",
      },
    })
    const { urls, keys } = manifest.chunks!
    expect(keys).toHaveLength(urls.length)
    expect(Object.fromEntries(urls.map((url, at) => [url, keys[at]]))).toEqual({
      "/_hamur/a.js": "1a2b3c4d",
      "/_hamur/shared.js": "islands/vue/Card",
      "/_hamur/app.js": "",
    })
  })

  test("foreignIslands holds what reaches an island reference: a dynamic import, a slot's page under its owner, a not-found component apart from its page; a dynamic import of another page is that page's", () => {
    const withInputs = (base: Outputs[string], inputs: string[]): Outputs[string] => ({
      ...base,
      inputs: Object.fromEntries(inputs.map((input) => [input, { bytesInOutput: 1 }])),
    })
    const vue = "/app/.hamur/islands/vue/Counter.ts"
    const outputs: Outputs = {
      "./entry.js": output([["./app.js", "import-statement"]], CLIENT_ENTRY_INPUT),
      "./app.js": output([], APP_MODULES_INPUT),
      "./lazy.js": output([["./chart.js", "dynamic-import"]], resolve("/app/pages/lazy.ts")),
      "./chart.js": withInputs(output([], resolve("/app/components/Chart.ts")), [vue]),
      "./link.js": output([["./held.js", "dynamic-import"]], resolve("/app/pages/link.ts")),
      "./held.js": withInputs(output([], resolve("/app/pages/held.ts")), [vue]),
      "./owner.js": output([], resolve("/app/pages/owner.ts")),
      "./side.js": withInputs(output([], resolve("/app/pages/@side/panel.ts")), [vue]),
      "./missing.js": withInputs(output([], resolve("/app/pages/_not-found.ts")), [vue]),
    }
    const owner: RouteRecord = {
      ...page("owner"),
      notFound: resolve("/app/pages/_not-found.ts"),
      slots: { side: { routes: [{ ...page("panel"), file: resolve("/app/pages/@side/panel.ts") }], intercepts: [] } },
    }
    const seen: Array<[string, string[]]> = []
    const manifest = createManifest({
      metafile: { inputs: {}, outputs },
      routes: [page("lazy"), page("link"), page("held"), owner],
      notFound: resolve("/app/pages/_not-found.ts"),
      publicPath: "/_hamur/",
      reference: (input) => (input === vue ? "vue" : undefined),
      onForeign: (key, libraries) => void seen.push([key, libraries]),
    })
    expect(manifest.foreignIslands?.toSorted()).toEqual([":not-found", "held", "lazy", "owner", "owner:not-found"])
    expect(seen).toContainEqual(["lazy", ["vue"]])
  })

  test("foreignIslands counts the components of a document for a page whose chunk holds their list, which no import names", () => {
    const LIST = "hamur-virtual:#hamur/markdown-components"
    const vue = "/app/.hamur/islands/vue/Counter.ts"
    const alert = resolve("/app/components/content/Alert.ts")
    const holding = (base: Outputs[string], input: string, bytesInOutput: number): Outputs[string] => ({
      ...base,
      inputs: { [input]: { bytesInOutput } },
    })
    const manifest = createManifest({
      metafile: {
        inputs: { [LIST]: { bytes: 1, imports: [] } },
        outputs: {
          "./entry.js": output([["./app.js", "import-statement"]], CLIENT_ENTRY_INPUT),
          "./app.js": output([], APP_MODULES_INPUT),
          "./documents.js": output([["./renderer.js", "import-statement"]], resolve("/app/pages/documents.ts")),
          "./renderer.js": holding(output([]), LIST, 1),
          "./plain.js": holding(output([], resolve("/app/pages/plain.ts")), LIST, 0),
          "./alert.js": holding(output([], alert), vue, 1),
        },
      },
      routes: [page("documents"), page("plain")],
      publicPath: "/_hamur/",
      documentComponents: [{ name: "alert", file: alert }],
      reference: (input) => (input === vue ? "vue" : undefined),
    })
    expect(manifest.documentComponents).toEqual({ alert: { js: ["/_hamur/alert.js"], css: [] } })
    expect(manifest.foreignIslands).toEqual(["documents"])
  })

  test("entryImports lists the specifiers of the entry's static closure, dependencies first, without the entry or a dynamic import", () => {
    const outputs: Outputs = {
      "./entry.js": output(
        [
          ["./x.js", "import-statement"],
          ["./app.js", "import-statement"],
          ["./lazy.js", "dynamic-import"],
        ],
        CLIENT_ENTRY_INPUT,
      ),
      "./app.js": output([["./y.js", "import-statement"]], APP_MODULES_INPUT),
      "./x.js": output([
        ["./y.js", "import-statement"],
        ["./entry.js", "import-statement"],
      ]),
      "./y.js": output([]),
      "./lazy.js": output([["./z.js", "import-statement"]], resolve("/app/utils/lazy.ts")),
      "./z.js": output([]),
    }
    const urls = Object.fromEntries(
      ["entry", "app", "x", "y", "lazy", "z"].map((name) => [`#hamur-chunk/${name}`, `/_hamur/${name}.js`]),
    )
    expect(entryImports({ inputs: {}, outputs }, urls, "/_hamur/")).toEqual([
      "#hamur-chunk/y",
      "#hamur-chunk/x",
      "#hamur-chunk/app",
    ])
    expect(entryImports({ inputs: {}, outputs: { "./y.js": output([]) } }, urls, "/_hamur/")).toEqual([])
  })

  /** Each record's list as the manifest held it: its chunk's static closure, dependencies first and the chunk last, without the entry. */
  function closureOf(outputs: Outputs, entry: string, chunk: string, url: (path: string) => string): string[] {
    const seen = new Set<string>()
    const order: string[] = []
    const visit = (path: string) => {
      if (seen.has(path) || path === entry) return
      seen.add(path)
      for (const dependency of outputs[path]?.imports ?? []) {
        if (dependency.kind === "import-statement") visit(dependency.path)
      }
      order.push(path)
    }
    visit(chunk)
    return order.map(url)
  }

  for (const seed of [1, 7, 42, 99, 2024])
    test(`generated graph ${seed}: the walk of each page with the app chunk gives the URLs the closure lists gave, in their order`, () => {
      let state = seed
      const random = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648
      const pick = (count: number) => Math.floor(random() * count)
      const shared = Array.from({ length: 40 }, (_, at) => `./s${at}.js`)
      const pages = Array.from({ length: 12 }, (_, at) => `p${at}`)
      const edges = (count: number) =>
        Array.from(
          { length: count },
          () => [shared[pick(shared.length)]!, "import-statement"] as [string, Bun.ImportKind],
        )
      const outputs: Outputs = {
        "./entry.js": output([["./app.js", "import-statement"], ...edges(2)], CLIENT_ENTRY_INPUT),
        "./app.js": output(edges(2), APP_MODULES_INPUT),
      }
      for (const path of shared)
        outputs[path] = output([
          ...edges(pick(3)),
          ...(random() < 0.1 ? [["./entry.js", "import-statement"] as [string, Bun.ImportKind]] : []),
        ])
      for (const name of pages) outputs[`./${name}.js`] = output(edges(pick(5) + 1), resolve(`/app/pages/${name}.ts`))
      const url = (path: string) => `/_hamur/${path.slice(2)}`
      const manifest = createManifest({
        metafile: { inputs: {}, outputs },
        routes: pages.map(page),
        publicPath: "/_hamur/",
      })
      const entryChunks = outputs["./entry.js"]!.imports.flatMap(({ path, kind }) =>
        kind === "import-statement" ? [path] : [],
      )
      for (const name of pages) {
        const listed = [
          ...new Set([
            ...entryChunks.flatMap((chunk) => closureOf(outputs, "./entry.js", chunk, url)),
            ...closureOf(outputs, "./entry.js", `./${name}.js`, url),
          ]),
        ]
        expect(chunkClosure(manifest, [...manifest.app!.js, ...manifest.routes[name]!.js])).toEqual(listed)
      }
    })
})

test("a root or layout stylesheet the app stylesheet already ends with is not linked again", async () => {
  const app = await createApp({
    "out/app.css": "html body{color:teal}.a{color:red}\n",
    "out/root.css": ".a{color:red}\n",
    "out/tail-of-a-selector.css": "body{color:teal}.a{color:red}\n",
    "out/other.css": ".b{color:red}\n",
  })
  apps.push(app)
  const linked = async (root: string, layout: string) => {
    const manifest = {
      css: ["/_hamur/app.css"],
      root: { js: [], css: [`/_hamur/${root}`] },
      layouts: { default: { js: [], css: [`/_hamur/${layout}`] } },
    } as unknown as Manifest
    await unlinkRepeatedStyles(manifest, join(app.root, "out"), "/_hamur/")
    return [manifest.root!.css, manifest.layouts!.default!.css]
  }
  expect(await linked("root.css", "root.css")).toEqual([[], []])
  expect(await linked("tail-of-a-selector.css", "other.css")).toEqual([
    ["/_hamur/tail-of-a-selector.css"],
    ["/_hamur/other.css"],
  ])
  expect(await linked("other.css", "root.css")).toEqual([["/_hamur/other.css"], ["/_hamur/root.css"]])
})
