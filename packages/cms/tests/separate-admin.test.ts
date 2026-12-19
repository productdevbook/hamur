import { afterAll, expect, test } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, serveOutput, type FakeApp, type ServedOutput } from "../../../tests/utils/app.ts"
import { runDbCommand } from "../../db/src/cli.ts"

const PACKAGES = join(import.meta.dir, "../..")
const TIMEOUT = 180_000
const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
const ELSEWHERE = "This deployment serves the admin; the site is at https://example.com"

const CONTENT_CONFIG = `import { defineCollection, defineContentConfig } from "@hamur/content"
const title = { type: "object", properties: { title: { type: "string" } }, required: ["title"] }
const schema = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof value?.title === "string" ? { value } : { issues: [{ message: "Expected a string", path: [{ key: "title" }] }] },
    jsonSchema: { input: () => title, output: () => title },
  },
}
export default defineContentConfig({ collections: { posts: defineCollection({ type: "page", store: "db", schema }) } })
`

const apps: FakeApp[] = []
const servers: ServedOutput[] = []
afterAll(async () => {
  for (const server of servers) await server.stop()
  for (const app of apps) await app.cleanup()
})

const ROUTES = [
  ["posts", "/api/posts"],
  ["callback", "/login/github"],
  ["outside", "/auth/github"],
] as const
const route = (name: string, path: string) => `import { defineHandler } from "hamur/server"
export const ${name} = defineHandler({ route: "${path}", method: "GET", handler: () => "${name}" })
`

/** The admin deployment of a static site, built on the bun preset and served. */
async function serve(baseURL: string): Promise<string> {
  const imports = ["content", "db", "auth", "blob", "cms"]
    .map((name) => `import ${name} from ${JSON.stringify(join(PACKAGES, name, "src/index.ts"))}`)
    .join("\n")
  const app = await createApp({
    "app/pages/index.ts": 'export default () => "home"',
    "app/pages/about.ts": 'export default () => "about"',
    "app/pages/login.ts": 'export default () => "sign in here"',
    "public/logo.txt": "a public file",
    "content.config.ts": CONTENT_CONFIG,
    "server/index.ts": ROUTES.map(([name]) => `export { ${name} } from "./${name}.ts"\n`).join(""),
    ...Object.fromEntries(ROUTES.map(([name, path]) => [`server/${name}.ts`, route(name, path)])),
  })
  apps.push(app)
  await app.write(
    "hamur.config.ts",
    `${imports}
import { defineConfig } from ${JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts"))}
export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  app: { baseURL: ${JSON.stringify(baseURL)} },
  site: { url: "https://example.com" },
  routeRules: { "/old": { redirect: "/about" } },
  use: [
    content(),
    db({ connections: { default: { connector: "bun-sqlite", path: ${JSON.stringify(join(app.root, ".data/site.sqlite"))} } } }),
    auth(),
    blob(),
    cms({ admin: { deployment: "separate" } }),
  ],
}))`,
  )
  await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
  for (const name of ["adapter-html", "auth", "content", "cms"])
    await symlink(join(PACKAGES, name), join(app.root, "node_modules/@hamur", name))
  await mkdir(join(app.root, ".data"), { recursive: true })
  const migrating = await createContext({ rootDir: app.root })
  expect(await runDbCommand({ command: "migrate", out: () => {} }, migrating)).toBe(0)
  await migrating.hooks.callHook("close")
  await build(await createContext({ rootDir: app.root }))
  const server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
  servers.push(server)
  return server.origin
}

for (const base of ["", "/docs"])
  test(
    `the admin deployment serves the admin, the content API, Hamur's files and the sign-in page, and names the site elsewhere${base && ", below app.baseURL"}`,
    async () => {
      const origin = await serve(`${base}/`)
      const call = (path: string, init: RequestInit = {}) =>
        fetch(`${origin}${base}${path}`, { redirect: "manual", ...init })
      const admin = await call("/admin")
      expect([admin.status, admin.headers.get("location")]).toEqual([302, `${base}/admin/sign-in?redirect=%2Fadmin`])
      const signIn = await call("/admin/sign-in?redirect=%2Fadmin")
      expect(signIn.headers.get("location")).toBe(`${base}/login?redirect=%2Fadmin`)
      const login = await call("/login?redirect=%2Fadmin")
      const page = await login.text()
      expect([login.status, page.includes("sign in here")]).toEqual([200, true])
      for (const [, url] of page.matchAll(/(?:src|href)="(\/[^"]*_hamur\/[^"]+)"/g))
        expect([url, (await fetch(origin + url)).status]).toEqual([url, 200])
      expect((await call("/login/github")).status).toBe(200)
      expect((await call("/admin/api/dashboard")).status).toBe(401)
      expect((await call("/api/_cms/posts")).status).toBe(200)
      const unknown = await call("/api/_cms/unknown")
      expect([unknown.status, (await unknown.text()).includes(ELSEWHERE)]).toEqual([404, false])
      for (const path of [
        "/",
        "/about",
        "/old",
        "/logo.txt",
        "/api/posts",
        "/auth/github",
        "/login-help",
        "/adminx",
        "/api/_cmsx",
      ])
        for (const method of ["GET", "POST"]) {
          const refused = await call(path, { method })
          expect([method, path, refused.status, (await refused.text()).includes(ELSEWHERE)]).toEqual([
            method,
            path,
            404,
            true,
          ])
        }
    },
    TIMEOUT,
  )
