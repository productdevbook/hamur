import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { isChunkError } from "../app/chunk.ts"
import { setChunkTable } from "./chunk-table.ts"
import { cssURL, importChunk, installPreload, type ChunkGraph } from "./preload.ts"

const saved = Object.getOwnPropertyDescriptor(globalThis, "document")
const savedFetch = globalThis.fetch

afterEach(() => {
  if (saved) Object.defineProperty(globalThis, "document", saved)
  else delete (globalThis as Record<string, unknown>).document
  globalThis.fetch = savedFetch
  setChunkTable(undefined)
  delete globalThis.__hamur_preload
  delete globalThis.__hamur_prefetch
  delete globalThis.__hamur_import
})

/** The graph's own URL, as the specifier: each chunk's URL is `/_hamur/<file>.js`. */
const GRAPH = "/_hamur/graph.json"

/** Answers each `fetch` with what `answer` gives its URL, and records the URL and its init in `calls` and `inits`. */
function serveGraph(
  answer: (url: string) => Response | Promise<Response>,
  calls: string[] = [],
  inits: RequestInit[] = [],
): string[] {
  globalThis.fetch = (async (input: string, init: RequestInit) => {
    calls.push(String(input))
    inits.push(init)
    return answer(String(input))
  }) as unknown as typeof fetch
  return calls
}

/** A `ChunkGraph` from each key's direct imports and dynamic imports, by key. */
function graphOf(imports: Record<string, string[]>, dynamic: Record<string, string[]> = {}): ChunkGraph {
  const keys = [
    ...new Set([
      ...Object.keys(imports),
      ...Object.values(imports).flat(),
      ...Object.keys(dynamic),
      ...Object.values(dynamic).flat(),
    ]),
  ].sort()
  const at = (key: string) => keys.indexOf(key)
  return {
    keys,
    imports: keys.map((key) => (imports[key] ?? []).map(at)),
    dynamic: Object.fromEntries(Object.entries(dynamic).map(([key, targets]) => [String(at(key)), targets.map(at)])),
    files: keys,
    styles: [],
    css: {},
  }
}

/** A loader and a `fetch` of the graph's file that answers with `graph`; both record their calls, in order. */
function loader(graph: ChunkGraph): { load: (specifier: string) => Promise<unknown>; calls: string[] } {
  const calls = serveGraph(() => Response.json(graph))
  return { calls, load: async (specifier) => (calls.push(specifier), { from: specifier }) }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

interface FakeLink {
  rel: string
  href: string
  nonce?: string
  getAttribute(name: string): string | null
}

/** A document with the import map, an optional `csp-nonce` meta, and a head that records the links added to it. */
function fakeDocument(nonce?: string): { added: FakeLink[]; metaReads: () => number } {
  const added: FakeLink[] = []
  let reads = 0
  const importMap = {
    textContent: JSON.stringify({ imports: { "#hamur-chunk/a": "/_hamur/a.js", "#hamur-chunk/b": "/_hamur/b.js" } }),
  }
  const meta = { nonce, getAttribute: (name: string) => (name === "nonce" ? "" : null) }
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector(selector: string) {
        if (selector === 'script[type="importmap"]') return importMap
        if (selector === 'meta[property="csp-nonce"]') {
          reads++
          return nonce === undefined ? null : meta
        }
        return null
      },
      querySelectorAll: () => added,
      createElement: (): FakeLink => {
        const link: FakeLink = { rel: "", href: "", getAttribute: (name) => (name === "href" ? link.href : null) }
        return link
      },
      head: { append: (link: FakeLink) => added.push(link) },
    },
  })
  return { added, metaReads: () => reads }
}

const graph = graphOf({ page: ["a", "b"], other: ["a"] })

test("__hamur_preload sets link.nonce from the csp-nonce meta's .nonce property, which a browser hides from getAttribute, read once", async () => {
  const { added, metaReads } = fakeDocument("bWV0YS1ub25jZS0xMjM0NTY3OA==")
  installPreload(GRAPH, false, loader(graph).load)
  globalThis.__hamur_preload!("#hamur-chunk/page")
  await settle()
  globalThis.__hamur_preload!("#hamur-chunk/other")
  expect(added.map(({ rel, href, nonce }) => ({ rel, href, nonce }))).toEqual([
    { rel: "modulepreload", href: "/_hamur/a.js", nonce: "bWV0YS1ub25jZS0xMjM0NTY3OA==" },
    { rel: "modulepreload", href: "/_hamur/b.js", nonce: "bWV0YS1ub25jZS0xMjM0NTY3OA==" },
  ])
  expect(metaReads()).toBe(1)
})

test("without the meta, __hamur_preload sets no nonce", async () => {
  const { added } = fakeDocument()
  installPreload(GRAPH, false, loader(graph).load)
  globalThis.__hamur_preload!("#hamur-chunk/page")
  await settle()
  expect(added).toHaveLength(2)
  for (const link of added) expect("nonce" in link).toBe(false)
})

test("__hamur_preload writes the import map's integrity for each URL and the build's crossorigin", async () => {
  const added: Array<{ rel: string; href: string; attributes: Record<string, string> }> = []
  const map = {
    imports: { "#hamur-chunk/a": "/_hamur/a.js", "#hamur-chunk/b": "/_hamur/b.js" },
    integrity: { "/_hamur/a.js": "sha384-YQ==" },
  }
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector: (selector: string) =>
        selector === 'script[type="importmap"]' ? { textContent: JSON.stringify(map) } : null,
      querySelectorAll: () => [],
      createElement: () => {
        const link = {
          rel: "",
          href: "",
          attributes: {} as Record<string, string>,
          setAttribute: (name: string, value: string) => void (link.attributes[name] = value),
        }
        return link
      },
      head: { append: (link: (typeof added)[number]) => added.push(link) },
    },
  })
  installPreload(GRAPH, "anonymous", loader(graph).load)
  globalThis.__hamur_preload!("#hamur-chunk/page")
  await settle()
  expect(added.map(({ href, attributes }) => ({ href, attributes }))).toEqual([
    { href: "/_hamur/a.js", attributes: { integrity: "sha384-YQ==", crossorigin: "anonymous" } },
    { href: "/_hamur/b.js", attributes: { crossorigin: "anonymous" } },
  ])
})

