import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { markSettled } from "../shared/deferred.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { build } from "./build.ts"
import { createContext, type HamurContext } from "./context.ts"
import { holdsNothing, writePayloadParts } from "./payload-files.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const dirs: string[] = []
const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

type Reads = Record<string, Record<string, unknown>>
type PagePayload = { data: Record<string, unknown>; reads?: Reads; parts?: Record<string, Record<string, string>> }

const OPEN = '<script type="application/json" id="__hamur_payload">'
const HEAD =
  '<!DOCTYPE html><html><head><meta charset="utf-8"><title>T</title><link rel="modulepreload" href="/_hamur/entry.js"><link rel="modulepreload" href="/_hamur/page.js"></head>'
const TAIL = '<script type="module" src="/_hamur/entry.js"></script></body></html>'
const BODY = '<body><div id="__hamur"><nav>tree</nav><h1>page</h1></div>'

const documentOf = (payload: Record<string, unknown>, head = HEAD, deferred?: Map<Promise<unknown>, number>) =>
  `${head}${BODY}${OPEN}${stringify(payload, "payload", undefined, undefined, undefined, deferred && { ids: deferred })}</script>${TAIL}`

const scriptOf = (html: string) => parse(html.match(/id="__hamur_payload">([^<]*)<\/script>/)![1]!) as PagePayload

/** The HTML outside the payload script's text and the part preloads. */
const outside = (html: string) =>
  html.replace(/<link rel="preload" as="fetch"[^>]*>/g, "").replace(/(id="__hamur_payload">)[^<]*/, "$1")

const tree = { tree: "t".repeat(20000) }
const small = { n: "x".repeat(1015) }

const documentPayload = (route: string, reads: Reads, extra: Record<string, unknown> = {}) => ({
  route,
  data: {},
  reads,
  state: { theme: "dark" },
  config: { public: {} },
  serverRendered: true,
  prerendered: true,
  buildId: "b1",
  ...extra,
})

const filePayload = (route: string, reads: Reads, data: Record<string, unknown> = {}) =>
  stringify({ route, data, reads, state: { theme: "dark" }, buildId: "b1" }, "payload")

async function output(app: Record<string, unknown> = {}) {
  const outputDir = await mkdtemp(join(tmpdir(), "hamur-linked-parts-"))
  dirs.push(outputDir)
  const hamur = {
    options: {
      outputDir,
      appId: "hamur",
      dev: false,
      app: { baseURL: "/", buildAssetsDir: "/_hamur/", cdnURL: "", crossOrigin: false, ...app },
    },
  } as unknown as HamurContext
  const file = (name: string) => Bun.file(join(outputDir, "public", name))
  const pages = new Map<string, string>()
  return {
    hamur,
    file,
    page: async (dir: string, html: string, payload: string, linked = true) => {
      await Bun.write(join(outputDir, "public", dir, "index.html"), html)
      await Bun.write(join(outputDir, "public", dir, "_payload.json"), payload)
      if (linked) pages.set(`${dir}/_payload.json`, `${dir}/index.html`)
    },
    write: (names: string[]) => writePayloadParts(hamur, names, pages),
    hashes: async () => (await readdir(join(outputDir, "public/_hamur/payload"))).map((name) => name.slice(0, -5)),
  }
}

