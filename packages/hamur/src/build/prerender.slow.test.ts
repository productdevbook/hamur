import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture, createApp, publicDotfiles, type FakeApp } from "../../../../tests/utils/app.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { addBuildLogSink } from "../log/index.ts"
import { scrollRestoreScript, scrollRestoreText } from "../runtime/scroll-restore.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import {
  isDynamicPage,
  linkFragment,
  linkPath,
  pageIds,
  pageLinks,
  pageUrl,
  refreshesTo,
  shellDocument,
  withoutPagePreloads,
} from "./prerender.ts"
import { inlineScripts } from "../runtime/csp.ts"
import { cspHash } from "../shared/csp.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { cliEnv } from "../../../../tests/utils/cli-env.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function app(files: Record<string, string>, config: string) {
  const created = await createApp(files, config)
  apps.push(created)
  return created
}

test("pageLinks scans href attributes in every quoting style and decodes entities", () => {
  const html = `<a href="/a?x=1&amp;y=2">a</a><A class="x" HREF='/b'>b</A><a href=/c>c</a><a name="n">none</a><link href="/style.css"><area href="/d">`
  expect(pageLinks(html)).toEqual(["/a?x=1&y=2", "/b", "/c"])
})

test("linkPath keeps same-origin app paths below baseURL without query or hash", () => {
  expect(linkPath("/blog/a?x=1#h", "http://localhost/", "/")).toBe("/blog/a")
  expect(linkPath("second", "http://localhost/blog/first", "/")).toBe("/blog/second")
  expect(linkPath("https://example.com/a", "http://localhost/", "/")).toBeUndefined()
  expect(linkPath("/_hamur/client-entry.js", "http://localhost/", "/")).toBeUndefined()
  expect(linkPath("/_hamur/x/a.jpg", "http://localhost/", "/", false)).toBe("/_hamur/x/a.jpg")
  expect(linkPath("/app/docs", "http://localhost/app/", "/app/")).toBe("/docs")
  expect(linkPath("/other", "http://localhost/app/", "/app/")).toBeUndefined()
  expect(linkPath("mailto:a@b.c", "http://localhost/", "/")).toBeUndefined()
})

test("linkPath takes a link on the public origin as same-origin, and only that origin", () => {
  expect(linkPath("https://example.com/a?x=1", "http://localhost/", "/", "/_hamur/", "https://example.com")).toBe("/a")
  expect(linkPath("http://example.com/a", "http://localhost/", "/", "/_hamur/", "https://example.com")).toBeUndefined()
  expect(linkPath("https://other.test/a", "http://localhost/", "/", "/_hamur/", "https://example.com")).toBeUndefined()
  expect(linkPath("/a", "http://localhost/", "/", "/_hamur/", "https://example.com")).toBe("/a")
})

test("shellDocument empties the root and keeps only the config in the payload", () => {
  const payload = `<script type="application/json" id="__hamur_payload">${stringify({ route: "index", data: { index: { a: 1 } }, state: { s: 1 }, config: { public: { p: 1 } }, serverRendered: true, buildId: "b1" }, "payload")}</script>`
  const html = `<!DOCTYPE html><html><head><title>T</title></head><body><div id="root"><h1>Home</h1></div>${payload}<script type="module" src="/e.js"></script></body></html>`
  const shell = shellDocument(html, "root")!
  expect(shell).toStartWith(
    '<!DOCTYPE html><html><head><title>T</title></head><body><div id="root"></div><script type="application/json" id="__hamur_payload">',
  )
  expect(shell).toEndWith('</script><script type="module" src="/e.js"></script></body></html>')
  expect(shell).toContain('"serverRendered":false')
  expect(shell).toContain('"buildId":"b1"')
  expect(shell).not.toContain("Home")
  expect(shellDocument("<html></html>", "root")).toBeUndefined()
})

test("shellDocument cuts the scroll script of an app with an appId", () => {
  const payload = `<script type="application/json" id="__docs_payload">${stringify({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: true }, "payload")}</script>`
  const html = `<body><div id="__docs"><h1>Home</h1></div>${scrollRestoreScript(scrollRestoreText("__docs", "docs"))}${payload}</body>`
  expect(shellDocument(html, "__docs", undefined, undefined, "docs")).toStartWith(
    '<body><div id="__docs"></div><script type="application/json" id="__docs_payload">',
  )
})

test("shellDocument finds a root with its own tag and attributes and keeps them", () => {
  const payload = `<script type="application/json" id="__hamur_payload">${stringify({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: true }, "payload")}</script>`
  const html = `<!DOCTYPE html><html><head></head><body><main id="root" class="app"><h1>Home</h1></main>${payload}</body></html>`
  const shell = shellDocument(html, "root", { tag: "main", attrs: { class: "app" } })!
  expect(shell).toStartWith(
    '<!DOCTYPE html><html><head></head><body><main id="root" class="app"></main><script type="application/json" id="__hamur_payload">',
  )
  expect(shell).not.toContain("Home")
  expect(shellDocument(html, "root")).toBeUndefined()
})

test("shellDocument writes the loader inside the root or after it, and replaces one a shell page already has", () => {
  const payload = `<script type="application/json" id="__hamur_payload">${stringify({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: true }, "payload")}</script>`
  const loader = '<div id="__hamur_loader"><p>wait</p></div>'
  const html = `<body><div id="root"><h1>Home</h1></div>${payload}</body>`
  expect(shellDocument(html, "root", undefined, { html: loader, location: "within" })).toStartWith(
    `<body><div id="root">${loader}</div><script type="application/json"`,
  )
  expect(shellDocument(html, "root", undefined, { html: loader, location: "body" })).toStartWith(
    `<body><div id="root"></div>${loader}<script type="application/json"`,
  )
  const again = shellDocument(`<body><div id="root"></div>${loader}${payload}</body>`, "root", undefined, {
    html: loader,
    location: "body",
  })!
  expect(again.split("__hamur_loader")).toHaveLength(2)
  expect(again).toContain('"serverRendered":false')
})

/** A page with one read, `page`, whose value names it. */
const readingPage = (name: string) =>
  `import { read } from "hamur/app";\nconst loadPage = () => ({ at: "${name}" });\nexport const reads = { page: read(loadPage) };\nexport default () => "<h1>${name}</h1>";`

const pages = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": readingPage("about"),
  "app/pages/broken.ts": `export default () => { throw new Error("broken"); };`,
}

