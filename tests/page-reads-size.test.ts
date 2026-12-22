import { afterAll, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import type { ManifestRoute } from "../packages/hamur/src/app/route-manifest.ts"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext, type Manifest } from "../packages/hamur/src/build/context.ts"
import { scanPages } from "../packages/hamur/src/scan/pages.ts"
import type { RouteRecord } from "../packages/hamur/src/scan/types.ts"
import { createApp, type FakeApp } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))
const SECTIONS = 25
const PAGES = 20

const apps: FakeApp[] = []
afterAll(async () => {
  for (const app of apps) await app.cleanup()
})

function files(reads: boolean): Record<string, string> {
  const written: Record<string, string> = { "app/pages/index.ts": 'export default () => "home";\n' }
  const names: string[] = []
  for (let section = 0; section < SECTIONS; section++) {
    names.push(`getItem${section}`)
    for (let page = 0; page < PAGES; page++)
      written[`app/pages/section-${section}/page-${page}/[id].ts`] = [
        'import { param, read } from "hamur/app";',
        `import { getItem${section} } from "#server";`,
        `${reads ? "export " : ""}const reads = { item: read(getItem${section}, { id: param("id") }) };`,
        "export default () => Object.keys(reads).join();",
        "",
      ].join("\n")
  }
  written["server/items.ts"] = [
    'import { defineHandler } from "hamur/server";',
    ...names.map((name) => `export const ${name} = defineHandler({ method: "GET", handler: () => 1 });`),
    "",
  ].join("\n")
  written["server/index.ts"] = `export { ${names.join(", ")} } from "./items.ts";\n`
  return written
}

interface Built {
  root: string
  entry: string
  assets: string
}

async function buildApp(reads: boolean, discovery: "initial" | "lazy"): Promise<Built> {
  const app = await createApp(
    files(reads),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { routeDiscovery: ${JSON.stringify(discovery)} } }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root, dev: false })
  await build(hamur)
  await hamur.hooks.callHook("close")
  const assets = join(app.root, ".output/public/_hamur")
  const manifest = JSON.parse(await readFile(join(app.root, ".output/server/manifest.json"), "utf8")) as Manifest
  return { root: app.root, assets, entry: await readFile(join(assets, manifest.entry.split("/").at(-1)!), "utf8") }
}

const sizes = (text: string) => ({ raw: Buffer.byteLength(text), gzip: Bun.gzipSync(text).length })

function added(name: string, without: string, withReads: string): void {
  const [before, after] = [sizes(without), sizes(withReads)]
  const line = (["raw", "gzip"] as const)
    .map((unit) => {
      const more = after[unit] - before[unit]
      return `${more} B ${unit} on ${before[unit]} B (${((more / before[unit]) * 100).toFixed(1)} %)`
    })
    .join(", ")
  console.log(`reads in ${name}: ${line}`)
}

test(`${SECTIONS * PAGES + 1} pages: the client entry holds the reads, and a lazy route manifest holds them in its place`, async () => {
  const [without, initial, lazy] = [
    await buildApp(false, "initial"),
    await buildApp(true, "initial"),
    await buildApp(true, "lazy"),
  ]
  const source = /"~p":\s*"id"|"~p":"id"/
  expect(without.entry).not.toMatch(source)
  expect(initial.entry).toMatch(source)
  expect(lazy.entry).not.toMatch(source)
  added(`the client entry of ${SECTIONS * PAGES} routes`, without.entry, initial.entry)

  const dir = join(lazy.assets, "manifest")
  const [buildId] = await readdir(dir)
  const section = JSON.parse(await readFile(join(dir, buildId!, "section-7.json"), "utf8")) as ManifestRoute[]
  const records = section.flatMap((record) => [record, ...record.children])
  const reads = records.flatMap((record) => (record.reads ? [record.reads] : []))
  expect(reads).toHaveLength(PAGES)
  expect(reads[0]).toEqual({
    item: { h: expect.stringMatching(/^[0-9a-f]{16}$/) as unknown as string, i: { id: { "~p": "id" } } },
  })

  const server = (await import(join(initial.root, ".output/server/index.mjs"))) as {
    default: { fetch(request: Request): Promise<Response> }
  }
  const response = await server.default.fetch(
    new Request("http://localhost/section-7/page-3/1", { headers: { accept: "text/html" } }),
  )
  expect(response.status).toBe(200)
}, 300_000)

test("apps/ui: what one read in place of each load file adds to its route table", async () => {
  const rootDir = join(import.meta.dir, "../apps/ui")
  const routes = await scanPages({ pagesDir: join(rootDir, "app/pages"), extensions: [".tsx"], rootDir })
  const table = (reads: boolean): string => {
    const values = (list: RouteRecord[]): unknown[] =>
      list.map(({ name, path, file, loader, children }) => {
        const params = [...path.matchAll(/:(\w+)/g)].map((found) => found[1]!)
        const input = params.length ? { i: Object.fromEntries(params.map((param) => [param, { "~p": param }])) } : {}
        const h = new Bun.CryptoHasher("sha256").update(name).digest("hex").slice(0, 16)
        return {
          name,
          path,
          file: file.slice(rootDir.length + 1),
          ...(reads && loader ? { reads: { data: { h, ...input } } } : {}),
          children: values(children),
        }
      })
    return JSON.stringify(values(routes))
  }
  expect(table(true).length).toBeGreaterThan(table(false).length)
  added("the route table of apps/ui", table(false), table(true))
})
