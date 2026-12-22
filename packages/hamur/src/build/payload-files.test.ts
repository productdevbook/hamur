import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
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

type PagePayload = { data: Record<string, unknown>; parts?: Record<string, string> }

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

const documentPayload = (route: string, data: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  route,
  data,
  state: { theme: "dark" },
  config: { public: {} },
  serverRendered: true,
  prerendered: true,
  buildId: "b1",
  ...extra,
})

const filePayload = (route: string, data: Record<string, unknown>) =>
  stringify({ route, data, state: { theme: "dark" }, buildId: "b1" }, "payload")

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

test("a document whose layout data became a part names it in parts with one preload before the first modulepreload, and is otherwise unchanged", async () => {
  const out = await output()
  const before: Record<string, string> = {}
  for (const page of ["a", "b"]) {
    const data = { "layout:default": tree, "layout:small": small, [page]: { body: page.repeat(4000) } }
    before[page] = documentOf(documentPayload(page, data))
    await out.page(page, before[page], filePayload(page, data))
  }
  await out.write(["a/_payload.json", "b/_payload.json"])
  const [hash] = await out.hashes()
  const preload = `<link rel="preload" as="fetch" href="/_hamur/payload/${hash}.json" crossorigin>`
  for (const page of ["a", "b"]) {
    const html = await out.file(`${page}/index.html`).text()
    const payload = scriptOf(html)
    expect(payload.parts).toEqual({ "layout:default": hash! })
    expect(payload.parts).toEqual((parse(await out.file(`${page}/_payload.json`).text()) as PagePayload).parts!)
    expect(payload.data).toEqual({ "layout:small": small, [page]: { body: page.repeat(4000) } })
    expect(html.split(preload)).toHaveLength(2)
    expect(html).toContain(`<title>T</title>${preload}<link rel="modulepreload" href="/_hamur/entry.js">`)
    expect(outside(html)).toBe(outside(before[page]!))
    const restored: Record<string, unknown> = {
      ...payload,
      parts: undefined,
      data: { ...payload.data, "layout:default": tree },
    }
    expect(restored).toEqual(
      parse(before[page]!.match(/id="__hamur_payload">([^<]*)<\/script>/)![1]!) as Record<string, unknown>,
    )
  }
})

test("with app.cdnURL the preload names the CDN URL, and app.crossOrigin use-credentials writes the attribute; a head without modulepreload gets it before </head>", async () => {
  const out = await output({ cdnURL: "https://cdn.example.com/", crossOrigin: "use-credentials" })
  for (const page of ["a", "b"]) {
    const data = { "layout:default": tree, [page]: { n: 1 } }
    await out.page(
      page,
      documentOf(documentPayload(page, data), "<!DOCTYPE html><html><head><title>T</title></head>"),
      filePayload(page, data),
    )
  }
  await out.write(["a/_payload.json", "b/_payload.json"])
  const [hash] = await out.hashes()
  expect(await out.file("a/index.html").text()).toContain(
    `<title>T</title><link rel="preload" as="fetch" href="https://cdn.example.com/_hamur/payload/${hash}.json" crossorigin="use-credentials"></head>`,
  )
})

