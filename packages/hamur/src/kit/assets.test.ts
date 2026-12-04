import { afterEach, expect, test } from "bun:test"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { staticPreviewHandler } from "../cli/commands/preview.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import { servePublic } from "../shared/static.ts"
import { readModuleAsset } from "./assets.ts"
import * as kit from "./index.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const FONT = new Uint8Array([1, 2, 3, 4])

interface Setup {
  files?: Record<string, string>
  preset?: string
  setup(hamur: HamurContext): void | Promise<void>
}

async function make({
  files = {},
  preset = "static",
  setup,
}: Setup): Promise<{ root: string; hamur: Promise<HamurContext> }> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files })
  apps.push(app)
  const module = kit.defineModule({ meta: { name: "fonts" }, setup: (_options, hamur) => setup(hamur) })
  return { root: app.root, hamur: createContext({ rootDir: app.root, overrides: { preset, modules: [module] } }) }
}

const out = (root: string, path: string) => Bun.file(join(root, ".output", path))

test("an asset emitted in setup, build:before, prerender:page and prerender:done is written under the static output and served", async () => {
  let urls: string[] = []
  const { root, hamur } = await make({
    setup(context) {
      kit.emitPublicAsset("/_fonts/a.woff2", FONT)
      context.hooks.hook("build:before", () => kit.emitPublicAsset("/_fonts/b.txt", "before"))
      context.hooks.hook("prerender:page", (page) =>
        kit.emitPublicAsset(`/pages${page.path === "/" ? "/index" : page.path}.txt`, `page ${page.path}`),
      )
      context.hooks.hook("prerender:done", async () => {
        const first = await kit.emitFile({ name: "data.json", source: "{}" })
        const second = await kit.emitFile({ name: "data.json", source: "{}" })
        urls = [first, second]
        kit.emitPublicAsset("/done.txt", first)
      })
    },
  })
  await build(await hamur)
  expect(new Uint8Array(await out(root, "public/_fonts/a.woff2").arrayBuffer())).toEqual(FONT)
  expect(await out(root, "public/_fonts/b.txt").text()).toBe("before")
  expect(await out(root, "public/pages/index.txt").text()).toBe("page /")
  expect(urls[0]).toMatch(/^\/_hamur\/data-[0-9a-f]{8}\.json$/)
  expect(urls[1]).toBe(urls[0]!)
  expect(await out(root, `public${urls[0]}`).text()).toBe("{}")
  expect(await out(root, "public/done.txt").text()).toBe(urls[0]!)
  const preview = staticPreviewHandler(join(root, ".output/public"), "/", "_hamur/")
  const answer = await preview(new Request("http://localhost/_fonts/a.woff2"))
  expect(answer.status).toBe(200)
  expect(answer.headers.get("content-type")).toBe("font/woff2")
  expect((await preview(new Request(`http://localhost${urls[0]}`))).headers.get("cache-control")).toBe(
    "public, max-age=31536000, immutable",
  )
})

test("addPublicAssets copies the directory below baseURL, and maxAge becomes a route rule header written to _headers", async () => {
  const { root, hamur } = await make({
    files: { "extra/logo.txt": "logo", "extra/deep/more.txt": "more", "extra/.hidden": "no" },
    setup() {
      kit.addPublicAssets({ dir: "extra", baseURL: "/_static/", maxAge: 600 })
    },
  })
  const context = await hamur
  expect((context.routeRules["/_static/**"] as RouteRule | undefined)?.headers).toEqual({
    "cache-control": "public, max-age=600, immutable",
  })
  await build(context)
  expect(await out(root, "public/_static/logo.txt").text()).toBe("logo")
  expect(await out(root, "public/_static/deep/more.txt").text()).toBe("more")
  expect(await out(root, "public/_static/.hidden").exists()).toBe(false)
  expect(await out(root, "public/_headers").text()).toContain("cache-control: public, max-age=600, immutable")
})

test("on a server preset the emitted files are in the public asset table", async () => {
  const { root, hamur } = await make({
    preset: "bun",
    setup() {
      kit.emitPublicAsset("/_fonts/a.woff2", FONT)
    },
  })
  await build(await hamur)
  const table = (await out(root, "server/public-assets.json").json()) as {
    files: Record<string, { size: number; etag: string }>
  }
  expect(table.files["_fonts/a.woff2"]?.size).toBe(4)
  expect(table.files["_fonts/a.woff2"]?.etag).toMatch(/^"4-[0-9a-f]{16}"$/)
})

test("a path that public/ also has fails the build naming both sources", async () => {
  const { hamur } = await make({
    files: { "public/_fonts/a.woff2": "mine" },
    setup() {
      kit.emitPublicAsset("/_fonts/a.woff2", FONT)
    },
  })
  await expect(build(await hamur)).rejects.toThrow(
    "public file /_fonts/a.woff2 comes from public/_fonts/a.woff2 and from emitPublicAsset (module fonts)",
  )
})