describe("loading the chunk graph", () => {
  /** A document whose import map lists `keys`, and the hrefs of the `modulepreload` links added to it. */
  const page = (keys: string[]) => {
    const { added } = fakeDocument()
    const imports = Object.fromEntries(keys.map((key) => [`#hamur-chunk/${key}`, `/_hamur/${key}.js`]))
    const map = { textContent: JSON.stringify({ imports }) }
    const base = globalThis.document as unknown as { querySelector(selector: string): unknown }
    const querySelector = base.querySelector.bind(base)
    base.querySelector = (selector: string) => (selector === 'script[type="importmap"]' ? map : querySelector(selector))
    return () => added.filter((link) => link.rel === "modulepreload").map((link) => link.href)
  }

  test("nothing is read until the first call, which reads the graph's file once", async () => {
    page(["a", "b"])
    const { load, calls } = loader(graph)
    installPreload(GRAPH, false, load)
    await settle()
    expect(calls).toEqual([])
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_preload!("#hamur-chunk/other")
    await settle()
    globalThis.__hamur_preload!("#hamur-chunk/page")
    expect(calls).toEqual([GRAPH])
  })

  test("the first read takes the start trigger's read of the graph, and reads the file itself when that one failed", async () => {
    const links = page(["a", "b"])
    const holder = globalThis as Record<string, unknown>
    const { load, calls } = loader(graphOf({ page: ["b", "a"] }))
    try {
      holder.__hamur_start = Object.assign(() => Promise.resolve(), {
        graph: Promise.resolve(graphOf({ page: ["a"] })),
      })
      installPreload(GRAPH, false, load)
      globalThis.__hamur_preload!("#hamur-chunk/page")
      await settle()
      expect(calls).toEqual([])
      expect(links()).toEqual(["/_hamur/a.js"])
      holder.__hamur_start = Object.assign(() => Promise.resolve(), { graph: Promise.reject(new Error("no")) })
      installPreload(GRAPH, false, load)
      globalThis.__hamur_preload!("#hamur-chunk/page")
      await settle()
      await settle()
      expect(calls).toEqual([GRAPH])
    } finally {
      delete holder.__hamur_start
    }
  })

  test("the specifiers asked before the graph is there are kept and walked in order when it is", async () => {
    const links = page(["a", "b", "c", "x"])
    installPreload(GRAPH, false, loader(graphOf({ one: ["b", "a"], two: ["c", "a"], x: [] })).load)
    globalThis.__hamur_preload!("#hamur-chunk/one")
    globalThis.__hamur_preload!("#hamur-chunk/two")
    expect(links()).toEqual([])
    await settle()
    expect(links()).toEqual(["/_hamur/b.js", "/_hamur/a.js", "/_hamur/c.js"])
  })

  test("a chunk's links come after those of its own imports, each chunk once per document", async () => {
    const links = page(["x", "y", "z", "w"])
    installPreload(GRAPH, false, loader(graphOf({ page: ["x", "y"], x: ["z"], y: ["z", "w"], other: ["y", "w"] })).load)
    globalThis.__hamur_preload!("#hamur-chunk/page")
    await settle()
    expect(links()).toEqual(["/_hamur/z.js", "/_hamur/x.js", "/_hamur/w.js", "/_hamur/y.js"])
    globalThis.__hamur_preload!("#hamur-chunk/other")
    globalThis.__hamur_preload!("#hamur-chunk/page")
    expect(links()).toHaveLength(4)
  })

  test("withRoot links the chunk itself after its closure, once, also when its closure was walked before", async () => {
    const links = page(["x", "y", "z"])
    installPreload(GRAPH, false, loader(graphOf({ page: ["x"], x: ["z"], other: ["y"] })).load)
    globalThis.__hamur_preload!("#hamur-chunk/page", true)
    await settle()
    expect(links()).toEqual(["/_hamur/z.js", "/_hamur/x.js", "/_hamur/page.js"])
    globalThis.__hamur_preload!("#hamur-chunk/other")
    globalThis.__hamur_preload!("#hamur-chunk/other", true)
    globalThis.__hamur_preload!("#hamur-chunk/page", true)
    expect(links()).toEqual(["/_hamur/z.js", "/_hamur/x.js", "/_hamur/page.js", "/_hamur/y.js", "/_hamur/other.js"])
  })

  test("every chunk the graph lists is linked by its file, a key the import map lacks too; a specifier the graph lacks is skipped", async () => {
    const links = page(["a", "c"])
    installPreload(GRAPH, false, loader(graphOf({ page: ["a", "b"], b: ["c"] })).load)
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_preload!("#hamur-chunk/unknown")
    globalThis.__hamur_preload!("/_hamur/a.js")
    await settle()
    expect(links()).toEqual(["/_hamur/a.js", "/_hamur/c.js", "/_hamur/b.js"])
  })

  test("a failed read of the graph throws nothing and drops the calls it kept; the next call reads it again", async () => {
    const links = page(["a", "b", "c"])
    const rejections: unknown[] = []
    const onRejection = (reason: unknown) => void rejections.push(reason)
    process.on("unhandledRejection", onRejection)
    try {
      const calls: string[] = serveGraph(() =>
        calls.length === 1
          ? Promise.reject(new TypeError("Failed to fetch"))
          : Response.json(graphOf({ page: ["a", "b"], solo: ["c"] })),
      )
      installPreload(GRAPH, false, async () => ({}))
      expect(() => globalThis.__hamur_preload!("#hamur-chunk/solo")).not.toThrow()
      await settle()
      expect(links()).toEqual([])
      expect(calls).toHaveLength(1)
      globalThis.__hamur_preload!("#hamur-chunk/page")
      await settle()
      expect(calls).toEqual([GRAPH, GRAPH])
      expect(links()).toEqual(["/_hamur/a.js", "/_hamur/b.js"])
      expect(rejections).toEqual([])
    } finally {
      process.off("unhandledRejection", onRejection)
    }
  })

  test("a graph that fails twice is read no more, and later calls keep nothing", async () => {
    const links = page(["a", "b"])
    const calls = serveGraph(() => new Response("", { status: 404 }))
    installPreload(GRAPH, false, async () => ({}))
    for (let round = 0; round < 4; round++) {
      globalThis.__hamur_preload!("#hamur-chunk/page")
      globalThis.__hamur_prefetch!()
      await settle()
    }
    expect(calls).toEqual([GRAPH, GRAPH])
    expect(links()).toEqual([])
  })

  test("a static import cycle back to a chunk preloaded before still gives that chunk its link, as its closure lists it", async () => {
    const links = page(["a", "x", "y"])
    installPreload(GRAPH, false, loader(graphOf({ x: ["a"], a: ["x"], y: ["a"] })).load)
    globalThis.__hamur_preload!("#hamur-chunk/x")
    await settle()
    expect(links()).toEqual(["/_hamur/a.js"])
    globalThis.__hamur_preload!("#hamur-chunk/y")
    expect(links()).toEqual(["/_hamur/a.js", "/_hamur/x.js"])
  })
})

