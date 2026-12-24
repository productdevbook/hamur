import { afterEach, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createSourceMapper, shiftMappings, type RawSourceMap } from "../shared/sourcemap.ts"
import { createVfs } from "./vfs.ts"
import {
  applyEdits,
  chunkGraph,
  chunkGraphParts,
  chunkKey,
  dynamicImportURLs,
  dynamicImports,
  editShifts,
  importEdits,
  importEditor,
  minifyFile,
  stableChunks,
  unmappedChunks,
  withoutPrefetch,
  withoutTrailer,
  type ChunkEdges,
  type ImportTarget,
} from "./chunks.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { CLIENT_ENTRY_INPUT } from "./manifest.ts"
import { createContentMemo } from "./memo.ts"
import { islandChunkEntries } from "./islands.ts"
import { installPreload, type ChunkGraph } from "../runtime/preload.ts"
import { graphPart, pagePart } from "../shared/app-id.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
const dirs: string[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const SPECIFIER = /^#hamur-chunk\/(entry|graph|[0-9a-f]{12})$/

const PAGES = {
  "app/utils/shared.ts": `export function shout(text: string): string { return text.toUpperCase() + "!".repeat(text.length % 3 + 1); }\nexport const greeting = (name: string) => shout("hello " + name);\n`,
  "app/pages/index.ts": `import { greeting } from "../utils/shared.ts"; export default () => greeting("home");`,
  "app/pages/about.ts": `import { shout } from "../utils/shared.ts"; export default () => shout("about");`,
  "app/pages/plain.ts": `export default () => "plain";`,
}

async function build(files: Record<string, string> = PAGES, config?: string) {
  const app = await createApp(files, config)
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const client = await buildClient(hamur)
  const dir = join(app.root, ".output/public/_hamur")
  const read = (url: string) => readFile(join(app.root, ".output/public", url), "utf8")
  return { app, hamur, dir, read, ...client }
}

describe("importEdits", () => {
  const targets = new Map<string, ImportTarget>([
    ["/_hamur/chunk-aaaa1111.js", { specifier: "#hamur-chunk/0000000a" }],
    ["/_hamur/chunk-bbbb2222.js", { specifier: "#hamur-chunk/0000000b" }],
    ["/_hamur/client-entry-cccc3333.js", { specifier: "#hamur-chunk/entry" }],
  ])
  const rewrite = (code: string) => applyEdits(code, importEdits(code, targets))

  test("rewrites static imports, re-exports, side-effect imports and import(), and leaves a plain string", () => {
    const code = [
      `import{a}from"/_hamur/chunk-aaaa1111.js";`,
      `export{b}from '/_hamur/client-entry-cccc3333.js';`,
      `import"/_hamur/chunk-aaaa1111.js";`,
      `const lazy=()=>import( "/_hamur/chunk-aaaa1111.js" );`,
      `const url="/_hamur/chunk-aaaa1111.js";`,
      `import{c}from"/_hamur/chunk-unknown0.js";`,
    ].join("\n")
    expect(rewrite(code).split("\n")).toEqual([
      `import{a}from"#hamur-chunk/0000000a";`,
      `export{b}from "#hamur-chunk/entry";`,
      `import"#hamur-chunk/0000000a";`,
      `const lazy=()=>__hamur_import("#hamur-chunk/0000000a");`,
      `const url="/_hamur/chunk-aaaa1111.js";`,
      `import{c}from"/_hamur/chunk-unknown0.js";`,
    ])
  })

  test("turns every import() into __hamur_import of its specifier, and leaves a static import alone", () => {
    expect(rewrite(`a=()=>import("/_hamur/chunk-bbbb2222.js"),b=()=>import("/_hamur/chunk-aaaa1111.js")`)).toBe(
      `a=()=>__hamur_import("#hamur-chunk/0000000b"),b=()=>__hamur_import("#hamur-chunk/0000000a")`,
    )
    expect(rewrite(`import{x}from"/_hamur/chunk-bbbb2222.js"`)).toBe(`import{x}from"#hamur-chunk/0000000b"`)
  })

  test("an import() with options keeps its options and uses the import map", () => {
    const code = `a=()=>import("/_hamur/chunk-bbbb2222.js",{with:{}});b=()=>import("/_hamur/chunk-aaaa1111.js");import"/_hamur/client-entry-cccc3333.js"`
    expect(rewrite(code)).toBe(
      `a=()=>import("#hamur-chunk/0000000b",{with:{}});b=()=>__hamur_import("#hamur-chunk/0000000a");import"#hamur-chunk/entry"`,
    )
    const imports = importEditor(targets)(code)
    expect(imports.bare).toEqual(["/_hamur/chunk-bbbb2222.js", "/_hamur/client-entry-cccc3333.js"])
    expect(imports.dynamic).toEqual(["/_hamur/chunk-aaaa1111.js"])
  })

  test("rewrites an import after a string that ends in the word import or from", () => {
    const lazy = `import("/_hamur/chunk-aaaa1111.js")`
    const own = `__hamur_import("#hamur-chunk/0000000a")`
    for (const before of [
      't("An import",',
      't("import",',
      'x=["import","from","import",',
      't("from",',
      't("a import(",',
    ])
      expect(rewrite(`${before}${lazy})`)).toBe(`${before}${own})`)
    expect(rewrite(`t='An import',l=()=>import('/_hamur/chunk-aaaa1111.js')`)).toBe(`t='An import',l=()=>${own}`)
    expect(rewrite(`t="An import";import"/_hamur/chunk-bbbb2222.js"`)).toBe(
      `t="An import";import"#hamur-chunk/0000000b"`,
    )
    const apart = new Map([
      ...targets,
      ["https://cdn.example.com/chunk-dddd4444.js", { specifier: "#hamur-chunk/0000000d" }],
    ])
    expect(applyEdits(`t("An import",${lazy})`, importEdits(`t("An import",${lazy})`, apart))).toBe(
      `t("An import",${own})`,
    )
  })

  test("reads the imports the way a scan of every position does", () => {
    const literal = /(\bfrom\s*|\bimport\s*|\bimport\s*\(\s*)(?=(["'`])([^"'`\\\n]*)\2(\s*\))?)/g
    const expected = (code: string) => {
      const edits: Array<{ start: number; end: number }> = []
      for (const found of code.matchAll(literal)) {
        if (!targets.has(found[3]!)) continue
        const start = found[1]!.includes("(") && found[4] !== undefined ? found.index : found.index + found[1]!.length
        edits.push({
          start,
          end:
            found[1]!.includes("(") && found[4] !== undefined
              ? start + found[1]!.length + found[3]!.length + 2 + found[4].length
              : start + found[3]!.length + 2,
        })
      }
      return edits
    }
    const a = `"/_hamur/chunk-aaaa1111.js"`
    for (const code of [
      `from"x from "/_hamur/chunk-aaaa1111.js"`,
      `from "/_hamur/chunk-aaaa1111.js" from "/_hamur/chunk-bbbb2222.js"`,
      `from"from"from"from"${a}`,
      `import"x"import${a}`,
      `xfrom${a};yimport${a};_import(${a})`,
      `import\u00a0(\n${a}\u2028)`,
      `import(${a} + 1)`,
      `import (${a}`,
      `from\n${a}\n)`,
      `'import "' + ${a}`,
      `import \`/_hamur/chunk-aaaa1111.js\` from '/_hamur/chunk-aaaa1111.js"`,
      `(import "/_hamur/chunk-aaaa1111.js"), x = from"/_hamur/client-entry-cccc3333.js"`,
      Array.from({ length: 3000 }, (_, i) => `import"/_hamur/chunk-${i % 2 ? "aaaa1111" : "bbbb2222"}.js";`).join(""),
      `import" from" from" from" from${a}import" from"; from${a} import${a}`,
    ]) {
      const edits = importEdits(code, targets)
      expect(edits.map(({ start, end }) => ({ start, end }))).toEqual(expected(code))
    }
  })

  test("a URL with a quote in its base is left alone, as a scan of every position leaves it", () => {
    const quoted = new Map([["https://cdn.example.com/it's/chunk-aaaa1111.js", { specifier: "#hamur-chunk/0000000a" }]])
    expect(importEdits(`import"https://cdn.example.com/it's/chunk-aaaa1111.js"`, quoted)).toEqual([])
  })

  test("a mapped position after a rewrite on the same line points at the same source line and column", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-chunks-"))
    dirs.push(dir)
    await writeFile(
      join(dir, "entry.ts"),
      `import { shared } from "./shared.ts";\nexport const run = () => import("./lazy.ts");\nconsole.log(shared(1));\n`,
    )
    await writeFile(
      join(dir, "lazy.ts"),
      `import { shared } from "./shared.ts";\nexport const lazy = shared(2);\nconsole.log("lazy marker", lazy);\n`,
    )
    await writeFile(
      join(dir, "shared.ts"),
      `export function shared(value: number): number {\n  return value * 2 + Math.random();\n}\n`,
    )
    const result = await Bun.build({
      entrypoints: [join(dir, "entry.ts")],
      outdir: join(dir, "out"),
      splitting: true,
      minify: { whitespace: true },
      sourcemap: "external",
      publicPath: "/_hamur/",
      target: "browser",
      modulePreload: false,
    })
    const urls = new Map<string, ImportTarget>()
    for (const output of result.outputs)
      if (output.kind !== "sourcemap")
        urls.set(`/_hamur/${basename(output.path)}`, { specifier: "#hamur-chunk/12345678" })
    const files = await Promise.all(
      result.outputs
        .filter((output) => output.path.endsWith(".js"))
        .map(async (output) => ({
          code: await readFile(output.path, "utf8"),
          map: JSON.parse(await readFile(`${output.path}.map`, "utf8")) as RawSourceMap,
        })),
    )
    const file = files.find(({ code }) => code.includes("lazy marker"))!
    const edits = importEdits(file.code, urls)
    expect(edits.length).toBeGreaterThan(0)
    const rewritten = applyEdits(file.code, edits)
    const shifted = { ...file.map, mappings: shiftMappings(file.map.mappings, editShifts(file.code, edits)) }
    const position = (code: string, token: string) => {
      const before = code.slice(0, code.indexOf(token))
      return { line: before.split("\n").length, column: before.length - before.lastIndexOf("\n") }
    }
    expect(position(file.code, "console.log").line).toBe(
      position(file.code, file.code.slice(edits[0]!.start, edits[0]!.end)).line,
    )
    const old = position(file.code, "console.log")
    const now = position(rewritten, "console.log")
    expect(now.column).not.toBe(old.column)
    const original = createSourceMapper(file.map)(old.line, old.column)
    expect(original).toMatchObject({ line: 3, column: 1 })
    expect(createSourceMapper(shifted)(now.line, now.column)).toEqual(original!)
  }, 60_000)
})

describe("withoutTrailer", () => {
  test.each([
    ["debugId and sourceMappingURL lines", "a();\n//# debugId=AB\n//# sourceMappingURL=/_hamur/a.js.map\n", "a();"],
    ["the newlines after the trailer", "a();\n//# debugId=AB\n\n\n", "a();"],
    [
      "only the block at the end",
      "a();\n//# sourceMappingURL=old.map\n\n//# debugId=AB\n",
      "a();\n//# sourceMappingURL=old.map\n",
    ],
    ["a file that is only a trailer", "\n//# debugId=AB", ""],
    ["CRLF lines, whose \\r stays with the line before", "a();\r\n//# debugId=AB\r\n", "a();\r"],
  ])("removes %s", (_name, code, stripped) => {
    expect(withoutTrailer(code)).toBe(stripped)
  })

  test.each([
    ["no trailer", "a();\n"],
    ["a marker in a string before the last line", "const s = `\n//# debugId=x`;\nf();\n"],
    ["a marker with no newline before it", "//# debugId=AB\n"],
    ["another comment after the trailer", "a();\n//# debugId=AB\n//# other=1\n"],
    ["a CRLF blank line after the trailer", "a();\n//# sourceMappingURL=a.map\r\n\r\n"],
    ["a template literal that ends the file", "const s = `\n//# sourceMappingURL=x.map`;\n"],
  ])("keeps %s", (_name, code) => {
    expect(withoutTrailer(code)).toBe(code)
  })
})

describe("chunkGraph", () => {
  const output = (imports: Array<[string, Bun.ImportKind]>) => ({
    bytes: 1,
    inputs: {},
    exports: [],
    imports: imports.map(([path, kind]) => ({ path, kind })),
  })

  test("a diamond holds its four direct edges by position and no closure; the entry is not listed and an edge to it is dropped", () => {
    const outputs: Bun.BuildMetafile["outputs"] = {
      "./entry.js": output([["./a.js", "import-statement"]]),
      "./a.js": output([
        ["./c.js", "import-statement"],
        ["./b.js", "import-statement"],
        ["./entry.js", "import-statement"],
        ["./b.js", "import-statement"],
        ["./e.js", "dynamic-import"],
      ]),
      "./b.js": output([["./d.js", "import-statement"]]),
      "./c.js": output([["./d.js", "import-statement"]]),
      "./d.js": output([]),
      "./e.js": output([["./d.js", "import-statement"]]),
    }
    const specifiers = new Map([
      ["./entry.js", "#hamur-chunk/entry"],
      ["./d.js", "#hamur-chunk/0000000d"],
      ["./a.js", "#hamur-chunk/0000000a"],
      ["./c.js", "#hamur-chunk/0000000c"],
      ["./e.js", "#hamur-chunk/0000000e"],
      ["./b.js", "#hamur-chunk/0000000b"],
    ])
    expect(
      chunkGraph(outputs, specifiers, "./entry.js", { "#hamur-chunk/0000000a": ["#hamur-chunk/0000000e"] }),
    ).toEqual({
      keys: ["0000000a", "0000000b", "0000000c", "0000000d", "0000000e"],
      imports: [[2, 1], [3], [3], [], [3]],
      dynamic: { "0": [4] },
    })
  })

  describe("render imports", () => {
    const module = (inputs: string[], imports: Array<[string, Bun.ImportKind]>, entryPoint?: string) => ({
      ...output(imports),
      inputs: Object.fromEntries(inputs.map((input) => [input, { bytesInOutput: 1 }])),
      ...(entryPoint ? { entryPoint } : {}),
    })
    const PAGE = "app/pages/guide.tsx"
    const PAGE_RENDER = "app/pages/guide.tsx_guide_component_a.js"
    const INLINE = "app/pages/guide.tsx_Inline_component_c.js"
    const CHILD = "app/components/child.tsx"
    const CHILD_RENDER = "app/components/child.tsx_Child_component_b.js"
    const CLICK = "app/components/child.tsx_Child_onClick_d.js"
    const outputs: Bun.BuildMetafile["outputs"] = {
      "./entry.js": module(["hamur-virtual:client-entry"], [["./page.js", "dynamic-import"]], CLIENT_ENTRY_INPUT),
      "./page.js": module([PAGE, INLINE], [["./segment.js", "dynamic-import"]], PAGE),
      "./segment.js": module([PAGE_RENDER], [["./child.js", "import-statement"]], PAGE_RENDER),
      "./child.js": module(
        [CHILD],
        [
          ["./child-segment.js", "dynamic-import"],
          ["./click.js", "dynamic-import"],
        ],
      ),
      "./child-segment.js": module([CHILD_RENDER], [], CHILD_RENDER),
      "./click.js": module([CLICK], [], CLICK),
    }
    const specifiers = new Map([
      ["./entry.js", "#hamur-chunk/entry"],
      ["./page.js", "#hamur-chunk/00000001"],
      ["./segment.js", "#hamur-chunk/00000002"],
      ["./child.js", "#hamur-chunk/00000003"],
      ["./child-segment.js", "#hamur-chunk/00000004"],
      ["./click.js", "#hamur-chunk/00000005"],
    ])
    const components = { guide: resolve(process.cwd(), PAGE), other: resolve(process.cwd(), "app/pages/other.tsx") }

    test("a page whose render segment imports a child module with a render segment of its own gives two render edges and the page's chunk in routes", () => {
      const graph = chunkGraph(
        outputs,
        specifiers,
        "./entry.js",
        {},
        {
          imports: { [PAGE]: [PAGE_RENDER, INLINE], [CHILD]: [CHILD_RENDER] },
          components,
        },
      )
      expect(graph.keys).toEqual(["00000001", "00000002", "00000003", "00000004", "00000005"])
      expect(graph.imports).toEqual([[], [2], [], [], []])
      expect(graph.render).toEqual({ "0": [1], "2": [3] })
      expect(graph.routes).toEqual({ guide: 0 })
    })

    test("modules sharing a chunk contribute each render target once in first-seen order", () => {
      const graph = chunkGraph(
        outputs,
        specifiers,
        "./entry.js",
        {},
        {
          imports: { [PAGE]: [CHILD_RENDER, PAGE_RENDER], [INLINE]: [PAGE_RENDER, CHILD_RENDER, CLICK] },
          components,
        },
      )
      expect(graph.render).toEqual({ "0": [3, 1, 4] })
    })

    test("an app root bundled into the entry gets the entry as a last key, with no imports, for its render edges", () => {
      const ROOT = "app/app.tsx"
      const ROOT_RENDER = "app/app.tsx_app_component_e.js"
      const withRoot: Bun.BuildMetafile["outputs"] = {
        ...outputs,
        "./entry.js": module(
          ["hamur-virtual:client-entry", ROOT],
          [
            ["./page.js", "dynamic-import"],
            ["./root-segment.js", "dynamic-import"],
          ],
          CLIENT_ENTRY_INPUT,
        ),
        "./root-segment.js": module([ROOT_RENDER], [["./child.js", "import-statement"]], ROOT_RENDER),
      }
      const graph = chunkGraph(
        withRoot,
        new Map([...specifiers, ["./root-segment.js", "#hamur-chunk/00000006"]]),
        "./entry.js",
        {},
        {
          imports: { [ROOT]: [ROOT_RENDER], [CHILD]: [CHILD_RENDER] },
          components: { ...components, "app:root": resolve(process.cwd(), ROOT) },
        },
      )
      expect(graph.keys).toEqual(["00000001", "00000002", "00000003", "00000004", "00000005", "00000006", "entry"])
      expect(graph.imports[6]).toEqual([])
      expect(graph.render).toEqual({ "6": [5], "2": [3] })
      expect(graph.routes).toEqual({ guide: 0, "app:root": 6 })
    })

    test("a page also imported statically keeps its render imports under the entry, and its re-export chunk is its route's", () => {
      const statically: Bun.BuildMetafile["outputs"] = {
        "./entry.js": module(
          ["hamur-virtual:client-entry", PAGE],
          [
            ["./reexport.js", "dynamic-import"],
            ["./segment.js", "dynamic-import"],
          ],
          CLIENT_ENTRY_INPUT,
        ),
        "./reexport.js": { ...module([], [["./entry.js", "import-statement"]]), entryPoint: PAGE },
        "./segment.js": module([PAGE_RENDER], [], PAGE_RENDER),
      }
      const graph = chunkGraph(
        statically,
        new Map([
          ["./entry.js", "#hamur-chunk/entry"],
          ["./reexport.js", "#hamur-chunk/00000001"],
          ["./segment.js", "#hamur-chunk/00000002"],
        ]),
        "./entry.js",
        {},
        { imports: { [PAGE]: [PAGE_RENDER] }, components },
      )
      expect(graph.keys).toEqual(["00000001", "00000002", "entry"])
      expect(graph.render).toEqual({ "2": [1] })
      expect(graph.routes).toEqual({ guide: 0 })
    })

    test("a render import in the chunk of its module gives no edge", () => {
      const graph = chunkGraph(outputs, specifiers, "./entry.js", {}, { imports: { [PAGE]: [INLINE] }, components })
      expect(graph.render).toEqual({})
      expect(graph.routes).toEqual({ guide: 0 })
    })

    test("without the adapter's render imports the graph has neither member", () => {
      expect(Object.keys(chunkGraph(outputs, specifiers, "./entry.js"))).toEqual(["keys", "imports", "dynamic"])
      expect(Object.keys(chunkGraph(outputs, specifiers, "./entry.js", {}, { imports: {}, components }))).toEqual([
        "keys",
        "imports",
        "dynamic",
      ])
    })
  })

  test("the keys of an app id's specifiers are the part after its prefix", () => {
    const outputs: Bun.BuildMetafile["outputs"] = {
      "./entry.js": output([]),
      "./a.js": output([["./island.js", "import-statement"]]),
      "./island.js": output([]),
    }
    const specifiers = new Map([
      ["./entry.js", "#my-chunk-app-chunk/entry"],
      ["./a.js", "#my-chunk-app-chunk/0000000a"],
      ["./island.js", "#my-chunk-app-chunk/islands/Counter"],
    ])
    expect(chunkGraph(outputs, specifiers, "./entry.js")).toEqual({
      keys: ["0000000a", "islands/Counter"],
      imports: [[1], []],
      dynamic: {},
    })
  })
})

describe("the walked chunk graph against each chunk's closure", () => {
  /** The closure lists the entry used to carry: each specifier and its static closure, dependencies first, without the entry and itself. */
  function closures(outputs: Bun.BuildMetafile["outputs"], specifiers: Map<string, string>, entry: string) {
    const graph: Record<string, string[]> = {}
    for (const path of [...specifiers.keys()].sort((a, b) => (specifiers.get(a)! < specifiers.get(b)! ? -1 : 1))) {
      const seen = new Set<string>([path, entry])
      const order: string[] = []
      const visit = (from: string) => {
        for (const dependency of outputs[from]?.imports ?? []) {
          if (dependency.kind !== "import-statement" || seen.has(dependency.path) || !specifiers.has(dependency.path))
            continue
          seen.add(dependency.path)
          visit(dependency.path)
          order.push(specifiers.get(dependency.path)!)
        }
      }
      visit(path)
      if (order.length) graph[specifiers.get(path)!] = order
    }
    return graph
  }

  type Call = { preload: string } | { prefetch: true }

  /** The links the preload made from those lists, by the rules it followed with them. */
  function listedLinks(graph: Record<string, string[]>, dynamic: Record<string, string[]>, calls: Call[]) {
    const links: string[] = []
    const has = (rels: string[], specifier: string) => rels.some((rel) => links.includes(`${rel} ${specifier}`))
    const handled = new Set<string>()
    const requested = new Set<string>()
    const scanned = new Set<string>()
    const prefetched = new Set<string>()
    for (const call of calls) {
      if ("preload" in call) {
        const specifier = call.preload
        if (specifier in dynamic && !scanned.has(specifier)) requested.add(specifier)
        for (const dependency of graph[specifier] ?? []) {
          if (handled.has(dependency)) continue
          handled.add(dependency)
          if (!has(["modulepreload"], dependency)) links.push(`modulepreload ${dependency}`)
        }
        continue
      }
      const roots = [...requested]
      requested.clear()
      for (const root of roots) {
        scanned.add(root)
        for (const target of dynamic[root] ?? [])
          for (const dependency of [target, ...(graph[target] ?? [])]) {
            if (prefetched.has(dependency)) continue
            prefetched.add(dependency)
            if (!has(["modulepreload", "prefetch"], dependency)) links.push(`prefetch ${dependency}`)
          }
      }
    }
    return links
  }

  /** The links `installPreload` makes walking `graph`, each chunk's file named as its key, in a document whose import map names the graph. */
  async function walkedLinks(edges: ChunkEdges, calls: Call[]) {
    const graph: ChunkGraph = { ...edges, files: edges.keys, styles: [], css: {} }
    const added: Array<{ rel: string; href: string }> = []
    const imports = { "#hamur-chunk/graph": "/g/graph.json" }
    const saved = Object.getOwnPropertyDescriptor(globalThis, "document")
    const savedFetch = globalThis.fetch
    globalThis.fetch = (async () => Response.json(graph)) as unknown as typeof fetch
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        querySelector: (selector: string) =>
          selector === 'script[type="importmap"]' ? { textContent: JSON.stringify({ imports }) } : null,
        querySelectorAll: (selector: string) =>
          added.filter((link) => selector.includes(`"${link.rel}"`)).map((link) => ({ getAttribute: () => link.href })),
        createElement: () => ({ rel: "", href: "", setAttribute() {} }),
        head: { append: (link: { rel: string; href: string }) => void added.push(link) },
      },
    })
    try {
      installPreload("#hamur-chunk/graph", false, async () => ({}))
      for (const call of calls) {
        if ("preload" in call) globalThis.__hamur_preload!(call.preload)
        else globalThis.__hamur_prefetch!()
        await new Promise((resolve) => setTimeout(resolve, 0))
      }
    } finally {
      if (saved) Object.defineProperty(globalThis, "document", saved)
      else delete (globalThis as Record<string, unknown>).document
      globalThis.fetch = savedFetch
      delete globalThis.__hamur_preload
      delete globalThis.__hamur_prefetch
    }
    return added.map((link) => `${link.rel} #hamur-chunk/${link.href.slice("/g/".length, -".js".length)}`)
  }

  /** A seeded app graph of `size` chunks: static imports toward later chunks, and with `cyclic` some back to earlier ones; some import the entry. */
  function generated(seed: number, size: number, cyclic = false) {
    let state = seed
    const random = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648
    const pick = (count: number) => Math.floor(random() * count)
    const paths = Array.from({ length: size }, (_, at) => `./c${at}.js`)
    const outputs: Bun.BuildMetafile["outputs"] = {
      "./entry.js": { bytes: 1, inputs: {}, exports: [], imports: [{ path: paths[0]!, kind: "import-statement" }] },
    }
    const specifiers = new Map([["./entry.js", "#hamur-chunk/entry"]])
    for (const [at, path] of paths.entries()) {
      const imports: Bun.BuildMetafile["outputs"][string]["imports"] = []
      const later = size - at - 1
      for (let count = later ? pick(Math.min(later, 5) + 1) : 0; count > 0; count--)
        imports.push({ path: paths[at + 1 + pick(later)]!, kind: "import-statement" })
      if (cyclic && at > 0 && random() < 0.3) imports.push({ path: paths[pick(at)]!, kind: "import-statement" })
      if (random() < 0.1) imports.push({ path: "./entry.js", kind: "import-statement" })
      if (random() < 0.2) imports.push({ path: paths[pick(size)]!, kind: "dynamic-import" })
      outputs[path] = { bytes: 1, inputs: {}, exports: [], imports }
      specifiers.set(path, `#hamur-chunk/${(0x10000000 + pick(0x70000000)).toString(16)}`)
    }
    const dynamic: Record<string, string[]> = {}
    for (const path of paths) {
      const targets = outputs[path]!.imports.flatMap((dependency) =>
        dependency.kind === "dynamic-import" && dependency.path !== path ? [specifiers.get(dependency.path)!] : [],
      )
      if (targets.length) dynamic[specifiers.get(path)!] = [...new Set(targets)].sort()
    }
    const all = paths.map((path) => specifiers.get(path)!)
    const calls: Call[] = Array.from({ length: 30 }, () =>
      random() < 0.25 ? { prefetch: true as const } : { preload: all[pick(all.length)]! },
    )
    return { outputs, specifiers, dynamic, calls }
  }

  for (const seed of [1, 2, 3, 5, 8, 13, 21, 34, 55, 89])
    test(`generated graph ${seed}: the same links in the same order as the closure lists made`, async () => {
      const { outputs, specifiers, dynamic, calls } = generated(seed, 20 + seed * 3)
      const listed = listedLinks(closures(outputs, specifiers, "./entry.js"), dynamic, calls)
      expect(listed.length).toBeGreaterThan(0)
      expect(await walkedLinks(chunkGraph(outputs, specifiers, "./entry.js", dynamic), calls)).toEqual(listed)
    })

  for (const seed of [4, 6, 10, 15, 27, 42])
    test(`generated graph ${seed} with import cycles: the same links in the same order as the closure lists made`, async () => {
      const { outputs, specifiers, dynamic, calls } = generated(seed, 20 + seed * 3, true)
      const listed = listedLinks(closures(outputs, specifiers, "./entry.js"), dynamic, calls)
      expect(listed.length).toBeGreaterThan(0)
      expect(await walkedLinks(chunkGraph(outputs, specifiers, "./entry.js", dynamic), calls)).toEqual(listed)
    })
})

describe("dynamicImports", () => {
  const meta = (extra: { inputs?: string[]; entryPoint?: string } = {}) =>
    ({
      bytes: 1,
      inputs: Object.fromEntries((extra.inputs ?? []).map((input) => [input, { bytesInOutput: 1 }])),
      exports: [],
      imports: [],
      ...(extra.entryPoint ? { entryPoint: extra.entryPoint } : {}),
    }) as unknown as Bun.BuildMetafile["outputs"][string]
  const outputs: Bun.BuildMetafile["outputs"] = {
    "./entry.js": meta({
      entryPoint: "hamur-virtual:#hamur/client-entry",
      inputs: ["hamur-virtual:#hamur/client-entry", "hamur-virtual:#hamur/routes"],
    }),
    "./page.js": meta({
      entryPoint: "app/pages/page.ts",
      inputs: ["app/pages/page.ts", "hamur-virtual:#hamur/shared-runtime"],
    }),
    "./lazy.js": meta({ entryPoint: "app/utils/lazy.ts", inputs: ["app/utils/lazy.ts"] }),
    "./shared.js": meta({ inputs: ["app/utils/shared.ts"] }),
    "./deep.js": meta({ entryPoint: "app/utils/deep.ts", inputs: ["app/utils/deep.ts"] }),
    "./other.js": meta({ entryPoint: "app/pages/other.ts", inputs: ["app/pages/other.ts"] }),
    "./layout.js": meta({ entryPoint: "app/layouts/default.ts", inputs: ["app/layouts/default.ts"] }),
    "./tables.js": meta({ inputs: ["hamur-virtual:#hamur/layouts"] }),
    "./locale.js": meta({ entryPoint: "hamur-virtual:#hamur/i18n/en", inputs: ["hamur-virtual:#hamur/i18n/en"] }),
    "./root.js": meta({ entryPoint: "app/app.ts", inputs: ["app/app.ts"] }),
  }
  const written = new Map([
    ["./entry.js", ["./page.js", "./other.js", "./root.js", "./tables.js"]],
    [
      "./page.js",
      [
        "./lazy.js",
        "./lazy.js",
        "./entry.js",
        "./page.js",
        "./other.js",
        "./layout.js",
        "./tables.js",
        "./locale.js",
        "./missing.js",
      ],
    ],
    ["./lazy.js", ["./deep.js"]],
    ["./tables.js", ["./layout.js"]],
    ["./root.js", ["./deep.js", "./locale.js"]],
  ])
  const specifiers = new Map([
    ["./entry.js", "#hamur-chunk/entry"],
    ["./page.js", "#hamur-chunk/0000000a"],
    ["./lazy.js", "#hamur-chunk/0000000b"],
    ["./shared.js", "#hamur-chunk/0000000c"],
    ["./deep.js", "#hamur-chunk/0000000d"],
    ["./other.js", "#hamur-chunk/0000000e"],
    ["./tables.js", "#hamur-chunk/0000000f"],
    ["./root.js", "#hamur-chunk/00000010"],
    ["./layout.js", "#hamur-chunk/00000011"],
    ["./locale.js", "#hamur-chunk/00000012"],
  ])
  const root = resolve(process.cwd(), "app/app.ts")

  test("lists the lazily imported chunks of a page, which stays a root though one of its inputs is virtual and the lazy chunk is an entry point of its own, without the entry, itself, duplicates, route and layout chunks, virtual-module chunks and unknown paths", () => {
    expect(dynamicImports(outputs, written, specifiers, "./entry.js", root)).toEqual({
      "#hamur-chunk/0000000a": ["#hamur-chunk/0000000b"],
      "#hamur-chunk/0000000b": ["#hamur-chunk/0000000d"],
    })
  })

  test("a dynamic import in the entry, the app root or a #hamur/* module is not recorded", () => {
    const recorded = dynamicImports(outputs, written, specifiers, "./entry.js", root)
    for (const hidden of ["#hamur-chunk/entry", "#hamur-chunk/0000000f", "#hamur-chunk/00000010"])
      expect(recorded).not.toHaveProperty(hidden)
    expect(dynamicImports(outputs, written, specifiers, "./entry.js")["#hamur-chunk/00000010"]).toEqual([
      "#hamur-chunk/0000000d",
    ])
  })

  test("chunkGraph lists each chunk but the entry once, sorted by key, with the positions of what dynamicImports keeps", () => {
    const graph = chunkGraph(
      outputs,
      specifiers,
      "./entry.js",
      dynamicImports(outputs, written, specifiers, "./entry.js", root),
    )
    expect(graph.keys).toEqual([
      "0000000a",
      "0000000b",
      "0000000c",
      "0000000d",
      "0000000e",
      "0000000f",
      "00000010",
      "00000011",
      "00000012",
    ])
    expect(graph.dynamic).toEqual({ "0": [1], "1": [3] })
  })

  describe("chunkGraphParts", () => {
    const keys = ["aaaaaaaa", "bbbbbbbb", "cccccccc", "dddddddd", "eeeeeeee", "islands/vue/Cart", "swap"]
    const graph: ChunkGraph = {
      keys,
      imports: [[2], [2], [], [], [], [2], []],
      dynamic: { "0": [1], "1": [3] },
      files: keys.map((key) => `file-${key}`),
      styles: ["sheet"],
      css: { app: 0 },
    }
    const loads = { entry: ["aaaaaaaa"], aaaaaaaa: ["bbbbbbbb"], bbbbbbbb: ["dddddddd", "eeeeeeee"] }
    const listed = (part: ChunkGraph) => part.keys.map((key, at) => [key, part.imports[at]!.map((to) => part.keys[to])])

    test("each part lists what its import()s name with their static closure, and names the chunks whose own part it leaves out", () => {
      const parts = chunkGraphParts(graph, loads, 0)
      expect([...parts.keys()]).toEqual(["entry", "aaaaaaaa", "bbbbbbbb", "islands/vue"])
      const entry = parts.get("entry")!
      expect(listed(entry)).toEqual([
        ["aaaaaaaa", ["cccccccc"]],
        ["cccccccc", []],
        ["swap", []],
      ])
      expect(entry.parts).toEqual([0])
      expect(entry.dynamic).toEqual({})
      expect(entry.css).toEqual({ app: 0 })
      const page = parts.get("aaaaaaaa")!
      expect(listed(page)).toEqual([
        ["aaaaaaaa", []],
        ["bbbbbbbb", ["cccccccc"]],
        ["cccccccc", []],
      ])
      expect(page.dynamic).toEqual({ "0": [1] })
      expect(page.parts).toEqual([1])
      expect(page.css).toEqual({})
      expect(parts.get("bbbbbbbb")!.dynamic).toEqual({ "0": [1] })
      expect(listed(parts.get("islands/vue")!)).toEqual([
        ["cccccccc", []],
        ["islands/vue/Cart", ["cccccccc"]],
      ])
      for (const part of parts.values()) expect(part.files).toEqual(part.keys.map((key) => `file-${key}`))
    })

    test("a part takes in the parts of its chunks that fit, so it leaves none out", () => {
      const entry = chunkGraphParts(graph, loads, 1000).get("entry")!
      expect(entry.keys).toEqual(["aaaaaaaa", "bbbbbbbb", "cccccccc", "dddddddd", "eeeeeeee", "swap"])
      expect(entry.parts).toEqual([])
      expect(entry.dynamic).toEqual({ "0": [1], "1": [3] })
    })

    test("the entry's part holds the routes and what the render imports reach", () => {
      const rendered = { ...graph, render: { "3": [4] }, routes: { index: 3 } }
      const entry = chunkGraphParts(rendered, loads, 0).get("entry")!
      const at = (key: string) => entry.keys.indexOf(key)
      expect(entry.routes).toEqual({ index: at("dddddddd") })
      expect(entry.render).toEqual({ [String(at("dddddddd"))]: [at("eeeeeeee")] })
    })
  })

  test("withoutPrefetch drops the edges to the left-out chunks, and a chunk with no other edge", () => {
    const dynamic: Record<string, number[]> = { "0": [1, 2], "2": [1] }
    const graph = { files: ["a", "b", "c"], dynamic }
    expect(withoutPrefetch(graph, new Set(["b.js"]))).toEqual({ files: ["a", "b", "c"], dynamic: { "0": [2] } })
    expect(withoutPrefetch(graph, new Set())).toEqual(graph)
  })

  test("dynamicImportURLs reads the string literals of import() only", () => {
    const code = `import a from "/_hamur/a.js";import "/_hamur/b.js";export { c } from "/_hamur/c.js";const d = import("/_hamur/d.js"), e = import ( '/_hamur/e.js' ), f = import(\`/_hamur/f.js\`), g = import("/_hamur/" + name);`
    expect(dynamicImportURLs(code)).toEqual(["/_hamur/d.js", "/_hamur/e.js", "/_hamur/f.js"])
    expect(dynamicImportURLs(`t("An import",import("/_hamur/d.js"))`)).toEqual(["/_hamur/d.js"])
  })
})

describe("stableChunks", () => {
  test("one tree built from two directories gives the same specifiers and names", async () => {
    const first = await build()
    const second = await build()
    expect(first.app.root).not.toBe(second.app.root)
    expect(second.manifest.importMap).toEqual(first.manifest.importMap!)
    expect(second.hamur.chunkURLs).toEqual(first.hamur.chunkURLs!)
    expect(second.manifest).toEqual(first.manifest)
    for (const specifier of Object.keys(first.hamur.chunkURLs!)) expect(specifier).toMatch(SPECIFIER)
    expect(Object.keys(first.manifest.importMap!)[0]).toBe("#hamur-chunk/entry")
    expect(Object.keys(first.hamur.chunkURLs!)[0]).toBe("#hamur-chunk/entry")
    expect(first.manifest.importMap!["#hamur-chunk/entry"]).toBe(first.manifest.entry)
    const files = (await readdir(first.dir)).filter((file) => /\.(js|json)$/.test(file))
    expect(files.map((file) => `/_hamur/${file}`).sort()).toEqual(Object.values(first.hamur.chunkURLs!).sort())
    for (const file of files) expect(file).toMatch(/^[0-9a-f]{16}\.(js|json)$/)
  }, 60_000)

  test("two pages of one text get a chunk each, so each keeps its own module state", async () => {
    const page = `let runs = 0;\nexport default () => String(++runs);\n`
    const { hamur } = await build({
      "app/pages/a.ts": page,
      "app/pages/b.ts": page,
      "app/pages/index.ts": `export default () => "home";`,
    })
    const urls = Object.values(hamur.chunkURLs!)
    expect(new Set(urls).size).toBe(urls.length)
  }, 60_000)

  test("two pages whose paths have SHA-256 hashes that start with the same 8 digits get a chunk each", async () => {
    const paths = ["app/pages/p75258.ts", "app/pages/p95088.ts"]
    const hashes = paths.map((path) => new Bun.CryptoHasher("sha256").update(path).digest("hex"))
    expect(hashes[0]!.slice(0, 8)).toBe(hashes[1]!.slice(0, 8))
    const { hamur, manifest } = await build(
      Object.fromEntries(paths.map((path) => [path, `export default () => "${path}";`])),
    )
    const urls = paths.map((path, at) => {
      const url = hamur.chunkURLs![`#hamur-chunk/${hashes[at]!.slice(0, 12)}`]
      expect(url, path).toBe(manifest.routes[path.slice("app/pages/".length, -".ts".length)]!.js.at(-1)!)
      return url
    })
    expect(new Set(urls).size).toBe(2)
  }, 60_000)

  test("two modules the entry imports and import() loads too each get a chunk that re-exports them, under keys of their own", async () => {
    const { hamur } = await build(
      PAGES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { pageTransition: { name: "page" }, viewTransition: true } }));`,
    )
    const urls = Object.values(hamur.chunkURLs!)
    expect(new Set(urls).size).toBe(urls.length)
    expect(new Set(Object.keys(hamur.chunkURLs!)).size).toBe(urls.length)
  }, 60_000)

  test("the import map names the entry, the graph and each chunk a chunk imports statically; a chunk only import() reaches is not in it", async () => {
    const { manifest, hamur, output } = await build()
    const urls = hamur.chunkURLs!
    const specifierOf = new Map(Object.entries(urls).map(([specifier, url]) => [url, specifier]))
    const statics = new Set<string>()
    for (const meta of Object.values(output.metafile!.outputs))
      for (const dependency of meta.imports)
        if (dependency.kind === "import-statement" && dependency.path.endsWith(".js"))
          statics.add(specifierOf.get(`/_hamur/${dependency.path.replace(/^\.\//, "")}`)!)
    statics.delete("#hamur-chunk/entry")
    expect(statics.size).toBeGreaterThan(0)
    expect(Object.keys(manifest.importMap!).sort()).toEqual(
      ["#hamur-chunk/entry", "#hamur-chunk/graph", ...statics].sort(),
    )
    for (const specifier of statics) expect(manifest.importMap![specifier]).toBe(urls[specifier]!)
    const about = specifierOf.get(manifest.routes.about!.js.at(-1)!)!
    expect(urls[about]).toBeDefined()
    expect(manifest.importMap![about]).toBeUndefined()
    expect(Object.keys(urls).length).toBeGreaterThan(Object.keys(manifest.importMap!).length)
  }, 60_000)

  test("the import map names no island chunk that no chunk imports statically, and every one is in the urls and the graph's files", async () => {
    const { manifest, hamur, output } = await build(
      {
        ...PAGES,
        "node_modules/@hamur/adapter-fake/package.json": JSON.stringify({
          name: "@hamur/adapter-fake",
          version: "1.0.0",
          type: "module",
          exports: {
            "./adapter": "./adapter.js",
            "./client": "./client.js",
            "./server": "./server.js",
            "./island": "./island.js",
          },
        }),
        "node_modules/@hamur/adapter-fake/adapter.js": `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", islandEntry: "@hamur/adapter-fake/island", peers: [] };`,
        "node_modules/@hamur/adapter-fake/island.js": `export const hydrateIsland = () => {}; export const mountIsland = () => {}; export const unmountIsland = () => {};`,
        "app/islands/Counter.ts": `export default () => "counter";`,
        "app/pages/post.ts": `export const meta = { hydrate: "islands" };\nexport default () => "post";`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", islands: true }));`,
    )
    const urls = hamur.chunkURLs!
    const keys = islandChunkEntries(hamur).map(({ key }) => key)
    expect(keys).toContain("islands/Counter")
    expect(keys).toContain("swap")
    const specifierOf = new Map(Object.entries(urls).map(([specifier, url]) => [url, specifier]))
    const statics = new Set<string>()
    for (const meta of Object.values(output.metafile!.outputs))
      for (const dependency of meta.imports)
        if (dependency.kind === "import-statement" && dependency.path.endsWith(".js"))
          statics.add(specifierOf.get(`/_hamur/${dependency.path.replace(/^\.\//, "")}`)!)
    const graph = (await Bun.file(
      join(hamur.options.outputDir, "public", manifest.importMap!["#hamur-chunk/graph"]!),
    ).json()) as ChunkGraph
    for (const key of keys) {
      const specifier = `#hamur-chunk/${key}`
      expect(urls[specifier], key).toBeDefined()
      expect(Object.hasOwn(manifest.importMap!, specifier), key).toBe(statics.has(specifier))
      const at = graph.keys.indexOf(key)
      expect(at, key).toBeGreaterThanOrEqual(0)
      expect(`/_hamur/${graph.files[at]}.js`, key).toBe(urls[specifier]!)
    }
    expect(statics.has("#hamur-chunk/islands/Counter")).toBe(false)
    expect(manifest.importMap!["#hamur-chunk/islands/Counter"]).toBeUndefined()
  }, 60_000)

  test("every specifier a chunk keeps bare, as an import() with options does, is in the import map", async () => {
    const { manifest, read, hamur } = await build({
      ...PAGES,
      "app/utils/lazy.ts": `export const lazy = () => "lazy";\n`,
      "app/pages/lazy.ts": `export default async () => (await import("../utils/lazy.ts", {})).lazy();`,
    })
    const texts = await Promise.all(Object.values(hamur.chunkURLs!).map(read))
    const bare = texts.flatMap((text) =>
      [...text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)"(#hamur-chunk\/[0-9a-z]+)"/g)].map(
        ([, specifier]) => specifier!,
      ),
    )
    expect(bare.length).toBeGreaterThan(0)
    for (const specifier of bare) expect(manifest.importMap![specifier], specifier).toBe(hamur.chunkURLs![specifier]!)
  }, 60_000)

  test("the chunk graph is a JSON file of its own in the import map, the entry holds none of it, and import() of a page preloads", async () => {
    const { manifest, read, hamur } = await build({
      ...PAGES,
      "app/utils/lazy.ts": `import { shout } from "./shared.ts";\nexport const lazy = () => shout("lazy");\n`,
      "app/pages/lazy.ts": `export default async () => (await import("../utils/lazy.ts")).lazy();`,
    })
    const entry = await read(manifest.entry)
    const url = manifest.importMap!["#hamur-chunk/graph"]!
    expect(url).toMatch(/^\/_hamur\/[0-9a-f]{16}\.json$/)
    const text = await read(url)
    const graph = JSON.parse(text) as ChunkGraph
    expect(text).toBe(JSON.stringify(graph))
    expect(hamur.chunkURLs!["#hamur-chunk/graph"]).toBe(url)
    const chunks = Object.keys(hamur.chunkURLs!).filter(
      (specifier) => specifier !== "#hamur-chunk/entry" && specifier !== "#hamur-chunk/graph",
    )
    expect(graph.keys).toEqual(chunks.map((specifier) => specifier.slice("#hamur-chunk/".length)).sort())
    expect(graph.files.map((file, at) => [`#hamur-chunk/${graph.keys[at]}`, `/_hamur/${file}.js`])).toEqual(
      graph.keys.map((key) => [`#hamur-chunk/${key}`, hamur.chunkURLs![`#hamur-chunk/${key}`]!]),
    )
    expect(graph.imports).toHaveLength(graph.keys.length)
    for (const edges of graph.imports) for (const to of edges) expect(graph.keys[to]).toBeDefined()
    expect(entry).not.toContain("__HAMUR_CHUNK_GRAPH__")
    expect(entry).not.toContain("__HAMUR_DYNAMIC_IMPORTS__")
    expect(entry).toContain('"#hamur-chunk/graph"')
    for (const key of graph.keys) expect(entry).not.toContain(`"${key}"`)
    const specifierOf = (url: string) => Object.entries(hamur.chunkURLs!).find(([, value]) => value === url)![0]
    const page = specifierOf(manifest.routes.lazy!.js.at(-1)!)
    const lazy = graph.dynamic[String(graph.keys.indexOf(page.slice("#hamur-chunk/".length)))]!
    expect(lazy).toHaveLength(1)
    expect(`#hamur-chunk/${graph.keys[lazy[0]!]}`).not.toBe(page)
    const about = specifierOf(manifest.routes.about!.js.at(-1)!)
    const plain = specifierOf(manifest.routes.plain!.js.at(-1)!)
    expect(entry).toContain(`__hamur_import("${about}")`)
    expect(entry).toContain(`__hamur_import("${plain}")`)
    for (const url of Object.values(hamur.chunkURLs!))
      expect(await read(url)).not.toMatch(/(from|import)\s*\(?\s*"\/_hamur\//)
  }, 60_000)

  test("a large chunk graph is written in parts: each import() finds its chunk and static closure in the part it names, a table is not prefetched, and a page edit renames only the page and the folder of the parts", async () => {
    const table = Array.from({ length: 500 }, (_, at) => [
      `app/table/entry-${at}.ts`,
      `export default "entry ${at}";\n`,
    ])
    const files = {
      ...PAGES,
      ...Object.fromEntries(table),
      "app/utils/lazy.ts": `import { shout } from "./shared.ts";\nexport const lazy = () => shout("lazy");\n`,
      "app/utils/table.ts": `export const table = {${table.map((_, at) => `"${at}": () => import("../table/entry-${at}.ts")`).join()}};\n`,
      "app/pages/table.ts": `import { table } from "../utils/table.ts";\nexport default async () => Object.keys(table).length + (await import("../utils/lazy.ts")).lazy() + (await table["1"]!()).default;`,
    }
    const { manifest, hamur, dir } = await build(files)
    const url = manifest.importMap!["#hamur-chunk/graph"]!
    expect(url).toMatch(/^\/_hamur\/chunks\/[0-9a-f]{16}\/entry\.json$/)
    const folder = join(dir, url.slice("/_hamur/".length, -"/entry.json".length))
    const parts = new Map<string, ChunkGraph>()
    for (const name of (await readdir(folder, { recursive: true })).filter((name) => name.endsWith(".json")))
      parts.set(name.slice(0, -".json".length), JSON.parse(await readFile(join(folder, name), "utf8")) as ChunkGraph)

    const urls = hamur.chunkURLs!
    const tableURL = manifest.routes.table!.js.at(-1)!
    const page = Object.keys(urls)
      .find((specifier) => urls[specifier] === tableURL)!
      .slice("#hamur-chunk/".length)
    const buckets = new Set<string>()
    let calls = 0
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js"))) {
      const code = await readFile(join(dir, file), "utf8")
      for (const [, key, from] of code.matchAll(/__hamur_import\("#hamur-chunk\/([^"]+)"(?:,"([^"]+)")?\)/g)) {
        calls++
        const part = parts.get(from ?? graphPart(key!))!
        const at = part.keys.indexOf(key!)
        expect(`/_hamur/${part.files[at]}.js`).toBe(urls[`#hamur-chunk/${key}`]!)
        for (const to of part.imports[at]!) expect(part.files[to]).toBeDefined()
        if (from?.includes("/")) buckets.add(from)
      }
    }
    expect(calls).toBeGreaterThan(500)
    expect(buckets.size).toBe(16)
    for (const name of buckets) expect(name).toMatch(new RegExp(`^${page}/[0-9a-f]$`))
    const entry = parts.get("entry")!
    expect(entry.keys.length).toBeLessThan(50)
    const lazy = entry.dynamic[String(entry.keys.indexOf(page))]!
    expect(lazy).toHaveLength(1)
    expect(await readFile(join(dir, `${entry.files[lazy[0]!]}.js`), "utf8")).toContain("lazy")

    const edited = await build({ ...files, "app/pages/plain.ts": `export default () => "plain, changed";` })
    const names = async (at: string) =>
      (await readdir(at, { recursive: true })).filter((name) => /\.js(?:on)?$/.test(name))
    const before = new Set(await names(dir))
    const added = (await names(edited.dir)).filter((name) => !before.has(name))
    expect(added.filter((name) => name.endsWith(".js"))).toHaveLength(1)
    expect(new Set(added.filter((name) => name.endsWith(".json")).map((name) => name.split("/")[1])).size).toBe(1)
  }, 120_000)

  const manyPages = (count: number) => ({
    ...PAGES,
    ...Object.fromEntries(
      Array.from({ length: count }, (_, at) => [
        `app/pages/p${at}.ts`,
        `import "./p.css";\nexport default () => "page ${at}";\n`,
      ]),
    ),
    "app/pages/p.css": ".p { color: red }",
  })

  test("the pages of an app with more than 512 of them are listed in parts of their own", async () => {
    const { manifest, hamur, dir, read } = await build(manyPages(520))
    const url = manifest.importMap!["#hamur-chunk/graph"]!
    const entryPart = JSON.parse(await read(url)) as ChunkGraph
    const calls = [
      ...(await read(manifest.entry!)).matchAll(/__hamur_import\("#hamur-chunk\/([^"]+)","(entry\/[0-9a-f]{2})"\)/g),
    ]
    expect(calls.length).toBeGreaterThan(520)
    for (const [, key, from] of calls) {
      expect(entryPart.keys).not.toContain(key!)
      const part = JSON.parse(await read(url.replace(/entry\.json$/, `${from}.json`))) as ChunkGraph
      expect(`/_hamur/${part.files[part.keys.indexOf(key!)]}.js`).toBe(hamur.chunkURLs![`#hamur-chunk/${key}`]!)
    }
    expect((await readdir(join(dir, url.slice("/_hamur/".length, -".json".length)))).length).toBeLessThanOrEqual(256)
  }, 120_000)

  test.each([400, 520])(
    'app.routeDiscovery "lazy" with %d pages lists each page in the part the browser asks for with its route manifest record',
    async (count) => {
      const { manifest, hamur, read, specifiers } = await build(
        manyPages(count),
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { routeDiscovery: "lazy" } }));`,
      )
      const url = manifest.importMap!["#hamur-chunk/graph"]!
      const pages = [...specifiers!].filter(([file]) => /\/app\/pages\/p\d+\.ts$/.test(file))
      expect(pages).toHaveLength(count)
      for (const [, specifier] of pages) {
        const key = specifier.slice("#hamur-chunk/".length)
        const part = JSON.parse(await read(url.replace(/entry\.json$/, `${pagePart(key)}.json`))) as ChunkGraph
        expect(`/_hamur/${part.files[part.keys.indexOf(key)]}.js`).toBe(hamur.chunkURLs![specifier]!)
      }
    },
    120_000,
  )

  const crossed = (pages: number, changed: Record<string, string> = {}) => ({
    ...PAGES,
    ...Object.fromEntries(
      Array.from({ length: pages }, (_, at) => [
        [
          `app/pages/p${at}.ts`,
          `import { all } from "../utils/all.ts"; import { own } from "../utils/u${at}.ts"; import { own as next } from "../utils/u${(at + 1) % pages}.ts";\nexport default () => all() + own() + next() + "${String(at).padStart(5, "0").repeat(240)}";`,
        ],
        [`app/utils/u${at}.ts`, `globalThis.used${at} = 1; export const own = () => "util ${at}";`],
      ]).flat(),
    ),
    "app/utils/all.ts": `globalThis.all = 1; export const all = () => "all";`,
    ...changed,
  })
  const UNFOLDED = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { minChunkSize: 0 } }));`
  const scriptsOf = async (dir: string) =>
    new Map(
      await Promise.all(
        (await readdir(dir))
          .filter((name) => name.endsWith(".js"))
          .map(async (name) => [name, await readFile(join(dir, name), "utf8")] as const),
      ),
    )
  const renamed = (before: Map<string, string>, after: Map<string, string>) =>
    [...after].filter(([name]) => !before.has(name)).map(([, code]) => code)

  test("over 256 entries the import map leaves out a chunk with small importers: they name its file, and its edit renames them too", async () => {
    const first = await build(crossed(300), UNFOLDED)
    const scripts = await scriptsOf(first.dir)
    const map = first.manifest.importMap!
    expect(Object.keys(map).length).toBeLessThan(20)
    const files = new Set(Object.values(map).map((url) => basename(url)))
    let siblings = 0
    for (const code of scripts.values())
      for (const [, specifier] of code.matchAll(/(?:from|import)\s*"((?:\.\/|#hamur-chunk\/)[^"]+)"/g)) {
        if (specifier!.startsWith("./")) siblings++
        expect(specifier!.startsWith("./") ? scripts.has(specifier!.slice(2)) : Object.hasOwn(map, specifier!)).toBe(
          true,
        )
      }
    expect(siblings).toBeGreaterThan(500)
    const shared = [...scripts].find(([, code]) => code.includes("globalThis.all="))![0]
    expect(files.has(shared)).toBe(true)

    const again = await scriptsOf((await build(crossed(300), UNFOLDED)).dir)
    expect([...again.keys()].sort()).toEqual([...scripts.keys()].sort())

    const leaf = crossed(300, { "app/utils/u7.ts": `globalThis.used7 = 1; export const own = () => "changed";` })
    const three = renamed(scripts, await scriptsOf((await build(leaf, UNFOLDED)).dir))
    expect(three).toHaveLength(3)
    expect(three.filter((code) => /0000[67]0000[67]/.test(code))).toHaveLength(2)

    const every = crossed(300, { "app/utils/all.ts": `globalThis.all = 1; export const all = () => "changed";` })
    expect(renamed(scripts, await scriptsOf((await build(every, UNFOLDED)).dir))).toHaveLength(1)
  }, 240_000)

  test("up to 256 entries, and with a deployment id in the URLs, every chunk another imports is in the import map", async () => {
    const siblingImports = async (dir: string) =>
      [...(await scriptsOf(dir)).values()].filter((code) => /(?:from|import)\s*"\.\//.test(code))
    expect(await siblingImports((await build(crossed(200), UNFOLDED)).dir)).toEqual([])
    const saved = { ...process.env }
    Object.assign(process.env, { VERCEL_SKEW_PROTECTION_ENABLED: "1", VERCEL_DEPLOYMENT_ID: "dpl_1" })
    try {
      const { dir } = await build(crossed(300), UNFOLDED.replace("build:", 'preset: "vercel", build:'))
      expect(await siblingImports(dir)).toEqual([])
    } finally {
      for (const name of ["VERCEL_SKEW_PROTECTION_ENABLED", "VERCEL_DEPLOYMENT_ID"])
        if (saved[name] === undefined) delete process.env[name]
        else process.env[name] = saved[name]
    }
  }, 120_000)

  test("unmappedChunks keeps a chunk of an import cycle, one whose importers are over the limit in all, and one that must stay", () => {
    const imports = new Map([
      ["page", ["card", "list"]],
      ["other", ["card"]],
      ["card", ["text"]],
      ["list", ["row"]],
      ["row", ["list"]],
    ])
    const bytes = new Map([...imports.keys(), "text"].map((name) => [name, 10]))
    const mapped = new Set(["card", "text", "list", "row"])
    expect([...unmappedChunks(mapped, new Set(), imports, bytes, 30)]).toEqual(["card", "text"])
    expect([...unmappedChunks(mapped, new Set(), imports, bytes, 29)]).toEqual(["card"])
    expect([...unmappedChunks(mapped, new Set(["card"]), imports, bytes, 30)]).toEqual(["text"])
  })

  test("build.sri lists the chunk graph's file in integrity", async () => {
    const { manifest, read } = await build(
      PAGES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { sri: "sha384" } }));`,
    )
    const url = manifest.importMap!["#hamur-chunk/graph"]!
    const digest = new Bun.CryptoHasher("sha384").update(await read(url)).digest("base64")
    expect(manifest.integrity![url]).toBe(`sha384-${digest}`)
  }, 60_000)

  test("a linked source map follows the new name and maps through the rewrite to the source", async () => {
    const { manifest, read, dir } = await build(
      {
        ...PAGES,
        "app/pages/about.ts": `import { shout } from "../utils/shared.ts";\nexport default () => shout("about") + String(globalThis.aboutMarker);\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { sourcemap: "linked" } }));`,
    )
    const url = manifest.routes.about!.js.at(-1)!
    const name = url.split("/").at(-1)!
    const code = await read(url)
    expect(code).toEndWith(`//# sourceMappingURL=${url}.map\n`)
    const graph = manifest.importMap!["#hamur-chunk/graph"]!.split("/").at(-1)!
    expect((await readdir(dir)).filter((file) => file.endsWith(".js.map")).sort()).toEqual(
      (await readdir(dir))
        .filter((file) => file.endsWith(".js") && file !== graph)
        .map((file) => `${file}.map`)
        .sort(),
    )
    const map = JSON.parse(await readFile(join(dir, `${name}.map`), "utf8")) as RawSourceMap & { debugId?: string }
    expect(code).toContain(`//# debugId=${map.debugId}`)
    const before = code.slice(0, code.indexOf("aboutMarker"))
    const position = createSourceMapper(map)(before.split("\n").length, before.length - before.lastIndexOf("\n"))
    expect(position?.source).toEndWith("app/pages/about.ts")
    expect(position).toMatchObject({ line: 2, column: 57 })
  }, 60_000)

  const LISTED = {
    ...PAGES,
    "node_modules/react-dom/index.js": `export function render(text) { return "<p>" + text + "</p>" + globalThis.domMarker; }\n`,
    "app/pages/about.ts": `import { render } from "../../node_modules/react-dom/index.js";\nexport default () => render("about");\n`,
  }

  async function aboutMap(config: string) {
    const { manifest, dir } = await build(LISTED, config)
    const name = manifest.routes.about!.js.at(-1)!.split("/").at(-1)!
    const maps = await Promise.all(
      (await readdir(dir))
        .filter((file) => file.endsWith(".js.map"))
        .map(
          async (file) =>
            JSON.parse(await readFile(join(dir, file), "utf8")) as RawSourceMap & { x_google_ignoreList?: number[] },
        ),
    )
    return { map: maps.find((candidate) => candidate.sources.some((source) => source.includes("react-dom")))!, name }
  }

  test("a composed map lists the node_modules source and not the app source in x_google_ignoreList", async () => {
    const { map } = await aboutMap(
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { sourcemap: "linked", minify: true } }));`,
    )
    const dom = map.sources.findIndex((source) => source.includes("node_modules/react-dom/"))
    const app = map.sources.findIndex((source) => source.endsWith("app/pages/about.ts"))
    expect(dom).toBeGreaterThanOrEqual(0)
    expect(app).toBeGreaterThanOrEqual(0)
    expect(map.x_google_ignoreList).toContain(dom)
    expect(map.x_google_ignoreList).not.toContain(app)
  }, 60_000)

  test("build.sourcemapIgnoreList: false writes no list", async () => {
    const { map } = await aboutMap(
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { sourcemap: "linked", sourcemapIgnoreList: false } }));`,
    )
    expect(map).not.toHaveProperty("x_google_ignoreList")
  }, 60_000)

  const HINT = "//# allFunctionsCalledOnLoad"
  const WITH_LAZY = {
    ...PAGES,
    "app/utils/only-lazy.ts": `export const onlyLazy = () => "only-lazy-marker" + String(globalThis.lazyMarker);\n`,
    "app/pages/lazy.ts": `export default async () => (await import("../utils/only-lazy.ts")).onlyLazy();`,
  }

  test("build.compileHints starts the entry, pages and their static imports with the comment, and not a chunk loaded only by import()", async () => {
    const { manifest, read, dir } = await build(
      WITH_LAZY,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { compileHints: true } }));`,
    )
    const texts = new Map<string, string>()
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js")))
      texts.set(file, await readFile(join(dir, file), "utf8"))
    const lazy = [...texts].filter(([, text]) => text.includes("only-lazy-marker"))
    expect(lazy).toHaveLength(1)
    expect(lazy[0]![1].startsWith(HINT)).toBe(false)
    for (const url of [manifest.entry, ...Object.values(manifest.routes).flatMap((route) => route.js)]) {
      const text = await read(url)
      if (url.endsWith(lazy[0]![0])) continue
      expect({ url, hinted: text.startsWith(`${HINT}\n`) }).toEqual({ url, hinted: true })
    }
    expect([...texts.values()].some((text) => !text.startsWith(HINT))).toBe(true)
  }, 60_000)

  test("without build.compileHints no chunk holds the comment", async () => {
    const { dir } = await build(WITH_LAZY)
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js")))
      expect(await readFile(join(dir, file), "utf8")).not.toContain("allFunctionsCalledOnLoad")
  }, 60_000)

  test("a hinted chunk's source map still maps to the source", async () => {
    const { manifest, read, dir } = await build(
      {
        ...PAGES,
        "app/pages/about.ts": `import { shout } from "../utils/shared.ts";\nexport default () => shout("about") + String(globalThis.aboutMarker);\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { sourcemap: "linked", compileHints: true } }));`,
    )
    const url = manifest.routes.about!.js.at(-1)!
    const code = await read(url)
    expect(code.startsWith(`${HINT}\n`)).toBe(true)
    const map = JSON.parse(await readFile(join(dir, `${url.split("/").at(-1)!}.map`), "utf8")) as RawSourceMap
    const before = code.slice(0, code.indexOf("aboutMarker"))
    const position = createSourceMapper(map)(before.split("\n").length, before.length - before.lastIndexOf("\n"))
    expect(position?.source).toEndWith("app/pages/about.ts")
    expect(position).toMatchObject({ line: 2, column: 57 })
  }, 60_000)

  test("a build:client:config hook that turns modulePreload on fails the build", async () => {
    const app = await createApp(PAGES)
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    hamur.hooks.hook("build:client:config", (config) => {
      config.modulePreload = true
    })
    await expect(buildClient(hamur)).rejects.toThrow(
      "HAMUR_E1442 build:client:config set modulePreload; Hamur preloads client chunks itself.",
    )
  }, 60_000)
})

test("a virtual module's chunk key is computed from hamur-virtual:<id>, in any build directory", async () => {
  const keys = await Promise.all(
    ["a", "second"].map(async (name) => {
      const root = join(await mkdtemp(join(tmpdir(), "hamur-chunk-key-")), name)
      dirs.push(dirname(root))
      await mkdir(root)
      const vfs = createVfs({ buildDir: join(root, ".hamur"), rootDir: root })
      vfs.set("#hamur/routes", "export default [];")
      const { metafile } = await Bun.build({
        entrypoints: ["#hamur/routes"],
        root,
        metafile: true,
        plugins: [vfs.plugin("client")],
      })
      return chunkKey(Object.keys(metafile!.inputs), root)
    }),
  )
  expect(keys).toEqual(keys.map(() => chunkKey(["hamur-virtual:#hamur/routes"], "/a/app")))
})

test("a chunk's key is the same for a file that is not on disk, whether its path goes through the root's symlink or not", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-chunk-key-"))
  const link = `${root}-link`
  dirs.push(root, link)
  await symlink(root, link)
  expect(chunkKey([join(link, "app/a.js_segment.js")], root)).toBe(chunkKey([join(root, "app/a.js_segment.js")], root))
  expect(chunkKey([join(link, "app/a.js_segment.js")], link)).toBe(chunkKey([join(root, "app/a.js_segment.js")], root))
})

describe("stableChunks with a content memo", () => {
  const CHUNKS: Record<string, string> = {
    "entry.js": `import{s as shout}from"/_hamur/chunk-a.js";export const open=()=>import("/_hamur/chunk-b.js");console.log(shout("entry"));\n`,
    "chunk-a.js": `function shout(text){const loud=text.toUpperCase();return loud+"!"}export{shout as s};\n`,
    "chunk-b.js": `import{s as shout}from"/_hamur/chunk-a.js";function about(){const said=shout("about");return said}export{about as default};\n`,
  }

  const output = () =>
    ({
      outputs: [],
      success: true,
      logs: [],
      metafile: {
        inputs: {},
        outputs: {
          "./entry.js": {
            bytes: 0,
            inputs: { [CLIENT_ENTRY_INPUT]: { bytesInOutput: 1 } },
            imports: [
              { path: "./chunk-a.js", kind: "import-statement" },
              { path: "./chunk-b.js", kind: "dynamic-import" },
            ],
            exports: ["open"],
            entryPoint: CLIENT_ENTRY_INPUT,
          },
          "./chunk-a.js": {
            bytes: 0,
            inputs: { "app/utils/shared.ts": { bytesInOutput: 1 } },
            imports: [],
            exports: ["s"],
          },
          "./chunk-b.js": {
            bytes: 0,
            inputs: { "app/pages/about.ts": { bytesInOutput: 1 } },
            imports: [{ path: "./chunk-a.js", kind: "import-statement" }],
            exports: ["default"],
            entryPoint: "app/pages/about.ts",
          },
        },
      },
    }) as unknown as Bun.BuildOutput

  async function scratch(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-chunks-memo-"))
    dirs.push(dir)
    return dir
  }

  async function run(root: string, memoRoot: string, maps: boolean, chunks = CHUNKS) {
    const outdir = await scratch()
    for (const [name, code] of Object.entries(chunks)) {
      await writeFile(join(outdir, name), code)
      if (maps)
        await writeFile(
          join(outdir, `${name}.map`),
          JSON.stringify({ version: 3, sources: [`app/${name}`], sourcesContent: [code], names: [], mappings: "AAAA" }),
        )
    }
    const hamur = await createContext({ rootDir: root })
    const memo = createContentMemo({ dir: join(memoRoot, "build/memo"), from: memoRoot })
    let calls = 0
    const result = await stableChunks(hamur, output(), {
      outdir,
      sourcemap: maps ? "external" : "none",
      minify: true,
      memo,
      minifyFile: (...args) => {
        calls++
        return minifyFile(...args)
      },
    })
    const files: Record<string, string> = {}
    for (const name of (await readdir(outdir)).toSorted()) files[name] = await readFile(join(outdir, name), "utf8")
    const step = hamur.trace.events().find((event) => event.name === "client/stable-chunks/minify")!.args
    return { result, files, calls, step }
  }

  for (const maps of [false, true])
    test(`a warm memo gives the files, names, metafile and import map of an empty one${maps ? ", with maps" : ""}, and minifies only the misses`, async () => {
      const app = await createApp(PAGES)
      apps.push(app)
      const memoRoot = await scratch()
      const empty = await run(app.root, memoRoot, maps)
      expect(empty.calls).toBe(3)
      expect(empty.step).toMatchObject({ files: 3, hits: 0, misses: 3 })
      expect(Object.keys(empty.files).some((name) => name.endsWith(".js.map"))).toBe(maps)

      const warm = await run(app.root, memoRoot, maps)
      expect(warm.calls).toBe(0)
      expect(warm.step).toMatchObject({ files: 3, hits: 3, misses: 0 })
      expect(warm.files).toEqual(empty.files)
      expect(warm.result).toEqual(empty.result)

      const edited = { ...CHUNKS, "chunk-b.js": CHUNKS["chunk-b.js"]!.replace(`"about"`, `"about us"`) }
      const fresh = await run(app.root, await scratch(), maps, edited)
      const partly = await run(app.root, memoRoot, maps, edited)
      expect(partly.calls).toBe(1)
      expect(partly.step).toMatchObject({ files: 3, hits: 2, misses: 1 })
      expect(partly.files).toEqual(fresh.files)
      expect(partly.result).toEqual(fresh.result)
    }, 60_000)

  test("a build without maps leaves unrelated .map files alone", async () => {
    const outdir = await scratch()
    for (const [file, code] of Object.entries(CHUNKS)) await writeFile(join(outdir, file), code)
    const unrelated = join(outdir, "entry.js.map")
    await writeFile(unrelated, "not a source map")
    const app = await createApp(PAGES)
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    await stableChunks(hamur, output(), { outdir, sourcemap: "none", minify: false })
    expect(await readFile(unrelated, "utf8")).toBe("not a source map")
  })

  test("large chunk sets keep minifier inputs separate and preserve disk output and mappings", async () => {
    const app = await createApp(PAGES)
    apps.push(app)
    const outdir = await scratch()
    const build = output()
    const files = { ...CHUNKS }
    for (let i = 0; i < 32; i++) {
      const file = `extra-${i}.js`
      files[file] = i === 0 ? "" : `export default function extra(value) { return value + ${i} }`
      build.metafile!.outputs[`./${file}`] = {
        ...build.metafile!.outputs["./chunk-a.js"]!,
        inputs: { [`app/${file}`]: { bytesInOutput: 1 } },
      }
    }
    for (const [file, code] of Object.entries(files)) {
      await writeFile(join(outdir, file), code)
      await writeFile(
        join(outdir, file + ".map"),
        JSON.stringify({ version: 3, sources: [file], names: [], mappings: "AAAA" }),
      )
    }
    const hamur = await createContext({ rootDir: app.root })
    const seen = new Set<string>()
    const different: string[] = []
    await stableChunks(hamur, build, {
      outdir: outdir + "/",
      sourcemap: "external",
      minify: true,
      async minifyFile(file, body, minify, maps) {
        const original = join(outdir, basename(file))
        const expected = await minifyFile(original, body, minify, maps)
        const actual = await minifyFile(file, body, minify, maps)
        seen.add(dirname(file))
        if (
          withoutTrailer(actual.code) !== withoutTrailer(expected.code) ||
          actual.map?.mappings !== expected.map?.mappings ||
          JSON.stringify(actual.map?.names) !== JSON.stringify(expected.map?.names)
        )
          different.push(file)
        return actual
      },
    })
    expect(different).toEqual([])
    expect(seen.size).toBe(1)
    expect(seen.has(outdir)).toBe(false)
    expect((await readdir(outdir)).some((file) => file.startsWith(".minify-"))).toBe(false)
  }, 30_000)

  test("one body minified at two paths gives one result", async () => {
    const body = CHUNKS["chunk-b.js"]!.replace(`"/_hamur/chunk-a.js"`, `"#hamur-chunk/0000000a"`)
    const [a, b] = [await scratch(), await scratch()]
    const first = await minifyFile(join(a, "one.js"), body, true, true)
    const second = await minifyFile(join(b, "nested-two.js"), body, true, true)
    expect(withoutTrailer(second.code)).toBe(withoutTrailer(first.code))
    expect(second.map!.mappings).toBe(first.map!.mappings)
    expect(second.map!.names).toEqual(first.map!.names!)
  }, 30_000)
})