test("a path that an addPublicAssets directory and an emit both give fails the build", async () => {
  const { hamur } = await make({
    files: { "extra/a.txt": "dir" },
    setup() {
      kit.addPublicAssets({ dir: "extra" })
      kit.emitPublicAsset("/a.txt", "emitted")
    },
  })
  await expect(build(await hamur)).rejects.toThrow(
    "public file /a.txt comes from extra/a.txt (addPublicAssets, module fonts) and from emitPublicAsset (module fonts)",
  )
})

test("a path emitted twice with other bytes throws, with the same bytes it is one file", async () => {
  const same = await make({
    setup() {
      kit.emitPublicAsset("/a.txt", "x")
      kit.emitPublicAsset("/a.txt", new TextEncoder().encode("x"))
    },
  })
  await same.hamur
  const other = await make({
    setup() {
      kit.emitPublicAsset("/a.txt", "x")
      kit.emitPublicAsset("/a.txt", "y")
    },
  })
  await expect(other.hamur).rejects.toThrow(
    'hamur/kit: emitPublicAsset "/a.txt" was emitted twice with different bytes',
  )
})

test("a call after prerender:done throws and names the hook", async () => {
  const { hamur } = await make({
    setup(context) {
      context.hooks.hook("close", () => kit.emitPublicAsset("/late.txt", "x"))
    },
  })
  const context = await hamur
  await build(context)
  await expect(context.hooks.callHook("close")).rejects.toThrow(
    'hamur/kit: emitPublicAsset() was called in the "close" hook, after the public files were written; call it by prerender:done',
  )
})

test("the arguments are checked at the call", async () => {
  const bad = async (call: () => unknown): Promise<HamurContext> =>
    (await make({ setup: async () => void (await call()) })).hamur
  await expect(bad(() => kit.emitPublicAsset("fonts/a.woff2", "x"))).rejects.toThrow(
    'hamur/kit: emitPublicAsset path "fonts/a.woff2" must start with "/"',
  )
  await expect(bad(() => kit.emitPublicAsset("/.secret", "x"))).rejects.toThrow(
    'hamur/kit: emitPublicAsset path "/.secret" is not a publishable file path',
  )
  await expect(bad(() => kit.emitFile({ name: "font", source: "x" }))).rejects.toThrow(
    'hamur/kit: emitFile name "font" needs an extension',
  )
  await expect(bad(() => kit.addPublicAssets({ dir: "missing" }))).rejects.toThrow(
    'hamur/kit: addPublicAssets dir "missing" does not exist',
  )
  await expect(bad(() => kit.addPublicAssets({ dir: ".", baseURL: "/x" }))).rejects.toThrow(
    'hamur/kit: addPublicAssets baseURL "/x" must start and end with "/"',
  )
})

test("hamur dev answers an emitted asset from memory and an addPublicAssets file from disk", async () => {
  const { root, hamur } = await make({
    files: { "extra/logo.txt": "logo" },
    setup() {
      kit.addPublicAssets({ dir: "extra", baseURL: "/_static/" })
      kit.emitPublicAsset("/_fonts/a.woff2", FONT)
    },
  })
  const context = await hamur
  await mkdir(join(root, "public"), { recursive: true })
  await writeFile(join(root, "public/own.txt"), "own")
  const read = (path: string) => readModuleAsset(context, path)
  const get = (path: string) => servePublic(new Request(`http://localhost${path}`), { read })
  const font = await get("/_fonts/a.woff2")
  expect(font?.status).toBe(200)
  expect(new Uint8Array(await font!.arrayBuffer())).toEqual(FONT)
  const range = await servePublic(new Request("http://localhost/_fonts/a.woff2", { headers: { range: "bytes=1-2" } }), {
    read,
  })
  expect(range?.status).toBe(206)
  expect(new Uint8Array(await range!.arrayBuffer())).toEqual(FONT.slice(1, 3))
  const logo = await get("/_static/logo.txt")
  expect(logo?.status).toBe(200)
  expect(await logo!.text()).toBe("logo")
  expect(await get("/_static/missing.txt")).toBeUndefined()
  expect(await get("/own.txt")).toBeUndefined()
  expect(await readFile(join(root, "public/own.txt"), "utf8")).toBe("own")
})

test("useDevPublicAssets lists public/, the addPublicAssets files and the emitted assets by path, each module's with its name", async () => {
  let listed: Promise<kit.DevPublicAsset[]> | undefined
  const { root, hamur } = await make({
    files: { "public/robots.txt": "robots", "extra/logo.txt": "logo" },
    setup() {
      kit.addPublicAssets({ dir: "extra", baseURL: "/_static/" })
      kit.emitPublicAsset("/_fonts/a.woff2", FONT)
      listed = kit.useDevPublicAssets()
    },
  })
  await hamur
  expect(await listed!).toEqual([
    { path: "/_fonts/a.woff2", source: "emitted", bytes: FONT, module: "fonts" },
    { path: "/_static/logo.txt", source: "dir", file: join(root, "extra/logo.txt"), module: "fonts" },
    { path: "/robots.txt", source: "public", file: join(root, "public/robots.txt") },
  ])
})
