import { expect, test } from "bun:test"
import type { LazyRoute } from "../../app/routes.ts"
import type { RouteRule } from "../../config/types.ts"
import type { StaticFile } from "../../shared/static.ts"
import { createAppHandler } from "../handler.ts"

const basic = (credentials: string) => `Basic ${Buffer.from(credentials).toString("base64")}`
const page: LazyRoute = { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }

const reader = (files: Record<string, string>) => ({
  assetsPath: "_hamur/",
  read: async (path: string): Promise<StaticFile | undefined> =>
    Object.hasOwn(files, path) ? { open: () => files[path]!, size: files[path]!.length, mtimeMs: 0 } : undefined,
})

const RULES = {
  "/admin/**": { basicAuth: { username: "a", password: "b" } },
  "/office/**": { ipRestriction: { allow: ["192.0.2.0/24"] } },
} satisfies Record<string, RouteRule>

function setup(routeRules: Record<string, RouteRule> = RULES) {
  const handler = createAppHandler({
    routes: [page],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    errorPage: "E",
    routeRules,
    runtimeConfig: { public: {} },
    files: reader({ "admin/secret.txt": "from files", "admin/public-copy.txt": "public copy", "open.txt": "open" }),
    guardedFiles: reader({
      "admin/secret.txt": "from guarded files",
      "office/plan.txt": "plan",
      "_hamur/app.js": "app",
    }),
  })
  return (path: string, headers: HeadersInit = {}) => handler.fetch(new Request(`http://localhost${path}`, { headers }))
}

const AUTH = { authorization: basic("a:b") }

test("the access rule answers before a guarded file: 401 without credentials, 403 for an address the rule refuses", async () => {
  const get = setup()
  const denied = await get("/admin/secret.txt")
  expect(denied.status).toBe(401)
  expect(await denied.text()).not.toContain("from guarded files")
  const refused = await get("/office/plan.txt")
  expect(refused.status).toBe(403)
  expect(await refused.text()).not.toContain("plan")
})

test("a guarded file answers before a public file of the same path, private, and revalidated", async () => {
  const answer = await setup()("/admin/secret.txt", AUTH)
  expect([answer.status, await answer.text(), answer.headers.get("cache-control")]).toEqual([
    200,
    "from guarded files",
    "private, max-age=0, must-revalidate",
  ])
})

test("a guarded build asset is private and immutable", async () => {
  const answer = await setup({ "/**": { basicAuth: { username: "a", password: "b" } } })("/_hamur/app.js", AUTH)
  expect([await answer.text(), answer.headers.get("cache-control")]).toEqual([
    "app",
    "private, max-age=31536000, immutable",
  ])
})

test("a public file the server serves under an access rule is private too; one under no rule is not", async () => {
  const get = setup()
  const guarded = await get("/admin/public-copy.txt", AUTH)
  expect([await guarded.text(), guarded.headers.get("cache-control")]).toEqual([
    "public copy",
    "private, max-age=0, must-revalidate",
  ])
  const open = await get("/open.txt")
  expect([await open.text(), open.headers.get("cache-control")]).toEqual(["open", "max-age=0, must-revalidate"])
})

test("on cloudflare a guarded file answers before the ASSETS binding, which answers the other files", async () => {
  const asked: string[] = []
  const ASSETS = {
    fetch: async (request: Request) => (
      asked.push(new URL(request.url).pathname),
      new Response("from the binding", { headers: { "content-type": "text/plain" } })
    ),
  }
  const handler = createAppHandler({
    routes: [page],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    errorPage: "E",
    routeRules: RULES,
    runtimeConfig: { public: {} },
    runtime: { name: "cloudflare" },
    assetsBinding: true,
    guardedFiles: reader({ "admin/secret.txt": "from guarded files" }),
  })
  const get = (path: string, headers: HeadersInit = {}) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers }), { env: { ASSETS } })
  expect(await (await get("/admin/secret.txt", AUTH)).text()).toBe("from guarded files")
  expect(await (await get("/open.txt")).text()).toBe("from the binding")
  expect(asked).toEqual(["/open.txt"])
})
