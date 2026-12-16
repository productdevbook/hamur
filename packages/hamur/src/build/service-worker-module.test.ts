import { afterEach, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join, relative } from "node:path"
import { parse } from "../shared/serialize.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { runServiceWorkerBuild, serviceWorkerConfig, serviceWorkerOf } from "./service-worker.ts"
import { devServiceWorkerManifest, type ServiceWorkerFile, type ServiceWorkerManifest } from "./service-worker-types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const SW = `import { baseURL, buildId, immutable, prerendered, publicFiles, revision } from "#hamur/service-worker";\n(self as unknown as Record<string, unknown>).__manifest = { baseURL, buildId, immutable, prerendered, publicFiles, revision };\n`

async function app(
  files: Record<string, string>,
  config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
): Promise<FakeApp> {
  const created = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
      ...files,
    },
    config,
  )
  apps.push(created)
  return created
}

function evaluate(code: string): ServiceWorkerManifest {
  const scope: Record<string, unknown> = {}
  new Function("self", code)(scope)
  return scope.__manifest as ServiceWorkerManifest
}

const sha = (bytes: Uint8Array) => new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 16)

async function built(root: string): Promise<ServiceWorkerManifest> {
  await build(await createContext({ rootDir: root }))
  return evaluate(await readFile(join(root, ".output/public/sw.js"), "utf8"))
}

async function files(dir: string): Promise<string[]> {
  const entries = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  return entries.map((entry) => relative(dir, join(entry.parentPath, entry.name)).split("\\").join("/")).toSorted()
}

describe("the worker's manifest in a build", () => {
  test("immutable is the files below the assets dir, publicFiles is public/ without dotfiles, prerendered is the pages, each with revision and size", async () => {
    const { root } = await app({
      "app/sw.ts": SW,
      "public/robots.txt": "User-agent: *\n",
      "public/.hidden": "secret\n",
      "public/img/logo.txt": "logo\n",
    })
    const manifest = await built(root)
    const out = join(root, ".output/public")

    expect(manifest.buildId).toMatch(/^[0-9a-f]{16}$/)
    expect(manifest.baseURL).toBe("/")

    const hashed = (await files(join(out, "_hamur"))).filter((name) => !name.endsWith(".map"))
    expect(manifest.immutable.map((file) => file.url)).toEqual(hashed.map((name) => `/_hamur/${name}`))
    expect(manifest.immutable.length).toBeGreaterThan(0)
    expect(manifest.publicFiles.map((file) => file.url)).toEqual(["/img/logo.txt", "/robots.txt"])
    expect(manifest.prerendered.map((file) => file.url)).toEqual([
      "/",
      "/_payload.json",
      "/about",
      "/about/_payload.json",
    ])

    for (const file of [...manifest.immutable, ...manifest.publicFiles, ...manifest.prerendered]) {
      const target = file.url === "/" ? "index.html" : file.url === "/about" ? "about/index.html" : file.url.slice(1)
      const bytes = await Bun.file(join(out, target)).bytes()
      expect(file).toEqual({ url: file.url, revision: sha(bytes), size: bytes.length })
    }

    const entries: ServiceWorkerFile[] = [...manifest.immutable, ...manifest.publicFiles, ...manifest.prerendered]
    const hasher = new Bun.CryptoHasher("sha256").update(manifest.buildId)
    for (const file of entries) hasher.update("\0").update(file.url).update("\0").update(file.revision)
    expect(manifest.revision).toBe(hasher.digest("hex").slice(0, 16))
  }, 60_000)

  test("an edited public file changes its revision and the overall revision, and not the build id", async () => {
    const { root, write } = await app(
      { "app/sw.ts": SW, "public/robots.txt": "one\n" },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", build: { cache: false } }));`,
    )
    const first = await built(root)
    await write("public/robots.txt", "two\n")
    const second = await built(root)
    expect(second.buildId).toBe(first.buildId)
    expect(second.publicFiles[0]!.revision).not.toBe(first.publicFiles[0]!.revision)
    expect(second.revision).not.toBe(first.revision)
    expect(second.immutable).toEqual(first.immutable)
  }, 120_000)

  test("every url sits under app.baseURL", async () => {
    const { root } = await app(
      { "app/sw.ts": SW, "public/robots.txt": "x\n" },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", app: { baseURL: "/base/" } }));`,
    )
    const manifest = await built(root)
    expect(manifest.baseURL).toBe("/base/")
    expect(manifest.immutable.every((file) => file.url.startsWith("/base/_hamur/"))).toBe(true)
    expect(manifest.publicFiles.map((file) => file.url)).toEqual(["/base/robots.txt"])
    expect(manifest.prerendered.map((file) => file.url)).toEqual([
      "/base/",
      "/base/_payload.json",
      "/base/about",
      "/base/about/_payload.json",
    ])
  }, 60_000)

  test("app.trailingSlash: always gives the page urls their slash", async () => {
    const { root } = await app(
      { "app/sw.ts": SW },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", app: { trailingSlash: "always" } }));`,
    )
    expect((await built(root)).prerendered.map((file) => file.url)).toEqual([
      "/",
      "/_payload.json",
      "/about/",
      "/about/_payload.json",
    ])
  }, 60_000)
})

