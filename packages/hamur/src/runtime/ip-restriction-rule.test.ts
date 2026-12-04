import { beforeEach, expect, test } from "bun:test"
import type { RouteRule } from "../config/types.ts"
import { validateConfig } from "../config/validate.ts"
import type { LazyRoute } from "../app/routes.ts"
import { markPrerender } from "../shared/prerender.ts"
import { unmountStorage } from "../server/storage/index.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { createAppHandler } from "./handler.ts"

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const FILES: Record<string, string> = {
  "admin/file.txt": "a file",
  "admin/index.html": "<p>prerendered admin</p>",
  "open.txt": "open",
}

beforeEach(() => unmountStorage("ratelimit"))

function setup(routeRules: Record<string, RouteRule>, server: Parameters<typeof createAppHandler>[0]["server"] = {}) {
  const reached: string[] = []
  const handler = createAppHandler({
    routes: [page("index", "/"), page("admin", "/admin")],
    adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
    rootId: "r",
    errorPage: "E",
    routeRules,
    server,
    writeLine: () => {},
    files: {
      read: async (path) =>
        path in FILES ? { open: () => FILES[path]!, size: FILES[path]!.length, mtimeMs: 0 } : undefined,
    },
    serverRoutes: rawRoutes([
      {
        name: "items",
        path: "/admin/items",
        handler: async () => ({ default: () => (reached.push("items"), { ok: true }) }),
      },
    ]),
  })
  const get = (path: string, init: RequestInit = {}, address?: string) =>
    handler.fetch(new Request(`http://localhost${path}`, init), address === undefined ? {} : { address })
  return { get, handler, reached }
}

const DENIED = { "/admin/**": { ipRestriction: { deny: ["10.0.0.0/8"] } } } satisfies Record<string, RouteRule>

test("the rule refuses a denied address with 403 on a route, a page and a file, and the handler does not run", async () => {
  const { get, reached } = setup(DENIED)
  const refused = await get("/admin/items", { headers: { accept: "application/json" } }, "10.1.2.3")
  expect(refused.status).toBe(403)
  expect(await refused.json()).toMatchObject({ status: 403, message: "Forbidden" })
  expect((await get("/admin", { headers: { accept: "text/html" } }, "10.1.2.3")).status).toBe(403)
  for (const path of ["/admin/file.txt", "/admin/index.html"]) {
    const file = await get(path, {}, "::ffff:a00:1")
    expect([path, file.status]).toEqual([path, 403])
    expect(await file.text()).not.toMatch(/a file|prerendered admin/)
  }
  expect(reached).toEqual([])
  expect((await get("/admin/items", {}, "11.0.0.1")).status).toBe(200)
  expect(await (await get("/admin/file.txt", {}, "11.0.0.1")).text()).toBe("a file")
  expect(await (await get("/open.txt", {}, "10.1.2.3")).text()).toBe("open")
  expect(reached).toEqual(["items"])
})

test("an allow list passes only its ranges, and a more specific false lifts the rule", async () => {
  const { get } = setup({
    "/admin/**": { ipRestriction: { allow: ["2001:db8::/32", "192.0.2.0/24"] } },
    "/admin/items": { ipRestriction: false },
  })
  expect((await get("/admin", { headers: { accept: "text/html" } }, "2001:db8::1")).status).toBe(200)
  expect((await get("/admin", { headers: { accept: "text/html" } }, "::ffff:192.0.2.7")).status).toBe(200)
  expect((await get("/admin", { headers: { accept: "text/html" } }, "203.0.113.1")).status).toBe(403)
  expect((await get("/admin/items", {}, "203.0.113.1")).status).toBe(200)
})

test("rules merge by key: a site-wide deny and a path's allow both apply under the path", async () => {
  const { get } = setup({
    "/**": { ipRestriction: { deny: ["192.0.2.66/32"] } },
    "/admin/**": { ipRestriction: { allow: ["192.0.2.0/24"] } },
  })
  expect((await get("/admin/items", {}, "192.0.2.7")).status).toBe(200)
  expect((await get("/admin/items", {}, "192.0.2.66")).status).toBe(403)
  expect((await get("/admin/items", {}, "198.51.100.1")).status).toBe(403)
  expect((await get("/", { headers: { accept: "text/html" } }, "198.51.100.1")).status).toBe(200)
  expect((await get("/", { headers: { accept: "text/html" } }, "192.0.2.66")).status).toBe(403)
})