test("a document whose layout read became a part names it in parts with one preload before the first modulepreload, and is otherwise unchanged", async () => {
  const out = await output()
  const before: Record<string, string> = {}
  for (const page of ["a", "b"]) {
    const reads = { "layout:default": { nav: tree }, [page]: { nav: tree, small, body: page.repeat(4000) } }
    before[page] = documentOf(documentPayload(page, reads))
    await out.page(page, before[page], filePayload(page, reads))
  }
  await out.write(["a/_payload.json", "b/_payload.json"])
  const hashes = await out.hashes()
  expect(hashes).toHaveLength(1)
  const [hash] = hashes
  const preload = `<link rel="preload" as="fetch" href="/_hamur/payload/${hash}.json" crossorigin>`
  for (const page of ["a", "b"]) {
    const html = await out.file(`${page}/index.html`).text()
    const payload = scriptOf(html)
    const written = parse(await out.file(`${page}/_payload.json`).text()) as PagePayload
    for (const each of [payload, written]) {
      expect(each.parts).toEqual({ "layout:default": { nav: hash! }, [page]: { nav: hash! } })
      expect(each.reads).toEqual({ [page]: { small, body: page.repeat(4000) } })
    }
    expect(html.split(preload)).toHaveLength(2)
    expect(html).toContain(`<title>T</title>${preload}<link rel="modulepreload" href="/_hamur/entry.js">`)
    expect(outside(html)).toBe(outside(before[page]!))
    const restored: Record<string, unknown> = {
      ...payload,
      parts: undefined,
      reads: { "layout:default": { nav: tree }, [page]: { ...payload.reads![page], nav: tree } },
    }
    expect(restored).toEqual(
      parse(before[page]!.match(/id="__hamur_payload">([^<]*)<\/script>/)![1]!) as Record<string, unknown>,
    )
  }
})

test("a page whose every read became a part has no reads left in its file and its document", async () => {
  const out = await output()
  const reads = { "layout:default": { nav: tree } }
  for (const page of ["a", "b"])
    await out.page(page, documentOf(documentPayload(page, reads)), filePayload(page, reads))
  await out.write(["a/_payload.json", "b/_payload.json"])
  const [hash] = await out.hashes()
  for (const payload of [
    scriptOf(await out.file("a/index.html").text()),
    parse(await out.file("a/_payload.json").text()) as PagePayload,
  ]) {
    expect(payload).not.toHaveProperty("reads")
    expect(payload.parts).toEqual({ "layout:default": { nav: hash! } })
  }
})

test("with app.cdnURL the preload names the CDN URL, and app.crossOrigin use-credentials writes the attribute; a head without modulepreload gets it before </head>", async () => {
  const out = await output({ cdnURL: "https://cdn.example.com/", crossOrigin: "use-credentials" })
  for (const page of ["a", "b"]) {
    const reads = { "layout:default": { nav: tree }, [page]: { n: 1 } }
    await out.page(
      page,
      documentOf(documentPayload(page, reads), "<!DOCTYPE html><html><head><title>T</title></head>"),
      filePayload(page, reads),
    )
  }
  await out.write(["a/_payload.json", "b/_payload.json"])
  const [hash] = await out.hashes()
  expect(await out.file("a/index.html").text()).toContain(
    `<title>T</title><link rel="preload" as="fetch" href="https://cdn.example.com/_hamur/payload/${hash}.json" crossorigin="use-credentials"></head>`,
  )
})

