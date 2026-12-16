import { afterEach, expect, test } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { RenderContext } from "../adapter/types.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { siteBase, type SiteInput } from "../shared/site.ts"
import { headWithManifest, manifestBody } from "../shared/manifest.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const buildManifest = { entry: "/_hamur/e.js", css: [], routes: {}, importMap: {} }
const index: LazyRoute = { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }
const adapter = { render: async (_ctx: RenderContext) => ({ body: "<p>index</p>" }) } as never

function make(options: { webManifest?: Parameters<typeof manifestBody>[0]; site?: SiteInput; baseURL?: string }) {
  const baseURL = options.baseURL ?? "/"
  return createAppHandler({
    routes: [index],
    adapter,
    rootId: "r",
    manifest: buildManifest,
    baseURL,
    site: siteBase(options.site, "production"),
    siteEnv: {},
    ...(options.webManifest
      ? { webManifest: options.webManifest, head: headWithManifest(undefined, baseURL) as never }
      : {}),
    writeLine: () => {},
  })
}

test("manifestBody fills name, description and start_url, and keeps what the manifest sets", () => {
  const site = { name: "Example", description: "An example" }
  expect(JSON.parse(manifestBody({ display: "standalone" }, site, "/"))).toEqual({
    name: "Example",
    description: "An example",
    start_url: "/",
    display: "standalone",
  })
  expect(JSON.parse(manifestBody({ name: "Own", start_url: "/home" }, site, "/docs/"))).toEqual({
    name: "Own",
    description: "An example",
    start_url: "/home",
  })
  expect(JSON.parse(manifestBody({}, {}, "/docs/"))).toEqual({ start_url: "/docs/" })
})

test("headWithManifest adds the link under baseURL once, and keeps a manifest link the head already has", () => {
  expect(headWithManifest({ link: [{ rel: "icon", href: "/i.png" }] }, "/docs/").link).toEqual([
    { rel: "icon", href: "/i.png" },
    { rel: "manifest", href: "/docs/manifest.webmanifest" },
  ])
  const own = { link: [{ rel: "manifest", href: "/own.json" }] }
  expect(headWithManifest(own, "/").link).toEqual(own.link)
})

test("GET <baseURL>manifest.webmanifest answers application/manifest+json with the site's name and the baseURL as start_url", async () => {
  const handler = make({
    webManifest: { short_name: "Ex", display: "standalone" },
    site: { name: "Example", description: "Hello" },
    baseURL: "/docs/",
  })
  const response = await handler.fetch(new Request("http://localhost/docs/manifest.webmanifest"))
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toBe("application/manifest+json; charset=utf-8")
  expect(await response.json()).toEqual({
    start_url: "/docs/",
    name: "Example",
    description: "Hello",
    short_name: "Ex",
    display: "standalone",
  })
  const head = await handler.fetch(new Request("http://localhost/docs/manifest.webmanifest", { method: "HEAD" }))
  expect(head.headers.get("content-type")).toBe("application/manifest+json; charset=utf-8")
  expect(await head.text()).toBe("")
})

test("every document links the manifest", async () => {
  const handler = make({ webManifest: {}, baseURL: "/" })
  const text = await (
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  ).text()
  expect(text).toContain('<link rel="manifest" href="/manifest.webmanifest"')
})

test("without a manifest there is no route and no link", async () => {
  const handler = make({})
  expect((await handler.fetch(new Request("http://localhost/manifest.webmanifest"))).status).toBe(404)
  const text = await (
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  ).text()
  expect(text).not.toContain('rel="manifest"')
})

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const pages = { "app/pages/index.ts": `export default () => "<h1>home</h1>";` }

test("public/manifest.webmanifest together with app.manifest fails the build and names both", async () => {
  const created = await createApp(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { manifest: { name: "A" } } }));`,
  )
  apps.push(created)
  await mkdir(join(created.root, "public"), { recursive: true })
  await writeFile(join(created.root, "public/manifest.webmanifest"), "{}")
  const hamur = await createContext({ rootDir: created.root })
  await expect(build(hamur)).rejects.toThrow(
    "HAMUR_E1380 public/manifest.webmanifest and app.manifest both define the manifest; keep one",
  )
})

test("the static preset writes manifest.webmanifest, and app.manifest: false writes none", async () => {
  const on = await createApp(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", site: { name: "Example" }, app: { manifest: { display: "standalone" } } }));`,
  )
  apps.push(on)
  await build(await createContext({ rootDir: on.root }))
  expect(await Bun.file(join(on.root, ".output/public/manifest.webmanifest")).json()).toEqual({
    start_url: "/",
    name: "Example",
    display: "standalone",
  })
  expect(await Bun.file(join(on.root, ".output/public/index.html")).text()).toContain('rel="manifest"')

  const off = await createApp(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", app: { manifest: false } }));`,
  )
  apps.push(off)
  await build(await createContext({ rootDir: off.root }))
  expect(await Bun.file(join(off.root, ".output/public/manifest.webmanifest")).exists()).toBe(false)
})
