import { afterAll, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import type { ManifestRoute } from "../packages/hamur/src/app/route-manifest.ts"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext, type Manifest } from "../packages/hamur/src/build/context.ts"
import { parse } from "../packages/hamur/src/shared/serialize.ts"
import { createApp, type FakeApp } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const SECTIONS = 100
const PAGES = 20

function pages(): Record<string, string> {
  const files: Record<string, string> = {
    "app/pages/index.ts": `export default () => "home";\n`,
    "app/pages/[lang]/intro.ts": `export default ({ lang }) => "intro " + lang;\n`,
  }
  for (let section = 0; section < SECTIONS; section++) {
    for (let page = 0; page < PAGES; page++)
      files[`app/pages/section-${section}/page-${page}.ts`] =
        `export default () => "section ${section} page ${page}";\n`
  }
  return files
}

interface Built {
  app: FakeApp
  assets: string
  entry: string
  manifest: Manifest
  chunkURLs: Record<string, string>
}

async function buildApp(discovery: "initial" | "lazy"): Promise<Built> {
  const app = await createApp(
    pages(),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { routeDiscovery: ${JSON.stringify(discovery)} } }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root, dev: false })
  await build(hamur)
  await hamur.hooks.callHook("close")
  const assets = join(app.root, ".output/public/_hamur")
  const manifest = JSON.parse(await readFile(join(app.root, ".output/server/manifest.json"), "utf8")) as Manifest
  const name = manifest.entry.split("/").at(-1)!
  return { app, assets, entry: await readFile(join(assets, name), "utf8"), manifest, chunkURLs: hamur.chunkURLs! }
}

const apps: FakeApp[] = []
afterAll(async () => {
  for (const app of apps) await app.cleanup()
})

const payloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as Record<string, unknown>

test(`${SECTIONS * PAGES + 2} pages: the lazy client entry leaves out the route table, which ships as one route manifest per first segment`, async () => {
  const initial = await buildApp("initial")
  const lazy = await buildApp("lazy")

  expect(initial.entry).toContain("app/pages/section-57/page-3.ts")
  expect(lazy.entry).not.toContain("app/pages/section-57/page-3.ts")
  expect(lazy.entry).toContain("app/pages/[lang]/intro.ts")
  expect(initial.manifest.routeManifest).toBeUndefined()
  expect(await readdir(initial.assets)).not.toContain("manifest")

  const [buildId, ...others] = await readdir(join(lazy.assets, "manifest"))
  expect(others).toEqual([])
  const dir = join(lazy.assets, "manifest", buildId!)
  const files = (await readdir(dir)).sort()
  expect(files).toEqual(Array.from({ length: SECTIONS }, (_, section) => `section-${section}.json`).sort())
  let tableBytes = 0
  for (const file of files) tableBytes += Buffer.byteLength(await readFile(join(dir, file), "utf8"))

  const section = JSON.parse(await readFile(join(dir, "section-57.json"), "utf8")) as ManifestRoute[]
  expect(section.map((record) => record.path).sort()).toEqual(
    Array.from({ length: PAGES }, (_, page) => `/section-57/page-${page}`).sort(),
  )
  const urls = lazy.chunkURLs
  for (const record of section) {
    expect(record.file).toBe(`app/pages/section-57/page-${record.path.split("-").pop()}.ts`)
    expect(urls[record.component], record.component).toMatch(/^\/_hamur\/[0-9a-f]{16}\.js$/)
    expect(lazy.manifest.importMap![record.component], record.component).toBeUndefined()
  }

  const served = new Set(Object.values(urls).map((url) => url.slice("/_hamur/".length)))
  for (const file of (await readdir(lazy.assets)).filter((name) => name.endsWith(".js")))
    expect({ file, hasSpecifier: served.has(file) }).toEqual({ file, hasSpecifier: true })

  const initialBytes = Buffer.byteLength(initial.entry)
  const lazyBytes = Buffer.byteLength(lazy.entry)
  console.log(
    `client entry: initial ${initialBytes} B (${Bun.gzipSync(initial.entry).length} B gzip), lazy ${lazyBytes} B (${Bun.gzipSync(lazy.entry).length} B gzip), ${initialBytes - lazyBytes} B less; route manifests ${files.length} files, ${tableBytes} B`,
  )

  const server = (await import(join(lazy.app.root, ".output/server/index.mjs"))) as {
    default: { fetch(request: Request): Promise<Response> }
  }
  const document = await server.default.fetch(
    new Request("http://localhost/section-57/page-3", { headers: { accept: "text/html" } }),
  )
  expect(document.status).toBe(200)
  const payload = payloadOf(await document.text())
  expect(payload.buildId).toBe(buildId)
  expect(payload.routes).toEqual(section)

  const file = await server.default.fetch(new Request(`http://localhost/_hamur/manifest/${buildId}/section-57.json`))
  expect(file.status).toBe(200)
  expect(file.headers.get("cache-control")).toBe("public, max-age=31536000, immutable")
  expect(await file.json()).toEqual(section)
}, 300_000)
