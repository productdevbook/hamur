import { afterAll, beforeAll, expect, test } from "bun:test"
import { Glob } from "bun"
import { join } from "node:path"
import { createPageProbe, type ClientPaths } from "../../../packages/hamur/src/app/client-paths.ts"
import { decideIntercept } from "../../../packages/hamur/src/app/intercept.ts"
import { createRouteTable, type LazyRoute } from "../../../packages/hamur/src/app/routes.ts"
import { createContext } from "../../../packages/hamur/src/build/context.ts"
import type { RouteRecord } from "../../../packages/hamur/src/scan/types.ts"
import { appRules, matchAppRule, type RouteRuleTable } from "../../../packages/hamur/src/shared/route-rules.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture
let paths: ClientPaths
let routes: LazyRoute[]
let routeRules: RouteRuleTable

const lazy = (records: RouteRecord[]): LazyRoute[] =>
  records.map((record) => ({
    name: record.name,
    path: record.path,
    children: lazy(record.children),
    component: async () => ({ default: record.name }),
  }))

beforeAll(async () => {
  fixture = await buildFixture("routing-react")
  const hamur = await createContext({ rootDir: fixture.root })
  const source = await hamur.vfs.source("#hamur/client-paths", "client")
  paths = JSON.parse(source.replace(/^export default /, "").replace(/;\s*$/, ""))
  routes = lazy(hamur.routes)
  routeRules = hamur.routeRules
})

afterAll(() => fixture.close())

const click = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }
const decide = (href: string) =>
  decideIntercept(
    click,
    { href, target: null, download: false, reload: false },
    {
      current: "http://localhost/",
      baseURL: "/",
      paths,
      matchPage: createPageProbe(createRouteTable(routes, "/"), paths, "/"),
    },
  )

test("the client path list holds the GET server route, the public file and the route-rule patterns", () => {
  expect(paths.server).toEqual(["/api/export.csv"])
  expect(paths.public).toEqual(["/robots.txt"])
  expect(paths.redirect).toEqual(["/old/**"])
  expect(paths.proxy).toEqual(["/remote/**"])
})

test("a redirect pattern still lets the navigator intercept the link, a proxy pattern leaves it to the browser", () => {
  expect(decide("/old/x")).toMatchObject({ intercept: true, to: "http://localhost/old/x" })
  expect(decide("/remote/x")).toEqual({ intercept: false, reason: "proxy" })
})

test("a redirect rule answers its page path, so a catch-all page does not hide it", async () => {
  expect((await fixture.fetch("/old/x?a=1", { redirect: "manual" })).headers.get("location")).toBe("/new/x?a=1")
})

test("with a root [...slug] page the navigator leaves the server route, the public file and a file URL to the browser", () => {
  expect(decide("/api/export.csv")).toEqual({ intercept: false, reason: "server-route" })
  expect(decide("/robots.txt")).toEqual({ intercept: false, reason: "public" })
  expect(decide("/feed.xml")).toEqual({ intercept: false, reason: "extension" })
})

test("pages, and unknown URLs the catch-all renders, are still intercepted", () => {
  expect(decide("/admin")).toMatchObject({ intercept: true, to: "http://localhost/admin" })
  expect(decide("/no/such/page")).toMatchObject({ intercept: true, to: "http://localhost/no/such/page" })
})

test("the server answers the three links itself, and the built client carries the list but no handler", async () => {
  const csv = await fixture.fetch("/api/export.csv")
  expect(csv.headers.get("content-type")).toContain("text/csv")
  expect(await csv.text()).toBe("export-only-id,name\n1,Ada\n")
  expect((await fixture.fetch("/robots.txt")).status).toBe(200)
  expect(await fixture.html("/no/such/page")).toContain("Routing catch-all")

  const client = await Promise.all(
    [...new Glob("**/*.js").scanSync({ cwd: join(fixture.root, ".output/public") })].map((file) =>
      Bun.file(join(fixture.root, ".output/public", file)).text(),
    ),
  )
  expect(client.some((code) => code.includes("/api/export.csv") && code.includes("/robots.txt"))).toBe(true)
  expect(client.some((code) => code.includes("export-only-id"))).toBe(false)
  expect(client.some((code) => code.includes("/old/**"))).toBe(true)
  expect(
    client.some(
      (code) => code.includes("secret-target") || code.includes("upstream.invalid") || code.includes("/new/"),
    ),
  ).toBe(false)
})

test("the client path list carries the appLayout patterns with their names, nothing else of those rules", () => {
  expect(paths.rules).toEqual({
    "/admin/**": { appLayout: "wide" },
    "/wide/**": { appLayout: "wide" },
  })
})

test("the client's route table matches the server's layout for each path", () => {
  const server = appRules(routeRules)
  const client = createRouteTable(routes, "/", (path) => matchAppRule(paths.rules, path, true))
  for (const path of ["/", "/admin", "/admin/x", "/admin/public/x", "/quiet/x", "/wide/x", "/secret", "/adminx"]) {
    expect(client.match(path)?.rule).toEqual(matchAppRule(server, path, true))
  }
  expect(client.match("/admin/x")?.rule).toEqual({ appLayout: "wide" })
  expect(client.match("/admin/public/x")?.rule).toEqual({ appLayout: "wide" })
})
