import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { fileOnlyRecords, holdsDraftMode, type WrittenPages } from "./file-only.ts"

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

async function decide(files: Record<string, string>, config: string, done: WrittenPages, draftMode = false) {
  app = await createApp({ ...PAGES, ...files }, `export default ${config};`)
  const hamur = await createContext({ rootDir: app.root })
  const { records, kept } = await fileOnlyRecords(hamur, done, draftMode)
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
  const cases: Array<[string, Record<string, string>, string, boolean, string]> = [
    [
      "site.tenants",
      {},
      `{ framework: "fake", preset: "bun", site: { url: "https://a.com", tenants: [{ hosts: ["b.com"], url: "https://b.com" }] } }`,
      false,
      "site.tenants",
    ],
    [
      "runtimeBaseURL",
      {},
      `{ framework: "fake", preset: "bun", experimental: { runtimeBaseURL: true } }`,
      false,
      "experimental.runtimeBaseURL",
    ],
    ["draft mode", {}, `{ framework: "fake", preset: "bun" }`, true, "useDraftMode"],
    ["swr", {}, `{ framework: "fake", preset: "bun", routeRules: { "/about": { swr: 60 } } }`, false, "route rule swr"],
    [
      "when",
      {},
      `{ framework: "fake", preset: "bun", routeRules: { "/about": [{ when: { has: [{ type: "cookie", key: "x" }] }, headers: { "x-a": "1" } }] } }`,
      false,
      "route rule /about has a when entry",
    ],
    [
      "method",
      {},
      `{ framework: "fake", preset: "bun", routeRules: { "GET /about": { headers: { "x-a": "1" } } } }`,
      false,
      "route rule GET /about has a method",
    ],
    [
      "alias",
      { "app/pages/about.ts": `export const meta = { alias: ["/old-about"] };\nexport default () => "about";` },
      `{ framework: "fake", preset: "bun" }`,
      false,
      "/old-about was not written",
    ],
    ["vercel", {}, `{ framework: "fake", preset: "vercel" }`, false, "preset vercel cannot answer a page's file"],
  ]
  for (const [name, files, config, draftMode, reason] of cases) {
    const { paths, kept } = await decide(files, config, written("/about"), draftMode)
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
      "app/pages/post/[slug].ts": `export default () => "post";`,
      "app/pages/post/[slug].load.ts": `export const entries = () => [{ slug: "a" }, { slug: "b" }];\nexport const dynamicParams = false;\nexport const load = () => ({});\n`,
    },
    `export default { framework: "fake", preset: "bun" };`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const post = hamur.routes.find((route) => route.path === "/post/:slug")!
  hamur.fixedParams = { [post.name]: { names: ["slug"], sets: [["a"], ["b"]] } }
  const some = await fileOnlyRecords(hamur, written("/post/a"), false)
  expect(some.kept).toEqual([{ path: "/post/:slug", reason: "/post/b was not written" }])
  const all = await fileOnlyRecords(hamur, written("/post/a", "/post/b"), false)
  expect([...all.records].map((route) => route.path)).toEqual(["/post/:slug"])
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

test("a page with dynamicParams = false whose unlisted param a not-found component catches stays, with the pages above it; without one it leaves", async () => {
  const files = (boundary: boolean) => ({
    ...PAGES,
    "app/pages/guide.ts": `export default () => "guide";`,
    "app/pages/guide/[slug].ts": `export default () => "post";`,
    "app/pages/guide/[slug].load.ts": `export const entries = () => [{ slug: "a" }];\nexport const dynamicParams = false;\nexport const load = () => ({});\n`,
    ...(boundary ? { "app/pages/guide/_not-found.ts": `export default () => "missing";` } : {}),
  })
  for (const boundary of [true, false]) {
    app = await createApp(files(boundary), `export default { framework: "fake", preset: "bun" };`)
    const hamur = await createContext({ rootDir: app.root })
    const slug = hamur.routes.find((route) => route.path === "/guide")!.children[0]!
    hamur.fixedParams = { [slug.name]: { names: ["slug"], sets: [["a"]] } }
    const { records, kept } = await fileOnlyRecords(hamur, written("/guide", "/guide/a"), false)
    expect([boundary, [...records].map((route) => route.path).sort(), kept]).toEqual(
      boundary
        ? [
            true,
            [],
            [
              { path: "/guide", reason: "a page below it stays in the server bundle" },
              { path: "/guide/:slug", reason: "a 404 of an unlisted param renders it" },
            ],
          ]
        : [false, ["/guide", "/guide/:slug"], []],
    )
    await app.cleanup()
  }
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
  app = await createApp(PAGES, `export default { framework: "fake", preset: "bun" };`)
  const hamur = await createContext({ rootDir: app.root })
  await Bun.write(
    join(hamur.options.outputDir, "public/about/index.html"),
    `<!doctype html><script type="application/json" id="__${hamur.options.appId}_payload">{}</script>`,
  )
  const { records, kept } = await fileOnlyRecords(
    hamur,
    { pages: [{ path: "/about", status: 200, file: "about/index.html" }], payloads: [] },
    false,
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
    `export default { framework: "fake", preset: "bun" };`,
  )
  await linkPackages(app.root)
  const hamur = await createContext({ rootDir: app.root })
  const html = {
    "index.html": `<form method="post" action="/contact?_fn=1&amp;x=2" data-hamur-form></form>`,
    "about/index.html": `<form method="get" action="/search"><button formaction="?_fn=2">go</button></form>`,
    "contact/index.html": `<pre><code>&lt;form action="/?_fn=id"&gt;</code></pre><script>const a = '<form action="/?_fn=3">'</script>`,
  }
  for (const [file, text] of Object.entries(html)) await Bun.write(join(hamur.options.outputDir, "public", file), text)
  const pages = ["/", "/about", "/contact"].map((path) => ({
    path,
    status: 200,
    file: path === "/" ? "index.html" : `${path.slice(1)}/index.html`,
  }))
  const { records, kept } = await fileOnlyRecords(hamur, { pages, payloads: pages.map(({ path }) => path) }, false)
  expect([...records].map((route) => route.path)).toEqual(["/"])
  expect(kept).toEqual([
    { path: "/about", reason: "a form posts a handler to /about" },
    { path: "/contact", reason: "a form posts a handler to /contact" },
  ])
}, 60_000)

test("a written file that a request for its path does not find keeps its page", async () => {
  app = await createApp(
    {
      ...PAGES,
      "app/pages/post/[slug].ts": `export default () => "post";`,
      "app/pages/post/[slug].load.ts": `export const entries = () => [{ slug: "a/b" }];\nexport const dynamicParams = false;\nexport const load = () => ({});\n`,
    },
    `export default { framework: "fake", preset: "bun" };`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const post = hamur.routes.find((route) => route.path === "/post/:slug")!
  hamur.fixedParams = { [post.name]: { names: ["slug"], sets: [["a/b"]] } }
  const { records, kept } = await fileOnlyRecords(
    hamur,
    { pages: [{ path: "/post/a%2Fb", status: 200, file: "post/a%2Fb/index.html" }], payloads: ["/post/a%2Fb"] },
    false,
  )
  expect(records.size).toBe(0)
  expect(kept).toEqual([
    {
      path: "/post/:slug",
      reason: "/post/a%2Fb was written as post/a%2Fb/index.html, which a request for it does not find",
    },
  ])
})

for (const preset of ["bun", "cloudflare"])
  test(`on ${preset} a server that imports only defineHandler holds no useDraftMode; one that calls it keeps the page in the bundle`, async () => {
    const config = `export default { framework: "fake", preset: "${preset}", routeRules: { "/about": { prerender: true } } };`
    app = await createApp({ ...PAGES, "/api/a": `export default () => "a";` }, config)
    await linkPackages(app.root)
    const plain = await build(await createContext({ rootDir: app.root }))
    expect(await holdsDraftMode(plain.server.metafile!, app.root, join(app.root, ".output/server"))).toBe(false)
    expect(plain.report.routes.find((route) => route.path === "/about")!.serverModule).toBe(false)
    await app.cleanup()

    app = await createApp(
      {
        ...PAGES,
        "/api/draft": `import { useDraftMode } from "hamur/server";\nexport default (event) => (useDraftMode(event).enable(), "on");`,
      },
      config,
    )
    await linkPackages(app.root)
    const draft = await build(await createContext({ rootDir: app.root }))
    expect(await holdsDraftMode(draft.server.metafile!, app.root, join(app.root, ".output/server"))).toBe(true)
    expect(draft.report.routes.find((route) => route.path === "/about")!.serverModule).toBe(true)
    expect(draft.report.phases.trim.ms).toBe(0)
  }, 120_000)