describe("__hamur_prefetch", () => {
  type Added = { rel: string; href: string; attributes: Record<string, string> }
  const fakePage = (integrity: Record<string, string> = {}, links: Array<{ href: string }> = []) => {
    const added: Added[] = []
    const map = {
      imports: {
        "#hamur-chunk/page": "/_hamur/page.js",
        "#hamur-chunk/lazy": "/_hamur/lazy.js",
        "#hamur-chunk/dep": "/_hamur/dep.js",
        "#hamur-chunk/deep": "/_hamur/deep.js",
        "#hamur-chunk/shared": "/_hamur/shared.js",
      },
      integrity,
    }
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        querySelector: (selector: string) =>
          selector === 'script[type="importmap"]' ? { textContent: JSON.stringify(map) } : null,
        querySelectorAll: () => [
          ...links.map(({ href }) => ({ getAttribute: () => href })),
          ...added.map((link) => ({ getAttribute: () => link.href })),
        ],
        createElement: () => {
          const link: Added & { setAttribute(name: string, value: string): void } = {
            rel: "",
            href: "",
            attributes: {},
            setAttribute: (name, value) => void (link.attributes[name] = value),
          }
          return link
        },
        head: { append: (link: Added) => added.push(link) },
      },
    })
    return added
  }
  const imports = { lazy: ["dep"], page: ["shared"] }
  const dynamic = { page: ["lazy"], lazy: ["deep"] }
  const install = (crossOrigin: "anonymous" | false, lazy: Record<string, string[]>) =>
    installPreload(GRAPH, crossOrigin, loader(graphOf(imports, lazy)).load)

  test("prefetches the static closure of the dynamic imports of a requested chunk, with crossorigin and no integrity, once per URL", async () => {
    const added = fakePage({ "/_hamur/lazy.js": "sha384-YQ==" })
    install("anonymous", dynamic)
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_prefetch!()
    await settle()
    globalThis.__hamur_prefetch!()
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_prefetch!()
    const prefetched = added.filter((link) => link.rel === "prefetch")
    expect(prefetched.map(({ href, attributes }) => ({ href, attributes }))).toEqual([
      { href: "/_hamur/lazy.js", attributes: { crossorigin: "anonymous" } },
      { href: "/_hamur/dep.js", attributes: { crossorigin: "anonymous" } },
    ])
  })

  test("a chunk the map named imported before the graph loaded reads no graph, and the next prefetch scans its dynamic imports", async () => {
    const added = fakePage()
    const { calls, load } = loader(graphOf(imports, dynamic))
    installPreload(GRAPH, "anonymous", load)
    await globalThis.__hamur_import!("#hamur-chunk/page")
    expect(calls).toEqual(["#hamur-chunk/page"])
    globalThis.__hamur_prefetch!()
    await settle()
    expect(added.filter((link) => link.rel === "prefetch").map(({ href }) => href)).toEqual([
      "/_hamur/lazy.js",
      "/_hamur/dep.js",
    ])
  })

  test("a chunk the map named imported after a prefetch call, while the graph loads, waits for the next call", async () => {
    const added = fakePage()
    install(false, dynamic)
    globalThis.__hamur_prefetch!()
    await globalThis.__hamur_import!("#hamur-chunk/page")
    await settle()
    expect(added.filter((link) => link.rel === "prefetch")).toEqual([])
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch").map((link) => link.href)).toEqual([
      "/_hamur/lazy.js",
      "/_hamur/dep.js",
    ])
  })

  test("calls made while the graph loads run in their order: a prefetch before a preload does not see the preload's chunk", async () => {
    const added = fakePage()
    install(false, dynamic)
    globalThis.__hamur_prefetch!()
    globalThis.__hamur_preload!("#hamur-chunk/page")
    await settle()
    expect(added.filter((link) => link.rel === "prefetch")).toEqual([])
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch").map((link) => link.href)).toEqual([
      "/_hamur/lazy.js",
      "/_hamur/dep.js",
    ])
  })

  test("a first call of __hamur_prefetch imports the graph too", async () => {
    fakePage()
    const { load, calls } = loader(graphOf(imports, dynamic))
    installPreload(GRAPH, false, load)
    globalThis.__hamur_prefetch!()
    await settle()
    expect(calls).toEqual([GRAPH])
  })

  test("a chunk requested later is scanned by the next call, and the dynamic imports of a chunk only in its static closure are not", async () => {
    const added = fakePage()
    install(false, dynamic)
    globalThis.__hamur_preload!("#hamur-chunk/page")
    await settle()
    globalThis.__hamur_prefetch!()
    globalThis.__hamur_preload!("#hamur-chunk/lazy")
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch").map((link) => link.href)).toEqual([
      "/_hamur/lazy.js",
      "/_hamur/dep.js",
      "/_hamur/deep.js",
    ])
    install(false, { ...dynamic, shared: ["page"] })
    globalThis.__hamur_preload!("#hamur-chunk/page")
    await settle()
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch")).toHaveLength(3)
    for (const link of added.filter((entry) => entry.rel === "prefetch"))
      expect("crossorigin" in link.attributes).toBe(false)
  })

  test("a chunk with a link already in the document gets none, and nothing is requested without a dynamic import", async () => {
    const added = fakePage({}, [{ href: "/_hamur/lazy.js" }])
    install(false, dynamic)
    globalThis.__hamur_preload!("#hamur-chunk/page")
    await settle()
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch").map((link) => link.href)).toEqual(["/_hamur/dep.js"])
    install(false, {})
    globalThis.__hamur_preload!("#hamur-chunk/page")
    await settle()
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch")).toHaveLength(1)
  })
})

