import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { BYPASS_APP, expectBypassed, serverCode } from "../../../../tests/utils/file-only.ts"
import type { RouteRecord } from "../scan/types.ts"
import { build } from "./build.ts"
import { createContext, type HamurContext } from "./context.ts"
import { fileOnlyRecords, onDemandCall, type OnDemandCall, type WrittenPages } from "./file-only.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

let app: FakeApp | undefined
afterEach(() => app?.cleanup())

const PAGES = {
  "app/pages/index.ts": `export default () => "home";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
}

const written = (...paths: string[]): WrittenPages => ({
  pages: paths.map((path) => ({ path, status: 200, file: `${path.slice(1)}/index.html` })),
  payloads: paths,
})

async function decide(
  files: Record<string, string>,
  config: string,
  done: WrittenPages,
  onDemand: OnDemandCall | null = null,
  prepare?: (hamur: HamurContext) => void,
) {
  app = await createApp(
    { ...PAGES, ...files },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => (${config}));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  prepare?.(hamur)
  const { records, kept } = await fileOnlyRecords(hamur, done, onDemand)
  return { paths: [...records].map((route) => route.path).sort(), kept }
}

test("a prerendered static page is file-only; a page that was not written is not", async () => {
  const { paths, kept } = await decide({}, `{ framework: "fake", preset: "bun" }`, written("/about"))
  expect(paths).toEqual(["/about"])
  expect(kept).toEqual([])
})

test("on the cloudflare and node presets a prerendered page is file-only too", async () => {
  for (const preset of ["cloudflare", "node"]) {
    const { paths } = await decide({}, `{ framework: "fake", preset: "${preset}" }`, written("/about"))
    expect([preset, paths]).toEqual([preset, ["/about"]])
    await app?.cleanup()
  }
})

test("each condition that renders a page at request time keeps it, with its reason", async () => {
  const cases: Array<[string, Record<string, string>, string, OnDemandCall | null, string]> = [
    [
      "site.tenants",
      {},
      `{ framework: "fake", preset: "bun", site: { url: "https://a.com", tenants: [{ hosts: ["b.com"], url: "https://b.com" }] } }`,
      null,
      "site.tenants",
    ],
    [
      "runtimeBaseURL",
      {},
      `{ framework: "fake", preset: "bun", experimental: { runtimeBaseURL: true } }`,
      null,
      "experimental.runtimeBaseURL",
    ],
    ["draft mode", {}, `{ framework: "fake", preset: "bun" }`, "useDraftMode", "useDraftMode"],
    ["bypassCache", {}, `{ framework: "fake", preset: "bun" }`, "bypassCache", "bypassCache"],
    ["swr", {}, `{ framework: "fake", preset: "bun", routeRules: { "/about": { swr: 60 } } }`, null, "route rule swr"],
    [
      "when",
      {},
      `{ framework: "fake", preset: "bun", routeRules: { "/about": [{ when: { has: [{ type: "cookie", key: "x" }] }, headers: { "x-a": "1" } }] } }`,
      null,
      "route rule /about has a when entry",
    ],
    [
      "method",
      {},
      `{ framework: "fake", preset: "bun", routeRules: { "GET /about": { headers: { "x-a": "1" } } } }`,
      null,
      "route rule GET /about has a method",
    ],
    [
      "alias",
      { "app/pages/about.ts": `export const meta = { alias: ["/old-about"] };\nexport default () => "about";` },
      `{ framework: "fake", preset: "bun" }`,
      null,
      "/old-about was not written",
    ],
    ["vercel", {}, `{ framework: "fake", preset: "vercel" }`, null, "preset vercel cannot answer a page's file"],
  ]
  for (const [name, files, config, onDemand, reason] of cases) {
    const { paths, kept } = await decide(files, config, written("/about"), onDemand)
    expect([name, paths, kept]).toEqual([name, [], [{ path: "/about", reason }]])
    await app?.cleanup()
  }
})

test("a page with params and no dynamicParams = false is kept; one whose fixed entries were all written is file-only", async () => {
  const open = await decide(
    { "app/pages/post/[slug].ts": `export default () => "post";` },
    `{ framework: "fake", preset: "bun" }`,
    written("/about", "/post/a"),
  )
  expect(open.paths).toEqual(["/about"])
  expect(open.kept).toEqual([{ path: "/post/:slug", reason: "params without dynamicParams = false" }])
  await app?.cleanup()

  app = await createApp(
    {
      ...PAGES,
      "app/pages/post/[slug].ts": `export const entries = [{ slug: "a" }, { slug: "b" }];\nexport const meta = { dynamicParams: false };\nexport default () => "post";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const post = hamur.routes.find((route) => route.path === "/post/:slug")!
  hamur.fixedParams = { [post.name]: { names: ["slug"], sets: [["a"], ["b"]] } }
  const some = await fileOnlyRecords(hamur, written("/post/a"), null)
  expect(some.kept).toEqual([{ path: "/post/:slug", reason: "/post/b was not written" }])
  const all = await fileOnlyRecords(hamur, written("/post/a", "/post/b"), null)
  expect([...all.records].map((route) => route.path)).toEqual(["/post/:slug"])
})