test("a page with a deferred value, a page of islands, a page the prerender did not hand over and a value of one page or under 1024 bytes keep their document byte for byte", async () => {
  const out = await output()
  const shared = (page: string) => ({ "layout:default": { nav: tree }, [page]: { n: 1 } })
  await out.page("a", documentOf(documentPayload("a", shared("a"))), filePayload("a", shared("a")))
  const later = new Promise(() => {})
  const deferred = documentOf(
    documentPayload("deferred", shared("deferred"), { data: { deferred: { later } } }),
    HEAD,
    new Map([[later, 0]]),
  )
  await out.page("deferred", deferred, filePayload("deferred", shared("deferred")))
  const lazy = documentOf(documentPayload("lazy", { ...shared("lazy"), lazy: { later } }), HEAD, new Map([[later, 0]]))
  await out.page("lazy", lazy, filePayload("lazy", shared("lazy")))
  const islands = documentOf(documentPayload("islands", shared("islands"), { islands: true }))
  await out.page("islands", islands, filePayload("islands", shared("islands")))
  const shell = documentOf(documentPayload("shell", shared("shell")))
  await out.page("shell", shell, filePayload("shell", shared("shell")), false)
  const soloReads = { "layout:default": { nav: { tree: "s".repeat(4000) } }, solo: { n: 1 } }
  const solo = documentOf(documentPayload("solo", soloReads))
  await out.page("solo", solo, filePayload("solo", soloReads))
  const tiny = (page: string) => ({ "layout:small": { small }, [page]: { n: 1 } })
  const tinyDocs: Record<string, string> = {}
  for (const page of ["t1", "t2"]) {
    tinyDocs[page] = documentOf(documentPayload(page, tiny(page)))
    await out.page(page, tinyDocs[page], filePayload(page, tiny(page)))
  }
  await out.write(
    ["a", "deferred", "lazy", "islands", "shell", "solo", "t1", "t2"].map((page) => `${page}/_payload.json`),
  )
  const [hash] = await out.hashes()
  const parts = { "layout:default": { nav: hash! } }
  for (const page of ["deferred", "lazy", "islands", "shell"])
    expect([page, (parse(await out.file(`${page}/_payload.json`).text()) as PagePayload).parts]).toEqual([page, parts])
  expect(scriptOf(await out.file("a/index.html").text()).parts).toEqual(parts)
  expect(await out.file("deferred/index.html").text()).toBe(deferred)
  expect(await out.file("lazy/index.html").text()).toBe(lazy)
  expect(await out.file("islands/index.html").text()).toBe(islands)
  expect(await out.file("shell/index.html").text()).toBe(shell)
  expect(await out.file("solo/index.html").text()).toBe(solo)
  for (const page of ["t1", "t2"]) expect(await out.file(`${page}/index.html`).text()).toBe(tinyDocs[page]!)
})

test("the settled value of a lazy read stays in the payload file, beside the parts of the reads the page waits for", async () => {
  const out = await output()
  for (const page of ["a", "b"]) {
    const late = Promise.resolve(tree)
    markSettled(late, { status: "fulfilled", value: tree })
    const reads = { "layout:default": { nav: tree }, [page]: { late } }
    await Bun.write(
      join(out.hamur.options.outputDir, "public", page, "_payload.json"),
      stringify({ route: page, data: {}, reads, state: {} }, "payload", undefined, undefined, undefined, {
        ids: new Map([[late, 0]]),
      }),
    )
  }
  await out.write(["a/_payload.json", "b/_payload.json"])
  const [hash] = await out.hashes()
  const payload = parse(await out.file("a/_payload.json").text()) as PagePayload
  expect(payload.parts).toEqual({ "layout:default": { nav: hash! } })
  expect(Object.keys(payload.reads!)).toEqual(["a"])
  expect(await payload.reads!.a!.late).toEqual(tree)
})

test("a level and a read named as a member of Object.prototype keep their values beside the parts", async () => {
  const out = await output()
  for (const page of ["a", "b"]) {
    const reads = { constructor: { nav: tree, toString: page, constructor: tree }, [page]: { valueOf: page } }
    await out.page(page, documentOf(documentPayload(page, reads)), filePayload(page, reads))
  }
  await out.write(["a/_payload.json", "b/_payload.json"])
  const [hash] = await out.hashes()
  for (const payload of [
    scriptOf(await out.file("a/index.html").text()),
    parse(await out.file("a/_payload.json").text()) as PagePayload,
  ]) {
    expect(Object.entries(payload.reads!)).toEqual([
      ["constructor", { toString: "a" }],
      ["a", { valueOf: "a" }],
    ] as never)
    expect(Object.entries(payload.parts!)).toEqual([["constructor", { nav: hash!, constructor: hash! }]] as never)
  }
})

test("the data of a load is no part, however large and shared it is", async () => {
  const out = await output()
  for (const page of ["a", "b"]) {
    const data = { "layout:default": tree }
    await out.page(page, documentOf(documentPayload(page, {}, { data })), filePayload(page, {}, data))
  }
  const before = await out.file("a/_payload.json").text()
  await out.write(["a/_payload.json", "b/_payload.json"])
  expect(await out.file("a/_payload.json").text()).toBe(before)
  expect(await out.file("a/index.html").text()).not.toContain('"parts"')
})