describe("__hamur_render", () => {
  type Added = { rel: string; href: string; attributes: Record<string, string> }
  const urls = ["page", "shared", "segment", "child", "child-segment", "click", "layout", "dep"]
  const fakePage = () => {
    const added: Added[] = []
    const imports = Object.fromEntries(urls.map((key) => [`#hamur-chunk/${key}`, `/_hamur/${key}.js`]))
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        querySelector: (selector: string) =>
          selector === 'script[type="importmap"]' ? { textContent: JSON.stringify({ imports }) } : null,
        querySelectorAll: () => added.map((link) => ({ getAttribute: () => link.href })),
        createElement: () => {
          const link: Added & { setAttribute(name: string, value: string): void } = {
            rel: "",
            href: "",
            attributes: {},
            setAttribute: (name, value) => void (link.attributes[name] = value),
          }
          return link
        },
        head: { append: (link: Added) => added.push(link) },
      },
    })
    return added
  }
  /** `guide` renders `segment`, which imports `child` statically, whose render imports `child-segment`; `click` is only an `import()`. */
  const graphWithAll = (): ChunkGraph => {
    const base = graphOf({
      page: ["shared"],
      segment: ["child", "dep"],
      child: ["shared"],
      layout: [],
      "child-segment": [],
      click: [],
    })
    const at = (key: string) => base.keys.indexOf(key)
    return {
      ...base,
      dynamic: { [String(at("child"))]: [at("click")] },
      render: { [String(at("page"))]: [at("segment")], [String(at("child"))]: [at("child-segment")] },
      routes: { guide: at("page"), "layout:docs": at("layout") },
    }
  }
  const preloads = (added: Added[]) => added.filter((link) => link.rel === "modulepreload").map((link) => link.href)

  afterEach(() => {
    delete globalThis.__hamur_render
  })

  test("links the closure over static and render imports, dependencies first, in one task, and nothing for a name routes lacks", async () => {
    const added = fakePage()
    installPreload(GRAPH, false, loader(graphWithAll()).load, true)
    globalThis.__hamur_render!(["guide", "app:root", "missing"])
    expect(added).toEqual([])
    await settle()
    expect(preloads(added)).toEqual([
      "/_hamur/shared.js",
      "/_hamur/child-segment.js",
      "/_hamur/child.js",
      "/_hamur/dep.js",
      "/_hamur/segment.js",
      "/_hamur/page.js",
    ])
    globalThis.__hamur_render!(["guide"])
    globalThis.__hamur_render!(["layout:docs"])
    expect(preloads(added).slice(6)).toEqual(["/_hamur/layout.js"])
  })

  test("a chunk __hamur_preload linked is not linked again, and the render imports beyond it still are", async () => {
    const added = fakePage()
    installPreload(GRAPH, false, loader(graphWithAll()).load, true)
    globalThis.__hamur_preload!("#hamur-chunk/segment")
    await settle()
    expect(preloads(added)).toEqual(["/_hamur/shared.js", "/_hamur/child.js", "/_hamur/dep.js"])
    globalThis.__hamur_render!(["guide"])
    expect(preloads(added).slice(3)).toEqual(["/_hamur/child-segment.js", "/_hamur/segment.js", "/_hamur/page.js"])
    expect(new Set(preloads(added)).size).toBe(preloads(added).length)
  })

  test("without render imports in the build the graph is not imported for it", async () => {
    fakePage()
    const { load, calls } = loader(graphWithAll())
    installPreload(GRAPH, false, load)
    globalThis.__hamur_render!(["guide"])
    await settle()
    expect(calls).toEqual([])
  })

  test("a graph without a render member links nothing", async () => {
    const added = fakePage()
    const plain = graphWithAll()
    delete plain.render
    delete plain.routes
    installPreload(GRAPH, false, loader(plain).load, true)
    globalThis.__hamur_render!(["guide"])
    await settle()
    expect(added).toEqual([])
  })
})

test("__hamur_render walks from the entry's key without linking the entry itself", async () => {
  const added: Array<{ rel: string; href: string }> = []
  const imports = { "#hamur-chunk/entry": "/_hamur/entry.js", "#hamur-chunk/segment": "/_hamur/segment.js" }
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector: (selector: string) =>
        selector === 'script[type="importmap"]' ? { textContent: JSON.stringify({ imports }) } : null,
      querySelectorAll: () => added.map((link) => ({ getAttribute: () => link.href })),
      createElement: () => ({ rel: "", href: "", setAttribute() {} }),
      head: { append: (link: { rel: string; href: string }) => added.push(link) },
    },
  })
  const graph: ChunkGraph = {
    keys: ["segment", "entry"],
    imports: [[], []],
    dynamic: {},
    render: { "1": [0] },
    routes: { "app:root": 1 },
    files: ["segment", "entry"],
    styles: [],
    css: {},
  }
  installPreload(GRAPH, false, loader(graph).load, true)
  globalThis.__hamur_render!(["app:root"])
  await settle()
  expect(added.map((link) => link.href)).toEqual(["/_hamur/segment.js"])
  delete globalThis.__hamur_render
})