test("on a server preset only rules, prerender.routes and hook additions are prerendered, and the server stays", async () => {
  const { root } = await app(
    {
      ...pages,
      "/feed.xml": `export default (event) => { event.response.headers.set("content-type", "application/xml"); return "<feed/>"; };`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/about": { prerender: true } }, prerender: { routes: ["/"] }, hooks: { "prerender:routes": (routes) => { routes.add("/feed.xml"); } } }));`,
  )
  const hamur = await createContext({ rootDir: root })
  await build(hamur)
  const out = (path: string) => Bun.file(join(root, ".output", path))
  expect(await out("public/about/index.html").text()).toContain("<h1>about</h1>")
  expect(parse(await out("public/about/_payload.json").text())).toMatchObject({
    route: "about",
    reads: { about: { page: { at: "about" } } },
  })
  expect(await out("public/index.html").exists()).toBe(true)
  expect(await out("public/feed.xml").text()).toBe("<feed/>")
  expect(await out("public/200.html").exists()).toBe(false)
  expect(await out("server/index.mjs").exists()).toBe(true)
  expect((await out("hamur.json").json()).prerendered).toEqual(["/", "/about", "/feed.xml"])
})

const IGNORE_HINT =
  "Leave such paths out with prerender.ignore, or set prerender.failOnError: false to report them as warnings."

test("a non-2xx answer fails the build naming route and status, or warns with failOnError: false", async () => {
  const failing = await app(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/broken", "/missing", "/about"] } }));`,
  )
  const quiet = console.error
  console.error = () => {}
  try {
    await expect(build(await createContext({ rootDir: failing.root }))).rejects.toThrow(
      "Prerender failed for 2 routes:\n  /broken: 500\n  /missing: 404",
    )
    const lenient = await app(
      pages,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/missing", "/about"], failOnError: false } }));`,
    )
    const warnings: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void warnings.push(line)
    try {
      await build(await createContext({ rootDir: lenient.root }))
    } finally {
      console.warn = warn
    }
    expect(warnings).toContain(
      "[hamur] " + diagnostic("HAMUR_W1213", `Prerender failed for 1 route:\n  /missing: 404\n${IGNORE_HINT}`),
    )
    expect(await Bun.file(join(lenient.root, ".output/public/about/index.html")).exists()).toBe(true)
  } finally {
    console.error = quiet
  }
})

test("a server preset writes no payload file for an isr page or a page the browser loads", async () => {
  const { root } = await app(
    {
      ...pages,
      "app/pages/fresh.ts": readingPage("fresh"),
      "app/pages/spa.ts": readingPage("spa"),
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/fresh": { prerender: true, isr: 60 }, "/spa": { prerender: true, ssr: false } } }));`,
  )
  await build(await createContext({ rootDir: root }))
  for (const name of ["fresh", "spa"])
    expect([name, await Bun.file(join(root, `.output/public/${name}/_payload.json`)).exists()]).toEqual([name, false])
})

test("a /** rule with prerender: true does not ask for the files the build writes itself", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/**": { prerender: true }, "/": { prerender: true } } }));`,
  )
  await build(await createContext({ rootDir: root }))
  expect((await Bun.file(join(root, ".output/hamur.json")).json()).prerendered).toEqual(["/"])
  expect(await Bun.file(join(root, ".output/public/_version.json")).json()).toHaveProperty("buildId")
})

const listPage = (name: string) => ({ [`app/pages/${name}.ts`]: readingPage(name) })

test("_payloads.json lists the pages from the crawl, entries, prerender.routes and prerender:routes that no prerender rule covers", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => '<a href="/crawled">c</a>';`,
      ...["crawled", "hooked", "ruled", "fresh", "guarded", "spa"].reduce(
        (all, name) => ({ ...all, ...listPage(name) }),
        {},
      ),
      "app/pages/blog/[slug].ts": `${readingPage("post")}\nexport const entries = [{ slug: "çalı" }];`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/"], crawl: true },
      routeRules: { "/ruled": { prerender: true }, "/fresh": { isr: 60 }, "/guarded": { basicAuth: { username: "a", password: "pw" } },
        "/spa": { ssr: false } },
      hooks: { "prerender:routes": (routes) => { for (const path of ["/hooked", "/fresh", "/guarded", "/spa"]) routes.add(path); } } }));`,
  )
  await build(await createContext({ rootDir: root }))
  const list = await outFile(root, "public/_payloads.json").json()
  expect(list).toEqual({
    buildId: expect.stringMatching(/^[0-9a-f]{16}$/),
    paths: ["/blog/çalı", "/crawled", "/hooked"],
    empty: ["/"],
  })
  expect(list.buildId).toBe(
    (parse(await outFile(root, "public/hooked/_payload.json").text()) as { buildId: string }).buildId,
  )
  expect(await outFile(root, "public/ruled/_payload.json").exists()).toBe(true)
})

test("an empty prerender writes paths: []; hamur dev and ssr: false write no payload list; the static preset writes paths: [] and its empty keys", async () => {
  const empty = await app(
    listPage("about"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const context = await createContext({ rootDir: empty.root })
  await build(context)
  expect(await outFile(empty.root, "public/_payloads.json").json()).toEqual({ buildId: expect.any(String), paths: [] })
  expect(await context.vfs.source("#hamur/client-paths", "client")).toContain('"payloads":true')
  const dev = await createContext({ rootDir: empty.root, dev: true, overrides: { preset: "bun" } })
  expect(await dev.vfs.source("#hamur/client-paths", "client")).not.toContain("payloads")
  const spa = await app(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ...listPage("about") },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", ssr: false, prerender: { routes: ["/", "/about"] } }));`,
  )
  const spaBuild = await createContext({ rootDir: spa.root })
  expect(await spaBuild.vfs.source("#hamur/client-paths", "client")).not.toContain("payloads")
  await build(spaBuild)
  expect(await outFile(spa.root, "public/_payloads.json").exists()).toBe(false)
  const site = await app(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ...listPage("about") },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  const staticBuild = await createContext({ rootDir: site.root })
  expect(await staticBuild.vfs.source("#hamur/client-paths", "client")).toContain('"payloads":true')
  await build(staticBuild)
  expect(await outFile(site.root, "public/about/_payload.json").exists()).toBe(true)
  expect(await outFile(site.root, "public/_payload.json").exists()).toBe(true)
  const list = await outFile(site.root, "public/_payloads.json").json()
  expect(list.paths).toEqual([])
  expect(list.empty).toContain("/")
  expect(list.empty).not.toContain("/about")
  expect(list.buildId).toBe(
    (parse(await outFile(site.root, "public/_payload.json").text()) as { buildId: string }).buildId,
  )
})

const plainPages = (...names: string[]) =>
  Object.fromEntries(names.map((name) => [`app/pages/${name}.ts`, `export default () => "<h1>${name}</h1>";`]))

test("a page whose payload file holds nothing is listed in empty, never in paths; the reads of a page or of a slot page it shows keep it in paths", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      ...plainPages("about", "docs/intro", "fresh", "guarded", "slotted", "panel", "panel/a", "panel/@side/index"),
      ...listPage("reading"),
      "app/pages/slotted/@side/index.ts": readingPage("side"),
      "app/pages/panel/@side/a.ts": readingPage("side"),
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun",
      prerender: { routes: ["/", "/about", "/docs/intro", "/reading", "/slotted", "/panel", "/panel/a", "/fresh", "/guarded"] },
      routeRules: { "/docs/**": { prerender: true }, "/fresh": { isr: 60 }, "/guarded": { basicAuth: { username: "a", password: "pw" } } } }));`,
  )
  await quietBuild(root)
  const list = await outFile(root, "public/_payloads.json").json()
  expect(list.empty).toEqual(["/", "/about", "/docs/intro", "/panel"])
  expect(list.paths).toEqual(["/panel/a", "/reading", "/slotted"])
  expect(await outFile(root, "public/about/_payload.json").exists()).toBe(true)
  expect(await outFile(root, "public/docs/intro/_payload.json").exists()).toBe(true)
})

test("a page with a load file, one with a head alone too, or with a slot page that has one is never listed in empty", async () => {
  const { root } = await app(
    {
      ...plainPages("about", "loaded", "slotted"),
      "app/pages/loaded.load.ts": `export const load = () => ({ at: "loaded" });`,
      "app/pages/headonly.ts": `export default () => "<h1>head only</h1>";`,
      "app/pages/headonly.load.ts": `export const head = () => ({ title: "Head only" });`,
      "app/pages/slotted/a.ts": `export default () => "<p>main a</p>";`,
      "app/pages/slotted/@side/index.ts": `export default () => "<p>side</p>";`,
      "app/pages/slotted/@side/a.ts": `export default () => "<p>side a</p>";`,
      "app/pages/slotted/@side/a.load.ts": `export const load = () => ({ side: "a" });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun",
      prerender: { routes: ["/about", "/loaded", "/headonly", "/slotted"] } }));`,
  )
  await quietBuild(root)
  const list = await outFile(root, "public/_payloads.json").json()
  expect(list.empty).toEqual(["/about"])
  expect(list.paths).toEqual(["/headonly", "/loaded", "/slotted"])
})

test("the reads or the loader of a layout, a useAsyncData entry or a useState value keep every page out of empty", async () => {
  const pages = {
    "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
    "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
  }
  const config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/", "/about"] } }));`
  const extras: Array<Record<string, string>> = [
    {
      "app/layouts/default.ts": `import { read } from "hamur/app";\nconst loadNav = () => ({});\nexport const reads = { nav: read(loadNav) };\nexport default ({ children }) => children;`,
    },
    {
      "app/layouts/default.ts": `export default ({ children }) => children;`,
      "app/layouts/default.load.ts": `export const load = () => ({});`,
    },
    { "app/plugins/data.server.ts": `export default (app) => { app.asyncData.fetch("k", () => ({ n: 1 })); };` },
    { "app/plugins/state.server.ts": `export default (app) => { app.state.set("s", "from-build"); };` },
  ]
  for (const extra of extras) {
    const { root } = await app({ ...pages, ...extra }, config)
    await quietBuild(root)
    const list = await outFile(root, "public/_payloads.json").json()
    expect([Object.keys(extra)[0], list.empty, list.paths]).toEqual([Object.keys(extra)[0], undefined, ["/", "/about"]])
  }
})

test("the value of a read of 1024 bytes or more that two payload files hold is one part named by its hash; a smaller or single one stays", async () => {
  const { root } = await app(
    {
      "app/layouts/default.ts": `import { read } from "hamur/app";
const nav = () => ({ tree: "t".repeat(20000) });
export const reads = { nav: read(nav) };
export default ({ children }) => children;`,
      "app/pages/blog/[slug].ts": `import { read } from "hamur/app";
const small = () => ({ n: "x".repeat(1015) });
export const reads = { small: read(small) };
export default (params) => "<h1>" + params.slug + "</h1>";`,
      "app/pages/solo.ts": `import { read } from "hamur/app";
const single = () => ({ n: "y".repeat(4000) });
export const reads = { single: read(single) };
export default () => "<h1>solo</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/blog/a", "/blog/b", "/solo"] } }));`,
  )
  await build(await createContext({ rootDir: root }))
  const partsDir = join(root, ".output/public/_hamur/payload")
  const names = await readdir(partsDir)
  expect(names).toHaveLength(1)
  const text = await Bun.file(join(partsDir, names[0]!)).text()
  expect(names[0]).toBe(`${new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16)}.json`)
  expect(parse(text)).toEqual({ tree: "t".repeat(20000) })
  const hash = names[0]!.slice(0, -".json".length)
  const small = { n: "x".repeat(1015) }
  expect(stringify(small)).toHaveLength(1023)
  for (const [page, reads] of [
    ["blog/a", { "blog-slug": { small } }],
    ["blog/b", { "blog-slug": { small } }],
    ["solo", { solo: { single: { n: "y".repeat(4000) } } }],
  ] as const) {
    const file = await fileData(root, `${page}/_payload.json`)
    expect([page, file.parts, file.reads]).toEqual([page, { "layout:default": { nav: hash } }, reads])
  }
})

test("only the static preset's client entry reads prerendered data files", async () => {
  const { root } = await app(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  const staticBuild = await createContext({ rootDir: root, overrides: { preset: "static" } })
  expect(await staticBuild.vfs.source("#hamur/client-entry", "client")).toContain("setPrerenderedData(true);")
  const serverBuild = await createContext({ rootDir: root, overrides: { preset: "bun" } })
  expect(await serverBuild.vfs.source("#hamur/client-entry", "client")).not.toContain("setPrerenderedData")
  const staticDev = await createContext({ rootDir: root, dev: true, overrides: { preset: "static" } })
  expect(await staticDev.vfs.source("#hamur/client-entry", "client")).not.toContain("setPrerenderedData")
})

test("percent-encoded paths are written under their decoded names, from links and from seeds alike", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => '<a href="/blog/%C3%A7al%C4%B1">a</a><a href="/blog/a%20b">b</a><a href="/blog/x%2Fy">c</a>';`,
      "app/pages/blog/[slug].ts": `import { param, read } from "hamur/app";\nconst loadPost = ({ slug }) => ({ slug });\nexport const reads = { post: read(loadPost, { slug: param("slug") }) };\nexport default (params) => "<h1>" + params.slug + "</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { crawl: true, routes: ["/blog/çalı"] } }));`,
  )
  await build(await createContext({ rootDir: root }))
  const out = (path: string) => Bun.file(join(root, ".output/public", path))
  expect(await out("blog/çalı/index.html").text()).toContain("<h1>çalı</h1>")
  expect(await out("blog/a b/index.html").text()).toContain("<h1>a b</h1>")
  expect(await out("blog/çalı/_payload.json").exists()).toBe(true)
  expect(await out("blog/%C3%A7al%C4%B1/index.html").exists()).toBe(false)
  expect(await out("blog/x%2Fy/index.html").exists()).toBe(true)
})

async function cli(root: string) {
  const proc = Bun.spawn(["bun", join(import.meta.dir, "../../bin/hamur.ts"), "build", root], {
    env: cliEnv(),
    stdout: "pipe",
    stderr: "pipe",
  })
  const [code, err] = await Promise.all([proc.exited, new Response(proc.stderr).text()])
  if (code !== 0) throw new Error(err)
}

test("a rebuild removes the previous build's chunks, prerendered files and owned root files", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => '<a href="/about">about</a>';`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { crawl: true } }));`,
  )
  await cli(root)
  const out = (path: string) => Bun.file(join(root, ".output", path))
  expect(await out("public/about/index.html").exists()).toBe(true)
  await Bun.write(join(root, ".output/wrangler.json"), "{}")
  await Bun.write(join(root, ".output/keep.txt"), "mine")
  await Bun.write(join(root, ".output/public/stale-chunk.js"), "x")
  await Bun.write(join(root, ".output/server/chunks/old.mjs"), "x")
  await rm(join(root, "app/pages/about.ts"))
  await writeFile(join(root, "app/pages/index.ts"), `export default () => "<h1>home</h1>";`)
  await cli(root)
  expect(await out("public/about/index.html").exists()).toBe(false)
  expect(await out("public/stale-chunk.js").exists()).toBe(false)
  expect(await out("server/chunks/old.mjs").exists()).toBe(false)
  expect(await out("wrangler.json").exists()).toBe(false)
  expect(await out("public/index.html").exists()).toBe(true)
  expect(await out("keep.txt").text()).toBe("mine")
  expect((await out("hamur.json").json()).prerendered).toEqual(["/"])
})

test("the static preset warns once after prerender about what it drops, and writes _headers", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => '<a href="/feed.xml">feed</a>';`,
      "GET /api/hello": `export default () => ({ hello: "world" });`,
      "/feed.xml": `export default (event) => { event.response.headers.set("content-type", "application/xml"); return "<feed/>"; };`,
      "middleware auth": `export default () => {};`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", server: { openapi: true }, routeRules: { "/api/**": { proxy: "https://example.com/**" }, "/blog/**": { swr: 60 }, "/about": { headers: { "x-a": "1" } } } }));`,
  )
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void warnings.push(line)
  try {
    await build(await createContext({ rootDir: root }))
  } finally {
    console.warn = warn
  }
  expect(warnings.filter((line) => line.includes("serves files only"))).toEqual([
    "[hamur] " +
      diagnostic(
        "HAMUR_W2057",
        [
          "The static preset serves files only; these are dropped:",
          "  server route /api/hello (server/handlers/route_GET_api_hello.ts)",
          "  server middleware server/index.ts (middleware[0])",
          "  server.openapi at /_hamur/openapi.json",
          '  route rule "/api/**" proxy',
          '  route rule "/blog/**" swr',
        ].join("\n"),
      ),
  ])
  const out = (path: string) => Bun.file(join(root, ".output", path))
  expect(await out("public/feed.xml").text()).toBe("<feed/>")
  expect(await out("public/_headers").text()).toContain("/about\n  x-a: 1\n")
  expect(await out("public/_redirects").exists()).toBe(false)
})

test("a page's meta.rules headers go into _headers on the static preset", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/pages/about.ts": `export const meta = { rules: { headers: { "x-a": "1" } } };\nexport default () => "about";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  await build(await createContext({ rootDir: root }))
  expect(await Bun.file(join(root, ".output/public/_headers")).text()).toContain("/about\n  x-a: 1\n")
})

test("hamur.json lists the params-free pages and GET routes whose rule caches under cached", async () => {
  const { root } = await app(
    {
      ...pages,
      "/api/list": `export default () => ({ ok: true });`,
      "app/pages/post/[id].ts": `export default () => "<h1>post</h1>";`,
      "app/pages/shop.ts": `export default () => "<h1>shop</h1>";`,
      "app/pages/shop/[[view]].ts": `export default () => "<h1>view</h1>";`,
      "app/pages/closed.ts": `export default () => "<h1>closed</h1>";`,
      "app/pages/closed/[[view]].ts": `export const entries = [{ view: "a" }];\nexport const meta = { dynamicParams: false };\nexport default () => "<h1>view</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/shop": { swr: 60 }, "/closed": { swr: 60 }, "/about": { swr: 60 }, "/api/list": { cache: { maxAge: 10 } }, "/post/**": { swr: 60 } } }));`,
  )
  await build(await createContext({ rootDir: root }))
  expect((await Bun.file(join(root, ".output/hamur.json")).json()).cached).toEqual(["/about", "/api/list", "/shop"])
})

test("the static preset writes an isr path as a file and warns once that it needs a server preset", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => '<a href="/news">news</a>';`,
      "app/pages/news.ts": `export default () => "<h1>news</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", routeRules: { "/news": { isr: 60 } } }));`,
  )
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void warnings.push(line)
  try {
    await build(await createContext({ rootDir: root }))
  } finally {
    console.warn = warn
  }
  expect(warnings.filter((line) => line.includes("isr"))).toEqual([
    "[hamur] " + diagnostic("HAMUR_W2054", "isr needs a server preset; /news is served as a static file"),
  ])
  const out = (path: string) => Bun.file(join(root, ".output", path))
  expect(await out("public/news/index.html").text()).toContain("<h1>news</h1>")
  expect((await out("hamur.json").json()).prerendered).toContain("/news")
})

test("the static preset does not warn when it drops nothing", async () => {
  const { root } = await app(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void warnings.push(line)
  try {
    await build(await createContext({ rootDir: root }))
  } finally {
    console.warn = warn
  }
  expect(warnings).toEqual([])
})

const BIN = join(import.meta.dir, "../../bin/hamur.ts")

async function generate(root: string, env: Record<string, string> = {}) {
  const proc = Bun.spawn(["bun", BIN, "generate", root], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...env },
  })
  const [code, out, err] = await Promise.all([
    proc.exited,
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ])
  return { code, out, err }
}

async function linked(files: Record<string, string>, config: string) {
  const created = await app(files, config)
  return created
}

async function quietBuild(root: string) {
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void warnings.push(line)
  try {
    await build(await createContext({ rootDir: root }))
  } finally {
    console.warn = warn
  }
  return warnings
}

const requestLog = (root: string) => join(root, "requests.log")
const LOGGER = `import { appendFileSync } from "node:fs"; export default (event) => { appendFileSync(process.env.REQUEST_LOG, event.url.pathname + "\\n"); };`
const outFile = (root: string, path: string) => Bun.file(join(root, ".output", path))

test("generate does not request crawled links to public files or to file-like paths no route serves", async () => {
  const { root } = await linked(
    {
      "public/file.txt": "hi",
      "app/pages/index.ts": `export default () => '<a href="/file.txt">a</a><a href="/menu.pdf">b</a><a href="/favicon.ico">c</a><a href="/feed.xml">d</a><a href="/v1.2">e</a>';`,
      "app/pages/v1.2.ts": `export default () => "<h1>v</h1>";`,
      "/feed.xml": `export default () => "<feed/>";`,
      "middleware log": LOGGER,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  await Bun.write(requestLog(root), "")
  const result = await generate(root, { REQUEST_LOG: requestLog(root) })
  expect(result.code).toBe(0)
  const log = (await Bun.file(requestLog(root)).text()).split("\n")
  expect(log).not.toContain("/file.txt")
  expect(log).not.toContain("/menu.pdf")
  expect(log).not.toContain("/favicon.ico")
  expect(log).toContain("/feed.xml")
  expect(await outFile(root, "public/feed.xml").text()).toBe("<feed/>")
  expect(log).toContain("/v1.2")
})

test("prerenderRoutes queues the paths a seeded handler names, as a crawled link, with crawl off", async () => {
  const { root } = await app(
    {
      ...pages,
      "/list.xml": `import { prerenderRoutes } from "hamur/server";\nexport default (event) => { prerenderRoutes(event, "/part-1.xml", "/part-2.xml?x=1#h", "https://evil.example/part-3.xml", "/list.xml"); return "<list/>"; };`,
      "/part-1.xml": `export default () => "<one/>";`,
      "/part-2.xml": `export default () => "<two/>";`,
      "/part-3.xml": `export default () => "<three/>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/list.xml"], crawl: false } }));`,
  )
  const hamur = await createContext({ rootDir: root })
  await build(hamur)
  const out = (path: string) => Bun.file(join(root, ".output", path))
  expect(await out("public/list.xml").text()).toBe("<list/>")
  expect(await out("public/part-1.xml").text()).toBe("<one/>")
  expect(await out("public/part-2.xml").text()).toBe("<two/>")
  expect(await out("public/part-3.xml").exists()).toBe(false)
  expect((await out("hamur.json").json()).prerendered.sort()).toEqual(["/list.xml", "/part-1.xml", "/part-2.xml"])
})

test("a path prerenderRoutes hands over is written from below app.buildAssetsDir, where a crawled link is not followed and a file of the build stays", async () => {
  const bytes = (first: number) =>
    `export default () => new Response(new Uint8Array([${first}, 216, 0, 255, 128]), { headers: { "content-type": "image/jpeg" } });`
  const { root } = await app(
    {
      "public/_hamur/own.txt": "own",
      "app/pages/index.ts": `export default () => '<a href="/_hamur/x/linked.jpg">a</a>';`,
      "/list.xml": `import { prerenderRoutes } from "hamur/server";\nexport default (event) => { prerenderRoutes(event, "/_hamur/x/a.jpg", "/_hamur/own.txt"); return "<list/>"; };`,
      "/_hamur/x/a.jpg": bytes(1),
      "/_hamur/x/linked.jpg": bytes(2),
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/", "/list.xml"], crawl: true } }));`,
  )
  await build(await createContext({ rootDir: root }))
  expect([...(await outFile(root, "public/_hamur/x/a.jpg").bytes())]).toEqual([1, 216, 0, 255, 128])
  expect(await outFile(root, "public/_hamur/x/linked.jpg").exists()).toBe(false)
  expect(await outFile(root, "public/_hamur/own.txt").text()).toBe("own")
})

test("a warm route cache does not keep a handler under swr from handing over its paths", async () => {
  const cache = await mkdtemp(join(tmpdir(), "hamur-route-cache-"))
  const config = () =>
    `import { fs } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/list.xml": { swr: 600 } }, storage: { cache: fs({ base: ${JSON.stringify(cache)} }) } }));`
  try {
    const { root } = await app(
      {
        ...pages,
        "/list.xml": `import { prerenderRoutes } from "hamur/server";\nexport default (event) => { prerenderRoutes(event, "/part-1.xml"); return "<list/>"; };`,
        "/part-1.xml": `export default () => "<one/>";`,
      },
      config(),
    )
    await build(await createContext({ rootDir: root }))
    const server = (await import(join(root, ".output/server/index.mjs"))).default as {
      fetch(request: Request): Promise<Response>
    }
    expect(await (await server.fetch(new Request("http://localhost/list.xml"))).text()).toBe("<list/>")
    expect(await readdir(cache, { recursive: true })).not.toHaveLength(0)
    await build(
      await createContext({ rootDir: root, overrides: { prerender: { routes: ["/list.xml"], crawl: false } } }),
    )
    expect(await Bun.file(join(root, ".output/public/part-1.xml")).text()).toBe("<one/>")
  } finally {
    await rm(cache, { recursive: true, force: true })
  }
})

test("a seed naming a public file is still requested", async () => {
  const { root } = await linked(
    {
      "public/file.txt": "hi",
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "middleware log": LOGGER,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { routes: ["/file.txt"], failOnError: false } }));`,
  )
  await Bun.write(requestLog(root), "")
  process.env.REQUEST_LOG = requestLog(root)
  try {
    await quietBuild(root)
  } finally {
    delete process.env.REQUEST_LOG
  }
  expect((await Bun.file(requestLog(root)).text()).split("\n")).toContain("/file.txt")
})

const redirectPages = {
  "app/pages/index.ts": `export default () => '<a href="/old">old</a>';`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
}

test("a redirect answer is written as a redirect page and its target is prerendered", async () => {
  const { root } = await linked(
    redirectPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/old": { redirect: "/about" } } }));`,
  )
  const result = await generate(root)
  expect(result.code).toBe(0)
  const page = await outFile(root, "public/old/index.html").text()
  expect(page).toContain('http-equiv="refresh"')
  expect(page).toContain("url=/about")
  expect(await outFile(root, "public/about/index.html").text()).toContain("<h1>about</h1>")
  expect((await outFile(root, "hamur.json").json()).prerendered).toContain("/old")
})

test("a redirect page never replaces the real page of the same file, in either order", async () => {
  for (const routes of [
    ["/about/", "/about"],
    ["/about", "/about/"],
  ]) {
    const { root } = await linked(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", app: { trailingSlash: "redirect" }, prerender: { routes: ${JSON.stringify(routes)}, concurrency: 1 } }));`,
    )
    await quietBuild(root)
    expect(await outFile(root, "public/about/index.html").text()).toContain("<h1>about</h1>")
  }
})

test("a redirect target is escaped in the redirect page", async () => {
  const { root } = await linked(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/go": { redirect: '/a"><script>x' } }, prerender: { routes: ["/go"], failOnError: false } }));`,
  )
  await quietBuild(root)
  const page = await outFile(root, "public/go/index.html").text()
  expect(page).not.toContain("<script>")
  expect(page).toContain("/a&quot;&gt;&lt;script&gt;x")
})

test("prerender: false beats links and every seed", async () => {
  const withSkip = {
    "app/pages/about.ts": pages["app/pages/about.ts"],
    "app/pages/index.ts": `export default () => '<a href="/skipme">s</a>';`,
    "app/pages/skipme.ts": `export default () => "<h1>skip</h1>";`,
  }
  for (const extra of ["", ', prerender: { routes: ["/skipme"] }']) {
    const { root } = await linked(
      withSkip,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", routeRules: { "/skipme": { prerender: false } }${extra} }));`,
    )
    await quietBuild(root)
    expect(await outFile(root, "public/skipme/index.html").exists()).toBe(false)
    expect(await outFile(root, "public/about/index.html").exists()).toBe(true)
  }
})

test("prerender.ignore matches strings with their subpaths, regular expressions and functions", async () => {
  const { root } = await linked(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/[...rest].ts": `export default () => "<h1>page</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/admin", "/admin/a", "/administrator", "/y.secret", "/x", "/ok"], ignore: ["/admin", /\\.secret$/, (path) => path === "/x"] } }));`,
  )
  await quietBuild(root)
  expect((await outFile(root, "hamur.json").json()).prerendered).toEqual(["/administrator", "/ok"])
})

const crawlPages = {
  "app/pages/index.ts": `export default () => '<a href="/blog/x">x</a>';`,
  "app/pages/blog/[slug].ts": `export default (params) => "<h1>" + params.slug + "</h1>";`,
}

test("prerender.crawl: false turns crawling off for generate, and unset crawls", async () => {
  const off = await linked(
    crawlPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", prerender: { crawl: false } }));`,
  )
  expect((await generate(off.root)).code).toBe(0)
  expect(await outFile(off.root, "public/blog/x/index.html").exists()).toBe(false)
  const unset = await linked(
    crawlPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  expect((await generate(unset.root)).code).toBe(0)
  expect(await outFile(unset.root, "public/blog/x/index.html").exists()).toBe(true)
})

test("with app.origin the crawl follows an absolute link on that origin", async () => {
  const pages = {
    "app/pages/index.ts": "export default () => '<a href=\"https://example.com/blog/x\">x</a>';",
    "app/pages/blog/[slug].ts": `export default (params) => "<h1>" + params.slug + "</h1>";`,
  }
  const pinned = await linked(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { origin: "https://example.com" } }));`,
  )
  expect((await generate(pinned.root)).code).toBe(0)
  expect(await outFile(pinned.root, "public/blog/x/index.html").exists()).toBe(true)
})

test("a route that cannot be written is reported by name, and failOnError: false only warns", async () => {
  const files = {
    "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
    "/api/hello": `export default () => ({ a: 1 });`,
    "/api/hello/sub": `export default () => ({ b: 2 });`,
  }
  const seeds = `routes: ["/api/hello", "/api/hello/sub"], concurrency: 1`
  const strict = await linked(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { ${seeds} } }));`,
  )
  await expect(build(await createContext({ rootDir: strict.root }))).rejects.toThrow(
    "Prerender failed for 1 route:\n  /api/hello/sub: " +
      diagnostic("HAMUR_E1413", "cannot write api/hello/sub because api/hello is a file"),
  )
  const lenient = await linked(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { ${seeds}, failOnError: false } }));`,
  )
  const warnings = await quietBuild(lenient.root)
  expect(warnings).toContain(
    "[hamur] " +
      diagnostic(
        "HAMUR_W1213",
        "Prerender failed for 1 route:\n  /api/hello/sub: " +
          diagnostic("HAMUR_E1413", "cannot write api/hello/sub because api/hello is a file"),
      ),
  )
})

test("a route written after one below it is reported by name", async () => {
  const files = {
    "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
    "/api/hello": `export default () => ({ a: 1 });`,
    "/api/hello/sub": `export default () => ({ b: 2 });`,
  }
  const seeds = `routes: ["/api/hello/sub", "/api/hello"], concurrency: 1`
  const strict = await linked(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { ${seeds} } }));`,
  )
  await expect(build(await createContext({ rootDir: strict.root }))).rejects.toThrow(
    "Prerender failed for 1 route:\n  /api/hello: " +
      diagnostic("HAMUR_E1414", "cannot write api/hello because api/hello/sub is written below it"),
  )
})

const mine = {
  "public/_redirects": "/legacy /about 301\n",
  "public/_headers": "/*\n  X-Mine: yes\n",
  "public/404.html": "<h1>mine404</h1>",
  "public/index.html": "<h1>mine</h1>",
  "app/pages/index.ts": `export default () => "<h1>generated</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
}
const mineConfig = (preset: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", routeRules: { "/old": { redirect: "/about" }, "/about": { headers: { "x-a": "1" } } } }));`

test("the static preset keeps the user's rule files and pages and merges Hamur's after them", async () => {
  const { root } = await linked(mine, mineConfig("static"))
  const files = ["_redirects", "_headers", "404.html", "index.html"]
  expect((await generate(root)).code).toBe(0)
  const snapshot = () => Promise.all(files.map((file) => outFile(root, `public/${file}`).text()))
  const first = await snapshot()
  expect(first[0]).toBe("/legacy /about 301\n# Generated by Hamur\n/old /about 307\n")
  expect(first[1]).toStartWith("/*\n  X-Mine: yes\n# Generated by Hamur\n")
  expect(first[1]).toContain("/about\n  x-a: 1\n")
  expect(first[2]).toBe("<h1>mine404</h1>")
  expect(first[3]).toBe("<h1>mine</h1>")
  expect((await outFile(root, "hamur.json").json()).prerendered).not.toContain("/")
  expect((await generate(root)).code).toBe(0)
  expect(await snapshot()).toEqual(first)
})

test("cloudflare and netlify builds merge the user's rule files the same way", async () => {
  for (const [preset, dir] of [
    ["cloudflare", ".output/public"],
    ["netlify", "dist"],
  ] as const) {
    const { root } = await linked(mine, mineConfig(preset))
    await quietBuild(root)
    expect(await Bun.file(join(root, dir, "_redirects")).text()).toBe(
      "/legacy /about 301\n# Generated by Hamur\n/old /about 307\n",
    )
    expect(await Bun.file(join(root, dir, "_headers")).text()).toStartWith("/*\n  X-Mine: yes\n# Generated by Hamur\n")
    expect(await Bun.file(join(root, dir, "404.html")).text()).toBe("<h1>mine404</h1>")
  }
})

const crawled = {
  "app/pages/index.ts": `export default () => '<a href="/products/2">two</a>';`,
  "app/pages/products/[id].ts": `import { createError, param, read } from "hamur/app";
const loadProduct = ({ id }) => { if (id === "404") throw createError({ status: 404 }); return {}; };
export const reads = { product: read(loadProduct, { id: param("id") }) };
export default ({ id }) => id === "2" ? '<a href="/products/404">missing</a>' : "<h1>product</h1>";`,
}

test("a crawled 404 fails generate naming the linking page and the way out; a seeded one names no page", async () => {
  const strict = await linked(
    crawled,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/", "/nothing"], crawl: true } }));`,
  )
  const quiet = console.error
  console.error = () => {}
  try {
    const error = await build(await createContext({ rootDir: strict.root })).then(
      () => undefined,
      (thrown: Error) => thrown,
    )
    expect(error?.message).toContain("  /products/404: 404 (linked from /products/2)\n")
    expect(error?.message).toEndWith(IGNORE_HINT)
    expect(error?.message).toMatch(/\n {2}\/nothing: 404\n/)
  } finally {
    console.error = quiet
  }
})

test("a crawled 404 only warns with failOnError: false, and prerender.ignore leaves it out", async () => {
  const lenient = await linked(
    crawled,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/"], crawl: true, failOnError: false } }));`,
  )
  const warnings = await quietBuild(lenient.root)
  expect(warnings).toContain(
    "[hamur] " +
      diagnostic(
        "HAMUR_W1213",
        `Prerender failed for 1 route:\n  /products/404: 404 (linked from /products/2)\n${IGNORE_HINT}`,
      ),
  )
  const ignoring = await linked(
    crawled,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/"], crawl: true, ignore: ["/products/404"] } }));`,
  )
  expect(await quietBuild(ignoring.root)).toEqual([])
})

const guarded = {
  "app/pages/index.ts": `export default () => '<a href="/account">account</a><a href="/old">old</a><a href="/moved">moved</a>';`,
  "app/pages/login.ts": `export default () => "<h1>login</h1>";`,
  "app/pages/account.ts": `import auth from "../middleware/auth.ts"; export const meta = { middleware: [auth] }; export default () => "<h1>account</h1>";`,
  "app/pages/moved.ts": `import { read, redirect } from "hamur/app"; const loadMoved = () => redirect("/login"); export const reads = { moved: read(loadMoved) }; export default () => "<h1>moved</h1>";`,
  "app/middleware/auth.ts": `import { redirect } from "hamur/app"; export default (to) => redirect("/login?next=" + encodeURIComponent(to.path));`,
}

test("a page whose route middleware redirects is skipped with a warning; the redirects of a rule and of a read are still written", async () => {
  const { root } = await linked(
    guarded,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/old": { redirect: "/login" } }, prerender: { routes: ["/"], crawl: true } }));`,
  )
  const warnings = await quietBuild(root)
  expect(await outFile(root, "public/account/index.html").exists()).toBe(false)
  expect((await outFile(root, "hamur.json").json()).prerendered).not.toContain("/account")
  const warning = warnings.find((line) => line.includes("/account"))!
  expect(warning).toContain("/login?next=%2Faccount")
  expect(warning).toContain("ssr: false")
  expect(await outFile(root, "public/old/index.html").text()).toContain("url=/login")
  expect(await outFile(root, "public/moved/index.html").text()).toContain("url=/login")
})

test("a guarded page with meta.ssr: false is written as a shell", async () => {
  const { root } = await linked(
    {
      ...guarded,
      "app/pages/account.ts": `import auth from "../middleware/auth.ts"; export const meta = { middleware: [auth], ssr: false }; export default () => "<h1>account</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/account"] } }));`,
  )
  const warnings = await quietBuild(root)
  expect(await outFile(root, "public/account/index.html").exists()).toBe(true)
  expect(warnings.some((line) => line.includes("/account"))).toBe(false)
})

test("a page whose answer sets a cookie is written and warned about once by path", async () => {
  const cookie = await app(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/login.ts": `export default () => "<h1>login</h1>";`,
      "middleware cookie": `export default (event) => { if (new URL(event.request.url).pathname === "/login") event.response.headers.append("set-cookie", "t=v; Path=/"); };`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/", "/login"] } }));`,
  )
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void warnings.push(line)
  try {
    await build(await createContext({ rootDir: cookie.root }))
  } finally {
    console.warn = warn
  }
  const hits = warnings.filter((line) => line.includes("set a cookie while prerendering"))
  expect(hits).toEqual([
    "[hamur] " +
      diagnostic(
        "HAMUR_W1211",
        "/login set a cookie while prerendering; a static page cannot set it, so a token rendered into it is the same for every visitor",
      ),
  ])
  expect(await Bun.file(join(cookie.root, ".output/public/login/index.html")).text()).toContain("login")
})

const inlinePayload = (html: string) =>
  parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!) as Record<
    string,
    any
  >

const counted = (key: string) => ({
  "app/pages/index.ts": `export default () => '<h1>home</h1><a href="/blog/a">a</a><a href="/blog/b">b</a>';`,
  "app/pages/blog/[slug].ts": `import { param, read } from "hamur/app";
const loadPost = ({ slug }) => { (globalThis.${key} ??= []).push(slug); return { slug, at: Date.now() }; };
export const reads = { post: read(loadPost, { slug: param("slug") }) };
export default (params) => "<h1>" + params.slug + "</h1>";`,
  "app/plugins/data.server.ts": `export default (app) => { app.asyncData.fetch("k", () => ({ n: 42 })); app.state.set("s", "from-build"); };`,
})

test("generate runs each page's reads once and writes <path>/_payload.json from the page's own payload", async () => {
  const { root } = await linked(
    counted("__c201runs"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  await quietBuild(root)
  expect([...(globalThis as { __c201runs?: string[] }).__c201runs!].sort()).toEqual(["a", "b"])
  for (const [dir, route] of [
    ["", "index"],
    ["blog/a/", "blog-slug"],
    ["blog/b/", "blog-slug"],
  ]) {
    const page = inlinePayload(await outFile(root, `public/${dir}index.html`).text())
    const file = parse(await outFile(root, `public/${dir}_payload.json`).text()) as Record<string, any>
    expect(file).toEqual({
      route: page.route,
      data: page.data,
      reads: page.reads,
      state: page.state,
      buildId: page.buildId,
    })
    expect(file.route).toBe(route)
    expect(file.data.$async).toEqual({ k: { data: { n: 42 } } })
    expect(file.state).toEqual({ s: "from-build" })
    expect(file.buildId).toMatch(/^[0-9a-f]{16}$/)
  }
  expect(parse(await outFile(root, "public/blog/a/_payload.json").text())).toMatchObject({
    reads: { "blog-slug": { post: { slug: "a", at: expect.any(Number) } } },
  })
  expect(await outFile(root, "public/200.html/_payload.json").exists()).toBe(false)
  expect(await outFile(root, "public/404.html/_payload.json").exists()).toBe(false)
  expect(await readdir(join(root, ".output/public/_hamur"))).not.toContain("data")
})

test("the bun and node presets write the payload file from the one render", async () => {
  for (const preset of ["bun", "node"]) {
    const { root } = await linked(
      counted(`__c201${preset}`),
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", routeRules: { "/blog/a": { prerender: true } } }));`,
    )
    await quietBuild(root)
    expect(await outFile(root, "public/blog/a/index.html").exists()).toBe(true)
    expect((globalThis as Record<string, unknown>)[`__c201${preset}`]).toEqual(["a"])
    expect(parse(await outFile(root, "public/blog/a/_payload.json").text())).toMatchObject({
      reads: { "blog-slug": { post: { slug: "a" } } },
    })
    expect(await readdir(join(root, ".output/public/_hamur"))).not.toContain("data")
  }
})

test("the payload file of a page with a load file names the params and the query keys its load read", async () => {
  const { root } = await app(
    withLoadFile(
      `export const entries = () => [{ slug: "a" }];\nexport const load = ({ params }) => ({ slug: params.slug });`,
    ),
    configFor("static"),
  )
  await quietBuild(root)
  expect(parse(await outFile(root, "public/blog/a/_payload.json").text())).toMatchObject({
    data: { "blog-slug": { slug: "a" } },
    urlReads: { "blog-slug": { params: ["slug"], search: [] } },
  })
})

test.each(["static", "bun"])(
  "a never route is out of the page's inline payload and in its payload file, which lists no omitted (%s)",
  async (preset) => {
    const { root } = await linked(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "app/pages/index.load.ts": `export const serialization = "never"; export const load = () => ({ big: "z".repeat(20000) });`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", prerender: { routes: ["/"] } }));`,
    )
    await quietBuild(root)
    const page = inlinePayload(await outFile(root, "public/index.html").text())
    expect(page.data).toEqual({})
    expect(page.omitted).toEqual(["index"])
    const file = parse(await outFile(root, "public/_payload.json").text()) as Record<string, any>
    expect(file.data).toEqual({ index: { big: "z".repeat(20000) } })
    expect(file.omitted).toBeUndefined()
  },
)

test("a page whose payload script a render:html hook removed fails with the payload message", async () => {
  const { root } = await linked(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "plugin strip": `export default ({ hooks }) => { hooks.hook("render:html", (parts) => { parts.bodyAppend = parts.bodyAppend.filter((part) => !part.includes("__hamur_payload")); }); };`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  await expect(quietBuild(root)).rejects.toThrow(
    "Prerender failed for 1 route:\n  /: " +
      diagnostic("HAMUR_E1415", "the prerendered page has no __hamur_payload script"),
  )
})

const OWN_SCRIPTS = '<script type="module">document.title = "own"</script><script type="module" src="/own.js"></script>'

test.each([
  ["app.scripts: false", "{ app: { scripts: false } }", ""],
  ["meta.scripts: false", "{}", "export const meta = { scripts: false };\n"],
  ["a scripts: false rule", '{ routeRules: { "/": { scripts: false } } }', ""],
])("a script-free page with module scripts of its own is written, not refused: %s", async (_, options, meta) => {
  const { root } = await linked(
    {
      "app/copy.ts": `document.title = "copied";\n`,
      "app/pages/index.ts": `import copy from "../copy.ts?script";\n${meta}export default () => \`<h1>home</h1><script type="module" src="\${copy.src}" data-hamur-script></script>${OWN_SCRIPTS}\`;\n`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ...${options} }));`,
  )
  await quietBuild(root)
  const html = await outFile(root, "public/index.html").text()
  expect(html).toMatch(/<script type="module" src="\/_hamur\/copy-[0-9a-f]{16}\.js" data-hamur-script>/)
  expect(html).toContain(OWN_SCRIPTS)
  expect(html).not.toContain("__hamur_payload")
  expect(await outFile(root, "public/_payload.json").exists()).toBe(false)
})

test("a page that ships scripts and has module scripts of its own still fails when its payload script is gone", async () => {
  const { root } = await linked(
    {
      "app/pages/index.ts": `export default () => '<h1>home</h1>${OWN_SCRIPTS}';`,
      "plugin strip": `export default ({ hooks }) => { hooks.hook("render:html", (parts) => { parts.bodyAppend = parts.bodyAppend.filter((part) => !part.includes("__hamur_payload")); }); };`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  await expect(quietBuild(root)).rejects.toThrow(
    "Prerender failed for 1 route:\n  /: " +
      diagnostic("HAMUR_E1415", "the prerendered page has no __hamur_payload script"),
  )
})

test("a prerendered path whose answer carries a CSP nonce fails with the CSP nonce message; the others are written", async () => {
  const { root } = await linked(
    {
      "app/pages/index.ts": `export default () => '<h1>home</h1><a href="/secure">s</a>';`,
      "app/pages/secure.ts": `export default () => "<h1>secure</h1>";`,
      "middleware csp": `import { createNonce } from "hamur/server"; export default (event) => { if (event.url.pathname === "/secure") event.context.nonce = createNonce(); };`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  await expect(quietBuild(root)).rejects.toThrow(
    "Prerender failed for 1 route:\n  /secure: the page carries a CSP nonce; a prerendered page cannot use one (allow the import map with its sha256 source)",
  )
  expect(await outFile(root, "public/secure/index.html").exists()).toBe(false)
  expect(await outFile(root, "public/index.html").text()).not.toContain("nonce")
})

test("under server.csp a prerendered page carries a meta policy listing the hashes of the scripts Hamur wrote; _headers /* holds frame-ancestors", async () => {
  const { root } = await linked(
    {
      "app/pages/index.ts": `export default () => '<h1>home</h1><a href="/injected">i</a>';`,
      "app/pages/injected.ts": `export default () => "<script>alert(1)</script>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", app: { head: { script: [{ innerHTML: "window.head = 1" }] } }, server: { csp: {} } }));`,
  )
  expect(await quietBuild(root)).toEqual([])
  for (const path of ["public/index.html", "public/injected/index.html"]) {
    const html = await outFile(root, path).text()
    const meta = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)!
    expect(html.indexOf(meta[0])).toBe(
      html.indexOf("<head>") +
        "<head>".length +
        html.match(/<head>((?:<meta charset[^>]*>|<meta name="viewport"[^>]*>)*)/)![1]!.length,
    )
    const policy = meta[1]!.replaceAll("&#39;", "'")
    expect(policy).not.toContain("frame-ancestors")
    expect(policy).not.toContain("nonce")
    const sources = policy
      .match(/script-src ([^;]*)/)![1]!
      .split(" ")
      .slice(1)
    expect(sources).toContain("'strict-dynamic'")
    const listed = sources.filter((source) => source.startsWith("'sha256-"))
    const written = await Promise.all(
      inlineScripts(html)
        .filter((text) => text !== "alert(1)")
        .map(cspHash),
    )
    expect(written.length).toBe(3)
    expect(listed.toSorted()).toEqual(written.toSorted())
    expect(listed).not.toContain(await cspHash("alert(1)"))
    const scriptTags = html.match(/<script type="module" src=[^>]*>|<link rel="modulepreload"[^>]*>/g)!
    const integrity = [...new Set(scriptTags.map((tag) => `'${tag.match(/ integrity="([^"]+)"/)![1]}'`))]
    expect(integrity.length).toBeGreaterThan(0)
    for (const value of integrity) expect(value).toStartWith("'sha384-")
    expect(sources.filter((source) => source.startsWith("'sha384-")).toSorted()).toEqual(integrity.toSorted())
  }
  expect(await outFile(root, "public/_headers").text()).toStartWith(
    "/*\n  x-content-type-options: nosniff\n  referrer-policy: strict-origin-when-cross-origin\n  x-frame-options: SAMEORIGIN\n  content-security-policy: frame-ancestors 'self'\n",
  )
})

test("with server.csp.report a prerendered page's meta has no report directive, and _headers /* carries them with Reporting-Endpoints", async () => {
  const { root } = await linked(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", server: { csp: { report: true } } }));`,
  )
  expect(await quietBuild(root)).toEqual([])
  const html = await outFile(root, "public/index.html").text()
  expect(html).toContain('<meta http-equiv="Content-Security-Policy"')
  expect(html).not.toContain("report-")
  expect(await outFile(root, "public/_headers").text()).toContain(
    "  content-security-policy: frame-ancestors 'self'; report-uri /_hamur/reports; report-to hamur\n  reporting-endpoints: hamur=\"/_hamur/reports\"\n",
  )
})

test('server.csp.mode "nonce" fails each prerendered page beside the other failures; prerender.ignore and failOnError: false apply', async () => {
  const files = { ...pages, "app/pages/index.ts": `export default () => '<a href="/about">a</a>';` }
  const line = (path: string) =>
    `  ${path}: server.csp.mode "nonce" cannot be used with a prerendered page: a nonce is made per request; set server.csp.mode to "hash" or "auto"`
  const strict = await linked(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/", "/about", "/missing"] }, server: { csp: { mode: "nonce" } } }));`,
  )
  await expect(quietBuild(strict.root)).rejects.toThrow(
    `Prerender failed for 3 routes:\n${line("/")}\n${line("/about")}\n  /missing: 404\n${IGNORE_HINT}`,
  )
  const lenient = await linked(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/", "/about"], ignore: ["/about"], failOnError: false }, server: { csp: { mode: "nonce" } } }));`,
  )
  expect(await quietBuild(lenient.root)).toEqual([
    "[hamur] " + diagnostic("HAMUR_W1213", `Prerender failed for 1 route:\n${line("/")}\n${IGNORE_HINT}`),
  ])
  expect(await outFile(lenient.root, "public/index.html").exists()).toBe(false)
  expect(await outFile(lenient.root, "server/index.mjs").exists()).toBe(true)
})

test("server.csp.reportOnly with prerendered pages writes no meta and warns once", async () => {
  const { root } = await linked(
    {
      "app/pages/index.ts": `export default () => '<a href="/about">a</a>';`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", server: { csp: { reportOnly: true } } }));`,
  )
  expect(await quietBuild(root)).toEqual([
    "[hamur] " +
      diagnostic(
        "HAMUR_W1212",
        "server.csp.reportOnly: prerendered pages carry no policy, since a <meta> policy cannot be report-only",
      ),
  ])
  expect(await outFile(root, "public/index.html").text()).not.toContain("http-equiv")
  expect(await outFile(root, "public/_headers").text()).toContain(
    "  content-security-policy-report-only: frame-ancestors 'self'\n",
  )
})

test("the static preset's output has no public/ dotfile except below .well-known/", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "public/.env": "SECRET=1",
      "public/.git/config": "[core]",
      "public/a/.hidden": "x",
      "public/.well-known/security.txt": "Contact: mailto:a@example.com\n",
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  await build(await createContext({ rootDir: root }))
  expect(await publicDotfiles(join(root, ".output/public"))).toEqual([])
  expect(await Bun.file(join(root, ".output/public/.well-known/security.txt")).exists()).toBe(true)
})

const conflictPages = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/blog/new.ts": `export default () => "<h1>new post</h1>";`,
  "app/pages/blog/[slug].ts": `export default () => "<h1>a post</h1>";`,
  "app/pages/[...rest].ts": `export default () => "<h1>rest</h1>";`,
}
const CONFLICT = "Prerender: /blog/new is produced by blog/new.ts and blog/[slug].ts; kept blog/new.ts"

async function conflictBuild(conflict: string): Promise<{ root: string; warnings: string[]; error?: Error }> {
  const { root } = await app(
    conflictPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/blog/new", "/blog/first", "/blog/new/"]${conflict} }, routeRules: { "/": { prerender: true } } }));`,
  )
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void warnings.push(line)
  try {
    await build(await createContext({ rootDir: root }))
    return { root, warnings }
  } catch (error) {
    return { root, warnings, error: error as Error }
  } finally {
    console.warn = warn
  }
}

test("prerender.conflict warns once for a path that a static page and a dynamic page both yield, and writes the static page", async () => {
  const { root, warnings, error } = await conflictBuild("")
  expect(error).toBeUndefined()
  expect(warnings.filter((line) => line.includes("is produced by"))).toEqual([
    `[hamur] ${diagnostic("HAMUR_W1207", CONFLICT)}`,
  ])
  expect(await Bun.file(join(root, ".output/public/blog/new/index.html")).text()).toContain("<h1>new post</h1>")
  expect(await Bun.file(join(root, ".output/public/blog/first/index.html")).text()).toContain("<h1>a post</h1>")
})

test('prerender.conflict: "error" fails the build with the same text before anything is written, "ignore" logs nothing', async () => {
  const failing = await conflictBuild(`, conflict: "error"`)
  expect(failing.error?.message).toBe(CONFLICT)
  expect(await Bun.file(join(failing.root, ".output/public/blog/new/index.html")).exists()).toBe(false)
  const ignored = await conflictBuild(`, conflict: "ignore"`)
  expect(ignored.error).toBeUndefined()
  expect(ignored.warnings.filter((line) => line.includes("is produced by"))).toEqual([])
})

const hookPages = {
  "app/pages/index.ts": `export default () => '<h1>home</h1><a href="/about">about</a>';`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
  "app/pages/secret.ts": `export default () => "<h1>secret</h1>";`,
  "/feed.xml": `export default (event) => { event.response.headers.set("content-type", "application/xml"); return "<feed/>"; };`,
}

test("prerender:page runs once per written file with the body, the status and the links, and what it assigns is written", async () => {
  const { root } = await linked(
    hookPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/", "/feed.xml"], crawl: true }, routeRules: { "/old": { redirect: "/about", prerender: true } }, hooks: {
      "prerender:page": (page) => {
        (globalThis.__hookSeen ??= []).push({ path: page.path, status: page.status, type: page.headers.get("content-type"), text: typeof page.body === "string", links: [...page.links] });
        if (typeof page.body === "string" && page.headers.get("content-type")?.startsWith("text/html")) page.body += "<!-- seen -->";
      },
      "prerender:done": (pages) => { globalThis.__hookDone = pages; },
    } }));`,
  )
  ;(globalThis as Record<string, unknown>).__hookSeen = []
  await quietBuild(root)
  const calls = (globalThis as Record<string, any>).__hookSeen as {
    path: string
    status: number
    text: boolean
    links: string[]
  }[]
  expect(calls.map((call) => call.path).sort()).toEqual(["/", "/about", "/feed.xml", "/old"])
  expect(calls.find((call) => call.path === "/")).toMatchObject({ status: 200, text: true, links: ["/about"] })
  expect(calls.find((call) => call.path === "/feed.xml")).toMatchObject({ text: true, links: [] })
  expect(calls.find((call) => call.path === "/old")!.status).toBeGreaterThanOrEqual(300)
  expect(await outFile(root, "public/index.html").text()).toContain("<h1>home</h1>")
  for (const file of ["index.html", "about/index.html", "old/index.html"])
    expect(await outFile(root, `public/${file}`).text()).toEndWith("<!-- seen -->")
  expect(await outFile(root, "public/feed.xml").text()).toBe("<feed/>")
  const done = (globalThis as Record<string, any>).__hookDone as { path: string; status: number; file: string }[]
  expect(done.map(({ path, file }) => [path, file])).toEqual([
    ["/", "index.html"],
    ["/about", "about/index.html"],
    ["/feed.xml", "feed.xml"],
    ["/old", "old/index.html"],
  ])
  expect(done[0]!.status).toBe(200)
  delete (globalThis as Record<string, unknown>).__hookSeen
  delete (globalThis as Record<string, unknown>).__hookDone
})

test("page.prerenderRoutes queues a path as a crawled link: ignore and prerender: false apply", async () => {
  const { root } = await linked(
    hookPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/"], crawl: false, ignore: ["/secret"] }, routeRules: { "/skip": { prerender: false } }, hooks: {
      "prerender:page": (page) => { if (page.path === "/") page.prerenderRoutes("/about", "/secret", "/skip"); },
    } }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/about/index.html").exists()).toBe(true)
  expect(await outFile(root, "public/secret/index.html").exists()).toBe(false)
  expect(await outFile(root, "public/skip/index.html").exists()).toBe(false)
  expect((await outFile(root, "hamur.json").json()).prerendered).toEqual(["/", "/about"])
})

test("prerender:page hooks see the body earlier hooks assigned, and a Uint8Array body for a binary answer", async () => {
  const { root } = await linked(
    {
      ...hookPages,
      "/pixel.bin": `export default (event) => { event.response.headers.set("content-type", "application/octet-stream"); return new Uint8Array([1, 2, 3]); };`,
      "/changed.bin": `export default () => new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "application/octet-stream" } });`,
    },
    `import { defineModule } from "hamur/kit";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/about", "/pixel.bin", "/changed.bin"], crawl: false }, hooks: {
      "prerender:page": (page) => { if (typeof page.body === "string") page.body += "<!-A->"; if (page.path === "/changed.bin") page.body = new Uint8Array([9]); },
    }, use: [defineModule({ meta: { name: "second" }, setup(_options, hamur) { hamur.hooks.hook("prerender:page", (page) => { globalThis.__hookKinds = { ...globalThis.__hookKinds, [page.path]: typeof page.body === "string" ? page.body.slice(-6) : [...page.body] }; }); } })()] }));`,
  )
  await quietBuild(root)
  expect((globalThis as Record<string, any>).__hookKinds).toMatchObject({
    "/about": "<!-A->",
    "/pixel.bin": [1, 2, 3],
    "/changed.bin": [9],
  })
  expect([...new Uint8Array(await outFile(root, "public/pixel.bin").arrayBuffer())]).toEqual([1, 2, 3])
  expect([...(await outFile(root, "public/changed.bin").bytes())]).toEqual([9])
  expect((await readdir(join(root, ".hamur"))).filter((name) => name.startsWith("prerender-"))).toEqual([])
  delete (globalThis as Record<string, unknown>).__hookKinds
})

test("prerender:done runs once on a build that prerendered nothing, with an empty list", async () => {
  const { root } = await linked(
    hookPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", hooks: { "prerender:done": (pages) => { (globalThis.__hookNone ??= []).push(pages); } } }));`,
  )
  await quietBuild(root)
  expect((globalThis as Record<string, any>).__hookNone).toEqual([[]])
  delete (globalThis as Record<string, unknown>).__hookNone
})

test("a page pattern with an escaped colon is static and serves its unescaped URL; a param is still dynamic", () => {
  expect(isDynamicPage("/smileys/\\:-)")).toBe(false)
  expect(isDynamicPage("/a\\*b")).toBe(false)
  expect(isDynamicPage("/t/\\::tag")).toBe(true)
  expect(isDynamicPage("/users/:id")).toBe(true)
  expect(isDynamicPage("/docs/**:path")).toBe(true)
  expect(isDynamicPage("/about")).toBe(false)
  expect(pageUrl("/smileys/\\:-)")).toBe("/smileys/:-)")
  expect(pageUrl("/a\\\\b")).toBe("/a\\b")
  expect(pageUrl("/about")).toBe("/about")
})

const PAGE_TEXT = `export default () => "<h1>about</h1>";`
const entryPages = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/blog/[slug].ts": `export default (params) => "<h1>" + params.slug + "</h1>";`,
}
/** The blog with the literal `entries` of its page, and `meta` when given. */
const withEntries = (entries: string, meta = "") => ({
  ...entryPages,
  "app/pages/blog/[slug].ts": `export const entries = ${entries};\n${meta && `export const meta = ${meta};\n`}${entryPages["app/pages/blog/[slug].ts"]}`,
})
/** The blog with `entries` from a handler, whose function is `handler`. */
const withListed = (handler: string) => ({
  ...entryPages,
  "app/pages/blog/[slug].ts": `import { listPosts } from "#server";\nexport const entries = listPosts;\n${entryPages["app/pages/blog/[slug].ts"]}`,
  "server/index.ts": `export { listPosts } from "./posts.ts";\n`,
  "server/posts.ts": `import { defineHandler } from "hamur/server";\nexport const listPosts = defineHandler({ method: "GET", handler: ${handler} });\n`,
})
const withLoadFile = (body: string) => ({ ...entryPages, "app/pages/blog/[slug].load.ts": body })
const configFor = (preset: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}" }));`

async function buildLines(root: string): Promise<string[]> {
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  try {
    await build(await createContext({ rootDir: root }))
  } finally {
    remove()
  }
  return lines
}

for (const preset of ["bun", "static"]) {
  test(`entries of a page seed the filled paths on the ${preset} preset, with no link to them, and the build logs them`, async () => {
    const { root } = await app(withEntries(`[{ slug: "a" }, { slug: "b" }]`), configFor(preset))
    const lines = await buildLines(root)
    expect(await outFile(root, "public/blog/a/index.html").text()).toContain("<h1>a</h1>")
    expect(await outFile(root, "public/blog/b/index.html").text()).toContain("<h1>b</h1>")
    expect((await outFile(root, "hamur.json").json()).prerendered).toEqual(
      expect.arrayContaining(["/blog/a", "/blog/b"]),
    )
    expect(lines.some((line) => line.includes("/blog/a") && line.includes("/blog/b"))).toBe(true)
  })
}

test("the handler of entries may be async, and values are encoded", async () => {
  const { root } = await app(withListed(`async () => [{ slug: "çalı" }, { slug: "a b" }]`), configFor("bun"))
  await quietBuild(root)
  expect(await outFile(root, "public/blog/çalı/index.html").text()).toContain("<h1>çalı</h1>")
  expect(await outFile(root, "public/blog/a b/index.html").exists()).toBe(true)
})

test("an x.load.ts may export entries without load, an async entries works, and values are encoded", async () => {
  const { root } = await app(
    withLoadFile(`export const entries = async () => [{ slug: "çalı" }, { slug: "a b" }];`),
    configFor("bun"),
  )
  await quietBuild(root)
  expect(await outFile(root, "public/blog/çalı/index.html").text()).toContain("<h1>çalı</h1>")
  expect(await outFile(root, "public/blog/a b/index.html").exists()).toBe(true)
})

test("a catch-all value is a segment list and fills the pattern with slashes", async () => {
  const { root } = await app(
    {
      "app/pages/docs/[...path].ts": `export const entries = [{ path: ["a", "b"] }];\nexport default (params) => "<h1>" + [params.path].flat().join("+") + "</h1>";`,
    },
    configFor("bun"),
  )
  await quietBuild(root)
  expect(await outFile(root, "public/docs/a/b/index.html").text()).toContain("a+b")
})

test("prerender.ignore still beats an entry", async () => {
  const { root } = await app(
    withEntries(`[{ slug: "a" }, { slug: "b" }]`),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { ignore: ["/blog/b"] } }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/blog/a/index.html").exists()).toBe(true)
  expect(await outFile(root, "public/blog/b/index.html").exists()).toBe(false)
})

const failure = async (files: Record<string, string>, preset = "bun") => {
  const { root } = await app(files, configFor(preset))
  try {
    await build(await createContext({ rootDir: root }))
    return ""
  } catch (error) {
    return (error as Error).message
  }
}
const entriesError = (body: string) => failure(withLoadFile(body))

test("an entry of a page without a required param or with a wrong type, and a handler that gives no array or throws, fail the build naming the page", async () => {
  const file = "app/pages/blog/[slug].ts"
  expect(await failure(withEntries(`[{ slg: "a" }]`))).toBe(
    diagnostic("HAMUR_E1401", `entries of ${file} returned an entry without "slug"`),
  )
  expect(await failure(withEntries("[{ slug: 3 }]"))).toBe(
    diagnostic("HAMUR_E1403", `entries of ${file} returned "slug": 3; a param is a string`),
  )
  expect(await failure(withListed(`() => ({ slug: "a" })`))).toBe(
    diagnostic("HAMUR_E1398", `entries of ${file} must return an array of params (got object)`),
  )
  expect(await failure(withListed(`() => { throw new Error("db is down"); }`))).toBe(
    diagnostic("HAMUR_E1397", `entries of ${file} threw: db is down`),
  )
})

test("an entry of a load file without a required param, an unknown param, a wrong type and a non-array fail the build naming the file", async () => {
  expect(await entriesError(`export const entries = () => [{ slg: "a" }];`)).toBe(
    diagnostic("HAMUR_E1401", `entries of app/pages/blog/[slug].load.ts returned an entry without "slug"`),
  )
  expect(await entriesError(`export const entries = () => [{ slug: "a", extra: "b" }];`)).toBe(
    diagnostic(
      "HAMUR_E1402",
      `entries of app/pages/blog/[slug].load.ts returned "extra", which /blog/:slug does not have`,
    ),
  )
  expect(await entriesError(`export const entries = () => [{ slug: 3 }];`)).toBe(
    diagnostic("HAMUR_E1403", `entries of app/pages/blog/[slug].load.ts returned "slug": 3; a param is a string`),
  )
  expect(await entriesError(`export const entries = () => ({ slug: "a" });`)).toBe(
    diagnostic("HAMUR_E1398", `entries of app/pages/blog/[slug].load.ts must return an array of params (got object)`),
  )
})

test("an entries export that throws fails the build naming the file", async () => {
  expect(await entriesError(`export const entries = () => { throw new Error("db is down"); };`)).toBe(
    diagnostic("HAMUR_E1397", `entries of app/pages/blog/[slug].load.ts threw: db is down`),
  )
})

test("a param matcher that refuses an entry value fails the build", async () => {
  const message = await failure({
    "app/params/integer.ts": `export const match = (value) => /^\\d+$/.test(value);`,
    "app/pages/items/[id=integer].ts": `export const entries = [{ id: "1" }, { id: "x" }];\nexport default (params) => "<h1>" + params.id + "</h1>";`,
  })
  expect(message).toBe(
    diagnostic(
      "HAMUR_E1404",
      `entries of app/pages/items/[id=integer].ts returned "id": "x", which the matcher "integer" refuses`,
    ),
  )
})

test("generateStaticParams in a load file, and its entries on a page without params, are build errors", async () => {
  expect(await entriesError(`export const generateStaticParams = () => [{ slug: "a" }];`)).toContain(
    `app/pages/blog/[slug].load.ts exports generateStaticParams; Hamur reads entries`,
  )
  expect(
    await failure({
      ...entryPages,
      "app/pages/about.ts": PAGE_TEXT,
      "app/pages/about.load.ts": `export const entries = () => [];`,
    }),
  ).toContain(`app/pages/about.load.ts exports entries, but /about has no params`)
})

test("an entries function in the page file is a build error", async () => {
  expect(
    await failure({
      ...entryPages,
      "app/pages/blog/[slug].ts": `export const entries = () => []; export default () => "x";`,
    }),
  ).toBe(
    diagnostic(
      "HAMUR_E1506",
      `app/pages/blog/[slug].ts:1: entries must be a literal array or a handler imported from "#server"; it is a function written in the page. Move the list to server/ and write: export const entries = listPostParams`,
    ),
  )
})

test("a nested child's entries is called once per parent set with { parent }, and the path joins both sets", async () => {
  delete (globalThis as Record<string, unknown>).__entryCalls
  const { root } = await app(
    {
      "app/pages/shop/[shop].ts": `export const entries = [{ shop: "x" }, { shop: "y" }];\nexport default (params) => "<h1>" + params.shop + "</h1>";`,
      "app/pages/shop/[shop]/[item].ts": `import { listItems } from "#server";\nexport const entries = listItems;\nexport default (params) => "<h1>" + params.shop + "/" + params.item + "</h1>";`,
      "server/index.ts": `export { listItems } from "./items.ts";\n`,
      "server/items.ts": `import { defineHandler } from "hamur/server";\nexport const listItems = defineHandler({ method: "GET", handler: ({ parent }) => { (globalThis.__entryCalls ??= []).push(parent); return [{ item: parent.shop + "1" }, { item: parent.shop + "2" }]; } });\n`,
    },
    configFor("bun"),
  )
  await quietBuild(root)
  expect((globalThis as Record<string, unknown>).__entryCalls).toEqual([{ shop: "x" }, { shop: "y" }])
  for (const path of [
    "shop/x/index.html",
    "shop/y/index.html",
    "shop/x/x1/index.html",
    "shop/x/x2/index.html",
    "shop/y/y1/index.html",
    "shop/y/y2/index.html",
  ])
    expect(await outFile(root, `public/${path}`).exists()).toBe(true)
  delete (globalThis as Record<string, unknown>).__entryCalls
})

/** `/docs/:component` with `entries` and a read of `framework`; `meta` is that of the page. */
const queryPages = (entries: string, extra: Record<string, string> = {}, meta = "{}") => ({
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/docs/[component].ts": `import { param, read, searchParam } from "hamur/app";
import { getDoc } from "#server";
export const entries = ${entries};
export const meta = ${meta};
export const reads = { doc: read(getDoc, { component: param("component"), framework: searchParam("framework") }) };
export default (params) => "<h1>" + params.component + "</h1>";`,
  "server/index.ts": `export { getDoc } from "./docs.ts";\n`,
  "server/docs.ts": docHandler("({ component, framework }) => ({ component, framework: framework ?? null })"),
  ...extra,
})
const docHandler = (handler: string) =>
  `import { defineHandler, getRequestHeader } from "hamur/server";\nexport const getDoc = defineHandler({ method: "GET", handler: ${handler} });\n`
const QUERY_ENTRIES = `[
  { component: "dialog" },
  { component: "dialog", framework: "vue" },
  { component: "dialog", framework: "react" },
  { component: "dialog", framework: "vue" },
  { component: "tabs", framework: ["vue", "react"] },
]`

const loadQueryPages = (entries: string, extra: Record<string, string> = {}) => ({
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/layouts/default.ts": `export default ({ children }) => children;`,
  "app/layouts/default.load.ts": `export const searchKeys = [];\nexport const load = () => ({ tree: "t".repeat(20000) });`,
  "app/pages/docs/[component].ts": `export default (params) => "<h1>" + params.component + "</h1>";`,
  "app/pages/docs/[component].load.ts": `export const searchKeys = ["framework"];\nexport const load = ({ params, query }) => ({ component: params.component, framework: query.framework ?? null });\n${entries}`,
  ...extra,
})
const LOAD_QUERY_ENTRIES = `export const entries = () => ${QUERY_ENTRIES};`
const fileData = async (root: string, file: string) => {
  const text = await outFile(root, `public/${file}`).text()
  return parse(text) as {
    data: Record<string, unknown>
    reads: Record<string, Record<string, unknown>>
    parts?: Record<string, Record<string, string>>
    buildId: string
  }
}

test("entries with query keys write one payload file per query of each page, no HTML for it, and _payloads.json lists each key", async () => {
  const { root } = await app(queryPages(QUERY_ENTRIES), configFor("bun"))
  const lines = await buildLines(root)
  expect(lines).toContain("Prerender entries of /docs/:component: 2 paths, 3 queries")
  for (const [file, framework] of [
    ["docs/dialog/_payload.json", null],
    ["docs/dialog/_search/framework~3Dvue/_payload.json", "vue"],
    ["docs/dialog/_search/framework~3Dreact/_payload.json", "react"],
    ["docs/tabs/_search/framework~3Dvue~26framework~3Dreact/_payload.json", ["vue", "react"]],
  ] as const) {
    const { reads } = await fileData(root, file)
    expect([file, reads["docs-component"]]).toEqual([file, { doc: { component: file.split("/")[1], framework } }])
  }
  expect(await readdir(join(root, ".output/public/docs/dialog/_search/framework~3Dvue"))).toEqual(["_payload.json"])
  expect(await outFile(root, "public/docs/dialog/index.html").text()).toContain("<h1>dialog</h1>")
  expect((await outFile(root, "public/_payloads.json").json()).paths).toEqual([
    "/docs/dialog",
    "/docs/dialog?framework=react",
    "/docs/dialog?framework=vue",
    "/docs/tabs",
    "/docs/tabs?framework=vue&framework=react",
  ])
})

test("the files of a page's queries share the value of the layout's read as one part with its page", async () => {
  const { root } = await app(
    queryPages(QUERY_ENTRIES, {
      "app/layouts/default.ts": `import { read } from "hamur/app";
const nav = () => ({ tree: "t".repeat(20000) });
export const reads = { nav: read(nav) };
export default ({ children }) => children;`,
    }),
    configFor("bun"),
  )
  await quietBuild(root)
  const names = await readdir(join(root, ".output/public/_hamur/payload"))
  expect(names).toHaveLength(1)
  const hash = names[0]!.slice(0, -".json".length)
  for (const file of ["docs/dialog/_payload.json", "docs/dialog/_search/framework~3Dvue/_payload.json"]) {
    const { reads, parts } = await fileData(root, file)
    expect([file, parts]).toEqual([file, { "layout:default": { nav: hash } }])
    expect(Object.keys(reads)).toEqual(["docs-component"])
  }
})

test("a param set listed with several queries is rendered once, and counted once by dynamicParams: false and a nested entries", async () => {
  delete (globalThis as Record<string, unknown>).__queryCalls
  const { root } = await app(
    queryPages(
      QUERY_ENTRIES,
      {
        "app/pages/docs/[component]/[part].ts": `import { listParts } from "#server";\nexport const entries = listParts;\nexport default (params) => "<h1>" + params.part + "</h1>";`,
        "server/index.ts": `export { getDoc } from "./docs.ts";\nexport { listParts } from "./parts.ts";\n`,
        "server/parts.ts": `import { defineHandler } from "hamur/server";\nexport const listParts = defineHandler({ method: "GET", handler: ({ parent }) => { (globalThis.__queryCalls ??= []).push(parent); return [{ part: "x" }]; } });\n`,
      },
      "{ dynamicParams: false }",
    ),
    configFor("bun"),
  )
  await quietBuild(root)
  expect((globalThis as Record<string, unknown>).__queryCalls).toEqual([{ component: "dialog" }, { component: "tabs" }])
  const dir = join(root, ".output/public/_hamur/params")
  const [id] = await readdir(dir)
  expect(await Bun.file(join(dir, id!, "docs-component.json")).json()).toEqual({
    names: ["component"],
    sets: [["dialog"], ["tabs"]],
  })
  delete (globalThis as Record<string, unknown>).__queryCalls
})

test("a page the prerender writes no payload file for gets no query file", async () => {
  const { root } = await app(
    queryPages(QUERY_ENTRIES),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/docs/tabs": { isr: 60 } } }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/docs/dialog/_search/framework~3Dvue/_payload.json").exists()).toBe(true)
  expect(
    await outFile(root, "public/docs/tabs/_search/framework~3Dvue~26framework~3Dreact/_payload.json").exists(),
  ).toBe(false)
})

test("a query render goes through the page's checks: a request read under ensureStatic fails the build naming the query", async () => {
  const { root } = await app(
    queryPages(QUERY_ENTRIES, {
      "server/docs.ts": docHandler(
        '({ component, framework }, { event }) => ({ component, cookie: framework ? getRequestHeader(event, "cookie") : null })',
      ),
    }),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/docs/**": { ensureStatic: true } } }));`,
  )
  const error = await build(await createContext({ rootDir: root })).then(
    () => "",
    (thrown) => String(thrown),
  )
  expect(error).toContain("/docs/dialog?framework=vue: ")
  expect(error).not.toContain("/docs/dialog: ")
})

test("a query render that sets a cookie is warned about by its path, as a page is", async () => {
  const { root } = await app(
    queryPages(QUERY_ENTRIES, {
      "middleware cookie": `export default (event) => { if (new URL(event.request.url).searchParams.get("framework") === "react") event.response.headers.append("set-cookie", "t=v; Path=/"); };`,
    }),
    configFor("bun"),
  )
  const warnings = await quietBuild(root)
  expect(warnings.filter((line) => line.includes("set a cookie while prerendering"))).toEqual([
    "[hamur] " +
      diagnostic(
        "HAMUR_W1211",
        "/docs/dialog?framework=react set a cookie while prerendering; a static page cannot set it, so a token rendered into it is the same for every visitor",
      ),
  ])
})

test("a page whose own payload file is not written renders none of its queries", async () => {
  delete (globalThis as Record<string, unknown>).__queryReads
  const { root } = await app(
    queryPages(QUERY_ENTRIES, {
      "server/docs.ts": docHandler(
        "({ component, framework }) => { (globalThis.__queryReads ??= []).push(framework ?? null); return { component }; }",
      ),
    }),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { workers: 1 }, routeRules: { "/docs/**": { ssr: false } } }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/docs/dialog/_payload.json").exists()).toBe(false)
  expect(await outFile(root, "public/docs/dialog/_search/framework~3Dvue/_payload.json").exists()).toBe(false)
  expect(((globalThis as Record<string, unknown>).__queryReads as unknown[] | undefined) ?? []).not.toContain("vue")
  delete (globalThis as Record<string, unknown>).__queryReads
})

test("the static preset warns about the query of an entry of a load file and writes no query file", async () => {
  const { root } = await app(loadQueryPages(LOAD_QUERY_ENTRIES), configFor("static"))
  const lines = await buildLines(root)
  expect(lines).toContain(
    "entries of app/pages/docs/[component].load.ts lists a query, which the static preset does not read: it reads a page's file for every query",
  )
  expect(await outFile(root, "public/docs/dialog/_payload.json").exists()).toBe(true)
  expect(await readdir(join(root, ".output/public/docs/dialog"))).not.toContain("_search")
})

test("a query value of a page's entry that is no string, a long query and a _search value fail the build", async () => {
  const file = "app/pages/docs/[component].ts"
  expect(await failure(queryPages(`[{ component: "dialog", framework: 3 }]`))).toBe(
    diagnostic(
      "HAMUR_E1406",
      `entries of ${file} returned "framework": 3; a query value is a string or an array of strings`,
    ),
  )
  expect(await failure(queryPages(`[{ component: "dialog", framework: "${"v".repeat(230)}" }]`))).toBe(
    diagnostic(
      "HAMUR_E1409",
      `entries of ${file} returned a query of 242 characters for /docs/dialog; a payload file's name is at most 200`,
    ),
  )
  expect(await failure(queryPages(`[{ component: "_search" }]`))).toBe(
    diagnostic(
      "HAMUR_E1408",
      `Prerender path /docs/_search holds the segment _search, which names the folder of a page's query files`,
    ),
  )
  expect(await failure(queryPages(`[{ component: "dialog" }]`))).toBe("")
})

test("the query names and values of an entry of a load file, a loader without searchKeys, a long query and a _search value fail the build", async () => {
  const docs = (entries: string, extra: Record<string, string> = {}) => failure(loadQueryPages(entries, extra))
  expect(await docs(`export const entries = () => [{ component: "dialog", frameworks: "vue" }];`)).toBe(
    diagnostic(
      "HAMUR_E1405",
      `entries of app/pages/docs/[component].load.ts returned "frameworks", which is neither a param of /docs/:component nor a key of its searchKeys (framework)`,
    ),
  )
  expect(await docs(`export const entries = () => [{ component: "dialog", framework: 3 }];`)).toBe(
    diagnostic(
      "HAMUR_E1406",
      `entries of app/pages/docs/[component].load.ts returned "framework": 3; a query value is a string or an array of strings`,
    ),
  )
  expect(
    await docs(`export const entries = () => [{ component: "dialog", framework: "vue" }];`, {
      "app/layouts/default.load.ts": `export const load = () => ({});`,
    }),
  ).toBe(
    diagnostic(
      "HAMUR_E1407",
      `entries of app/pages/docs/[component].load.ts lists the query "framework", but app/layouts/default.load.ts declares no searchKeys, so a URL with a query still runs load; export searchKeys = [] there if it reads none`,
    ),
  )
  expect(await docs(`export const entries = () => [{ component: "dialog", framework: "v".repeat(230) }];`)).toBe(
    diagnostic(
      "HAMUR_E1409",
      `entries of app/pages/docs/[component].load.ts returned a query of 242 characters for /docs/dialog; a payload file's name is at most 200`,
    ),
  )
  expect(await docs(`export const entries = () => [{ component: "_search" }];`)).toBe(
    diagnostic(
      "HAMUR_E1408",
      `Prerender path /docs/_search holds the segment _search, which names the folder of a page's query files`,
    ),
  )
  expect(await docs(`export const entries = () => [{ component: "dialog" }];`)).toBe("")
})

test("a name that is a param and a searchKeys key, and a page with neither params nor searchKeys, fail the scan", async () => {
  expect(
    await failure({
      "app/pages/items/[id].ts": PAGE_TEXT,
      "app/pages/items/[id].load.ts": `export const searchKeys = ["id"];\nexport const load = () => ({});\nexport const entries = () => [];`,
    }),
  ).toBe(
    diagnostic(
      "HAMUR_E1361",
      `app/pages/items/[id].load.ts: "id" is a param of /items/:id and a key of searchKeys, and an entry cannot tell them apart; rename the query key`,
    ),
  )
  expect(
    await failure({ "app/pages/about.ts": PAGE_TEXT, "app/pages/about.load.ts": `export const entries = () => [];` }),
  ).toBe(
    diagnostic("HAMUR_E1048", "app/pages/about.load.ts exports entries, but /about has no params and no searchKeys"),
  )
})

const READING_SERVER = {
  "server/docs.ts": `import { defineHandler, std } from "hamur/server";
export const getDoc = defineHandler({ method: "GET", input: std.object({ name: std.string(), framework: std.optional(std.string()) }), handler: ({ name, framework }) => name + " in " + (framework ?? "html") });
export const listDocs = defineHandler({ method: "GET", handler: async () => [{ component: "dialog" }, { component: "dialog", framework: "vue" }, { component: "tabs" }] });
export const listParts = defineHandler({ method: "GET", handler: ({ parent }) => [{ part: parent.component + "-part" }] });
export const listNothing = defineHandler({ method: "GET", handler: () => { throw new Error("db is down"); } });
`,
  "server/index.ts": `export { getDoc, listDocs, listNothing, listParts } from "./docs.ts";\n`,
}

/** `/docs/:component` with `entries` of its own and a read of `framework`. */
const readingPages = (entries: string, extra: Record<string, string> = {}) => ({
  ...READING_SERVER,
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/docs/[component].ts": `import { param, read, searchParam } from "hamur/app";
import { getDoc, listDocs, listNothing } from "#server";
export const entries = ${entries};
export const reads = { doc: read(getDoc, { name: param("component"), framework: searchParam("framework") }) };
export default (params) => "<h1>" + params.component + "</h1>";`,
  ...extra,
})

test("the entries of a page, from a handler or a list, write its paths and a payload file for each query its reads take", async () => {
  for (const entries of [
    "listDocs",
    `[{ component: "dialog" }, { component: "dialog", framework: "vue" }, { component: "tabs" }]`,
  ]) {
    const { root } = await app(readingPages(entries), configFor("bun"))
    const lines = await buildLines(root)
    expect(lines).toContain("Prerender entries of /docs/:component: 2 paths, 1 query")
    for (const [file, doc] of [
      ["docs/dialog/_payload.json", "dialog in html"],
      ["docs/dialog/_search/framework~3Dvue/_payload.json", "dialog in vue"],
      ["docs/tabs/_payload.json", "tabs in html"],
    ] as const) {
      const { reads } = parse(await outFile(root, `public/${file}`).text()) as { reads: Record<string, unknown> }
      expect([file, reads["docs-component"]]).toEqual([file, { doc }])
    }
    expect((await outFile(root, "public/_payloads.json").json()).paths).toEqual([
      "/docs/dialog",
      "/docs/dialog?framework=vue",
      "/docs/tabs",
    ])
  }
})

test("the entries handler of a nested page gets each parent set", async () => {
  const { root } = await app(
    readingPages("listDocs", {
      "app/pages/docs/[component]/[part].ts": `import { listParts } from "#server";
export const entries = listParts;
export default (params) => "<h1>" + params.part + "</h1>";`,
    }),
    configFor("bun"),
  )
  await quietBuild(root)
  for (const component of ["dialog", "tabs"])
    expect(await outFile(root, `public/docs/${component}/${component}-part/index.html`).exists()).toBe(true)
})

test("on the static preset the entries of a page write one file per path, and a query is warned about", async () => {
  const { root } = await app(readingPages("listDocs"), configFor("static"))
  const lines = await buildLines(root)
  expect(lines).toContain(
    "entries of app/pages/docs/[component].ts lists a query, which the static preset does not read: a page has one file there, that of its path",
  )
  expect(await outFile(root, "public/docs/dialog/_payload.json").exists()).toBe(true)
  expect(await readdir(join(root, ".output/public/docs/dialog"))).not.toContain("_search")
})

test("a page's entries that list a query no read takes, another name or no param, or whose handler throws, fail the build naming the page", async () => {
  const file = "app/pages/docs/[component].ts"
  expect(await failure(readingPages(`[{ component: "dialog", frameworks: "vue" }]`))).toBe(
    diagnostic(
      "HAMUR_E1405",
      `entries of ${file} returned "frameworks", which is neither a param of /docs/:component nor a searchParam of its reads (framework)`,
    ),
  )
  expect(
    await failure({
      ...readingPages("[]"),
      [file]: `export const entries = [{ component: "dialog", framework: "vue" }];\nexport default () => "x";`,
    }),
  ).toBe(
    diagnostic(
      "HAMUR_E1407",
      `entries of ${file} lists the query "framework", but no read of the page or its layout takes searchParam("framework"), so the browser would never look for that file`,
    ),
  )
  expect(await failure(readingPages(`[{ framework: "vue" }]`))).toBe(
    diagnostic("HAMUR_E1401", `entries of ${file} returned an entry without "component"`),
  )
  expect(await failure(readingPages("listNothing"))).toBe(
    diagnostic("HAMUR_E1397", `entries of ${file} threw: db is down`),
  )
})

test("a page without params lists queries alone, and its file is read for each", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/about.ts": `import { read, searchParam } from "hamur/app";\nconst loadAbout = ({ lang }) => lang ?? null;\nexport const entries = [{ lang: "en" }, { lang: "de" }];\nexport const reads = { lang: read(loadAbout, { lang: searchParam("lang") }) };\n${PAGE_TEXT}`,
    },
    configFor("bun"),
  )
  await quietBuild(root)
  expect((await fileData(root, "about/_search/lang~3Dde/_payload.json")).reads.about).toEqual({ lang: "de" })
  expect((await outFile(root, "public/_payloads.json").json()).paths).toEqual(
    expect.arrayContaining(["/about", "/about?lang=de", "/about?lang=en"]),
  )
})

async function summaryOf(root: string): Promise<string | undefined> {
  const hamur = await createContext({ rootDir: root })
  await build(hamur)
  return hamur.prerenderSummary
}

const markedPages = (rules: string) => ({
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": `export const meta = { rules: { ${rules} } };\nexport default () => "<h1>about</h1>";`,
})

test("a page with meta.rules prerender true is written on a server preset and one without it is not; the build counts both", async () => {
  const { root } = await app(markedPages("prerender: true"), configFor("bun"))
  const summary = await summaryOf(root)
  expect(await outFile(root, "public/about/index.html").text()).toContain("<h1>about</h1>")
  expect(await outFile(root, "public/index.html").exists()).toBe(false)
  expect(summary).toBe("1 prerendered, 1 on demand")
})

test("the build summary is printed on the cloudflare preset", async () => {
  const { root } = await app(markedPages("prerender: true"), configFor("cloudflare"))
  expect(await summaryOf(root)).toBe("1 prerendered, 1 on demand")
})

test("the summary is printed when nothing was prerendered", async () => {
  const { root } = await app(markedPages("ssr: true"), configFor("bun"))
  expect(await summaryOf(root)).toBe("0 prerendered, 2 on demand")
})

test("a config rule on the page's own pattern beats meta.rules and the build says so", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/x.ts": `export const meta = { rules: { prerender: false } };\nexport default () => "<h1>x</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/x": { prerender: true } } }));`,
  )
  const lines = await buildLines(root)
  expect(await outFile(root, "public/x/index.html").exists()).toBe(true)
  expect(lines).toContain(diagnostic("HAMUR_W1233", 'routeRules["/x"] overrides meta.rules of app/pages/x.ts'))
})

test("hamur generate leaves a prerender: false page out, exits 0 and names it", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/dash.ts": `export const meta = { rules: { prerender: false } };\nexport default () => "<h1>dash</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  const { code, out, err } = await generate(root)
  expect(code).toBe(0)
  expect(out + err).toContain("Prerender left out 1 path (prerender: false or prerender.ignore): /dash")
  expect(await outFile(root, "public/dash/index.html").exists()).toBe(false)
  expect(await outFile(root, "public/index.html").exists()).toBe(true)
})

