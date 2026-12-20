import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { addBuildLogSink } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { createContext, rescanSources } from "./context.ts"
import { notFoundShellMeta, shellMetaChanged, shellMetaOf } from "./shell-meta.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const page = (meta = "{}") => `export const meta = ${meta}; export default () => "page";`

async function context(files: Record<string, string>, config = "") {
  const app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ${config} }));`,
  )
  apps.push(app)
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  try {
    const hamur = await createContext({ rootDir: app.root })
    return { hamur, warnings: lines.filter((line) => /HAMUR_W149[45]/.test(line)) }
  } finally {
    remove()
  }
}

const metas = (hamur: Awaited<ReturnType<typeof createContext>>) =>
  Object.fromEntries(
    hamur.routes.flatMap((route) => [route, ...route.children]).map((route) => [route.name, shellMetaOf(hamur, route)]),
  )

test("a page that a literal, its folder, its parent or a rule turns off on the server has its literal meta in the server's routes only", async () => {
  const { hamur, warnings } = await context(
    {
      "app/pages/index.ts": page('{ head: { title: "Home" } }'),
      "app/pages/own.ts": page('{ ssr: false, head: { title: "Own" }, layout: false }'),
      "app/pages/folder/_meta.ts": "export const meta = { ssr: false, layout: false };",
      "app/pages/folder/a.ts": page('{ head: { title: "A" } }'),
      "app/pages/docs.ts": page("{ ssr: false }"),
      "app/pages/docs/intro.ts": page('{ head: { title: "Intro" } }'),
      "app/pages/app/edit.ts": page('{ scripts: true, head: { title: "Edit" } }'),
      "app/pages/post/[id].ts": page('{ head: { title: "Post" } }'),
      "app/pages/asks.ts": page('{ ssr: ({ query }) => query.raw === "1", head: { title: "Asks" } }'),
    },
    'routeRules: { "/app/**": { ssr: false }, "/post/live": { ssr: false } }',
  )
  expect(metas(hamur)).toEqual({
    index: undefined,
    own: { ssr: false, head: { title: "Own" }, layout: false },
    "folder-a": { ssr: false, head: { title: "A" }, layout: false },
    docs: { ssr: false },
    "docs-intro": { head: { title: "Intro" } },
    "app-edit": { head: { title: "Edit" }, scripts: true },
    "post-id": { head: { title: "Post" } },
    asks: undefined,
  })
  expect(await hamur.vfs.source("#hamur/routes", "server")).toContain("shellMeta")
  expect(await hamur.vfs.source("#hamur/routes", "client")).not.toContain("shellMeta")
  expect(warnings).toEqual([])
}, 60_000)

test("ssr: false in the config covers every page and the root not-found component", async () => {
  const { hamur } = await context(
    { "app/pages/index.ts": page(), "app/pages/_not-found.ts": page("{ scripts: false }") },
    "ssr: false",
  )
  expect(metas(hamur)).toEqual({ index: {} })
  expect(notFoundShellMeta(hamur)).toEqual({ scripts: false })
  expect(await hamur.vfs.source("#hamur/routes", "server")).toContain('{ shellMeta: {"scripts":false} }')
  expect(await hamur.vfs.source("#hamur/routes", "client")).not.toContain("shellMeta")
}, 60_000)

test("what a shell cannot read of meta warns once per file, and not on a page that is never a shell", async () => {
  const { warnings } = await context({
    "app/pages/index.ts": `const head = { title: "Home" }; ${page("{ head }")}`,
    "app/pages/about.ts": `const title = "About"; ${page("{ ssr: false, alias: '/a', head: { title } }")}`,
    "app/pages/spread.ts": `const base = {}; ${page('{ ...base, ssr: false, head: { title: "Spread" } }')}`,
    "app/pages/two.ts": `const value = "x"; ${page("{ ssr: false, head: { title: value }, layout: value }")}`,
    "app/pages/three.ts": `const value = "x"; const rest = {}; ${page("{ ssr: false, head: { title: value }, scripts: Boolean(value), ...rest }")}`,
  })
  expect(warnings.sort()).toEqual([
    diagnostic(
      "HAMUR_W1494",
      "app/pages/about.ts: meta.head is not a literal, so the shell of this page (ssr: false) goes out without it and the browser sets it; write it as a literal or put it in app.head",
    ),
    diagnostic(
      "HAMUR_W1494",
      "app/pages/spread.ts: a spread in meta is not a literal, so the shell of this page (ssr: false) goes out without it; write it as a literal",
    ),
    diagnostic(
      "HAMUR_W1494",
      "app/pages/three.ts: meta.head, meta.scripts and a spread in meta are not literals, so the shell of this page (ssr: false) goes out without them; write them as literals",
    ),
    diagnostic(
      "HAMUR_W1494",
      "app/pages/two.ts: meta.head and meta.layout are not literals, so the shell of this page (ssr: false) goes out without them and the browser sets them; write them as literals",
    ),
  ])
}, 60_000)

test("a page that prerender.routes writes in full warns of nothing a shell lacks, and a page with another path or a shell of its own does", async () => {
  const read = (meta: string) => `const title = "T"; ${page(meta)}`
  const { hamur, warnings } = await context(
    {
      "app/pages/about.ts": read("{ head: { title } }"),
      "app/pages/blog/[slug].ts": read("{ head: { title } }"),
      "app/pages/own.ts": read("{ ssr: false, head: { title } }"),
      "app/pages/ruled.ts": read("{ head: { title } }"),
    },
    'ssr: false, routeRules: { "/ruled": { ssr: false } }, prerender: { routes: ["/about", "/blog/a", "/own", "/ruled"] }',
  )
  expect(warnings.map((line) => /app\/pages\/\S+(?=:)/.exec(line)?.[0]).sort()).toEqual([
    "app/pages/blog/[slug].ts",
    "app/pages/own.ts",
    "app/pages/ruled.ts",
  ])
  expect(metas(hamur).about).toEqual({})
}, 60_000)

test("a root not-found component whose scripts is not a literal warns", async () => {
  const { warnings } = await context(
    {
      "app/pages/index.ts": page(),
      "app/pages/_not-found.ts": `const head = {}; ${page("{ scripts: Boolean(head), head }")}`,
    },
    "ssr: false",
  )
  expect(warnings).toEqual([
    diagnostic(
      "HAMUR_W1494",
      "app/pages/_not-found.ts: meta.scripts is not a literal, so the shell of this page (ssr: false) goes out without it; write it as a literal",
    ),
  ])
}, 60_000)

test("a meta.ssr that a rule on the page's own path overrides is told to change that rule, and one below ssr: false of its parent is not warned of", async () => {
  const { warnings } = await context(
    {
      "app/pages/chart.ts": page("{ ssr: true }"),
      "app/pages/post/[id].ts": page("{ ssr: true }"),
      "app/pages/own.ts": page("{ ssr: true, rules: { ssr: false } }"),
      "app/pages/docs.ts": page("{ ssr: false }"),
      "app/pages/docs/a.ts": page("{ ssr: true }"),
    },
    'ssr: false, routeRules: { "/chart": { ssr: false }, "GET /post/:id": { ssr: false } }',
  )
  const line = (file: string, rule: string, fix: string) =>
    diagnostic(
      "HAMUR_W1495",
      `${file}: meta.ssr is true, but ssr is false in the route rule "${rule}", so the page renders in the browser; ${fix} renders it on the server`,
    )
  expect(warnings.sort()).toEqual([
    line("app/pages/chart.ts", "/chart", 'ssr: true in the route rule "/chart"'),
    line("app/pages/own.ts", "/own", "meta.rules: { ssr: true }"),
    line("app/pages/post/[id].ts", "GET /post/:id", 'ssr: true in the route rule "GET /post/:id"'),
  ])
}, 60_000)

test("a meta.ssr that turns nothing on warns with what says ssr: false, and not where the page can render", async () => {
  const { warnings } = await context(
    {
      "app/pages/about.ts": page("{ ssr: true }"),
      "app/pages/listed.ts": page("{ ssr: true }"),
      "app/pages/ruled.ts": page("{ ssr: true, rules: { ssr: true } }"),
      "app/pages/app/chart.ts": page('{ ssr: "data-only" }'),
    },
    'ssr: false, routeRules: { "/app/**": { ssr: false } }, prerender: { routes: ["/listed"] }',
  )
  expect(warnings.sort()).toEqual([
    diagnostic(
      "HAMUR_W1495",
      "app/pages/about.ts: meta.ssr is true, but ssr is false in the config, so the page renders in the browser; meta.rules: { ssr: true } renders it on the server",
    ),
    diagnostic(
      "HAMUR_W1495",
      'app/pages/app/chart.ts: meta.ssr is "data-only", but ssr is false in the route rule "/app/**", so the page renders in the browser; meta.rules: { ssr: true } renders it on the server',
    ),
  ])
}, 60_000)

test("an edit of what a shell holds asks for a scan, another edit does not", async () => {
  const { hamur } = await context({ "app/pages/spa.ts": page('{ ssr: false, head: { title: "One" } }') })
  const file = join(hamur.options.srcDir, "pages/spa.ts")
  await Bun.write(file, `${page('{ ssr: false, head: { title: "One" } }')} // edited`)
  expect(await shellMetaChanged(hamur, [file])).toBe(false)
  await Bun.write(file, page('{ ssr: false, head: { title: "Two" } }'))
  expect(await shellMetaChanged(hamur, [file])).toBe(true)
  await rescanSources(hamur)
  expect(metas(hamur)).toEqual({ spa: { ssr: false, head: { title: "Two" } } })
  expect(await shellMetaChanged(hamur, [file])).toBe(false)
}, 60_000)