test("__hamur_render walks the entry's render imports on every call, with or without an app root", async () => {
  const added: Array<{ rel: string; href: string }> = []
  const imports = { "#hamur-chunk/page": "/_hamur/page.js", "#hamur-chunk/segment": "/_hamur/segment.js" }
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector: (selector: string) =>
        selector === 'script[type="importmap"]' ? { textContent: JSON.stringify({ imports }) } : null,
      querySelectorAll: () => added.map((link) => ({ getAttribute: () => link.href })),
      createElement: () => ({ rel: "", href: "", setAttribute() {} }),
      head: { append: (link: { rel: string; href: string }) => added.push(link) },
    },
  })
  const graph: ChunkGraph = {
    keys: ["page", "segment", "entry"],
    imports: [[], [], []],
    dynamic: {},
    render: { "2": [1] },
    routes: { guide: 0 },
    files: ["page", "segment", "entry"],
    styles: [],
    css: {},
  }
  installPreload(GRAPH, false, loader(graph).load, true)
  globalThis.__hamur_render!(["guide"])
  await settle()
  expect(added.map((link) => link.href)).toEqual(["/_hamur/segment.js", "/_hamur/page.js"])
  delete globalThis.__hamur_render
})

describe("__hamur_import and cssURL", () => {
  const CDN = "https://cdn.test/app/_hamur/"
  /** A document whose import map names `imports`; the links added to it are kept but never read. */
  const mapped = (imports: Record<string, string>) =>
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        querySelector: (selector: string) =>
          selector === 'script[type="importmap"]' ? { textContent: JSON.stringify({ imports }) } : null,
        querySelectorAll: () => [],
        createElement: () => ({ rel: "", href: "", setAttribute() {} }),
        head: { append() {} },
      },
    })
  const named: ChunkGraph = {
    keys: ["page", "shared"],
    imports: [[1], []],
    dynamic: {},
    files: ["0123456789abcdef", "fedcba9876543210"],
    styles: ["aaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbb"],
    css: { app: 0, "route/about": 1 },
  }
  /** A `fetch` of the graph's file that answers with `graph`, and a loader that answers with a module naming what it imported; both record their calls, in order. */
  const modules = (graph: ChunkGraph = named) => {
    const calls = serveGraph(() => Response.json(graph))
    const load = async (specifier: string) => (calls.push(specifier), { from: specifier })
    return { calls, load }
  }

  test("a specifier the import map names is imported as it is", async () => {
    mapped({ "#hamur-chunk/graph": "/_hamur/g.json", "#hamur-chunk/shared": "/_hamur/fedcba9876543210.js" })
    const { calls, load } = modules()
    installPreload("#hamur-chunk/graph", false, load)
    expect(await globalThis.__hamur_import!("#hamur-chunk/shared")).toEqual({ from: "#hamur-chunk/shared" })
    expect(calls).toContain("#hamur-chunk/shared")
    expect(calls.filter((call) => call.endsWith(".js"))).toEqual([])
  })

  test("a chunk the map lacks is imported by the URL the graph gives, after the graph, once per call", async () => {
    mapped({ "#hamur-chunk/graph": "/_hamur/g.json" })
    const { calls, load } = modules()
    installPreload("#hamur-chunk/graph", false, load)
    expect(await globalThis.__hamur_import!("#hamur-chunk/page")).toEqual({ from: "/_hamur/0123456789abcdef.js" })
    expect(await globalThis.__hamur_import!("#hamur-chunk/shared")).toEqual({ from: "/_hamur/fedcba9876543210.js" })
    expect(calls).toEqual(["/_hamur/g.json", "/_hamur/0123456789abcdef.js", "/_hamur/fedcba9876543210.js"])
  })

  test("the URL takes the graph URL's folder and query, so a CDN base and ?dpl= reach every chunk and stylesheet", async () => {
    mapped({ "#hamur-chunk/graph": `${CDN}0000000000000000.json?dpl=dpl_1` })
    const { load } = modules()
    installPreload("#hamur-chunk/graph", false, load)
    expect(await globalThis.__hamur_import!("#hamur-chunk/page")).toEqual({
      from: `${CDN}0123456789abcdef.js?dpl=dpl_1`,
    })
    expect(await cssURL("route/about")).toBe(`${CDN}bbbbbbbbbbbbbbbb.css?dpl=dpl_1`)
    expect(await cssURL("app")).toBe(`${CDN}aaaaaaaaaaaaaaaa.css?dpl=dpl_1`)
    expect(await cssURL("route/missing")).toBeUndefined()
  })

  describe("a graph in parts", () => {
    const FOLDER = "/_hamur/chunks/0123456789abcdef/"
    const part = (keys: Record<string, string[]>, more: Partial<ChunkGraph> = {}): ChunkGraph => ({
      ...graphOf(keys),
      ...more,
    })
    const shape = (): Record<string, ChunkGraph> => ({
      entry: part({ page: ["shared"], other: [] }, { parts: [1], styles: ["sheet"], css: { app: 0 } }),
      page: part({ page: [], late: ["shared"], widget: [] }, { dynamic: { "1": [0] }, parts: [3] }),
      widget: part({ deep: [] }),
      "islands/vue": part({ "islands/vue/Cart": [] }),
    })
    let parts = shape()
    const install = (imports: Record<string, string> = {}, query = "") => {
      parts = shape()
      const { added } = fakeDocument()
      const map = { imports: { "#hamur-chunk/graph": `${FOLDER}entry.json${query}`, ...imports } }
      const base = globalThis.document as unknown as { querySelector(selector: string): unknown }
      base.querySelector = (selector) =>
        selector === 'script[type="importmap"]' ? { textContent: JSON.stringify(map) } : null
      const calls = serveGraph((url) => {
        const found = parts[url.slice(FOLDER.length).replace(/\.json.*$/, "")]
        return found ? Response.json(found) : new Response("", { status: 404 })
      })
      installPreload("#hamur-chunk/graph", false, async (specifier) => (calls.push(specifier), { from: specifier }))
      return { added, calls }
    }

    test("an import() reads the part of the chunk it is written in and no other, once", async () => {
      const { calls } = install({ "#hamur-chunk/page": "/_hamur/page.js" })
      await globalThis.__hamur_import!("#hamur-chunk/page")
      expect(await globalThis.__hamur_import!("#hamur-chunk/late", "page")).toEqual({ from: "/_hamur/late.js" })
      await globalThis.__hamur_import!("#hamur-chunk/late", "page")
      expect(calls.filter((call) => call.endsWith(".json"))).toEqual([`${FOLDER}page.json`])
    })

    test("a chunk with a part of its own has it read as it is imported, so its first import() waits for the chunk only", async () => {
      const { calls } = install()
      await globalThis.__hamur_import!("#hamur-chunk/page")
      await settle()
      expect(calls).toEqual([`${FOLDER}entry.json`, `${FOLDER}page.json`, "/_hamur/page.js"])
      await globalThis.__hamur_import!("#hamur-chunk/widget", "page")
      await settle()
      expect(calls.slice(3)).toEqual([`${FOLDER}widget.json`, "/_hamur/widget.js"])
    })

    test("a chunk no import() of a chunk names is in the part of its folder, else in the entry's, which has the CSS; each URL keeps the graph's query", async () => {
      const { calls } = install({}, "?dpl=1")
      expect(await importChunk("#hamur-chunk/islands/vue/Cart")).toEqual({ from: "/_hamur/islands/vue/Cart.js?dpl=1" })
      expect(await importChunk("#hamur-chunk/other")).toEqual({ from: "/_hamur/other.js?dpl=1" })
      expect(await cssURL("app")).toBe("/_hamur/sheet.css?dpl=1")
      expect(calls.filter((call) => call.includes(".json"))).toEqual([
        `${FOLDER}islands/vue.json?dpl=1`,
        `${FOLDER}entry.json?dpl=1`,
      ])
    })

    test("an idle page reads the parts of the chunks its start imported and prefetches what they list", async () => {
      const { added, calls } = install({ "#hamur-chunk/page": "/_hamur/page.js" })
      await globalThis.__hamur_import!("#hamur-chunk/page")
      expect(calls).toEqual(["#hamur-chunk/page"])
      globalThis.__hamur_prefetch!()
      await settle()
      await settle()
      expect(calls.slice(1)).toEqual([`${FOLDER}entry.json`, `${FOLDER}page.json`])
      expect(added.map(({ rel, href }) => [rel, href])).toEqual([
        ["prefetch", "/_hamur/late.js"],
        ["prefetch", "/_hamur/shared.js"],
      ])
    })

    test("once a page is idle, the parts of the chunks its start imports statically are read, linked by the document or not", async () => {
      const { added, calls } = install({ "#hamur-chunk/page": "/_hamur/page.js", "#hamur-chunk/dep": "/_hamur/dep.js" })
      parts.entry = part({ dep: [], page: ["dep"] }, { parts: [0] })
      parts.dep = part({ dialog: [] })
      const link = { rel: "modulepreload", href: "/_hamur/dep.js", getAttribute: () => "/_hamur/dep.js" }
      added.push(link)
      await globalThis.__hamur_import!("#hamur-chunk/page")
      globalThis.__hamur_prefetch!()
      await settle()
      expect(calls).toContain(`${FOLDER}dep.json`)
      expect(added).toEqual([link])
      const before = calls.length
      expect(await globalThis.__hamur_import!("#hamur-chunk/dialog", "dep")).toEqual({ from: "/_hamur/dialog.js" })
      expect(calls.slice(before)).toEqual(["/_hamur/dialog.js"])
    })

    test("a part that failed is read again at each import() that needs it, and a read ahead that failed does not count", async () => {
      const { calls } = install()
      let online = false
      const served = globalThis.fetch
      const asked: string[] = []
      globalThis.fetch = (async (url: string, init: RequestInit) => {
        asked.push(url)
        if (!online && url.endsWith("late.json")) throw new TypeError("offline")
        return served(url, init)
      }) as unknown as typeof fetch
      parts.late = part({ dialog: [] })
      const dialog = () => globalThis.__hamur_import!("#hamur-chunk/dialog", "late")
      globalThis.__hamur_preload!("#hamur-chunk/dialog", true, "late")
      await settle()
      for (let click = 0; click < 3; click++)
        expect(await dialog().then(String, (error: Error) => error.message)).toBe(
          `[hamur] The chunk graph ${FOLDER}late.json did not load: offline`,
        )
      expect(asked).toEqual(Array(4).fill(`${FOLDER}late.json`))
      online = true
      expect(await dialog()).toEqual({ from: "/_hamur/dialog.js" })
      expect(calls).toContain("/_hamur/dialog.js")
    })

    test("a part that does not load rejects its own import()s only", async () => {
      install()
      const error = (await importChunk("#hamur-chunk/late", "gone").catch((reason: unknown) => reason)) as Error
      expect(error.message).toBe(`[hamur] The chunk graph ${FOLDER}gone.json did not load: 404`)
      expect(isChunkError(error)).toBe(true)
      expect(await importChunk("#hamur-chunk/other")).toEqual({ from: "/_hamur/other.js" })
    })
  })

  test("a key the graph does not list rejects with an error isChunkError takes", async () => {
    mapped({ "#hamur-chunk/graph": "/_hamur/g.json" })
    installPreload("#hamur-chunk/graph", false, modules().load)
    const error = await globalThis.__hamur_import!("#hamur-chunk/1a2b3c4d").catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe("[hamur] The chunk #hamur-chunk/1a2b3c4d is not in this build's chunk graph")
    expect(isChunkError(error)).toBe(true)
  })

  test("a failed graph read rejects every waiting call with the chunk graph's error; the next call reads it again, twice per document, then rejects at once", async () => {
    mapped({ "#hamur-chunk/graph": "/_hamur/g.json" })
    let failures = 1
    const calls = serveGraph(() =>
      failures-- > 0 ? Promise.reject(new TypeError("Failed to fetch")) : Response.json(named),
    )
    installPreload("#hamur-chunk/graph", false, async (specifier) => (calls.push(specifier), { from: specifier }))
    const waiting = await Promise.allSettled([
      globalThis.__hamur_import!("#hamur-chunk/page"),
      globalThis.__hamur_import!("#hamur-chunk/shared"),
    ])
    expect(waiting.map((result) => result.status)).toEqual(["rejected", "rejected"])
    for (const result of waiting) {
      const reason = (result as PromiseRejectedResult).reason as Error
      expect(reason.message).toBe("[hamur] The chunk graph /_hamur/g.json did not load: Failed to fetch")
      expect(isChunkError(reason)).toBe(true)
    }
    expect(calls).toEqual(["/_hamur/g.json"])
    expect(await globalThis.__hamur_import!("#hamur-chunk/page")).toEqual({ from: "/_hamur/0123456789abcdef.js" })
    expect(calls).toEqual(["/_hamur/g.json", "/_hamur/g.json", "/_hamur/0123456789abcdef.js"])

    const again = serveGraph(() => new Response("gone", { status: 404 }))
    installPreload("#hamur-chunk/graph", false, async () => ({}))
    for (let round = 0; round < 3; round++)
      await globalThis.__hamur_import!("#hamur-chunk/page").catch((reason: unknown) => {
        expect((reason as Error).message).toBe("[hamur] The chunk graph /_hamur/g.json did not load: 404")
        expect(isChunkError(reason)).toBe(true)
      })
    expect(again).toEqual(["/_hamur/g.json", "/_hamur/g.json"])
    expect(isChunkError(await cssURL("app").catch((reason: unknown) => reason))).toBe(true)
  })

  test("a body that is not JSON rejects with the chunk graph's error and the parser's message", async () => {
    mapped({ "#hamur-chunk/graph": "/_hamur/g.json" })
    serveGraph(() => new Response("export default {}"))
    installPreload("#hamur-chunk/graph", false, async () => ({}))
    const error = (await importChunk("#hamur-chunk/page").catch((reason: unknown) => reason)) as Error
    expect(error.message).toStartWith("[hamur] The chunk graph /_hamur/g.json did not load: ")
    expect(error.message.length).toBeGreaterThan("[hamur] The chunk graph /_hamur/g.json did not load: ".length)
    expect(isChunkError(error)).toBe(true)
  })

  test("the graph is read with fetch in cors mode, the credentials of app.crossOrigin and the import map's integrity", async () => {
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        querySelector: (selector: string) =>
          selector === 'script[type="importmap"]'
            ? {
                textContent: JSON.stringify({
                  imports: { "#hamur-chunk/graph": "/_hamur/g.json" },
                  integrity: { "/_hamur/g.json": "sha384-Zw==" },
                }),
              }
            : null,
        querySelectorAll: () => [],
        createElement: () => ({ rel: "", href: "", setAttribute() {} }),
        head: { append() {} },
      },
    })
    const inits: RequestInit[] = []
    serveGraph(() => Response.json(named), [], inits)
    installPreload("#hamur-chunk/graph", "use-credentials", async (specifier) => ({ from: specifier }))
    await importChunk("#hamur-chunk/page")
    installPreload("#hamur-chunk/graph", "anonymous", async (specifier) => ({ from: specifier }))
    await importChunk("#hamur-chunk/page")
    installPreload("#hamur-chunk/graph", false, async (specifier) => ({ from: specifier }))
    await importChunk("#hamur-chunk/page")
    expect(inits).toEqual([
      { mode: "cors", credentials: "include", integrity: "sha384-Zw==" },
      { mode: "cors", credentials: "same-origin", integrity: "sha384-Zw==" },
      { mode: "cors", credentials: "same-origin", integrity: "sha384-Zw==" },
    ])
  })

  describe("the chunk table", () => {
    test("a specifier the table names is imported by its URL and reads no graph; a miss reads the graph once", async () => {
      mapped({ "#hamur-chunk/graph": "/_hamur/g.json" })
      const { calls, load } = modules()
      installPreload("#hamur-chunk/graph", false, load)
      setChunkTable({ "#hamur-chunk/page": "/_hamur/0123456789abcdef.js" })
      expect(await globalThis.__hamur_import!("#hamur-chunk/page")).toEqual({ from: "/_hamur/0123456789abcdef.js" })
      expect(await importChunk("#hamur-chunk/page")).toEqual({ from: "/_hamur/0123456789abcdef.js" })
      await settle()
      expect(calls).toEqual(["/_hamur/0123456789abcdef.js", "/_hamur/0123456789abcdef.js"])
      expect(await globalThis.__hamur_import!("#hamur-chunk/shared")).toEqual({ from: "/_hamur/fedcba9876543210.js" })
      expect(await globalThis.__hamur_import!("#hamur-chunk/shared")).toEqual({ from: "/_hamur/fedcba9876543210.js" })
      expect(calls.filter((call) => call === "/_hamur/g.json")).toHaveLength(1)
    })

    test("a table hit walks its static closure only once the graph is loaded", async () => {
      const added: Array<{ rel: string; href: string }> = []
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
          querySelector: (selector: string) =>
            selector === 'script[type="importmap"]'
              ? { textContent: JSON.stringify({ imports: { "#hamur-chunk/graph": "/_hamur/g.json" } }) }
              : null,
          querySelectorAll: () => [],
          createElement: () => ({ rel: "", href: "", setAttribute() {} }),
          head: { append: (link: { rel: string; href: string }) => void added.push(link) },
        },
      })
      const { calls, load } = modules()
      installPreload("#hamur-chunk/graph", false, load)
      setChunkTable({ "#hamur-chunk/page": "/_hamur/0123456789abcdef.js" })
      await globalThis.__hamur_import!("#hamur-chunk/page")
      await settle()
      expect(added).toEqual([])
      expect(calls).not.toContain("/_hamur/g.json")
      await cssURL("app")
      await globalThis.__hamur_import!("#hamur-chunk/page")
      await settle()
      expect(added).toMatchObject([{ rel: "modulepreload", href: "/_hamur/fedcba9876543210.js" }])
    })

    test("a new table replaces the one before", async () => {
      mapped({ "#hamur-chunk/graph": "/_hamur/g.json" })
      const { calls, load } = modules()
      installPreload("#hamur-chunk/graph", false, load)
      setChunkTable({ "#hamur-chunk/page": "/_hamur/first.js" })
      setChunkTable({ "#hamur-chunk/other": "/_hamur/other.js" })
      expect(await importChunk("#hamur-chunk/other")).toEqual({ from: "/_hamur/other.js" })
      expect(await importChunk("#hamur-chunk/page")).toEqual({ from: "/_hamur/0123456789abcdef.js" })
      expect(calls).toEqual(["/_hamur/other.js", "/_hamur/g.json", "/_hamur/0123456789abcdef.js"])
    })
  })

  describe("importChunk", () => {
    /** A document whose import map names `imports` and whose head records every link added to it. */
    const recording = (imports: Record<string, string>) => {
      const added: unknown[] = []
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
          querySelector: (selector: string) =>
            selector === 'script[type="importmap"]' ? { textContent: JSON.stringify({ imports }) } : null,
          querySelectorAll: () => [],
          createElement: () => ({ rel: "", href: "", setAttribute() {} }),
          head: { append: (link: unknown) => void added.push(link) },
        },
      })
      return added
    }

    test("a specifier the map names is imported by it, without the graph and without a preload", async () => {
      const added = recording({ "#hamur-chunk/graph": "/_hamur/g.json", "#hamur-chunk/shared": "/_hamur/s.js" })
      const { calls, load } = modules()
      installPreload("#hamur-chunk/graph", false, load)
      expect(await importChunk("#hamur-chunk/shared")).toEqual({ from: "#hamur-chunk/shared" })
      await settle()
      expect(calls).toEqual(["#hamur-chunk/shared"])
      expect(added).toEqual([])
    })

    test("any other is imported by the graph's URL, and its static imports are preloaded as it is imported, not after", async () => {
      const added = recording({ "#hamur-chunk/graph": `${CDN}0000000000000000.json?dpl=dpl_1` })
      const { calls, load } = modules()
      installPreload("#hamur-chunk/graph", false, load)
      expect(await importChunk("#hamur-chunk/page")).toEqual({ from: `${CDN}0123456789abcdef.js?dpl=dpl_1` })
      await settle()
      expect(calls).toEqual([`${CDN}0000000000000000.json?dpl=dpl_1`, `${CDN}0123456789abcdef.js?dpl=dpl_1`])
      expect(added).toMatchObject([{ rel: "modulepreload", href: `${CDN}fedcba9876543210.js?dpl=dpl_1` }])
    })

    test("the request order of a chunk the map lacks: the graph, then the chunk and every static import it reaches at once", async () => {
      const requests: string[] = []
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
          querySelector: (selector: string) =>
            selector === 'script[type="importmap"]'
              ? { textContent: JSON.stringify({ imports: { "#hamur-chunk/graph": GRAPH } }) }
              : null,
          querySelectorAll: () => [],
          createElement: () => ({ rel: "", href: "", setAttribute() {} }),
          head: { append: (link: { rel: string; href: string }) => void requests.push(`${link.rel} ${link.href}`) },
        },
      })
      const graph = graphOf({ "islands/Next": ["island-libraries/vue", "shared"], "island-libraries/vue": ["vue"] })
      let release!: () => void
      const held = new Promise<void>((resolve) => (release = resolve))
      serveGraph((url) => (requests.push(`fetch ${url}`), Response.json(graph)))
      installPreload("#hamur-chunk/graph", false, async (specifier) => {
        requests.push(`import ${specifier}`)
        await held
        return { from: specifier }
      })
      const imported = importChunk("#hamur-chunk/islands/Next")
      await settle()
      expect(requests).toEqual([
        `fetch ${GRAPH}`,
        "import /_hamur/islands/Next.js",
        "modulepreload /_hamur/vue.js",
        "modulepreload /_hamur/island-libraries/vue.js",
        "modulepreload /_hamur/shared.js",
      ])
      release()
      expect(await imported).toEqual({ from: "/_hamur/islands/Next.js" })
      expect(requests).toHaveLength(5)
    })

    test("a key the graph does not list rejects with the chunk graph's error", async () => {
      recording({ "#hamur-chunk/graph": "/_hamur/g.json" })
      installPreload("#hamur-chunk/graph", false, modules().load)
      const error = await importChunk("#hamur-chunk/islands/vue/Button").catch((reason: unknown) => reason)
      expect((error as Error).message).toBe(
        "[hamur] The chunk #hamur-chunk/islands/vue/Button is not in this build's chunk graph",
      )
    })

    test("a graph that fails to load rejects with the chunk graph's error, is read twice per document, then rejects at once", async () => {
      recording({ "#hamur-chunk/graph": "/_hamur/g.json" })
      const calls = serveGraph(() => Promise.reject(new TypeError("Failed to fetch")))
      installPreload("#hamur-chunk/graph", false, async () => ({}))
      const reasons: unknown[] = []
      for (let round = 0; round < 3; round++)
        reasons.push(await importChunk("#hamur-chunk/page").catch((reason: unknown) => reason))
      expect(calls).toEqual(["/_hamur/g.json", "/_hamur/g.json"])
      for (const reason of reasons)
        expect((reason as Error).message).toBe("[hamur] The chunk graph /_hamur/g.json did not load: Failed to fetch")
    })

    test("without an installed graph a specifier is imported as it is", async () => {
      const dir = await mkdtemp(join(tmpdir(), "hamur-import-chunk-"))
      try {
        const file = join(dir, "chunk.js")
        await writeFile(file, `export const marker = "no graph";\n`)
        const fresh: typeof import("./preload.ts") = await import(`./preload.ts?no-graph=${Date.now()}`)
        expect(await fresh.importChunk(file)).toMatchObject({ marker: "no graph" })
      } finally {
        await rm(dir, { recursive: true, force: true })
      }
    })
  })

  test("without a document cssURL is undefined", async () => {
    delete (globalThis as Record<string, unknown>).document
    expect(await cssURL("app")).toBeUndefined()
  })
})