test("a build links the part of the layout's read two prerendered pages share, in the document the prerender wrote", async () => {
  const created = await createApp(
    {
      "app/layouts/default.ts": `import { read } from "hamur/app";
const tree = () => ({ tree: "t".repeat(20000) });
export const reads = { nav: read(tree) };
export default ({ children }) => children;`,
      "app/pages/blog/[slug].ts": `import { param, read } from "hamur/app";
const post = ({ slug }) => ({ slug });
export const reads = { post: read(post, { slug: param("slug") }) };
export default (params) => "<h1>" + params.slug + "</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/blog/a", "/blog/b"] } }));`,
  )
  apps.push(created)
  await build(await createContext({ rootDir: created.root }))
  const publicDir = join(created.root, ".output/public")
  const [name] = await readdir(join(publicDir, "_hamur/payload"))
  const hash = name!.slice(0, -".json".length)
  for (const page of ["a", "b"]) {
    const html = await Bun.file(join(publicDir, `blog/${page}/index.html`)).text()
    const payload = scriptOf(html)
    expect(payload.parts).toEqual({ "layout:default": { nav: hash } })
    expect(payload.reads).toEqual({ "blog-slug": { post: { slug: page } } })
    const preload = `<link rel="preload" as="fetch" href="/_hamur/payload/${hash}.json" crossorigin>`
    expect(html.indexOf(preload)).toBeGreaterThan(-1)
    expect(html.indexOf(preload)).toBeLessThan(html.indexOf('<link rel="modulepreload"'))
    expect(html).not.toContain("t".repeat(20000))
  }
})

test("a value that shares an object with another read's value or with the rest of the payload stays in the payload file and the document, so the reference survives", async () => {
  const out = await output()
  const before: Record<string, string> = {}
  const items = () => Array.from({ length: 200 }, (_, at) => ({ title: `item ${at}` }))
  for (const page of ["a", "b"]) {
    const nav = { items: items() }
    const more = { items: items(), more: true }
    const reads = { "layout:default": { nav, more }, [page]: { selected: nav.items[3] } }
    const data = { $async: { more: { data: more.items } } }
    before[page] = documentOf(documentPayload(page, reads, { data }))
    await out.page(page, before[page], filePayload(page, reads, data))
  }
  const files = { a: await out.file("a/_payload.json").text(), b: await out.file("b/_payload.json").text() }
  await out.write(["a/_payload.json", "b/_payload.json"])
  for (const page of ["a", "b"] as const) {
    expect(await out.file(`${page}/_payload.json`).text()).toBe(files[page])
    expect(await out.file(`${page}/index.html`).text()).toBe(before[page]!)
  }
})

test("holdsNothing is true only for a file of route, empty data and state, modules and buildId", () => {
  const file = (extra: Record<string, unknown> = {}) =>
    stringify({ route: "about", data: {}, state: {}, buildId: "b1", ...extra }, "payload")
  expect(holdsNothing(file())).toBe(true)
  expect(holdsNothing(file({ modules: { theme: "dark" } }))).toBe(true)
  for (const [label, extra] of [
    ["loader data", { data: { about: { a: 1 } } }],
    ["the data of reads", { reads: { about: { post: 1 } } }],
    ["useAsyncData", { data: { $async: { k: { data: 1 } } } }],
    ["useState", { state: { s: 1 } }],
    ["status", { status: 404 }],
    ["islandKeys", { islandKeys: ["islands/Counter"] }],
    ["documentComponents", { documentComponents: ["alert"] }],
    ["parts", { parts: { about: { nav: "0123456789abcdef" } } }],
    ["deps", { deps: { about: ["x"] } }],
    ["urlReads", { urlReads: { about: { params: [], search: [] } } }],
    ["a key a later build adds", { later: true }],
  ] as const)
    expect([label, holdsNothing(file(extra))]).toEqual([label, false])
  expect(holdsNothing("not a payload")).toBe(false)
})
