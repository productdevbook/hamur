import { afterEach, expect, spyOn, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { serverBundles } from "./server-bundles.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

let app: FakeApp | undefined
afterEach(() => app?.cleanup())

const page = (name: string) => `export default () => ${JSON.stringify(name)};\n`
const reading = (value: string) =>
  `import { read } from "hamur/app";\nconst loadFrom = () => ${JSON.stringify(value)};\nexport const reads = { from: read(loadFrom) };\n`
const config = (serverBundles: Record<string, string[]>) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", build: { serverBundles: ${JSON.stringify(serverBundles)} } }));`

async function mjsFiles(dir: string): Promise<string[]> {
  return ((await readdir(dir, { recursive: true })) as string[]).filter((file) => file.endsWith(".mjs")).sort()
}

test("a page two branches name fails the build with both ids", async () => {
  app = await createApp(
    { "app/pages/index.ts": page("home"), "app/pages/admin/users.ts": page("users") },
    config({ admin: ["/admin/**"], users: ["/admin/users"] }),
  )
  const hamur = await createContext({ rootDir: app.root })
  await expect(build(hamur)).rejects.toThrow('build.serverBundles: /admin/users is in "admin" and "users"')
}, 60_000)

test("a branch that names no page warns and is not built", async () => {
  app = await createApp(
    { "app/pages/index.ts": page("home"), "app/pages/admin/index.ts": page("admin") },
    config({ admin: ["/admin/**"], blog: ["/blog/**"] }),
  )
  const hamur = await createContext({ rootDir: app.root })
  const bundles = serverBundles(hamur)!
  expect(bundles.warnings).toEqual(["build.serverBundles.blog names no page"])
  expect([...bundles.branches.keys()]).toEqual(["admin"])
  expect(bundles.table).toEqual({ "/admin": "admin" })

  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await build(hamur)
    expect(
      warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("build.serverBundles")),
    ).toEqual([expect.stringContaining("build.serverBundles.blog names no page")])
  } finally {
    warn.mockRestore()
  }
  expect(await mjsFiles(join(app.root, ".output/server"))).not.toContain("blog/index.mjs")
}, 60_000)

test("a branch's pages and the functions they read are only in its bundle, and the main entry still answers them", async () => {
  app = await createApp(
    {
      "app/pages/index.ts": page("home"),
      "app/pages/about.ts": `${reading("MAIN_DATA_530")}${page("about")}`,
      "app/pages/admin/[id].ts": `${reading("ADMIN_DATA_530")}export default ({ id }) => "ADMIN_PAGE_530 " + id;\n`,
      "/api/ping": `export default () => new Response("API_ROUTE_530");`,
    },
    config({ admin: ["/admin/**"] }),
  )
  const hamur = await createContext({ rootDir: app.root })
  await build(hamur)
  const server = join(app.root, ".output/server")
  expect(JSON.parse(await readFile(join(server, "bundles.json"), "utf8"))).toEqual({ "/admin/:id": "admin" })

  const holding = async (marker: string) => {
    const found: string[] = []
    for (const file of await mjsFiles(server))
      if ((await readFile(join(server, file), "utf8")).includes(marker)) found.push(posix(file))
    return found
  }
  expect(await holding("ADMIN_DATA_530")).toEqual(["admin/index.mjs"])
  expect(await holding("ADMIN_PAGE_530")).toEqual(["admin/index.mjs"])
  expect(await holding("MAIN_DATA_530")).not.toContain("admin/index.mjs")
  expect(await holding("API_ROUTE_530")).not.toContain("admin/index.mjs")

  const handler = (await import(join(server, "index.mjs"))).default
  const get = (path: string) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })) as Promise<Response>
  const admin = await get("/admin/7")
  expect(admin.status).toBe(200)
  const html = await admin.text()
  expect(html).toContain("ADMIN_PAGE_530 7")
  expect(html).toContain("ADMIN_DATA_530")
  const about = await get("/about")
  expect(about.status).toBe(200)
  expect(await about.text()).toContain("MAIN_DATA_530")
  expect(await (await get("/api/ping")).text()).toBe("API_ROUTE_530")
}, 60_000)

test("a shell with reads and the other pages of its branch run no module of a page that reads window at import", async () => {
  app = await createApp(
    {
      "app/pages/index.ts": page("home"),
      "app/pages/admin/editor.ts": `import { read } from "hamur/app";\nimport { getEditor } from "#server";\nexport const meta = { ssr: false, head: { title: "Editor" } };\nexport const reads = { editor: read(getEditor) };\nconst width = window.innerWidth;\nexport default () => "EDITOR " + width;\n`,
      "app/pages/admin/users.ts": `import { read } from "hamur/app";\nimport { getUsers } from "#server";\nexport const reads = { users: read(getUsers) };\n${page("USERS")}`,
      "server/index.ts": `export { getEditor, getUsers } from "./admin.ts";\n`,
      "server/admin.ts": `import { defineHandler } from "hamur/server";\nexport const getEditor = defineHandler({ method: "GET", handler: () => "EDITOR_DATA" });\nexport const getUsers = defineHandler({ method: "GET", handler: () => "USERS_DATA" });\n`,
    },
    config({ admin: ["/admin/**"] }),
  )
  await build(await createContext({ rootDir: app.root }))
  const handler = (await import(join(app.root, ".output/server/index.mjs"))).default
  const get = (path: string) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })) as Promise<Response>
  const editor = await get("/admin/editor")
  expect(editor.status).toBe(200)
  expect(await editor.text()).toContain("<title>Editor</title>")
  const users = await get("/admin/users")
  expect(users.status).toBe(200)
  const html = await users.text()
  expect(html).toContain("USERS")
  expect(html).toContain("USERS_DATA")
}, 60_000)