test("a deny-only rule refuses a request with no address and one whose x-forwarded-for does not parse", async () => {
  const { get } = setup(DENIED, { requestIP: { xForwardedFor: true } })
  expect((await get("/admin/items")).status).toBe(403)
  expect((await get("/admin/items", { headers: { "x-forwarded-for": "010.0.0.1" } }, "203.0.113.1")).status).toBe(403)
  expect((await get("/admin/items", { headers: { "x-forwarded-for": "198.51.100.1" } }, "10.0.0.9")).status).toBe(200)
  expect((await get("/admin/items", { headers: { "x-forwarded-for": "10.0.0.1" } }, "203.0.113.1")).status).toBe(403)
})

test("the rule runs before basicAuth and the CORS preflight", async () => {
  const basicAuth = { username: "admin", password: "secret" }
  const { get } = setup({
    "/admin/**": { ipRestriction: { deny: ["10.0.0.0/8"] }, basicAuth, cors: { origin: ["https://app.example"] } },
  })
  const refused = await get("/admin/items", {}, "10.1.2.3")
  expect([refused.status, refused.headers.get("www-authenticate")]).toEqual([403, null])
  const preflight = await get(
    "/admin/items",
    { method: "OPTIONS", headers: { origin: "https://app.example", "access-control-request-method": "GET" } },
    "10.1.2.3",
  )
  expect(preflight.status).toBe(403)
  expect((await get("/admin/items", {}, "11.0.0.1")).status).toBe(401)
})

test("the build's prerender requests are not refused", async () => {
  const { handler } = setup({ "/admin/**": { ipRestriction: { allow: ["192.0.2.0/24"] } } })
  expect(
    (await handler.fetch(markPrerender(new Request("http://localhost/admin", { headers: { accept: "text/html" } }))))
      .status,
  ).toBe(200)
})

test('the rateLimit rule with key "fingerprint" counts per default fingerprint, the client address', async () => {
  const { get } = setup({ "/admin/**": { rateLimit: { limit: 1, window: 60, key: "fingerprint" } } })
  expect((await get("/admin/items", { headers: { "user-agent": "a" } }, "203.0.113.1")).status).toBe(200)
  expect((await get("/admin/items", { headers: { "user-agent": "b" } }, "203.0.113.1")).status).toBe(429)
  expect((await get("/admin/items", { headers: { "user-agent": "a" } }, "203.0.113.2")).status).toBe(200)
})

test("the config refuses a bad ipRestriction rule with the step's messages, and takes rateLimit key fingerprint", () => {
  const rule = (ipRestriction: unknown) => validateConfig({ routeRules: { "/admin/**": { ipRestriction } } } as never)
  expect(rule({ allow: ["10.0.0.0/8"], deny: ["10.9.0.0/16", "2001:db8::/32"] })).toEqual([])
  expect(rule(false)).toEqual([])
  expect(rule({ deny: ["10.0.0.0/33"] })).toEqual([
    'routeRules["/admin/**"].ipRestriction: "10.0.0.0/33" is not an IP range',
  ])
  expect(rule({ allow: [] })).toEqual([
    'routeRules["/admin/**"].ipRestriction allow is empty; omit it to allow every address',
  ])
  expect(rule({})).toEqual(['routeRules["/admin/**"].ipRestriction needs { allow } or { deny }'])
  expect(rule({ deny: ["10.0.0.0/8"], from: "x" })).toEqual([
    'routeRules["/admin/**"].ipRestriction must be false or { allow?: string[], deny?: string[] } (got an object)',
  ])
  expect(rule(true)).toEqual([
    'routeRules["/admin/**"].ipRestriction must be false or { allow?: string[], deny?: string[] } (got true)',
  ])
  const rateLimit = (key: string) =>
    validateConfig({ routeRules: { "/login": { rateLimit: { limit: 5, window: 60, key } } } } as never)
  expect(rateLimit("fingerprint")).toEqual([])
  expect(rateLimit("session")).toEqual([
    'routeRules["/login"].rateLimit.key must be "ip" or "fingerprint" (got "session")',
  ])
})
