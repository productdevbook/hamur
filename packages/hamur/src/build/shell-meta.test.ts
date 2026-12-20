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
    return { hamur, warnings: lines.filter((line) => /HAMUR_W149[23]/.test(line)) }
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

test("a key of a shell that is not a literal warns once per file, and not on a page that is never a shell", async () => {
  const { warnings } = await context({
    "app/pages/index.ts": `const head = { title: "Home" }; ${page("{ head }")}`,
    "app/pages/about.ts": `const title = "About"; ${page("{ ssr: false, alias: '/a', head: { title } }")}`,
    "app/pages/spread.ts": `const base = {}; ${page("{ ssr: false, ...base }")}`,
  })
  expect(warnings.sort()).toEqual([
    diagnostic(
      "HAMUR_W1494",
      "app/pages/about.ts: meta.head is not a literal, so the shell of this page (ssr: false) goes out without it and the browser sets it; write it as a literal or put it in app.head",
    ),
    diagnostic(
      "HAMUR_W1494",
      "app/pages/spread.ts: meta is not a literal, so the shell of this page (ssr: false) goes out without it and the browser sets it; write it as a literal or put it in app.head",
    ),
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