test("an omitted route, a page with a deferred value, a page the prerender did not hand over and data of one page keep their document byte for byte", async () => {
  const out = await output()
  const shared = (page: string) => ({ "layout:default": tree, [page]: { n: 1 } })
  await out.page("a", documentOf(documentPayload("a", shared("a"))), filePayload("a", shared("a")))
  const omitted = documentOf(documentPayload("omitted", { omitted: { n: 1 } }, { omitted: ["layout:default"] }))
  await out.page("omitted", omitted, filePayload("omitted", shared("omitted")))
  const later = new Promise(() => {})
  const deferred = documentOf(
    documentPayload("deferred", { "layout:default": tree, deferred: { later } }),
    HEAD,
    new Map([[later, 0]]),
  )
  await out.page("deferred", deferred, filePayload("deferred", shared("deferred")))
  const lazy = documentOf(
    documentPayload("lazy", shared("lazy"), { reads: { lazy: { later } } }),
    HEAD,
    new Map([[later, 0]]),
  )
  await out.page("lazy", lazy, filePayload("lazy", shared("lazy")))
  const shell = documentOf(documentPayload("shell", shared("shell")))
  await out.page("shell", shell, filePayload("shell", shared("shell")), false)
  const soloData = { "layout:default": { tree: "s".repeat(4000) }, solo: { n: 1 } }
  const solo = documentOf(documentPayload("solo", soloData))
  await out.page("solo", solo, filePayload("solo", soloData))
  const tiny = (page: string) => ({ "layout:small": small, [page]: { n: 1 } })
  const tinyDocs: Record<string, string> = {}
  for (const page of ["t1", "t2"]) {
    tinyDocs[page] = documentOf(documentPayload(page, tiny(page)))
    await out.page(page, tinyDocs[page], filePayload(page, tiny(page)))
  }
  await out.write(
    ["a", "omitted", "deferred", "lazy", "shell", "solo", "t1", "t2"].map((page) => `${page}/_payload.json`),
  )
  const [hash] = await out.hashes()
  for (const page of ["omitted", "deferred", "lazy", "shell"])
    expect([page, (parse(await out.file(`${page}/_payload.json`).text()) as PagePayload).parts]).toEqual([
      page,
      { "layout:default": hash! },
    ])
  expect(scriptOf(await out.file("a/index.html").text()).parts).toEqual({ "layout:default": hash! })
  expect(await out.file("omitted/index.html").text()).toBe(omitted)
  expect(await out.file("deferred/index.html").text()).toBe(deferred)
  expect(await out.file("lazy/index.html").text()).toBe(lazy)
  expect(await out.file("shell/index.html").text()).toBe(shell)
  expect(await out.file("solo/index.html").text()).toBe(solo)
  for (const page of ["t1", "t2"]) expect(await out.file(`${page}/index.html`).text()).toBe(tinyDocs[page]!)
})

test("a build links the layout part two prerendered pages share, in the document the prerender wrote", async () => {
  const created = await createApp(
    {
      "app/layouts/default.ts": `export default ({ children }) => children;`,
      "app/layouts/default.load.ts": `export const load = () => ({ tree: "t".repeat(20000) });`,
      "app/pages/blog/[slug].ts": `export default (params) => "<h1>" + params.slug + "</h1>";`,
      "app/pages/blog/[slug].load.ts": `export const load = ({ params }) => ({ slug: params.slug });`,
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
    expect(payload.parts).toEqual({ "layout:default": hash })
    expect(Object.keys(payload.data)).not.toContain("layout:default")
    expect(Object.values(payload.data)).toContainEqual({ slug: page })
    const preload = `<link rel="preload" as="fetch" href="/_hamur/payload/${hash}.json" crossorigin>`
    expect(html.indexOf(preload)).toBeGreaterThan(-1)
    expect(html.indexOf(preload)).toBeLessThan(html.indexOf('<link rel="modulepreload"'))
    expect(html).not.toContain("t".repeat(20000))
  }
})

test("route data that shares an object with another route's data stays in the payload file and the document, so the reference survives", async () => {
  const out = await output()
  const before: Record<string, string> = {}
  for (const page of ["a", "b"]) {
    const items = Array.from({ length: 200 }, (_, at) => ({ title: `item ${at}` }))
    const data = { "layout:default": { items }, [page]: { selected: items[3] } }
    before[page] = documentOf(documentPayload(page, data))
    await out.page(
      page,
      before[page],
      stringify({ route: page, data, state: { theme: "dark" }, buildId: "b1" }, "payload"),
    )
  }
  const files = { a: await out.file("a/_payload.json").text(), b: await out.file("b/_payload.json").text() }
  await out.write(["a/_payload.json", "b/_payload.json"])
  for (const page of ["a", "b"] as const) {
    expect(await out.file(`${page}/_payload.json`).text()).toBe(files[page])
    expect(await out.file(`${page}/index.html`).text()).toBe(before[page]!)
    const { data } = scriptOf(before[page]!)
    expect((data[page] as { selected: unknown }).selected).toBe(
      (data["layout:default"] as { items: unknown[] }).items[3],
    )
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
    ["parts", { parts: { about: "0123456789abcdef" } }],
    ["deps", { deps: { about: ["x"] } }],
    ["urlReads", { urlReads: { about: { params: [], search: [] } } }],
    ["a key a later build adds", { later: true }],
  ] as const)
    expect([label, holdsNothing(file(extra))]).toEqual([label, false])
  expect(holdsNothing("not a payload")).toBe(false)
})
