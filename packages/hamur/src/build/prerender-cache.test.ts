import { diagnostic } from "../shared/diagnostics/index.ts"
import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { addBuildLogSink } from "../log/index.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { readPrerenderIndex } from "./prerender-cache.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

type Spied = { __loads: string[]; __cacheKeys: Record<string, string>; __slugs: string[] }
const spied = globalThis as unknown as Spied

const apps: FakeApp[] = []
const dirs: string[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const files = {
  "app/pages/index.ts": `export default () => '<h1>home</h1><a href="/about">about</a>';`,
  "app/pages/about.ts": `import { read } from "hamur/app";
const loadAbout = () => { globalThis.__loads.push("about"); return { at: "about" }; };
export const reads = { about: read(loadAbout) };
export default () => "<h1>about</h1>";`,
  "app/pages/blog/[slug].ts": `import { param, read } from "hamur/app";
import { listPosts } from "#server";
const loadPost = ({ slug }) => { globalThis.__loads.push(slug); return { slug }; };
export const entries = listPosts;
export const reads = { post: read(loadPost, { slug: param("slug") }) };
export default (params) => "<h1>post " + params.slug + "</h1>";`,
  "server/index.ts": `export { listPosts } from "./posts.ts";\n`,
  "server/posts.ts": `import { defineHandler } from "hamur/server";
export const listPosts = defineHandler({ method: "GET", handler: () => globalThis.__slugs.map((slug) => ({ params: { slug }, cacheKey: globalThis.__cacheKeys[slug] })) });`,
}

const config = (prerender = `{ cache: true, cacheKey: () => "v1" }`, extra = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: ${prerender}${extra} }));`

async function app(given: Record<string, string> = files, configText = config()) {
  const created = await createApp(given, configText)
  apps.push(created)
  return created
}

async function generate(root: string, { force = false, hook = false } = {}) {
  const lines: string[] = []
  spied.__loads = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  try {
    const hamur = await createContext({ rootDir: root })
    if (hook) hamur.hooks.hook("prerender:page", () => {})
    await build(hamur, { force })
  } finally {
    remove()
  }
  return { lines, loads: spied.__loads.toSorted(), count: lines.findLast((line) => /rendered, \d+ reused$/.test(line)) }
}

async function publicFiles(root: string): Promise<Record<string, string>> {
  const dir = join(root, ".output/public")
  const entries = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  const names = entries.map((entry) => posix(relative(dir, join(entry.parentPath, entry.name)))).toSorted()
  return Object.fromEntries(
    await Promise.all(
      names.map(async (name) => [
        name,
        new Bun.CryptoHasher("sha256").update(await Bun.file(join(dir, name)).bytes()).digest("hex"),
      ]),
    ),
  )
}

const storeIndex = (root: string) => join(root, ".hamur/cache/prerender/index.json")

function reset(slugs = ["a", "b", "c"]) {
  spied.__slugs = slugs
  spied.__cacheKeys = Object.fromEntries(slugs.map((slug) => [slug, "1"]))
}

test("a second generate with unchanged keys renders no page and writes byte-identical output", async () => {
  reset()
  const { root } = await app()
  const first = await generate(root)
  expect(first.loads).toEqual(["a", "about", "b", "c"])
  expect(first.count).toBe("Prerender: 5 rendered, 0 reused")
  const before = await publicFiles(root)

  const second = await generate(root)
  expect(second.loads).toEqual([])
  expect(second.count).toBe("Prerender: 0 rendered, 5 reused")
  expect(await publicFiles(root)).toEqual(before)
  expect(before["blog/a/_payload.json"]).toBeDefined()
  expect(before["about/index.html"]).toBeDefined()
})

test("changing one entry's cacheKey re-renders only that page", async () => {
  reset()
  const { root } = await app()
  await generate(root)
  spied.__cacheKeys.b = "2"
  const second = await generate(root)
  expect(second.loads).toEqual(["b"])
  expect(second.count).toBe("Prerender: 1 rendered, 4 reused")
  const index = await readPrerenderIndex(join(root, ".hamur/cache/prerender"))
  expect(index?.pages["/blog/b"]?.cacheKey).toBe("2")
  expect(index?.pages["/blog/b"]?.files).toEqual(["blog/b/index.html", "blog/b/_payload.json"])
})

test("a fresh or reused document cannot be overwritten by another URL", async () => {
  for (const reuse of [false, true]) {
    const { root } = await app(
      files,
      config('{ cache: true, cacheKey: () => "v1", format: "file", concurrency: 1, failOnError: false }'),
    )
    if (reuse) {
      reset(["a"])
      await generate(root)
    }
    reset(["a", "a.html"])
    await expect(generate(root)).rejects.toThrow("public file blog/a.html comes from /blog/a and from /blog/a.html")
    if (reuse) expect(spied.__loads).not.toContain("a")
  }
}, 60_000)

test("a new link to a missing id fails even when the target HTML was reused", async () => {
  reset(["a"])
  const { root } = await app(
    {
      ...files,
      "app/pages/blog/[slug].ts": files["app/pages/blog/[slug].ts"].replace(
        'export default (params) => "<h1>post " + params.slug + "</h1>";',
        `export default () => globalThis.__cacheKeys.a === "1" ? "first" : '<a href="/about#missing">about</a>';`,
      ),
    },
    config('{ cache: true, cacheKey: () => "v1", onMissingId: "fail" }'),
  )
  await generate(root)
  spied.__cacheKeys.a = "2"
  await expect(generate(root)).rejects.toThrow(
    '/blog/a links to /about#missing, but /about has no element with id "missing"',
  )
  expect(spied.__loads).toEqual(["a"])
}, 60_000)

test("a reused page's stored links are crawled, so a page only it links to is still written", async () => {
  reset()
  const { root } = await app()
  await generate(root)
  const second = await generate(root)
  expect(second.loads).toEqual([])
  expect(await Bun.file(join(root, ".output/public/about/index.html")).text()).toContain("<h1>about</h1>")
  expect((await readPrerenderIndex(join(root, ".hamur/cache/prerender")))?.pages["/"]?.links).toEqual(["/about"])
})

test("the paths prerenderRoutes named while a reused page rendered are written again", async () => {
  reset()
  const { root } = await app({
    ...files,
    "app/pages/about.ts": files["app/pages/about.ts"]
      .replace("{ read }", "{ prerenderRoutes, read }")
      .replace("return { at", 'prerenderRoutes("/_hamur/x/a.jpg"); return { at'),
    "/_hamur/x/a.jpg": `export default () => new Response("picture", { headers: { "content-type": "image/jpeg" } });`,
  })
  await generate(root)
  const second = await generate(root)
  expect(second.loads).toEqual([])
  expect(await Bun.file(join(root, ".output/public/_hamur/x/a.jpg")).text()).toBe("picture")
  const page = (await readPrerenderIndex(join(root, ".hamur/cache/prerender")))?.pages["/about"]
  expect([page?.handed, page?.links]).toEqual([["/_hamur/x/a.jpg"], []])
})

test("a changed server bundle re-renders every page", async () => {
  reset()
  const created = await app()
  await generate(created.root)
  const before = (await readPrerenderIndex(join(created.root, ".hamur/cache/prerender")))?.bundle
  await created.write("app/pages/blog/[slug].ts", files["app/pages/blog/[slug].ts"].replaceAll("h1>", "h2>"))
  const second = await generate(created.root)
  expect(second.loads).toEqual(["a", "about", "b", "c"])
  expect(second.count).toBe("Prerender: 5 rendered, 0 reused")
  const after = (await readPrerenderIndex(join(created.root, ".hamur/cache/prerender")))?.bundle
  expect(after).toBeString()
  expect(after).not.toBe(before)
})

test("prerender.cacheKey gets the params of the path, without the readParams of the record", async () => {
  reset()
  const { root } = await app(
    {
      "app/pages/index.ts": files["app/pages/index.ts"].replace(/<a.*<\/a>/, ""),
      "app/pages/item/[id].ts": `export default (params) => "<h1>item " + params.id + "</h1>";`,
    },
    config(
      '{ cache: true, routes: ["/item/7"], cacheKey: ({ path, params }) => path + " " + JSON.stringify(params) }',
      ', hooks: { "pages:extend": (routes) => { for (const route of routes) route.readParams = { locale: "fr" }; } }',
    ),
  )
  await generate(root)
  const index = await readPrerenderIndex(join(root, ".hamur/cache/prerender"))
  expect(index?.pages["/item/7"]?.cacheKey).toBe('/item/7 {"id":"7"}')
})

test("a prerender.cacheKey that returns a number fails the build", async () => {
  reset()
  const { root } = await app(files, config("{ cache: true, cacheKey: () => 1 }"))
  await expect(generate(root)).rejects.toThrow(
    diagnostic("HAMUR_E1416", "prerender.cacheKey must return a string or undefined (got 1)"),
  )
})

test("a path whose cacheKey is undefined is rendered every time", async () => {
  reset()
  const { root } = await app(
    files,
    config(`{ cache: true, cacheKey: ({ path }) => (path === "/about" ? undefined : "v1") }`),
  )
  await generate(root)
  const second = await generate(root)
  expect(second.loads).toEqual(["about"])
  expect(second.count).toBe("Prerender: 1 rendered, 4 reused")
  expect((await readPrerenderIndex(join(root, ".hamur/cache/prerender")))?.pages["/about"]).toBeUndefined()
})

test("while a prerender:page hook is registered nothing is reused and the store is left as it was", async () => {
  reset()
  const { root } = await app()
  await generate(root)
  const stored = await Bun.file(storeIndex(root)).text()
  const hooked = await generate(root, { hook: true })
  expect(hooked.lines).toContain("prerender.cache: off while prerender:page is used")
  expect(hooked.loads).toEqual(["a", "about", "b", "c"])
  expect(hooked.count).toBe("Prerender: 5 rendered, 0 reused")
  expect(await Bun.file(storeIndex(root)).text()).toBe(stored)
  expect((await generate(root)).loads).toEqual([])
})

test("the log names the module that registered prerender:page", async () => {
  reset()
  const { root } = await app(
    files,
    `import { defineModule } from "hamur/kit";\n${config(
      undefined,
      `, use: [defineModule({ meta: { name: "page-hook" }, setup(_options, hamur) { hamur.hooks.hook("prerender:page", () => {}); } })()]`,
    )}`,
  )
  const { lines } = await generate(root)
  expect(lines).toContain("prerender.cache: off while prerender:page is used (by page-hook)")
})

test("--force renders every page and rewrites the store", async () => {
  reset()
  const { root } = await app()
  await generate(root)
  spied.__cacheKeys.a = "2"
  const forced = await generate(root, { force: true })
  expect(forced.loads).toEqual(["a", "about", "b", "c"])
  expect(forced.count).toBe("Prerender: 5 rendered, 0 reused")
  expect((await readPrerenderIndex(join(root, ".hamur/cache/prerender")))?.pages["/blog/a"]?.cacheKey).toBe("2")
  expect((await generate(root)).loads).toEqual([])
})

test("a corrupt index renders every page and is replaced", async () => {
  reset()
  const { root } = await app()
  await generate(root)
  await writeFile(storeIndex(root), "{ not json")
  const second = await generate(root)
  expect(second.loads).toEqual(["a", "about", "b", "c"])
  expect(second.count).toBe("Prerender: 5 rendered, 0 reused")
  expect(Object.keys((await readPrerenderIndex(join(root, ".hamur/cache/prerender")))?.pages ?? {}).toSorted()).toEqual(
    ["/", "/about", "/blog/a", "/blog/b", "/blog/c"],
  )
})

test("a path no longer written is pruned from the store", async () => {
  reset()
  const { root } = await app()
  await generate(root)
  reset(["a", "b"])
  await generate(root)
  const index = await readPrerenderIndex(join(root, ".hamur/cache/prerender"))
  expect(index?.pages["/blog/c"]).toBeUndefined()
  expect(await Bun.file(join(root, ".hamur/cache/prerender/files/blog/c/index.html")).exists()).toBe(false)
  expect(await Bun.file(join(root, ".hamur/cache/prerender/files/blog/a/index.html")).exists()).toBe(true)
})

test("without prerender.cache no store is written", async () => {
  reset()
  const { root } = await app(files, config(`{ cacheKey: () => "v1" }`))
  const { count } = await generate(root)
  expect(count).toBeUndefined()
  expect(await Bun.file(storeIndex(root)).exists()).toBe(false)
})

test("an entry's cacheKey must be a string, and an entry with params has no other key", async () => {
  const failure = async (entries: string) => {
    const { root } = await app({
      ...files,
      "server/posts.ts": `import { defineHandler } from "hamur/server";