test("a page with reads and entries of its own leaves once every path it lists was written, and stays while one is missing", async () => {
  app = await createApp(
    {
      ...PAGES,
      "app/pages/post/[slug].ts": `import { param, read } from "hamur/app";
import { getPost, listSlugs } from "#server";
export const meta = { dynamicParams: false };
export const entries = listSlugs;
export const reads = { post: read(getPost, { slug: param("slug") }) };
export default () => "post";`,
      "app/pages/tag/[tag].ts": `export const entries = [{ tag: "x" }];\nexport default () => "tag";`,
      "app/pages/post/_not-found.ts": `export default () => "missing";`,
      "server/posts.ts": `import { defineHandler } from "hamur/server";
export const getPost = defineHandler({ method: "GET", handler: () => 1 });
export const listSlugs = defineHandler({ method: "GET", handler: () => [{ slug: "a" }, { slug: "b" }] });`,
      "server/index.ts": `export { getPost, listSlugs } from "./posts.ts";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const post = hamur.routes.find((route) => route.path === "/post/:slug")!
  const unlisted = await fileOnlyRecords(hamur, written("/post/a", "/post/b", "/tag/x"), null)
  expect([...unlisted.records]).toEqual([])
  hamur.fixedParams = { [post.name]: { names: ["slug"], sets: [["a"], ["b"]] } }
  const some = await fileOnlyRecords(hamur, written("/post/a", "/tag/x"), null)
  expect([...some.records]).toEqual([])
  expect(some.kept).toContainEqual({ path: "/post/:slug", reason: "/post/b was not written" })
  const all = await fileOnlyRecords(hamur, written("/post/a", "/post/b", "/tag/x"), null)
  expect([...all.records].map((route) => route.path)).toEqual(["/post/:slug"])
  expect(all.kept).toEqual([{ path: "/tag/:tag", reason: "params without dynamicParams = false" }])
})

const DOCS = {
  "app/pages/docs.ts": `export default () => "docs layout";`,
  "app/pages/docs/index.ts": `export default () => "docs";`,
  "app/pages/docs/a.ts": `export default () => "a";`,
  "app/pages/docs/_not-found.ts": `export default () => "missing";`,
  "app/pages/shop.ts": `export default () => "shop";`,
  "app/pages/shop/a.ts": `export default () => "a";`,
  "app/pages/shop/_not-found.ts": `export default () => "missing";`,
}

test("a not-found component keeps no page: the pages under it and their layout leave the bundle", async () => {
  const { paths, kept } = await decide(
    DOCS,
    `{ framework: "fake", preset: "bun" }`,
    written("/docs", "/docs/a", "/shop", "/shop/a"),
  )
  expect(paths).toEqual(["/docs", "/docs", "/docs/a", "/shop", "/shop/a"])
  expect(kept).toEqual([])
})

test('under notFoundMode "fuzzy" a page whose not-found component shows in its Outlet stays, and the pages below it leave', async () => {
  const { paths, kept } = await decide(
    DOCS,
    `{ framework: "fake", preset: "bun", app: { notFoundMode: "fuzzy" } }`,
    written("/docs", "/docs/a", "/shop", "/shop/a"),
  )
  expect(paths).toEqual(["/docs", "/docs/a", "/shop/a"])
  expect(kept).toEqual([{ path: "/shop", reason: "a URL below it that matches no page renders it" }])
})

const guidePage = (meta = "{ dynamicParams: false }") =>
  `export const entries = [{ slug: "a" }];\nexport const meta = ${meta};\nexport default () => "post";`

/** Decides `/guide/:slug` with `dynamicParams = false` and its one entry written, under `/guide`. */
async function decideGuide(files: Record<string, string>, change?: (slug: RouteRecord) => void) {
  app = await createApp(
    {
      ...PAGES,
      "app/pages/guide.ts": `export default () => "guide";`,
      "app/pages/guide/[slug].ts": guidePage(),
      ...files,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const slug = hamur.routes.find((route) => route.path === "/guide")!.children[0]!
  change?.(slug)
  hamur.fixedParams = { [slug.name]: { names: ["slug"], sets: [["a"]] } }
  const { records, kept } = await fileOnlyRecords(hamur, written("/guide", "/guide/a"), null)
  await app.cleanup()
  app = undefined
  return { paths: [...records].map((route) => route.path).sort(), kept }
}

const notFound = { "app/pages/guide/_not-found.ts": `export default () => "missing";` }

test("a page with dynamicParams = false whose files add nothing to the 404 of an unlisted param leaves under a not-found component or route boundary, and the page above it stays; with neither both leave", async () => {
  const above = [{ path: "/guide", reason: "a 404 of an unlisted param below it renders it" }]
  expect(await decideGuide(notFound)).toEqual({ paths: ["/guide/:slug"], kept: above })
  expect(await decideGuide({ "app/pages/guide/_error.ts": `export default () => "broken";` })).toEqual({
    paths: ["/guide/:slug"],
    kept: above,
  })
  expect(await decideGuide({})).toEqual({ paths: ["/guide", "/guide/:slug"], kept: [] })
})

const keptBy = (reason: string) => [
  { path: "/guide", reason: "a page below it stays in the server bundle" },
  { path: "/guide/:slug", reason: `a 404 of an unlisted param renders it${reason}` },
]

test("a page with dynamicParams = false whose file adds to the 404 of an unlisted param stays with what adds, and the page above it with it", async () => {
  const titled = { "app/pages/guide/[slug].ts": guidePage('{ dynamicParams: false, title: "Guide" }') }
  expect(await decideGuide({ ...notFound, ...titled })).toEqual({
    paths: [],
    kept: keptBy(": its page file exports meta"),
  })
  expect(await decideGuide(notFound, (slug) => delete slug.refusalNeeds)).toEqual({ paths: [], kept: keptBy("") })
})

const GUIDE_LOAD = `export const entries = () => [{ slug: "a" }];\nexport const dynamicParams = false;\nexport const load = () => ({});\n`

test("a load file that adds to the 404 of an unlisted param keeps its page, and the page above it with it", async () => {
  const cases: Array<[files: Record<string, string>, reason: string]> = [
    [
      { "app/pages/guide/[slug].load.ts": `${GUIDE_LOAD}export const headers = () => ({ "x-guide": "1" });\n` },
      ": its load file exports headers",
    ],
    [
      { "app/pages/guide/[slug].load.ts": `${GUIDE_LOAD}export * from "../../shared.ts";\n` },
      ": its load file re-exports everything of another module",
    ],
    [
      {
        "app/pages/guide/[slug].ts": `export const meta = {};\nexport default () => "post";`,
        "app/pages/guide/[slug].load.ts": `${GUIDE_LOAD}export const headers = () => ({});\n`,
      },
      ": its page file exports meta; its load file exports headers",
    ],
  ]
  const page = { "app/pages/guide/[slug].ts": `export default () => "post";` }
  for (const [files, reason] of cases)
    expect(await decideGuide({ ...notFound, "app/shared.ts": "export const shared = 1;", ...page, ...files })).toEqual({
      paths: [],
      kept: keptBy(reason),
    })
})

test("a page file that re-exports everything of another module is refused before the decision", async () => {
  const files = { "app/pages/guide/[slug].ts": `${guidePage()}\nexport * from "../../shared.ts";` }
  await expect(decideGuide({ ...notFound, "app/shared.ts": "export const shared = 1;", ...files })).rejects.toThrow(
    "HAMUR_E1498",
  )
})

test("a parent with an index page above a page whose files add nothing to the 404 of an unlisted param stays, and its index page leaves", async () => {
  const { paths, kept } = await decide(
    {
      "app/pages/docs.ts": `export default () => "docs layout";`,
      "app/pages/docs/index.ts": `export default () => "docs";`,
      "app/pages/docs/[slug].ts": guidePage(),
      "app/pages/_not-found.ts": `export default () => "missing";`,
    },
    `{ framework: "fake", preset: "bun" }`,
    written("/docs", "/docs/a"),
    null,
    (hamur) => {
      const slug = hamur.routes
        .find((route) => route.path === "/docs")!
        .children.find((route) => route.path === "/docs/:slug")!
      hamur.fixedParams = { [slug.name]: { names: ["slug"], sets: [["a"]] } }
    },
  )
  expect(paths).toEqual(["/docs", "/docs/:slug"])
  expect(kept).toEqual([])
})

test("a layout whose optional child answers its path names no reason of its own to stay", async () => {
  const files = {
    "app/pages/shop.ts": `export default () => "shop layout";`,
    "app/pages/shop/[[view]].ts": `export const entries = [{}, { view: "a" }];\nexport const meta = { dynamicParams: false };\nexport default () => "view";`,
    "app/pages/_not-found.ts": `export default () => "missing";`,
  }
  const { paths, kept } = await decide(
    files,
    `{ framework: "fake", preset: "bun" }`,
    written("/shop", "/shop/a"),
    null,
    (hamur) => {
      hamur.fixedParams = { "shop-view": { names: ["view"], sets: [[null], ["a"]] } }
      const view = hamur.routes.find((route) => route.path === "/shop")!.children[0]!
      view.refusalNeeds = []
    },
  )
  expect(kept).toEqual([])
  expect(paths).toEqual(["/shop/:view?"])
})

test("slots keep no page: a page with a slot whose URL was written leaves the bundle", async () => {
  const { paths, kept } = await decide(
    {
      "app/pages/dash.ts": `export default () => "dash";`,
      "app/pages/dash/@team/index.ts": `export default () => "team";`,
      "app/pages/dash/@team/default.ts": `export default () => "none";`,
    },
    `{ framework: "fake", preset: "bun" }`,
    written("/dash"),
  )
  expect(paths).toEqual(["/dash"])
  expect(kept).toEqual([])
})

test("a document with a payload script whose payload file was not written keeps its page", async () => {
  app = await createApp(
    PAGES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  await Bun.write(
    join(hamur.options.outputDir, "public/about/index.html"),
    `<!doctype html><script type="application/json" id="__${hamur.options.appId}_payload">{}</script>`,
  )
  const { records, kept } = await fileOnlyRecords(
    hamur,
    { pages: [{ path: "/about", status: 200, file: "about/index.html" }], payloads: [] },
    null,
  )
  expect(records.size).toBe(0)
  expect(kept).toEqual([{ path: "/about", reason: "the payload file of /about was not written" }])
})

test("a page that a written form posts a handler to without JavaScript is kept; text that only shows such a URL keeps nothing", async () => {
  app = await createApp(
    {
      ...PAGES,
      "app/pages/contact.ts": `export default () => "contact";`,
      "server/forms.ts": `import { defineHandler } from "hamur/server";\nexport const save = defineHandler({ handler: () => 1 });\n`,
      "server/index.ts": `export { save } from "./forms.ts";\n`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await linkPackages(app.root)
  const hamur = await createContext({ rootDir: app.root })
  const html = {
    "index.html": `<p>Contact 📨</p><form method="post" action="/contact?_fn=1&amp;x=2" data-hamur-form></form>`,
    "about/index.html": `<form method="get" action="/search"><button formaction="?_fn=2">go</button></form>`,
    "contact/index.html": `<pre><code>&lt;form action="/?_fn=id"&gt;</code></pre><script>const a = '<form action="/?_fn=3">'</script>`,
  }
  for (const [file, text] of Object.entries(html)) await Bun.write(join(hamur.options.outputDir, "public", file), text)
  const pages = ["/", "/about", "/contact"].map((path) => ({
    path,
    status: 200,
    file: path === "/" ? "index.html" : `${path.slice(1)}/index.html`,
  }))
  const { records, kept } = await fileOnlyRecords(hamur, { pages, payloads: pages.map(({ path }) => path) }, null)
  expect([...records].map((route) => route.path)).toEqual(["/"])
  expect(kept).toEqual([
    { path: "/about", reason: "a form posts a handler to /about" },
    { path: "/contact", reason: "a form posts a handler to /contact" },
  ])
  await Bun.write(join(hamur.options.outputDir, "public", "index.html"), "<p>Form removed</p>")
  const updated = await fileOnlyRecords(hamur, { pages, payloads: pages.map(({ path }) => path) }, null)
  expect([...updated.records].map((route) => route.path).sort()).toEqual(["/", "/contact"])
}, 60_000)

test("a written file that a request for its path does not find keeps its page", async () => {
  app = await createApp(
    {
      ...PAGES,
      "app/pages/post/[slug].ts": `export const entries = [{ slug: "a/b" }];\nexport const meta = { dynamicParams: false };\nexport default () => "post";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const post = hamur.routes.find((route) => route.path === "/post/:slug")!
  hamur.fixedParams = { [post.name]: { names: ["slug"], sets: [["a/b"]] } }
  const { records, kept } = await fileOnlyRecords(
    hamur,
    { pages: [{ path: "/post/a%2Fb", status: 200, file: "post/a%2Fb/index.html" }], payloads: ["/post/a%2Fb"] },
    null,
  )
  expect(records.size).toBe(0)
  expect(kept).toEqual([
    {
      path: "/post/:slug",
      reason: "/post/a%2Fb was written as post/a%2Fb/index.html, which a request for it does not find",
    },
  ])
})

const CALLS: Array<[OnDemandCall, string]> = [
  [
    "useDraftMode",
    `import { useDraftMode } from "hamur/server";\nexport default (event) => (useDraftMode(event).enable(), "on");`,
  ],
  ["bypassCache", `import { bypassCache } from "hamur/server";\nexport default (event) => (bypassCache(event), "on");`],
]

for (const preset of ["bun", "cloudflare"])
  test(`on ${preset} a server that imports only defineHandler holds no call that renders a prerendered page; one that calls useDraftMode or bypassCache keeps the page in the bundle`, async () => {
    const config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", routeRules: { "/about": { prerender: true } } }));`
    app = await createApp({ ...PAGES, "/api/a": `export default () => "a";` }, config)
    await linkPackages(app.root)
    const plain = await build(await createContext({ rootDir: app.root }))
    expect(await onDemandCall(plain.server.metafile!, app.root, join(app.root, ".output/server"))).toBeNull()
    expect(plain.report.routes.find((route) => route.path === "/about")!.serverModule).toBe(false)
    await app.cleanup()

    for (const [call, handler] of CALLS) {
      app = await createApp({ ...PAGES, "/api/call": handler }, config)
      await linkPackages(app.root)
      const kept = await build(await createContext({ rootDir: app.root }))
      expect(await onDemandCall(kept.server.metafile!, app.root, join(app.root, ".output/server"))).toBe(call)
      expect(kept.report.routes.find((route) => route.path === "/about")!.serverModule).toBe(true)
      expect(kept.report.phases.trim.ms).toBe(0)
      await app.cleanup()
    }
  }, 180_000)

for (const runtime of ["bun", "node"] as const)
  test(`on ${runtime} bypassCache in a request hook renders a prerendered page on demand; another request gets its file`, async () => {
    app = await createApp(
      BYPASS_APP,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}", routeRules: { "/about": { prerender: true } } }));`,
    )
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    const file = await Bun.file(join(app.root, ".output/public/about/index.html")).text()
    const served = await serveOutput(app.root, runtime)
    try {
      await expectBypassed(served.origin, file)
    } finally {
      await served.stop()
    }
  }, 120_000)

test("a shared module keeps the live page's export and drops the file-only page's private helper", async () => {
  app = await createApp({
    "app/pages/index.ts": 'import { live } from "../shared.ts"; export default () => live();',
    "app/pages/about.ts": 'import { about } from "../shared.ts"; export default () => about();',
    "app/shared.ts":
      'import { helper } from "./helper.ts"; export function about() { return helper() } export function live() { return "live-page-marker" }',
    "app/helper.ts": 'export function helper() { return "file-only-helper-marker" }',
  })
  await linkPackages(app.root)
  const { report } = await build(
    await createContext({
      rootDir: app.root,
      overrides: { preset: "bun", routeRules: { "/about": { prerender: true } } },
    }),
  )
  expect(report.routes.find((route) => route.path === "/about")!.serverModule).toBe(false)
  expect(await Bun.file(join(app.root, ".output/public/about/index.html")).text()).toContain("file-only-helper-marker")
  const code = await serverCode(app.root)
  expect(code).toContain("live-page-marker")
  expect(code).not.toContain("file-only-helper-marker")
}, 60_000)

test("bypassCache in a server-only page keeps a different prerendered page in the server", async () => {
  app = await createApp({
    "app/pages/index.tsx": "export default function Home() { return <article>home-page-marker</article> }",
    "app/pages/live.tsx":
      'import { bypassCache } from "hamur/server"; export const meta = { serverOnly: true }; export default function Live() { bypassCache(); return <article>live</article> }',
  })
  await linkPackages(app.root)
  const { report } = await build(
    await createContext({
      rootDir: app.root,
      overrides: { framework: "react", preset: "bun", routeRules: { "/": { prerender: true } } },
    }),
  )
  expect(await Bun.file(join(app.root, ".output/public/index.html")).text()).toContain("home-page-marker")
  expect(report.routes.find((route) => route.path === "/")!.serverModule).toBe(true)
  expect(await serverCode(app.root)).toContain("home-page-marker")
}, 60_000)

test("with crawling off a handler a page reads can fetch one page and queue another, and a redirect reaches its target", async () => {
  app = await createApp({
    ...PAGES,
    "app/pages/index.ts": `import { read } from "hamur/app"
import { getHome } from "#server"
export const reads = { home: read(getHome) }
export default () => "home"`,
    "server/index.ts": 'export { getHome } from "./home.ts"',
    "server/home.ts": `import { $fetch, defineHandler, prerenderRoutes } from "hamur/server"
export const getHome = defineHandler({ method: "GET", handler: async (_, { event }) => {
  const html = await $fetch("/about", { headers: { accept: "text/html" } })
  prerenderRoutes(event, "/queued")
  return { fetchedAbout: html.includes("<h1>about</h1>") }
} })`,
    "app/pages/queued.ts": 'export default () => "<h1>queued</h1>";',
    "app/pages/old.ts": 'export default () => "old";',
    "app/pages/target.ts": 'export default () => "<h1>target</h1>";',
  })
  await linkPackages(app.root)
  await build(
    await createContext({
      rootDir: app.root,
      overrides: {
        preset: "bun",
        prerender: { crawl: false, routes: ["/", "/old"] },
        routeRules: { "/old": { redirect: "/target" } },
      },
    }),
  )
  const file = (name: string) => Bun.file(join(app!.root, ".output/public", name, "index.html"))
  expect(await file("").text()).toContain('"fetchedAbout":true')
  expect(await file("about").exists()).toBe(false)
  expect(await file("queued").text()).toContain("<h1>queued</h1>")
  expect(await file("target").text()).toContain("<h1>target</h1>")
}, 60_000)