const staticPagesApp = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/team.ts": `export default () => "<h1>team</h1>";`,
  "app/pages/about.ts": readingPage("about"),
  "app/pages/off.ts": `export const meta = { rules: { ssr: false } };\nexport default () => "<h1>off</h1>";`,
  "app/pages/blog/[slug].ts": `export default (params) => "<h1>" + params.slug + "</h1>";`,
}

test("prerender.staticPages seeds the pages without params and without reads", async () => {
  const { root } = await app(
    staticPagesApp,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { staticPages: true } }));`,
  )
  const summary = await summaryOf(root)
  for (const path of ["index.html", "team/index.html"])
    expect(await outFile(root, `public/${path}`).exists()).toBe(true)
  for (const path of ["about/index.html", "off/index.html", "blog/a/index.html"])
    expect(await outFile(root, `public/${path}`).exists()).toBe(false)
  expect(summary).toBe("2 prerendered, 3 on demand")
})

test("prerender.staticPages leaves out a page with a load file", async () => {
  const { root } = await app(
    { ...staticPagesApp, ...plainPages("loaded"), "app/pages/loaded.load.ts": `export const load = () => ({});` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { staticPages: true } }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/team/index.html").exists()).toBe(true)
  expect(await outFile(root, "public/loaded/index.html").exists()).toBe(false)
})

test("prerender.staticPages leaves out a page that declares reads, in itself, in a slot or in a layout", async () => {
  const reading = `import { read } from "hamur/app";\nimport { getMe } from "#server";\nexport const reads = { me: read(getMe) };\n`
  const config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { staticPages: true } }));`
  const files = {
    ...staticPagesApp,
    "server/index.ts": `export { getMe } from "./me.ts";`,
    "server/me.ts": `import { defineHandler } from "hamur/server";\nexport const getMe = defineHandler({ method: "GET", handler: (_, { event }) => event.request.headers.get("cookie") });`,
  }
  const pages = await app(
    {
      ...files,
      "app/pages/me.ts": `${reading}export default () => "<h1>me</h1>";`,
      "app/pages/board.ts": `export default () => "<h1>board</h1>";`,
      "app/pages/board/@side/index.ts": `${reading}export default () => "<p>side</p>";`,
    },
    config,
  )
  await quietBuild(pages.root)
  expect(await outFile(pages.root, "public/team/index.html").exists()).toBe(true)
  for (const path of ["me", "board"])
    expect(await outFile(pages.root, `public/${path}/index.html`).exists()).toBe(false)
  const above = await app({ ...files, "app/layouts/default.ts": `${reading}export default () => "";` }, config)
  await quietBuild(above.root)
  expect(await outFile(above.root, "public/team/index.html").exists()).toBe(false)
})

