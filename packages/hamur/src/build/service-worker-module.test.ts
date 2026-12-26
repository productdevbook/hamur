import { afterEach, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join, relative } from "node:path"
import { parse } from "../shared/serialize.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { ChunkGraph } from "../runtime/preload.ts"
import { addBuildLogSink, setBuildLogLevel } from "../log/index.ts"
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

describe("files under an access rule", () => {
  const seeds = globalThis as unknown as { __guardedRow?: string }
  afterEach(() => void delete seeds.__guardedRow)
  const config = (rule: string) =>
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", app: { manifest: { name: "x" } }, prerender: { routes: ["/", "/about", "/admin"] }, routeRules: { "${rule}": { basicAuth: { username: "a", password: "b" } } } }));`
  const given = {
    "app/sw.ts": `import { precache } from "#hamur/service-worker";\n${SW}\n(self as unknown as Record<string, unknown>).__precache = precache;\n`,
    "app/pages/admin.ts": `import { read } from "hamur/app";\nimport { getRow } from "#server";\nexport const reads = { row: read(getRow) };\nexport default () => "<h1>staff</h1>";`,
    "server/index.ts": `export { getRow } from "./row.ts";\n`,
    "server/row.ts": `import { defineHandler } from "hamur/server";\nexport const getRow = defineHandler({ method: "GET", handler: () => globalThis.__guardedRow });\n`,
    "public/admin/plan.txt": "plan",
    "public/open.txt": "open",
  }

  test("no list names one, and a changed guarded page leaves revision as it was", async () => {
    const { root } = await app(given, config("/admin/**"))
    const row = () => readFile(join(root, ".output/public/admin/_payload.json"), "utf8")
    seeds.__guardedRow = "row-one"
    const first = await built(root)
    expect(await row()).toContain("row-one")
    expect(first.publicFiles.map((file) => file.url)).toEqual(["/open.txt"])
    expect(first.prerendered.map((file) => file.url)).toEqual(["/", "/_payload.json", "/about", "/about/_payload.json"])
    const text = await readFile(join(root, ".output/public/sw.js"), "utf8")
    expect(text).not.toContain("/admin")
    expect(text).toContain("/manifest.webmanifest")
    seeds.__guardedRow = "row-two"
    expect((await built(root)).revision).toBe(first.revision)
    expect(await row()).toContain("row-two")
  }, 120_000)

  test("under a rule for the whole site, which sw.js has too, the lists are full", async () => {
    const { root } = await app(given, config("/**"))
    const manifest = await built(root)
    expect(manifest.publicFiles.map((file) => file.url)).toEqual(["/admin/plan.txt", "/open.txt"])
    expect(manifest.prerendered.map((file) => file.url)).toContain("/admin")
    expect(manifest.immutable).not.toEqual([])
  }, 60_000)

  test("a guarded web manifest is not named", async () => {
    const { root } = await app(given, config("/manifest.webmanifest"))
    await built(root)
    expect(await readFile(join(root, ".output/public/sw.js"), "utf8")).not.toContain("manifest.webmanifest")
  }, 60_000)
})

test("immutable lists every payload part a precached document links, so the installed app hydrates offline", async () => {
  const { root } = await app({
    "app/sw.ts": SW,
    "app/layouts/default.ts": `import { read } from "hamur/app";
const tree = () => ({ tree: "t".repeat(20000) });
export const reads = { nav: read(tree) };
export default ({ children }) => children;`,
  })
  const manifest = await built(root)
  const linked = new Set<string>()
  for (const { url } of manifest.prerendered) {
    if (url.endsWith(".json")) continue
    const html = await Bun.file(
      join(root, ".output/public", url === "/" ? "index.html" : `${url.slice(1)}/index.html`),
    ).text()
    const text = html.match(/id="__hamur_payload">([^<]*)<\/script>/)![1]!
    const { parts = {} } = parse(text) as { parts?: Record<string, Record<string, string>> }
    for (const hash of Object.values(parts).flatMap((level) => Object.values(level)))
      linked.add(`/_hamur/payload/${hash}.json`)
  }
  expect(linked.size).toBe(1)
  const immutable = manifest.immutable.map((file) => file.url)
  for (const url of linked) expect(immutable).toContain(url)
}, 60_000)

