import { expect, test } from "bun:test"
import { siteBase } from "../../shared/site.ts"
import type { LazyRoute } from "../../app/routes.ts"
import type { RouteRule } from "../../config/types.ts"
import { embeddedFile, type StaticFile, type StaticOptions } from "../../shared/static.ts"
import { createAppHandler, type AppHandlerOptions } from "../handler.ts"

const basic = (credentials: string) => `Basic ${Buffer.from(credentials).toString("base64")}`
const page: LazyRoute = { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }

const reader = (files: Record<string, string>) => ({
  assetsPath: "_hamur/",
  read: async (path: string): Promise<StaticFile | undefined> =>
    Object.hasOwn(files, path) ? { open: () => files[path]!, size: files[path]!.length, mtimeMs: 0 } : undefined,
})

/** The reader of a build that wrote its table; a name of `gone` is in the table and no longer on the disk. */
const listing = (files: Record<string, string>, gone: string[] = []) => ({
  ...reader(files),
  table: Object.fromEntries([...Object.keys(files), ...gone].map((name) => [name, {}])) as NonNullable<
    StaticOptions["table"]
  >,
})

const RULES = {
  "/admin/**": { basicAuth: { username: "a", password: "b" } },
  "/office/**": { ipRestriction: { allow: ["192.0.2.0/24"] } },
} satisfies Record<string, RouteRule>

function setup(routeRules: Record<string, RouteRule> = RULES, options: Partial<AppHandlerOptions> = {}) {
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
    ...options,
  })
  return (path: string, headers: HeadersInit = {}, method = "GET") =>
    handler.fetch(new Request(new URL(path, "http://localhost"), { headers, method }))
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

test("under a base moved at run time a guarded build asset answers below it alone, never below the build's base", async () => {
  const get = setup(
    { "/**": { basicAuth: { username: "a", password: "b" } } },
    { files: undefined, runtimeBaseURL: true, siteEnv: { HAMUR_APP_BASE_URL: "/app/" } },
  )
  for (const headers of [{}, AUTH] as HeadersInit[]) {
    const outside = await get("/_hamur/app.js", headers)
    expect([outside.status, (await outside.text()) === "app"]).toEqual([404, false])
  }
  expect((await get("/app/_hamur/app.js")).status).toBe(401)
  const inside = await get("/app/_hamur/app.js", AUTH)
  expect([inside.status, await inside.text()]).toEqual([200, "app"])
})

test("a file the table lists needs the password of each path it stands for, in every spelling", async () => {
  const files = listing({ "admin.html": "the file", "sheet/index.html": "the file", "x/plan.txt": "the file" })
  const basicAuth = { username: "a", password: "b" }
  for (const sources of [
    { files, guardedFiles: undefined },
    { files: undefined, guardedFiles: files },
  ]) {
    const get = setup({ "/admin": { basicAuth }, "/sheet/index.html": { basicAuth }, "/x/**": { basicAuth } }, sources)
    for (const path of [
      "/admin",
      "/admin/",
      "/admin.html",
      "/%61dmin",
      "/admin%2Ehtml",
      "/sheet",
      "/sheet/",
      "/sheet/index",
      "/sheet/index.html",
      "/x/plan.txt",
      "/x/%70lan.txt",
      "/a/%2e%2e/x/plan.txt",
    ]) {
      const denied = await get(path)
      expect([path, denied.status, (await denied.text()) === "the file"]).toEqual([path, 401, false])
      const allowed = await get(path, AUTH)
      expect([path, allowed.status, await allowed.text()]).toEqual([path, 200, "the file"])
    }
    for (const path of ["/ADMIN", "/admin.HTML", "/admin//", "/x%2Fplan.txt"])
      expect([path, (await (await get(path, AUTH)).text()) === "the file"]).toEqual([path, false])
  }
})

test("a listed file that was removed goes on to the page behind it, under the page's own rule", async () => {
  const basicAuth = { username: "a", password: "b" }
  const options = { files: listing({}, ["index.html"]), guardedFiles: undefined }
  const open = await setup({ "/index.html": { basicAuth } }, options)("/")
  expect([open.status, await open.text()]).toEqual([200, expect.stringContaining("<p>page</p>")])
  const get = setup({ "/": { basicAuth } }, options)
  expect([(await get("/")).status, (await get("/", AUTH)).status]).toEqual([401, 200])
})

test("under a moved base a page's listed html file is rendered instead, and any other file is served, read once", async () => {
  const files = listing({ "index.html": "kept", "lone.html": "lone", "guide.txt": "guide", "_hamur/app.js": "app" })
  const read: string[] = []
  const get = setup(
    {},
    {
      files: {
        ...files,
        read: (path) => {
          read.push(path)
          return files.read(path)
        },
      },
      guardedFiles: undefined,
      runtimeBaseURL: true,
      siteEnv: { HAMUR_APP_BASE_URL: "/app/" },
    },
  )
  expect(await (await get("/app/")).text()).toContain("<p>page</p>")
  expect(read).toEqual([])
  expect(await (await get("/app/guide.txt")).text()).toBe("guide")
  expect(read.filter((path) => path === "guide.txt")).toHaveLength(1)
  expect(await (await get("/app/lone")).text()).toBe("lone")
  for (const path of ["/app/_hamur/app.js", "/_hamur/app.js"]) expect(await (await get(path)).text()).toBe("app")
  expect((await get("/guide.txt")).status).toBe(404)
})