test("without prerender.staticPages a server preset writes no unmarked page", async () => {
  const { root } = await app(staticPagesApp, configFor("bun"))
  await quietBuild(root)
  expect(await outFile(root, "public/team/index.html").exists()).toBe(false)
})

test("prerender.staticPages must be a boolean", async () => {
  const { root } = await app(
    staticPagesApp,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { staticPages: "yes" } }));`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow('prerender.staticPages must be a boolean (got "yes")')
})

test("meta.prerender is refused with the spelling to write", async () => {
  const message = await failure({
    "app/pages/index.ts": `export default () => "x";`,
    "app/pages/about.ts": `export const meta = { prerender: true };\nexport default () => "x";`,
  })
  expect(message).toContain(
    "meta.prerender in app/pages/about.ts is not a page meta key; write meta.rules: { prerender: true }",
  )
})

test("a dynamic page marked for prerender with no entries and no link is listed in a warning", async () => {
  const { root } = await app(
    {
      ...entryPages,
      "app/pages/blog/[slug].ts": `export const meta = { rules: { prerender: true } };\nexport default (params) => "<h1>" + params.slug + "</h1>";`,
    },
    configFor("bun"),
  )
  const lines = await buildLines(root)
  expect(lines).toContain(
    diagnostic(
      "HAMUR_W1206",
      'Prerender wrote no path for routes marked for prerender: /blog/:slug (app/pages/blog/[slug].ts); give them entries, link to them, or set prerender.onUnseenRoutes: "ignore"',
    ),
  )
})

const withFixed = () => withEntries(`[{ slug: "a" }, { slug: "b" }]`, "{ dynamicParams: false }")
const paramsFile = async (root: string) => {
  const dir = join(root, ".output/public/_hamur/params")
  const [id] = await readdir(dir)
  return Bun.file(join(dir, id!, "blog-slug.json"))
}

for (const preset of ["bun", "node", "cloudflare", "vercel", "netlify", "static"]) {
  test(`dynamicParams: false writes the sets to the params file and into the server bundle on the ${preset} preset`, async () => {
    const { root } = await app(withFixed(), configFor(preset))
    await quietBuild(root)
    expect(await (await paramsFile(root)).json()).toEqual({ names: ["slug"], sets: [["a"], ["b"]] })
    if (preset === "static") return
    const bundle = await outFile(root, "server/index.mjs").text()
    expect(bundle).toContain(JSON.stringify(JSON.stringify({ "blog-slug": { names: ["slug"], sets: [["a"], ["b"]] } })))
    expect(bundle).not.toContain("__HAMUR_FIXED_PARAMS__")
    if (preset === "vercel")
      expect(await Bun.file(join(root, ".vercel/output/functions/__hamur.func/index.mjs")).text()).toContain(
        '\\"sets\\":[[\\"a\\"],[\\"b\\"]]',
      )
    if (preset === "netlify")
      expect(await Bun.file(join(root, ".netlify/v1/functions/server/app/index.mjs")).text()).toContain(
        '\\"sets\\":[[\\"a\\"],[\\"b\\"]]',
      )
  })
}

test("dynamicParams: true, or none, writes no params file and leaves the server unrestricted", async () => {
  for (const meta of ["{ dynamicParams: true }", ""]) {
    const { root } = await app(withEntries(`[{ slug: "a" }]`, meta), configFor("bun"))
    await quietBuild(root)
    expect(await readdir(join(root, ".output/public/_hamur"))).not.toContain("params")
    expect(await outFile(root, "server/index.mjs").text()).not.toContain("__HAMUR_FIXED_PARAMS__")
  }
})

test("dynamicParams in a load file must be the literal true or false and needs entries", async () => {
  expect(
    await failure(
      withLoadFile(`export const entries = () => [];\nexport const dynamicParams = process.env.X === "1";`),
    ),
  ).toBe(diagnostic("HAMUR_E1026", "dynamicParams in app/pages/blog/[slug].load.ts must be the literal true or false"))
  expect(await failure(withLoadFile(`export const entries = () => [];\nexport const dynamicParams = 0;`))).toBe(
    diagnostic("HAMUR_E1026", "dynamicParams in app/pages/blog/[slug].load.ts must be the literal true or false"),
  )
  expect(await failure(withLoadFile(`export const load = () => ({});\nexport const dynamicParams = false;`))).toBe(
    diagnostic(
      "HAMUR_E1073",
      "app/pages/blog/[slug].load.ts exports dynamicParams, but has no entries to list its params",
    ),
  )
})

test("the summary counts a dynamicParams: false route as prerendered, not on demand", async () => {
  const fixed = await app(withFixed(), configFor("bun"))
  expect(await summaryOf(fixed.root)).toBe("2 prerendered, 1 on demand")
  const open = await app(withEntries(`[{ slug: "a" }, { slug: "b" }]`), configFor("bun"))
  expect(await summaryOf(open.root)).toBe("2 prerendered, 2 on demand")
})

test("a crawled link to an unlisted value is not written", async () => {
  const linking = {
    "app/pages/index.ts": `export default () => '<a href="/blog/a">a</a><a href="/blog/c">c</a>';`,
  }
  const { root } = await app({ ...withFixed(), ...linking }, configFor("static"))
  await quietBuild(root)
  expect(await outFile(root, "public/blog/a/index.html").exists()).toBe(true)
  expect(await outFile(root, "public/blog/c/index.html").exists()).toBe(false)
  const open = await app({ ...withEntries(`[{ slug: "a" }]`), ...linking }, configFor("static"))
  await quietBuild(open.root)
  expect(await outFile(open.root, "public/blog/c/index.html").exists()).toBe(true)
})

test("a path a server route answers is written though a dynamicParams: false page matches it too, not one a page of the same shape answers", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => '<a href="/og/blog/b.txt">b</a><a href="/en/blog/c">c</a>';`,
      "app/pages/[locale]/blog/[slug].ts": `export const entries = [{ locale: "en", slug: "a" }];\nexport const meta = { dynamicParams: false };\nexport default (params) => "<h1>" + params.slug + "</h1>";`,
      "/list.xml": `import { prerenderRoutes } from "hamur/server";\nexport default (event) => { prerenderRoutes(event, "/og/blog/a.txt"); return "<list/>"; };`,
      "/og/blog/**:path": `export default (event) => "image of " + event.url.pathname;`,
      "/:lang/blog/:id": `export default () => "data";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { routes: ["/list.xml"] } }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/og/blog/a.txt").text()).toBe("image of /og/blog/a.txt")
  expect(await outFile(root, "public/og/blog/b.txt").text()).toBe("image of /og/blog/b.txt")
  expect(await outFile(root, "public/en/blog/a/index.html").text()).toContain("<h1>a</h1>")
  expect(await outFile(root, "public/en/blog/c/index.html").exists()).toBe(false)
})

test("a layout's own address is written through its optional child, and not at all when the child does not list it", async () => {
  const files = (entries: string) => ({
    "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
    "app/pages/shop.ts": `export default () => "<h1>shop</h1>";`,
    "app/pages/shop/[[view]].ts": `export const entries = ${entries};\nexport const meta = { dynamicParams: false };\nexport default (params) => "<h2>" + (params.view ?? "all") + "</h2>";`,
  })
  const listed = await app(files(`[{}, { view: "a" }]`), configFor("static"))
  await quietBuild(listed.root)
  expect(await outFile(listed.root, "public/shop/index.html").text()).toContain("<h1>shop</h1><h2>all</h2>")
  expect(await outFile(listed.root, "public/shop/a/index.html").text()).toContain("<h1>shop</h1><h2>a</h2>")
  const bare = await app(files(`[{ view: "a" }]`), configFor("static"))
  await quietBuild(bare.root)
  expect(await outFile(bare.root, "public/shop/a/index.html").exists()).toBe(true)
  expect(await outFile(bare.root, "public/shop/index.html").exists()).toBe(false)
})

const listPages = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
  "app/pages/team/index.ts": `export default () => "<h1>team</h1>";`,
  "app/pages/blog/[slug].ts": `export default (params) => "<h1>post " + params.slug + "</h1>";`,
}

for (const preset of ["bun", "static"]) {
  test(`prerender.routes as a function gets the page paths without params and writes what it returns on the ${preset} preset`, async () => {
    const { root } = await app(
      listPages,
      `import { writeFileSync } from "node:fs";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", prerender: { routes: async ({ staticPaths }) => { writeFileSync(import.meta.dir + "/static-paths.json", JSON.stringify(staticPaths)); return [...staticPaths, "/blog/a"]; } } }));`,
    )
    await quietBuild(root)
    expect(await Bun.file(join(root, "static-paths.json")).json()).toEqual(["/", "/about", "/team"])
    for (const path of ["index.html", "about/index.html", "team/index.html"])
      expect(await outFile(root, `public/${path}`).exists()).toBe(true)
    expect(await outFile(root, "public/blog/a/index.html").text()).toContain("<h1>post a</h1>")
  })
}