describe("serviceWorker.exclude", () => {
  const config = (exclude: string[], extra = "", worker = "") =>
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", serviceWorker: { exclude: ${JSON.stringify(exclude)}${worker} }${extra} }));`
  const never = (file: string) => `if (globalThis.never) void import("${file}");`
  const LOCALES = {
    ".env": "",
    "app/pages/home.css": `.marker-home{color:red}`,
    "app/pages/index.ts": `import "./home.css"; export default () => { ${never("../locales/tr.ts")} ${never("../locales/de.ts")} ${never("../locales/en.ts")} return "home"; };`,
    "app/pages/about.ts": `import en from "../locales/en.ts"; export default () => en;`,
    "app/greet.ts": `export const greet = (name) => "marker-greet " + name;`,
    "app/locales/en.ts": `export default "marker-en";`,
    "app/locales/de.ts": `import { greet } from "../greet.ts"; export default greet("marker-de");`,
    "app/locales/tr.ts": `import "./tr.css"; import flag from "./tr-flag.png"; import { wave } from "tiny-wave"; export default wave("marker-tr") + flag;`,
    "app/locales/tr.css": `.marker-css{color:blue}`,
    "app/locales/tr-flag.png": "\u0001".repeat(20_000),
    "node_modules/tiny-wave/package.json": `{ "name": "tiny-wave", "version": "1.0.0", "type": "module", "main": "./index.js" }`,
    "node_modules/tiny-wave/index.js": `export const wave = (name) => globalThis.never ? "marker-package" : name;`,
    "public/note.txt": "note\n",
    "public/videos/intro.mp4": "video\n",
  }

  /** The files below the assets dir whose name or text has `mark`, relative to it. */
  async function holding(root: string, mark: string): Promise<string[]> {
    const dir = join(root, ".output/public/_hamur")
    const held: string[] = []
    for (const name of await files(dir))
      if (!name.endsWith(".map") && (name.includes(mark) || (await Bun.file(join(dir, name)).text()).includes(mark)))
        held.push(name)
    return held
  }

  async function logged(run: () => Promise<unknown>): Promise<string[]> {
    const lines: string[] = []
    const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
    const level = setBuildLogLevel("info")
    try {
      await run()
    } finally {
      setBuildLogLevel(level)
      remove()
    }
    return lines
  }

  test("a chunk the app reaches only through matched modules leaves immutable with its package, its stylesheet and its assets; one a page imports and one that holds another module of the app stay", async () => {
    const { root } = await app({ ...LOCALES, "app/sw.ts": SW }, config(["app/locales/**"]))
    const manifest = await built(root)
    const listed = new Set(manifest.immutable.map((file) => file.url.replace("/_hamur/", "")))
    for (const mark of ["marker-tr", "marker-package"]) {
      const held = await holding(root, mark)
      expect(held, mark).not.toEqual([])
      expect(
        held.filter((name) => listed.has(name)),
        mark,
      ).toEqual([])
    }
    const flag = (await files(join(root, ".output/public/_hamur"))).filter((name) => name.startsWith("tr-flag-"))
    expect(flag).toHaveLength(1)
    expect(listed.has(flag[0]!)).toBe(false)
    const home = await holding(root, "marker-home")
    expect(home).not.toEqual([])
    // the page's own stylesheet also holds the rules of what it loads with import()
    for (const name of await holding(root, "marker-css")) expect(listed.has(name), name).toBe(home.includes(name))
    for (const mark of ["marker-en", "marker-de", "marker-greet"]) {
      const held = await holding(root, mark)
      expect(held, mark).not.toEqual([])
      expect(
        held.filter((name) => !listed.has(name)),
        mark,
      ).toEqual([])
    }
    expect(manifest.publicFiles.map((file) => file.url)).toEqual(["/note.txt", "/videos/intro.mp4"])
    for (const file of manifest.immutable) expect(Object.keys(file).toSorted()).toEqual(["revision", "size", "url"])
    expect(await readFile(join(root, ".output/public/sw.js"), "utf8")).not.toContain("locales")
  }, 60_000)

  test("without the key every file of the build is listed", async () => {
    const { root } = await app({ ...LOCALES, "app/sw.ts": SW }, config([]))
    const manifest = await built(root)
    const hashed = (await files(join(root, ".output/public/_hamur"))).filter((name) => !name.endsWith(".map"))
    expect(manifest.immutable.map((file) => file.url)).toEqual(hashed.map((name) => `/_hamur/${name}`))
    expect(manifest.publicFiles.map((file) => file.url)).toEqual(["/note.txt", "/videos/intro.mp4"])
  }, 60_000)

  test("a matched public file leaves publicFiles, and a glob that matches nothing warns with its position", async () => {
    const { root } = await app(
      { ...LOCALES, "app/sw.ts": SW },
      config(["app/locales/**", "public/videos/**", "app/locale/**"]),
    )
    let manifest: ServiceWorkerManifest | undefined
    const lines = await logged(async () => (manifest = await built(root)))
    expect(manifest!.publicFiles.map((file) => file.url)).toEqual(["/note.txt"])
    expect(lines.filter((line) => line.includes("HAMUR_W1497"))).toEqual([
      expect.stringContaining(
        'serviceWorker.exclude[2] "app/locale/**" matches no file of the client build or public/',
      ),
    ])
  }, 60_000)

  const unlisted = async (root: string, manifest: ServiceWorkerManifest) => {
    const listed = new Set(manifest.immutable.map((file) => file.url.replace("/_hamur/", "")))
    return (await files(join(root, ".output/public/_hamur"))).filter(
      (name) => !name.endsWith(".map") && !listed.has(name),
    )
  }
  const warnings = (lines: string[]) => lines.filter((line) => line.includes("HAMUR_W1497"))

  test("a matched module the entry imports keeps the chunk its import() loads", async () => {
    const { root } = await app(
      {
        ...LOCALES,
        "app/sw.ts": SW,
        "app/plugins/locale.ts": `import en from "../locales/en.ts"; export default () => { globalThis.locale = en; ${never("../locales/en.ts")} };`,
      },
      config(["app/locales/**"]),
    )
    const left = (await unlisted(root, await built(root))).filter((name) => name.endsWith(".js"))
    expect(left).not.toEqual([])
    const tr = await holding(root, "marker-tr")
    expect(left.filter((name) => !tr.includes(name))).toEqual([])
  }, 60_000)

  test("the chunk of an extracted useAsyncData handler stays with the matched module the page imports for it", async () => {
    const { root } = await app(
      {
        "app/sw.ts": SW,
        "app/locales/fr.ts": `export default "marker-fr";`,
        "app/pages/index.ts": `import { useAsyncData } from "@hamur/adapter-fake"; import fr from "../locales/fr.ts"; export default () => { useAsyncData("fr", () => Promise.resolve(fr)); return "marker-home"; };`,
        "node_modules/@hamur/adapter-fake/package.json": JSON.stringify({
          name: "@hamur/adapter-fake",
          version: "1.0.0",
          type: "module",
          exports: {
            ".": "./index.js",
            "./adapter": "./adapter.js",
            "./client": "./client.js",
            "./server": "./server.js",
          },
        }),
        "node_modules/@hamur/adapter-fake/index.js": `export const useAsyncData = (key, handler) => (globalThis.handlers ??= {}, globalThis.handlers[key] = handler);`,
      },
      config(["app/locales/**"], ", build: { extractAsyncDataHandlers: true }"),
    )
    const manifest = await built(root)
    const held = await holding(root, "marker-fr")
    const page = await holding(root, "marker-home")
    expect(held).not.toEqual([])
    expect(held.filter((name) => page.includes(name))).toEqual([])
    expect(await unlisted(root, manifest)).toEqual([])
  }, 60_000)

  test("a glob on an asset leaves it out when only left-out code uses it, and says why not when a page does", async () => {
    const { root } = await app(
      {
        ...LOCALES,
        "app/sw.ts": SW,
        "app/videos/clip.mp4": "\u0001".repeat(20_000),
        "app/flags/tr-flag.png": "\u0002".repeat(20_000),
        "app/icons/tr-icon.png": "\u0003".repeat(20_000),
        "app/locales/tr.ts": `import flag from "../flags/tr-flag.png"; import icon from "../icons/tr-icon.png"; export default "marker-tr" + flag + icon;`,
        "app/pages/about.ts": `import clip from "../videos/clip.mp4"; export default () => clip;`,
      },
      config(["app/locales/tr.ts", "app/flags/**", "app/videos/**"]),
    )
    let manifest: ServiceWorkerManifest | undefined
    const lines = await logged(async () => (manifest = await built(root)))
    const left = await unlisted(root, manifest!)
    expect(left.some((name) => name.startsWith("tr-flag-"))).toBe(true)
    expect(left.some((name) => name.startsWith("tr-icon-"))).toBe(true)
    expect(left.some((name) => name.startsWith("clip-"))).toBe(false)
    expect(warnings(lines)).toEqual([
      expect.stringContaining(
        'serviceWorker.exclude[2] "app/videos/**" leaves nothing out: the app reaches no file of the build only through what it matches, such as app/videos/clip.mp4',
      ),
    ])
  }, 60_000)

  test("a glob on a module a page imports warns that it leaves nothing out", async () => {
    const { root } = await app({ ...LOCALES, "app/sw.ts": SW }, config(["app/locales/en.ts"]))
    let manifest: ServiceWorkerManifest | undefined
    const lines = await logged(async () => (manifest = await built(root)))
    expect(await unlisted(root, manifest!)).toEqual([])
    expect(warnings(lines)).toEqual([
      expect.stringContaining('serviceWorker.exclude[0] "app/locales/en.ts" leaves nothing out'),
    ])
  }, 60_000)

  test("an asset a prerendered page names stays, though only left-out code of the client uses it", async () => {
    const { root } = await app(
      {
        ...LOCALES,
        "app/sw.ts": SW,
        "app/pages/about.ts": `import { read } from "hamur/app"; import { getFlag } from "#server"; export const reads = { flag: read(getFlag) }; export default () => "about";`,
        "server/index.ts": `export { getFlag } from "./flag.ts";\n`,
        "server/flag.ts": `import { defineHandler } from "hamur/server"; import flag from "../app/locales/tr-flag.png"; export const getFlag = defineHandler({ method: "GET", handler: () => flag });\n`,
      },
      config(["app/locales/**"]),
    )
    const manifest = await built(root)
    expect(await Bun.file(join(root, ".output/public/about/index.html")).text()).toContain("tr-flag-")
    const left = await unlisted(root, manifest)
    expect(left.some((name) => name.startsWith("tr-flag-"))).toBe(false)
    const [chunk] = await holding(root, "marker-tr")
    expect(left).toContain(chunk!)
  }, 60_000)

  test("a page does not prefetch a left-out chunk when idle, and still prefetches the others it loads with import()", async () => {
    const prefetched = async (exclude: string[]) => {
      const { root } = await app({ ...LOCALES, "app/sw.ts": SW }, config(exclude))
      await built(root)
      const [name] = await holding(root, '"dynamic":')
      const graph = (await Bun.file(join(root, ".output/public/_hamur", name!)).json()) as ChunkGraph
      const targets = new Set(Object.values(graph.dynamic).flatMap((to) => to.map((at) => `${graph.files[at]}.js`)))
      const among = async (mark: string) => (await holding(root, mark)).some((file) => targets.has(file))
      return [await among("marker-tr"), await among("marker-de")]
    }
    expect(await prefetched([])).toEqual([true, true])
    expect(await prefetched(["app/locales/**"])).toEqual([false, true])
  }, 120_000)

  test("the generated precache worker leaves the same files out", async () => {
    const { root } = await app(LOCALES, config(["app/locales/**", "public/videos/**"], "", `, generate: "precache"`))
    await build(await createContext({ rootDir: root }))
    const worker = await readFile(join(root, ".output/public/sw.js"), "utf8")
    for (const name of await holding(root, "marker-tr")) expect(worker).not.toContain(name)
    for (const name of await holding(root, "marker-en")) expect(worker).toContain(name)
    expect(worker).not.toContain("intro.mp4")
    expect(worker).toContain("note.txt")
  }, 60_000)

  test("a build restored from the cache leaves the same files out and does not warn", async () => {
    const { root } = await app({ ...LOCALES, "app/sw.ts": SW }, config(["app/locales/**"], ", build: { cache: true }"))
    const first = await built(root)
    let second: ServiceWorkerManifest | undefined
    const lines = await logged(async () => (second = await built(root)))
    expect(lines.some((line) => line.startsWith("Build cache: restored"))).toBe(true)
    expect(second!.immutable).toEqual(first.immutable)
    expect(lines.filter((line) => line.includes("HAMUR_W1497"))).toEqual([])
  }, 120_000)
})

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
      assets: "/base/_hamur/",
    })
    const entry = serviceWorkerOf(hamur)!
    const worker = await runServiceWorkerBuild(
      hamur,
      serviceWorkerConfig(hamur, entry, { entrypoints: [entry] }, false, devServiceWorkerManifest(hamur)),
      entry,
    )
    const { assets, ...exported } = devServiceWorkerManifest(hamur)
    expect(evaluate(worker.code)).toEqual(exported)
  }, 60_000)
})