test("a server preset lists the prerendered pages and their payload files", async () => {
  const { root } = await app(
    { "app/sw.ts": SW },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/about": { prerender: true } }, prerender: { routes: ["/"] } }));`,
  )
  expect((await built(root)).prerendered.map((file) => file.url)).toEqual([
    "/",
    "/_payload.json",
    "/about",
    "/about/_payload.json",
  ])
}, 60_000)

test("immutable lists every payload part a precached document links, so the installed app hydrates offline", async () => {
  const { root } = await app({
    "app/sw.ts": SW,
    "app/layouts/default.ts": `export default ({ children }) => children;`,
    "app/layouts/default.load.ts": `export const load = () => ({ tree: "t".repeat(20000) });`,
  })
  const manifest = await built(root)
  const linked = new Set<string>()
  for (const { url } of manifest.prerendered) {
    if (url.endsWith(".json")) continue
    const html = await Bun.file(
      join(root, ".output/public", url === "/" ? "index.html" : `${url.slice(1)}/index.html`),
    ).text()
    const text = html.match(/id="__hamur_payload">([^<]*)<\/script>/)![1]!
    for (const hash of Object.values((parse(text) as { parts?: Record<string, string> }).parts ?? {}))
      linked.add(`/_hamur/payload/${hash}.json`)
  }
  expect(linked.size).toBe(1)
  const immutable = manifest.immutable.map((file) => file.url)
  for (const url of linked) expect(immutable).toContain(url)
}, 60_000)

describe("the import guard", () => {
  test("a page that imports #hamur/service-worker fails the build naming the importer", async () => {
    const { root } = await app({
      "app/sw.ts": SW,
      "app/pages/index.ts": `import { buildId } from "#hamur/service-worker";\nexport default () => buildId;\n`,
    })
    await expect(build(await createContext({ rootDir: root }))).rejects.toThrow(
      "#hamur/service-worker can be imported only by the service worker (app/sw.ts and app/sw/); app/pages/index.ts imports it",
    )
  }, 60_000)

  test("app/sw/ files may import it", async () => {
    const { root } = await app({
      "app/sw.ts": `import { show } from "./sw/show";\n(self as unknown as Record<string, unknown>).__manifest = show();\n`,
      "app/sw/show.ts": `import { buildId } from "#hamur/service-worker";\nexport const show = () => ({ buildId });\n`,
    })
    expect((await built(root)).buildId).toMatch(/^[0-9a-f]{16}$/)
  }, 60_000)
})

describe("hamur dev", () => {
  test('the dev manifest has no files and "dev" for the build id and revision', async () => {
    const { root } = await app(
      { "app/sw.ts": SW },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { baseURL: "/base/" } }));`,
    )
    const hamur = await createContext({ rootDir: root, dev: true })
    expect(devServiceWorkerManifest(hamur)).toEqual({
      buildId: "dev",
      baseURL: "/base/",
      revision: "dev",
      immutable: [],
      publicFiles: [],
      prerendered: [],
    })
    const entry = serviceWorkerOf(hamur)!
    const worker = await runServiceWorkerBuild(
      hamur,
      serviceWorkerConfig(hamur, entry, { entrypoints: [entry] }, false, devServiceWorkerManifest(hamur)),
      entry,
    )
    expect(evaluate(worker.code)).toEqual(devServiceWorkerManifest(hamur))
  }, 60_000)
})