test("with ssr: false the listed paths hold markup, every other path is the 200.html shell", async () => {
  const { root } = await app(
    listPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ssr: false, prerender: { crawl: false, routes: async () => ["/about", "/blog/a"] } }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/about/index.html").text()).toContain("<h1>about</h1>")
  expect(await outFile(root, "public/blog/a/index.html").text()).toContain("<h1>post a</h1>")
  expect(await outFile(root, "public/x/index.html").exists()).toBe(false)
  const shell = await outFile(root, "public/200.html").text()
  expect(shell).toContain('"serverRendered":false')
  expect(shell).not.toContain("<h1>")
})

test("200.html preloads the entry and what every page starts with, not the page of /", async () => {
  for (const ssr of [false, true]) {
    const { root } = await app(
      { ...listPages, "app/app.ts": `export default () => "<div>root</div>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ssr: ${ssr} }));`,
    )
    const hamur = await createContext({ rootDir: root })
    await build(hamur)
    const { entry, app: modules, root: appRoot, routes } = hamur.manifest
    const home = await outFile(root, "public/index.html").text()
    const shell = await outFile(root, "public/200.html").text()
    const preload = (url: string) => `<link rel="modulepreload" href="${url}"`
    expect(routes.index!.js.length).toBeGreaterThan(0)
    for (const url of routes.index!.js) {
      expect(home).toContain(preload(url))
      expect(shell).not.toContain(preload(url))
    }
    for (const url of [entry, ...modules!.js, ...appRoot!.js]) expect(shell).toContain(preload(url))
  }
})

test("withoutPagePreloads drops the files and the page scripts of a page, and keeps shared chunks and what is not the build's", () => {
  const link = (url: string, extra = "") => `<link rel="modulepreload" href="${url}"${extra}>`
  const manifest = {
    publicPath: "/_hamur/",
    entry: "/_hamur/entry.js",
    css: [],
    app: { js: ["/_hamur/app.js"], css: [] },
    plugins: { js: ["/_hamur/plugin.js"], css: [] },
    root: { js: ["/_hamur/root.js"], css: [] },
    routes: { index: { js: ["/_hamur/home.js"], css: [] } },
    pageScripts: { index: [{ source: "app/menu.ts", url: "/_hamur/menu.js" }] },
    chunks: {
      urls: [
        "/_hamur/app.js",
        "/_hamur/home.js",
        "/_hamur/only.js",
        "/_hamur/plugin.js",
        "/_hamur/root.js",
        "/_hamur/ui.js",
      ],
      keys: ["", "", "", "", "", ""],
      imports: [[], [2, 5], [], [], [5], []],
    },
  }
  const kept = ["entry", "app", "plugin", "ui", "root"].map((name) => `/_hamur/${name}.js`)
  const page = ["home", "only", "menu"].map((name) => `/_hamur/${name}.js`)
  const low = ' fetchpriority="low"'
  const html = (urls: string[]) => `<head>${urls.map((url) => link(url, low)).join("")}${link("/mine.js")}</head>`
  expect(withoutPagePreloads(html([...kept, ...page]), manifest)).toBe(html(kept))
  const pin = (urls: string[]) => urls.map((url) => `${url}?dpl=dpl_1`)
  expect(withoutPagePreloads(html(pin([...kept, ...page])), { ...manifest, deploymentId: "dpl_1" })).toBe(
    html(pin(kept)),
  )
})

test("with ssr: false _payloads.json names the pages whose file holds something, such as their reads, or that redirected, and nothing else", async () => {
  const { root } = await app(
    {
      ...listPages,
      "app/pages/old.ts": `export default () => "<h1>old</h1>";`,
      "app/pages/news.ts": readingPage("news"),
      "app/plugins/state.server.ts": `export default (app) => { app.state.set("s", "from-build"); };`,
      "middleware old": `export default (event) => { if (event.url.pathname === "/old") return new Response(null, { status: 302, headers: { location: "/about" } }); };`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ssr: false, prerender: { crawl: false, routes: ["/about", "/blog/a"] } }));`,
  )
  await quietBuild(root)
  expect(parse(await outFile(root, "public/news/_payload.json").text())).toMatchObject({
    reads: { news: { page: { at: "news" } } },
  })
  expect(await outFile(root, "public/old/_payload.json").exists()).toBe(false)
  const list = await outFile(root, "public/_payloads.json").json()
  expect(list.paths).toEqual(["/about", "/blog/a", "/news", "/old"])
  expect(list.empty).toBeUndefined()
})

test("with ssr: false _payloads.json names a page whose file holds the value of a read, and not one whose file holds nothing", async () => {
  const { root } = await app(
    {
      ...listPages,
      "app/pages/news.ts": readingPage("news"),
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ssr: false, prerender: { crawl: false, routes: ["/about", "/news"] } }));`,
  )
  await quietBuild(root)
  expect((await fileData(root, "news/_payload.json")).reads).toEqual({ news: { page: { at: "news" } } })
  expect((await outFile(root, "public/_payloads.json").json()).paths).toEqual(["/news"])
})

