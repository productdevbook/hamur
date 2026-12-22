import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
const procs: Bun.Subprocess[] = []
afterEach(async () => {
  for (const proc of procs.splice(0)) proc.kill()
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const FILES = {
  "app/pages/index.ts": `export default () => "home";`,
  "app/pages/blog.ts": `export default () => "blog";`,
  "app/pages/blog/index.ts": `export default () => "blog index";`,
  "app/pages/blog/[slug].ts": `export default ({ slug }) => "post " + slug;`,
  "app/pages/blog/[slug].load.ts": `export const load = () => ({});`,
  "app/pages/docs/[...path].ts": `export default () => "docs";`,
  "app/pages/users/[[id]].ts": `export default () => "user";`,
  "GET /links": `import { resolveRoute, matchRoute } from "hamur/app";
export default () => ({ href: resolveRoute("blog-slug", { slug: "a" }), match: matchRoute("/base/docs/x/y") });`,
}

async function app(files: Record<string, string> = FILES) {
  const created = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { baseURL: "/base/" } }));`,
  )
  await linkPackages(created.root)
  apps.push(created)
  return created
}

test("#hamur/route-paths lists every route as { name, path } and is the same module for both bundles", async () => {
  const { root } = await app()
  const hamur = await createContext({ rootDir: root })
  const server = await hamur.vfs.source("#hamur/route-paths", "server")
  const client = await hamur.vfs.source("#hamur/route-paths", "client")
  expect(client).toBe(server)
  expect(server).toContain("setRoutePaths(paths);")
  expect(server).not.toContain('"/base/"')
  const paths = JSON.parse(/const paths = (\[.*\]);/s.exec(server)![1]!) as Array<Record<string, string>>
  expect(paths.map((p) => Object.keys(p).sort())).toEqual(paths.map(() => ["name", "path"]))
  expect(paths.map((p) => p.name).sort()).toEqual(["blog", "blog-index", "blog-slug", "docs-path", "index", "users-id"])
  expect(paths.find((p) => p.name === "blog-slug")!.path).toBe("/blog/:slug")
})

test("#hamur/route-paths marks a parent whose child ends in an optional param", async () => {
  const { root } = await app({
    ...FILES,
    "app/pages/users.ts": `export default () => "users";`,
    "app/pages/docs.ts": `export default () => "docs";`,
  })
  const source = await (await createContext({ rootDir: root })).vfs.source("#hamur/route-paths", "server")
  const paths = JSON.parse(/const paths = (\[.*\]);/s.exec(source)![1]!) as Array<Record<string, unknown>>
  expect(paths.filter((path) => path.optionalChild)).toEqual([{ name: "users", path: "/users", optionalChild: true }])
})

test("#hamur/route-paths holds the params a module sets on a record, for its children too, without those the path has", async () => {
  const { root } = await app({ ...FILES, "app/pages/blog/[area]/news.ts": `export default () => "news";` })
  const hamur = await createContext({ rootDir: root })
  hamur.routes.find((route) => route.name === "blog")!.params = { area: "all" }
  hamur.routes = [...hamur.routes]
  const source = await hamur.vfs.source("#hamur/route-paths", "server")
  const paths = JSON.parse(/const paths = (\[.*\]);/s.exec(source)![1]!) as Array<Record<string, unknown>>
  expect(Object.fromEntries(paths.map(({ name, params }) => [name, params]))).toEqual({
    index: undefined,
    blog: { area: "all" },
    "blog-index": { area: "all" },
    "blog-slug": { area: "all" },
    "blog-area-news": undefined,
    "docs-path": undefined,
    "users-id": undefined,
  })
})

test("#hamur/route-paths holds no page, loader or root path", async () => {
  const { root } = await app()
  const source = await (await createContext({ rootDir: root })).vfs.source("#hamur/route-paths", "server")
  expect(source).not.toContain(root)
  expect(source).not.toContain("import(")
  expect(source).not.toContain(".server")
})

test("both entries import #hamur/route-paths", async () => {
  const { root } = await app()
  for (const dev of [false, true]) {
    const hamur = await createContext({ rootDir: root, dev })
    expect(await hamur.vfs.source("#hamur/client-entry", "client")).toContain('import "#hamur/route-paths";')
    expect(await hamur.vfs.source("#hamur/server-entry", "server")).toContain('import "#hamur/route-paths";')
  }
})

test("a server route builds links with app.baseURL and matches them", async () => {
  const created = await app()
  const hamur = await createContext({ rootDir: created.root })
  await build(hamur)
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port
  await probe.stop(true)
  const proc = Bun.spawn([process.execPath, join(created.root, ".output/server/index.mjs")], {
    cwd: created.root,
    env: { ...process.env, PORT: String(port) },
    stdout: "ignore",
    stderr: "pipe",
  })
  procs.push(proc)
  let response: Response | undefined
  for (let i = 0; i < 100 && !response; i++) {
    response = await fetch(`http://localhost:${port}/base/links`).catch(() => undefined)
    if (!response) await Bun.sleep(50)
  }
  expect(await response!.json()).toEqual({
    href: "/base/blog/a",
    match: { name: "docs-path", params: { path: ["x", "y"] } },
  })
  expect(await (await fetch(`http://localhost:${port}/base/blog/a`)).text()).toContain("post a")
})