test("under a base moved at run time the server's own files need the rule below the build's base too", async () => {
  for (const files of [reader({ "_hamur/app.js": "app" }), listing({ "_hamur/app.js": "app" })]) {
    const options = {
      files,
      guardedFiles: undefined,
      runtimeBaseURL: true,
      siteEnv: { HAMUR_APP_BASE_URL: "/app/" },
    }
    const get = setup({ "/**": { basicAuth: { username: "a", password: "b" } } }, options)
    for (const path of ["/_hamur/app.js", "/app/_hamur/app.js"]) {
      const denied = await get(path)
      expect([path, denied.status, (await denied.text()) === "app"]).toEqual([path, 401, false])
      const allowed = await get(path, AUTH)
      expect([path, allowed.status, await allowed.text(), allowed.headers.get("cache-control")]).toEqual([
        path,
        200,
        "app",
        "private, max-age=31536000, immutable",
      ])
    }
    const open = await setup(RULES, options)("/_hamur/app.js")
    expect([open.status, open.headers.get("cache-control")]).toEqual([200, "public, max-age=31536000, immutable"])
  }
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

test("a public file under a cors rule carries its headers and answers its preflight; one under no rule has none", async () => {
  const contents = { "fonts/a.woff": "font", "fonts/a.woff.br": "br", "open.txt": "open" }
  const table = { "fonts/a.woff": { encodings: ["br"] }, "open.txt": {} }
  const origin = "https://app.test"
  for (const files of [reader(contents), { ...reader(contents), table }]) {
    const get = setup(
      {
        "/fonts/**": { cors: { origin: [origin] } },
        "/font": { rewrite: "/fonts/a.woff", cors: { origin: [origin] } },
      },
      { files, guardedFiles: undefined },
    )
    for (const path of ["/fonts/a.woff", "/font"]) {
      const { status, headers } = await get(path, { origin })
      expect([path, status, headers.get("access-control-allow-origin"), headers.get("vary")]).toEqual([
        path,
        200,
        origin,
        "Origin, Accept-Encoding",
      ])
    }
    const other = await get("/fonts/a.woff", { origin: "https://other.test" })
    expect([other.headers.get("access-control-allow-origin"), other.headers.get("vary")]).toEqual([
      null,
      "Origin, Accept-Encoding",
    ])
    const preflight = await get("/fonts/a.woff", { origin, "access-control-request-method": "GET" }, "OPTIONS")
    expect([preflight.status, preflight.headers.get("access-control-allow-origin")]).toEqual([204, origin])
    const open = await get("/open.txt", { origin })
    expect([open.status, open.headers.get("access-control-allow-origin"), open.headers.get("vary")]).toEqual([
      200,
      null,
      null,
    ])
  }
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

test("app.trailingSlash gives the address of a prerendered page its form before the file answers; a file of public/ answers both", async () => {
  const pages = listing({
    "about/index.html": "about",
    "team.html": "team",
    "docs/index.html": "docs",
    "index.html": "home",
  })
  for (const name of ["about/index.html", "team.html", "index.html"]) pages.table[name] = { page: true }
  const answers = async (get: ReturnType<typeof setup>, paths: string[], method = "GET", headers?: HeadersInit) =>
    Promise.all(
      paths.map(async (path) => {
        const answer = await get(path, headers, method)
        return answer.headers.get("location") ?? answer.status
      }),
    )
  const open = { files: pages, guardedFiles: undefined }
  const redirect = setup({}, { ...open, trailingSlash: "redirect" })
  expect(
    await answers(redirect, ["/about", "/about/?a=1", "/team/", "/docs", "/docs/", "/", "/about/index.html"]),
  ).toEqual([200, "/about?a=1", "/team", 200, 200, 200, 200])
  expect(await answers(redirect, ["/about/"], "HEAD")).toEqual(["/about"])
  expect((await redirect("/about/")).status).toBe(308)
  const always = setup({}, { ...open, trailingSlash: "always" })
  expect(await answers(always, ["/about/", "/about?a=1", "/docs", "/docs/", "/", "/about/index.html"])).toEqual([
    200,
    "/about/?a=1",
    200,
    200,
    200,
    200,
  ])
  expect(await answers(setup({}, open), ["/about", "/about/"])).toEqual([200, 200])
  const guarded = setup(
    { "/about": { basicAuth: { username: "a", password: "b" } } },
    { files: undefined, guardedFiles: pages, trailingSlash: "redirect" },
  )
  expect(await answers(guarded, ["/about/"])).toEqual([401])
  expect(await answers(guarded, ["/about/"], "GET", AUTH)).toEqual(["/about"])
})

test("a tenant skips a warm embedded page and payload but can still read a public download", async () => {
  const text = "base only"
  const files = new Map(
    ["index.html", "_payload.json", "manual.txt"].map((path) => [
      path,
      embeddedFile(path, { size: text.length, mtimeMs: 0, encodings: [] }, () => new Blob([text])),
    ]),
  )
  const get = setup(
    {},
    {
      site: siteBase(
        { url: "https://base.test", tenants: [{ id: "docs", hosts: ["docs.test"], url: "https://docs.test" }] },
        "production",
      ),
      siteEnv: {},
      files: {
        table: Object.fromEntries([...files.keys()].map((path) => [path, {}])),
        read: async (path) => files.get(path),
      },
      guardedFiles: undefined,
    },
  )
  for (const path of ["/", "/_payload.json"]) {
    expect(await (await get("http://base.test" + path)).text()).toBe(text)
    expect(await (await get("http://docs.test" + path)).text()).not.toContain(text)
    expect(await (await get("http://base.test" + path)).text()).toBe(text)
  }
  expect(await (await get("http://docs.test/manual.txt")).text()).toBe(text)
})