test("with ssr: false _payloads.json does not name a page with a load, whose file is written", async () => {
  const { root } = await app(
    {
      ...listPages,
      "app/pages/news.ts": `export default () => "<h1>news</h1>";`,
      "app/pages/news.load.ts": `export const load = () => ({ from: "load" });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ssr: false }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/news/_payload.json").exists()).toBe(true)
  expect((await outFile(root, "public/_payloads.json").json()).paths).not.toContain("/news")
})

test("the loading template is in 200.html and in a shell page, and not in a page that holds markup", async () => {
  const loader = '<div id="__hamur_loader"><p>wait</p></div>'
  const { root } = await app(
    { ...listPages, "app/spa-loading-template.html": "<p>wait</p>" },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ssr: false, routeRules: { "/about": { ssr: false } }, prerender: { crawl: false, routes: ["/about", "/team"] } }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/200.html").text()).toContain(
    `</div>${loader}<script type="application/json" id="__hamur_payload">`,
  )
  expect(await outFile(root, "public/about/index.html").text()).toContain(
    `</div>${loader}<script type="application/json" id="__hamur_payload">`,
  )
  expect(await outFile(root, "public/team/index.html").text()).not.toContain('id="__hamur_loader"')
})

test("a page that reads window at import is written as a shell with its title under meta.ssr: false, and fails where it is rendered", async () => {
  const editor = (meta: string) => ({
    ...listPages,
    "app/pages/editor.ts": `export const meta = ${meta}; const width = window.innerWidth; export default () => "<h1>" + width + "</h1>";`,
  })
  const { root } = await app(
    editor('{ ssr: false, head: { title: "Editor" } }'),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  await quietBuild(root)
  const shell = await outFile(root, "public/editor/index.html").text()
  expect(shell).toContain("<title>Editor</title>")
  expect(shell).toContain('"serverRendered":false')
  const listed = await app(
    editor('{ head: { title: "Editor" } }'),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ssr: false, prerender: { crawl: false, routes: ["/editor"] } }));`,
  )
  await expect(quietBuild(listed.root)).rejects.toThrow("Prerender failed for 1 route:\n  /editor: 500")
})

test("with ssr: false a listed path whose rule says ssr: false stays a shell", async () => {
  const { root } = await app(
    listPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ssr: false, routeRules: { "/about": { ssr: false } }, prerender: { crawl: false, routes: ["/about", "/team"] } }));`,
  )
  await quietBuild(root)
  expect(await outFile(root, "public/about/index.html").text()).not.toContain("<h1>about</h1>")
  expect(await outFile(root, "public/team/index.html").text()).toContain("<h1>team</h1>")
})

test("a throwing function and a result that is not a list of paths fail the build with their message", async () => {
  const run = async (body: string) => {
    const { root } = await app(
      listPages,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ${body} } }));`,
    )
    try {
      await build(await createContext({ rootDir: root }))
      return ""
    } catch (error) {
      return (error as Error).message
    }
  }
  expect(await run(`() => { throw new Error("no list"); }`)).toBe(
    diagnostic("HAMUR_E1410", "prerender.routes() threw: no list"),
  )
  expect(await run(`() => "about"`)).toBe(
    diagnostic("HAMUR_E1411", 'prerender.routes() must return an array of paths starting with "/" (got "about")'),
  )
  expect(await run(`async () => ["about"]`)).toBe(
    diagnostic("HAMUR_E1412", 'prerender.routes() returned "about"; each path starts with "/"'),
  )
  expect(await run(`() => [3]`)).toBe(
    diagnostic("HAMUR_E1412", 'prerender.routes() returned 3; each path starts with "/"'),
  )
})