export const listPosts = defineHandler({ method: "GET", handler: () => ${entries} });`,
    })
    try {
      await build(await createContext({ rootDir: root }))
      return ""
    } catch (error) {
      return (error as Error).message
    }
  }
  expect(await failure(`[{ params: { slug: "a" }, cacheKey: 1 }]`)).toBe(
    diagnostic("HAMUR_E1400", `entries of app/pages/blog/[slug].ts returned cacheKey: 1; a cacheKey is a string`),
  )
  expect(await failure(`[{ params: { slug: "a" }, extra: "x" }]`)).toBe(
    diagnostic(
      "HAMUR_E1399",
      `entries of app/pages/blog/[slug].ts returned "extra" next to params; an entry is { params, cacheKey }`,
    ),
  )
})

test("readPrerenderIndex answers undefined for a missing, corrupt or misshapen index", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-prerender-cache-"))
  dirs.push(dir)
  expect(await readPrerenderIndex(dir)).toBeUndefined()
  await mkdir(dir, { recursive: true })
  for (const text of [
    "{",
    "null",
    "[]",
    `{"bundle":1,"crawl":true,"pages":{}}`,
    `{"bundle":"x","crawl":true,"pages":{"/":{"cacheKey":1,"status":200,"files":[],"links":[]}}}`,
    `{"bundle":"x","crawl":true,"pages":{"/":{"cacheKey":"k","status":200,"files":[],"links":[],"handed":[1]}}}`,
  ]) {
    await writeFile(join(dir, "index.json"), text)
    expect(await readPrerenderIndex(dir)).toBeUndefined()
  }
  await writeFile(
    join(dir, "index.json"),
    `{"bundle":"x","crawl":true,"pages":{"/":{"cacheKey":"k","status":200,"files":["index.html"],"links":["/a"]}}}`,
  )
  expect(await readPrerenderIndex(dir)).toEqual({
    bundle: "x",
    crawl: true,
    pages: { "/": { cacheKey: "k", status: 200, files: ["index.html"], links: ["/a"] } },
  })
})

test("a page's query files are keyed by their own entries' cacheKey: a changed key, an added or a removed query renders the page again", async () => {
  const keyed = globalThis as unknown as { __queryEntries: Array<{ lang?: string; cacheKey: string }> }
  keyed.__queryEntries = [{ cacheKey: "1" }, { lang: "de", cacheKey: "1" }]
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/blog/[slug].ts": `import { param, read, searchParam } from "hamur/app";
import { getPost, listPosts } from "#server";
export const entries = listPosts;
export const reads = { post: read(getPost, { slug: param("slug"), lang: searchParam("lang") }) };
export default (params) => "<h1>post " + params.slug + "</h1>";`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts";\n`,
      "server/posts.ts": `import { defineHandler } from "hamur/server";
export const getPost = defineHandler({ method: "GET", handler: ({ slug, lang }) => ({ slug, lang: lang ?? null }) });
export const listPosts = defineHandler({ method: "GET", handler: () => globalThis.__queryEntries.map(({ lang, cacheKey }) => ({ params: lang ? { slug: "a", lang } : { slug: "a" }, cacheKey })) });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/"], cache: true, cacheKey: () => "v1" } }));`,
  )
  const file = (lang: string) => Bun.file(join(root, `.output/public/blog/a/_search/lang~3D${lang}/_payload.json`))
  expect((await generate(root)).count).toBe("Prerender: 2 rendered, 0 reused")
  expect(await file("de").exists()).toBe(true)
  expect((await generate(root)).count).toBe("Prerender: 0 rendered, 2 reused")
  expect(await file("de").exists()).toBe(true)
  keyed.__queryEntries = [{ cacheKey: "1" }, { lang: "de", cacheKey: "2" }]
  expect((await generate(root)).count).toBe("Prerender: 1 rendered, 1 reused")
  keyed.__queryEntries = [...keyed.__queryEntries, { lang: "fr", cacheKey: "1" }]
  expect((await generate(root)).count).toBe("Prerender: 1 rendered, 1 reused")
  expect(await file("fr").exists()).toBe(true)
  keyed.__queryEntries = keyed.__queryEntries.slice(0, 2)
  expect((await generate(root)).count).toBe("Prerender: 1 rendered, 1 reused")
  expect(await file("fr").exists()).toBe(false)
  expect(await file("de").exists()).toBe(true)
})

test("a cached redirect can still point at a missing fragment when crawling is off", async () => {
  const { root } = await app(
    { "app/pages/index.ts": files["app/pages/index.ts"], "app/pages/about.ts": files["app/pages/about.ts"] },
    config(
      '{ crawl: false, routes: ["/old", "/about"], cache: true, cacheKey: ({ path }) => path === "/old" ? "v1" : undefined }',
      ', routeRules: { "/old": { redirect: "/about#missing" } }',
    ),
  )
  await generate(root)
  const { lines } = await generate(root)
  expect(lines.join("\n")).toContain('/old links to /about#missing, but /about has no element with id "missing"')
})