describe("the web app manifest", () => {
  const PRECACHE = `import { precache } from "#hamur/service-worker";\nprecache();\n`
  const config = (preset: string, app: string) =>
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", build: { cache: false }, app: { ${app} } }));`
  const manifestEntry = (manifest: ServiceWorkerManifest) =>
    manifest.publicFiles.find((file) => file.url.endsWith("manifest.webmanifest"))

  test("a static build lists the written file with the hash of its bytes, under app.baseURL, and a changed name changes the revision", async () => {
    const { root } = await app({ "app/sw.ts": SW }, config("static", `manifest: { name: "One" }`))
    const first = await built(root)
    const bytes = await Bun.file(join(root, ".output/public/manifest.webmanifest")).bytes()
    expect(manifestEntry(first)).toEqual({ url: "/manifest.webmanifest", revision: sha(bytes), size: bytes.length })
    const renamed = await app({ "app/sw.ts": SW }, config("static", `manifest: { name: "Two" }`))
    const second = await built(renamed.root)
    expect(manifestEntry(second)!.revision).not.toBe(manifestEntry(first)!.revision)

    const based = await app({ "app/sw.ts": SW }, config("static", `baseURL: "/app/", manifest: { name: "One" }`))
    expect(manifestEntry(await built(based.root))!.url).toBe("/app/manifest.webmanifest")
  }, 120_000)

  test("a server preset lists no entry and passes the URL to precache(), a static one passes staticOutput, and nothing without app.manifest", async () => {
    const worker = async (preset: string, source: string, extra = "") => {
      const { root } = await app({ "app/sw.ts": source }, config(preset, extra))
      await build(await createContext({ rootDir: root }))
      return readFile(join(root, ".output/public/sw.js"), "utf8")
    }
    const named = `manifest: { name: "One" }`
    const server = await worker("bun", PRECACHE, named)
    expect(server).toMatch(/webManifest:\s*"\/manifest\.webmanifest"/)
    expect(server).not.toMatch(/staticOutput:/)

    const { root } = await app({ "app/sw.ts": SW }, config("bun", named))
    expect((await built(root)).publicFiles.map((file) => file.url)).not.toContain("/manifest.webmanifest")

    const fixed = await worker("static", PRECACHE, named)
    expect(fixed).toMatch(/staticOutput:\s*(true|!0)/)
    expect(fixed).not.toMatch(/webManifest:/)

    for (const preset of ["bun", "static"]) expect(await worker(preset, PRECACHE)).not.toContain("manifest.webmanifest")
  }, 180_000)
})