test("prerender.routes that is neither a list nor a function is refused", async () => {
  const { root } = await app(
    listPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: "/about" } }));`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    'prerender.routes must be an array of paths starting with "/" or a function returning one (got "/about")',
  )
})

test("pageIds reads id attributes and <a name>, not scripts, comments or other names", () => {
  const html = `<h1 id="top-h">a</h1><div data-id="no" ID='single'></div><a name="old">x</a><input name="field"><!-- <p id="c"> --><script>const s = '<p id="s">';</script><p id=bare title="x id=y">&amp;</p><span id="a&amp;b"></span>`
  expect([...pageIds(html)].sort()).toEqual(["a&b", "bare", "old", "single", "top-h"])
})

test("linkFragment skips an empty fragment, top and a text directive, and decodes the rest", () => {
  const from = "http://localhost/"
  expect(linkFragment("/a#team", from)).toBe("team")
  expect(linkFragment("#%C3%A7al%C4%B1", from)).toBe("çalı")
  expect(linkFragment("/a#", from)).toBeUndefined()
  expect(linkFragment("/a#top", from)).toBeUndefined()
  expect(linkFragment("/a#:~:text=hi", from)).toBeUndefined()
  expect(linkFragment("/a", from)).toBeUndefined()
})

const idPages = {
  "app/pages/index.ts": `export default () => '<a href="/about#nope">n</a><a href="/about#team">t</a><a href="#here">h</a><a href="#gone">g</a><a href="/about#top">top</a><h1 id="here">home</h1>';`,
  "app/pages/about.ts": `export default () => '<h2 id="team">team</h2>';`,
}

test("a link to an id the written page lacks warns with the page, the link and the id", async () => {
  const { root } = await app(
    idPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  const lines = await buildLines(root)
  expect(lines).toContain(
    diagnostic(
      "HAMUR_W1215",
      '/ links to /#gone, but / has no element with id "gone"\n/ links to /about#nope, but /about has no element with id "nope"',
    ),
  )
})

test("prerender.onMissingId fail throws the lines, ignore says nothing", async () => {
  const strict = await app(
    idPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { onMissingId: "fail" } }));`,
  )
  await expect(build(await createContext({ rootDir: strict.root }))).rejects.toThrow(
    '/ links to /about#nope, but /about has no element with id "nope"',
  )
  const quiet = await app(
    idPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { onMissingId: "ignore" } }));`,
  )
  expect((await buildLines(quiet.root)).filter((line) => line.includes("has no element"))).toEqual([])
})

const unseenPages = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/blog/[slug].ts": `export default (params) => "<h1>" + params.slug + "</h1>";`,
}
const UNSEEN =
  'Prerender wrote no path for routes marked for prerender: /blog/:slug (app/pages/blog/[slug].ts); give them entries, link to them, or set prerender.onUnseenRoutes: "ignore"'

test("on the static preset a dynamic route without entries is unseen: warned by default, thrown under fail, silent under ignore", async () => {
  const warned = await app(
    unseenPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  const lines = await buildLines(warned.root)
  expect(lines).toContain(diagnostic("HAMUR_W1206", UNSEEN))
  expect(lines.some((line) => line.includes("skipped dynamic routes"))).toBe(false)
  const strict = await app(
    unseenPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { onUnseenRoutes: "fail", failOnError: false } }));`,
  )
  await expect(build(await createContext({ rootDir: strict.root }))).rejects.toThrow(UNSEEN)
  const quiet = await app(
    unseenPages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { onUnseenRoutes: "ignore" } }));`,
  )
  expect((await buildLines(quiet.root)).some((line) => line.includes("wrote no path"))).toBe(false)
})

test("a prerender: true dynamic route without entries fails a server preset under fail and names the route", async () => {
  const files = {
    ...unseenPages,
    "app/pages/blog/[slug].ts": `export const meta = { rules: { prerender: true } };\nexport default (params) => "<h1>" + params.slug + "</h1>";`,
  }
  const { root } = await app(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { onUnseenRoutes: "fail" } }));`,
  )
  await expect(build(await createContext({ rootDir: root }))).rejects.toThrow(UNSEEN)
})

const errorApp = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
  "app/error.ts": `export default ({ error }) => "<h1 id='e'>error " + error.status + "</h1>";`,
}

test("errorPages writes each status through the app error page and leaves out one that is not an error status", async () => {
  const { root } = await app(
    errorApp,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { errorPages: [500, 404, 302, 500] } }));`,
  )
  const lines = await buildLines(root)
  expect(await outFile(root, "public/404.html").text()).toContain("error 404")
  expect(await outFile(root, "public/500.html").text()).toContain("error 500")
  expect(await outFile(root, "public/302.html").exists()).toBe(false)
  expect(lines.filter((line) => line.includes("prerender.errorPages"))).toEqual([
    diagnostic("HAMUR_W1214", "prerender.errorPages: 302 is not an error status; it is left out"),
  ])
})

test("errorPages defaults to 404.html, true is the default and false writes none", async () => {
  for (const [value, expected] of [
    ["undefined", true],
    ["true", true],
    ["false", false],
  ] as const) {
    const { root } = await app(
      errorApp,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { errorPages: ${value} } }));`,
    )
    await buildLines(root)
    expect(await outFile(root, "public/404.html").exists()).toBe(expected)
    expect(await outFile(root, "public/500.html").exists()).toBe(false)
  }
})

test("a set errorPages on a preset that does not prerender everything warns once", async () => {
  const { root } = await app(
    errorApp,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { errorPages: [404, 500] } }));`,
  )
  const lines = await buildLines(root)
  expect(lines.filter((line) => line.includes("prerender.errorPages"))).toEqual([
    diagnostic(
      "HAMUR_W1204",
      "prerender.errorPages is read by the static preset; on the bun preset the server renders error pages",
    ),
  ])
  const plain = await app(
    errorApp,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  expect((await buildLines(plain.root)).filter((line) => line.includes("prerender.errorPages"))).toEqual([])
})

const redirectApp = {
  "app/pages/index.ts": `export default () => '<a href="/old">old</a>';`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
}
const redirectRules = `routeRules: { "/old": { redirect: { to: "/about", status: 301 } } }`

test("app/redirect renders every redirect page with from, to and status", async () => {
  const { root } = await app(
    {
      ...redirectApp,
      "app/redirect.ts": `export default ({ from, to, status }) => '<meta http-equiv="refresh" content="0; url=' + to + '"><p id="r">' + from + ' ' + to + ' ' + status + '</p>';`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ${redirectRules} }));`,
  )
  await buildLines(root)
  const page = await outFile(root, "public/old/index.html").text()
  expect(page).toContain('<p id="r">/old /about 301</p>')
  expect(page).not.toContain("Redirecting")
})

test("app/redirect output without a meta refresh to the target fails the build", async () => {
  const { root } = await app(
    { ...redirectApp, "app/redirect.ts": `export default ({ to }) => "<p>moved to " + to + "</p>";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ${redirectRules} }));`,
  )
  await expect(buildLines(root)).rejects.toThrow("app/redirect must render a meta refresh to /about (for /old)")
})

test("a meta refresh to another target fails the build, and an entity-escaped target passes", async () => {
  const wrong = await app(
    {
      ...redirectApp,
      "app/redirect.ts": `export default () => '<meta http-equiv="refresh" content="0; url=/elsewhere">';`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ${redirectRules} }));`,
  )
  await expect(buildLines(wrong.root)).rejects.toThrow("app/redirect must render a meta refresh to /about (for /old)")
  const escaped = await app(
    {
      ...redirectApp,
      "app/redirect.ts": `export default ({ to }) => '<meta http-equiv="refresh" content="0; url=' + to.replace(/\\//g, "&#x2F;") + '">';`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ${redirectRules} }));`,
  )
  await buildLines(escaped.root)
  expect(await outFile(escaped.root, "public/old/index.html").text()).toContain("&#x2F;about")
})

test("refreshesTo reads http-equiv and content in any order and quoting", () => {
  expect(refreshesTo(`<meta content="0; url=/a?x=1&amp;y=2" http-equiv="Refresh">`, "/a?x=1&y=2")).toBe(true)
  expect(refreshesTo(`<meta http-equiv=refresh content='0;URL="/b"'>`, "/b")).toBe(true)
  expect(refreshesTo(`<meta http-equiv="refresh" content="0; url=/b">`, "/c")).toBe(false)
  expect(refreshesTo(`<meta name="refresh" content="0; url=/b">`, "/b")).toBe(false)
})

const islandAdapter = `import { renderServerIsland } from "hamur/adapter";
export async function render(ctx) {
  const parts = [];
  for (const entry of ctx.tree.components) {
    const out = typeof entry.component === "function" ? entry.component({ ...ctx.route.params, ...entry.props }) : String(entry.component);
    if (typeof out !== "object" || out === null) {
      parts.push(out);
      continue;
    }
    const { name, uid } = await renderServerIsland(ctx.app, "a", out.island).attributes;
    parts.push(\`<hamur-server-island name="\${name}" uid="\${uid}"><p>loading</p></hamur-server-island>\`);
  }
  return { body: parts.join("") };
}`
const islandFiles = {
  "node_modules/@hamur/adapter-fake/server.js": islandAdapter,
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/cart.ts": `export default () => ({ island: "Cart" });`,
  "app/server-islands/Cart.ts": `export default () => "<p>your cart</p>";`,
}

test("a prerendered page keeps its server island dynamic; the static preset refuses a page that renders one", async () => {
  const served = await app(
    islandFiles,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", islands: true, routeRules: { "/cart": { prerender: true } } }));`,
  )
  await build(await createContext({ rootDir: served.root }))
  const html = await Bun.file(join(served.root, ".output/public/cart/index.html")).text()
  expect(html).toContain('<hamur-server-island name="Cart" uid="s0"><p>loading</p></hamur-server-island>')
  expect(html).not.toContain("your cart")
  const site = await app(
    islandFiles,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", islands: true }));`,
  )
  await expect(build(await createContext({ rootDir: site.root }))).rejects.toThrow(
    "Server islands need a server preset (page /cart uses Cart)",
  )
})

test("the static preset refuses a server island in the 404 page too", async () => {
  const site = await app(
    {
      ...islandFiles,
      "app/pages/cart.ts": `export default () => "<h1>cart</h1>";`,
      "app/pages/_not-found.ts": `export default () => ({ island: "Cart" });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", islands: true }));`,
  )
  await expect(build(await createContext({ rootDir: site.root }))).rejects.toThrow(
    "Server islands need a server preset (page /404.html uses Cart)",
  )
})

/** A page named `name` with `rules` that reads the handler `reader`, or `own`, a function of the page. */
const userPage = (name: string, rules: string, own?: string) =>
  `import { notFound, read } from "hamur/app";\nimport { reader } from "#server";\n${own ? `const loadUser = ${own};\n` : ""}export const meta = { rules: { ${rules} } };\nexport const reads = { user: read(${own ? "loadUser" : "reader"}) };\nexport default () => "<h1>${name}</h1>";`

const staticPage = (handler?: string, own?: string) => ({
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/x.ts": userPage("x", "ensureStatic: true, prerender: true", own),
  "server/reader.ts": `import { defineHandler, getCookie, getRequestHeader } from "hamur/server";\n${handler ?? 'export const reader = defineHandler({ method: "GET", handler: () => null });'}`,
  "server/index.ts": `export { reader } from "./reader.ts";`,
})

test("an ensureStatic page that reads a handler that reads the cookie fails the build naming the page and the read", async () => {
  const handler = `export const reader = defineHandler({ method: "GET", handler: (_input: void, { event }) => getCookie(event, "x") ?? null });`
  const { root } = await app(
    staticPage(handler),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const error = await build(await createContext({ rootDir: root })).then(
    () => "",
    (thrown) => String(thrown),
  )
  expect(error).toContain('/x: app/pages/x.ts reads the cookie "x"; a static page cannot read the request')
  expect(error).not.toContain("/x: 500")
})

test("a header read in a helper the handler calls counts, and the same page without the rule builds", async () => {
  const handler = `const user = (event) => getRequestHeader(event, "authorization");\nexport const reader = defineHandler({ method: "GET", handler: (_input: void, { event }) => user(event) ?? null });`
  const { root } = await app(
    {
      ...staticPage(handler),
      "app/pages/y.ts": userPage("y", "prerender: true"),
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const error = await build(await createContext({ rootDir: root })).then(
    () => "",
    (thrown) => String(thrown),
  )
  expect(error).toContain('/x: app/pages/x.ts reads the header "authorization"; a static page cannot read the request')
  expect(error).not.toContain("/y:")
})

test("a page without ensureStatic that called the handler first does not hide its header read from an ensureStatic page", async () => {
  const handler = `export const reader = defineHandler({ method: "GET", handler: (_input: void, { event }) => getRequestHeader(event, "authorization") ?? null });`
  const { root } = await app(
    {
      ...staticPage(handler, '() => { globalThis.prerenderOrder?.push("x"); return reader(); }'),
      "app/pages/a.ts": userPage(
        "a",
        "prerender: true",
        '() => { globalThis.prerenderOrder = ["a"]; return reader(); }',
      ),
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { concurrency: 1 } }));`,
  )
  const order = globalThis as { prerenderOrder?: string[] }
  const error = await build(await createContext({ rootDir: root })).then(
    () => "",
    (thrown) => String(thrown),
  )
  const loaded = order.prerenderOrder
  delete order.prerenderOrder
  expect(loaded).toEqual(["a", "x"])
  expect(error).toContain('/x: app/pages/x.ts reads the header "authorization"; a static page cannot read the request')
  expect(error).not.toContain("/a:")
})

test("a handler that reads event.request.headers directly fails the build", async () => {
  const handler = `export const reader = defineHandler({ method: "GET", handler: (_input: void, { event }) => event.request.headers.get("cookie") });`
  const { root } = await app(
    staticPage(handler),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const error = await build(await createContext({ rootDir: root })).then(
    () => "",
    (thrown) => String(thrown),
  )
  expect(error).toContain('/x: app/pages/x.ts reads the header "cookie"; a static page cannot read the request')
})

test("a static page that reads nothing builds, and a rule on a path that is not prerendered warns", async () => {
  const files = staticPage()
  const { root } = await app(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/nowhere": { ensureStatic: true } } }));`,
  )
  const warnings = await quietBuild(root)
  expect(await outFile(root, "public/x/index.html").text()).toContain("<h1>x</h1>")
  expect(
    warnings.some((line) =>
      line.includes(
        diagnostic("HAMUR_W1205", 'routeRules["/nowhere"].ensureStatic has no effect: the path is not prerendered'),
      ),
    ),
  ).toBe(true)
  expect(warnings.some((line) => line.includes('routeRules["/x"].ensureStatic'))).toBe(false)
})

test("an ensureStatic page that answers 404 fails the build", async () => {
  const { root } = await app(
    staticPage(undefined, "() => notFound()"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await expect(build(await createContext({ rootDir: root }))).rejects.toThrow("/x: 404")
})

test("the prerender reports its pages to the progress function the context was made with", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
    },
    configFor("static"),
  )
  const seen: unknown[] = []
  const hamur = await createContext({
    rootDir: root,
    progress(label, total, unit) {
      seen.push({ label, total, unit })
      return { update: (done) => void seen.push(done), stop: () => void seen.push("stop") }
    },
  })
  await build(hamur)
  expect(seen[0]).toEqual({ label: "Prerendering", total: 2, unit: "pages" })
  expect(seen.slice(1)).toEqual([1, 2, "stop"])
})

test("a context made without progress prerenders with a no-op", async () => {
  const { root } = await app({ "app/pages/index.ts": `export default () => "<h1>home</h1>";` }, configFor("static"))
  const hamur = await createContext({ rootDir: root })
  expect(hamur.progress("Prerendering", 1).update(1)).toBeUndefined()
  await build(hamur)
})

test("the payload file of a fully hydrated page names the islands it rendered that start at once, sorted; an island page and a page with none name none", async () => {
  const fixture = await buildFixture("islands-host-html", {
    config: {
      islands: true,
      experimental: { islandLibraries: ["react", "svelte"] },
      routeRules: Object.fromEntries(["/two", "/none", "/isle"].map((path) => [path, { prerender: true }])),
    },
    prepare: async (root) => {
      const imports = `import { island } from "@hamur/adapter-html";\nimport First from "#app/islands/react/Counter";\nimport Second from "#app/islands/svelte/Counter";\n`
      await Bun.write(
        join(root, "app/pages/two.ts"),
        `${imports}export default () => "<main><h1>Two</h1>" + island(First, { start: 1, label: "React" }, { on: "visible" }) + island(Second, { start: 2, label: "Svelte" }, { on: "load" }) + "</main>";`,
      )
      await Bun.write(join(root, "app/pages/none.ts"), `export default () => "<main><h1>None</h1></main>";`)
      await Bun.write(
        join(root, "app/pages/isle.ts"),
        `${imports}export const meta = { hydrate: "islands" };\nexport default () => "<main><h1>Isle</h1>" + island(First, { start: 3, label: "React" }) + "</main>";`,
      )
    },
  })
  try {
    const output = (file: string) => Bun.file(join(fixture.root, ".output/public", file))
    const keysOf = async (page: string) => {
      const file = output(`${page}/_payload.json`)
      return (await file.exists()) ? (parse(await file.text()) as { islandKeys?: unknown }).islandKeys : undefined
    }
    expect(await keysOf("two")).toEqual([
      "island-directives/visible",
      "island-libraries/svelte",
      "islands/svelte/Counter",
    ])
    expect(await output("none/_payload.json").exists()).toBe(true)
    expect(await keysOf("none")).toBeUndefined()
    expect(await keysOf("isle")).toBeUndefined()
    const document = await output("two/index.html").text()
    expect(document).toContain("<h1>Two</h1>")
    expect(document).not.toContain("islandKeys")
  } finally {
    await fixture.close()
  }
})
