import { expect, test } from "bun:test"
import type { RouteRule } from "../config/types.ts"
import type { LazyRoute } from "../app/routes.ts"
import { markPrerender } from "../shared/prerender.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { fetchData } from "../app/data.ts"
import { createAppHandler } from "./handler.ts"
import { setEnvValues } from "./env.ts"

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const basic = (credentials: string) => `Basic ${Buffer.from(credentials).toString("base64")}`
const CHALLENGE = 'Basic realm="Hamur", charset="UTF-8"'
const FILES: Record<string, string> = {
  "admin/secret.txt": "secret file",
  "area.html": "<p>area file</p>",
  "area/index.html": "<p>area index</p>",
  "area/other/index.html": "<p>area other</p>",
  "area/index.html.br": "br bytes",
  "area.html.gz": "gz bytes",
  "area/_payload.json": "{}",
  "area/_search/lang~3Den/_payload.json": "{}",
  "area/open/index.html": "<p>area open</p>",
  "admin/prerendered/index.html": "<p>prerendered admin</p>",
  "open.txt": "open file",
}

function setup(
  routeRules: Record<string, RouteRule>,
  envValues: Record<string, unknown> = { ADMIN_PASSWORD: "from-config" },
) {
  setEnvValues(envValues)
  const reached: string[] = []
  const logged: string[] = []
  const handler = createAppHandler({
    routes: [
      page("index", "/"),
      page("admin", "/admin"),
      page("users", "/admin/users"),
      page("administrator", "/administrator"),
      page("open", "/admin/open/page"),
    ],
    adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
    rootId: "r",
    errorPage: "E",
    routeRules,
    runtimeConfig: { public: {} },
    writeLine: (_level, line) => logged.push(line),
    files: {
      read: async (path) =>
        path in FILES ? { open: () => FILES[path]!, size: FILES[path]!.length, mtimeMs: 0 } : undefined,
    },
    serverRoutes: rawRoutes([
      {
        name: "adminApi",
        path: "/admin/api",
        handler: async () => ({
          default: (event: { context: { basicAuth?: { username: string } } }) => (
            reached.push("adminApi"),
            { user: event.context.basicAuth?.username ?? null }
          ),
        }),
      },
      {
        name: "openApi",
        path: "/api/open",
        handler: async () => ({ default: () => (reached.push("openApi"), { open: true }) }),
      },
      {
        name: "adminPost",
        path: "/admin/post",
        method: "POST",
        handler: async () => ({
          default: async (event: { request: Request }) => (
            reached.push("adminPost"),
            { body: await event.request.text() }
          ),
        }),
      },
    ]),
  })
  const get = (path: string, init: RequestInit = {}) => handler.fetch(new Request(`http://localhost${path}`, init))
  return { get, handler, reached, logged }
}

const RULES = {
  "/admin/**": { basicAuth: { username: "admin", password: { "~env": "ADMIN_PASSWORD" } } },
} satisfies Record<string, RouteRule>

test("the rule answers 401 with the challenge for a page, an API route and a file, and the handler never runs", async () => {
  const { get, reached } = setup(RULES)
  for (const [path, accept] of [
    ["/admin", "text/html"],
    ["/admin/users", "text/html"],
    ["/admin/api", "application/json"],
    ["/admin/secret.txt", "*/*"],
    ["/admin/post", "*/*"],
  ] as const) {
    const answer = await get(path, {
      headers: { accept },
      ...(path === "/admin/post" ? { method: "POST", body: "x" } : {}),
    })
    expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 401, CHALLENGE])
    const text = await answer.text()
    expect(text).not.toContain("secret file")
    expect(text).not.toContain("<p>admin</p>")
  }
  expect(reached).toEqual([])
})

test("an API client gets the error as JSON and a browser the error page, both with the challenge", async () => {
  const { get } = setup(RULES)
  const json = await get("/admin/api", { headers: { accept: "application/json" } })
  expect([json.status, json.headers.get("content-type")]).toEqual([401, expect.stringContaining("application/json")])
  expect(await json.json()).toMatchObject({ status: 401, message: "Unauthorized" })
  const html = await get("/admin", { headers: { accept: "text/html" } })
  expect([html.status, html.headers.get("www-authenticate")]).toEqual([401, CHALLENGE])
})

test("the right credentials reach the page, the API route (with event.context.basicAuth) and the file", async () => {
  const { get } = setup(RULES)
  const headers = { authorization: basic("admin:from-config") }
  expect(await (await get("/admin", { headers: { ...headers, accept: "text/html" } })).text()).toContain("<p>admin</p>")
  expect(await (await get("/admin/api", { headers })).json()).toEqual({ user: "admin" })
  expect(await (await get("/admin/secret.txt", { headers })).text()).toBe("secret file")
  expect(await (await get("/admin/post", { headers, method: "POST", body: "payload" })).json()).toEqual({
    body: "payload",
  })
})

test("wrong and malformed credentials answer 401, never 500", async () => {
  const { get } = setup(RULES)
  for (const authorization of [
    basic("admin:wrong"),
    basic("root:from-config"),
    basic("admin"),
    "Basic !!!",
    "Basic YWRtaW46",
    "Basic",
    "Bearer abc",
    basic("admin:from-config").replace("Basic ", "Basic  ="),
  ]) {
    const answer = await get("/admin/api", { headers: { authorization } })
    expect([authorization, answer.status, answer.headers.get("www-authenticate")]).toEqual([
      authorization,
      401,
      CHALLENGE,
    ])
  }
})

test("paths outside the pattern are left alone", async () => {
  const { get, reached } = setup(RULES)
  for (const path of ["/", "/administrator", "/api/open", "/open.txt"]) {
    const answer = await get(path, { headers: { accept: path.startsWith("/api") ? "application/json" : "text/html" } })
    expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 200, null])
  }
  expect(reached).toEqual(["openApi"])
})

test("the pattern covers the path itself, a trailing slash and an encoded segment, and a more specific false lifts it", async () => {
  const { get } = setup({ ...RULES, "/admin/open/**": { basicAuth: false } })
  for (const path of ["/admin", "/admin/", "/%61dmin", "/%61dmin/users", "/admin//users", "/admin/users/"]) {
    expect([path, (await get(path, { headers: { accept: "text/html" } })).status]).toEqual([path, 401])
  }
  expect((await get("/admin/open/page", { headers: { accept: "text/html" } })).status).toBe(200)
})

test("the realm of the rule is in the challenge", async () => {
  const { get } = setup({ "/admin/**": { basicAuth: { username: "a", password: "b", realm: "Staff only" } } })
  expect((await get("/admin/api")).headers.get("www-authenticate")).toBe('Basic realm="Staff only", charset="UTF-8"')
})

test("a literal password works; an unset env value is an error, not an open door", async () => {
  const literal = setup({ "/admin/**": { basicAuth: { username: "a", password: "b" } } })
  expect((await literal.get("/admin/api", { headers: { authorization: basic("a:b") } })).status).toBe(200)
  const unset = setup(RULES, {})
  const answer = await unset.get("/admin/api", {
    headers: { authorization: basic("admin:"), accept: "application/json" },
  })
  expect(answer.status).toBe(500)
  expect(await answer.text()).not.toContain("ADMIN_PASSWORD")
  expect(unset.reached).toEqual([])
  expect(unset.logged.join("")).toContain(
    JSON.stringify('requireBasicAuth password reads env "ADMIN_PASSWORD", which is not set').slice(1, -1),
  )
})

test("a CORS preflight passes without credentials only when the rule also has cors", async () => {
  const preflight = {
    method: "OPTIONS",
    headers: { origin: "https://app.example", "access-control-request-method": "GET" },
  }
  const withCors = setup({ "/admin/**": { ...RULES["/admin/**"], cors: { origin: ["https://app.example"] } } })
  const answered = await withCors.get("/admin/api", preflight)
  expect([answered.status, answered.headers.get("access-control-allow-origin")]).toEqual([204, "https://app.example"])
  expect(
    (await withCors.get("/admin/api", { method: "OPTIONS", headers: { origin: "https://app.example" } })).status,
  ).toBe(401)
  expect((await withCors.get("/admin/api", { headers: { origin: "https://app.example" } })).status).toBe(401)
  const without = setup(RULES)
  expect((await without.get("/admin/api", preflight)).status).toBe(401)
})

test("a CORS preflight rewritten to a path under basicAuth and cors needs the credentials", async () => {
  const { get, reached } = setup({
    "/r": { rewrite: "/admin/api" },
    "/admin/**": { ...RULES["/admin/**"], cors: true },
  })
  const headers = { origin: "https://app.example", "access-control-request-method": "GET" }
  const refused = await get("/r", { method: "OPTIONS", headers })
  expect([refused.status, refused.headers.get("www-authenticate"), reached]).toEqual([401, CHALLENGE, []])
  const authorization = basic("admin:from-config")
  expect((await get("/r", { method: "OPTIONS", headers: { ...headers, authorization } })).status).toBe(200)
  expect(reached).toEqual(["adminApi"])
})

test("the build's prerender requests are not challenged, the files they write are", async () => {
  const { handler } = setup(RULES)
  const prerendering = await handler.fetch(
    markPrerender(new Request("http://localhost/admin", { headers: { accept: "text/html" } })),
  )
  expect(prerendering.status).toBe(200)
  const served = await handler.fetch(new Request("http://localhost/admin", { headers: { accept: "text/html" } }))
  expect(served.status).toBe(401)
})

test("the rule runs before static files: a prerendered page file is not served without credentials", async () => {
  const { get } = setup(RULES)
  for (const path of ["/admin/prerendered", "/admin/prerendered/", "/admin/prerendered/index.html"])
    expect([path, (await get(path)).status]).toEqual([path, 401])
  expect(
    await (await get("/admin/prerendered", { headers: { authorization: basic("admin:from-config") } })).text(),
  ).toBe("<p>prerendered admin</p>")
})

test("a rule under a baseURL protects the paths below it and nothing outside", async () => {
  const handler = createAppHandler({
    routes: [page("admin", "/admin")],
    adapter: { render: async () => ({ body: "<p>admin</p>" }) },
    rootId: "r",
    errorPage: "E",
    baseURL: "/app/",
    routeRules: { "/admin/**": { basicAuth: { username: "a", password: "b" } } },
  })
  const ask = (path: string, headers: Record<string, string> = {}) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html", ...headers } }))
  expect((await ask("/app/admin")).status).toBe(401)
  expect((await ask("/app/admin", { authorization: basic("a:b") })).status).toBe(200)
  expect((await ask("/admin")).status).not.toBe(200)
  expect((await ask("/admin")).headers.get("www-authenticate")).toBeNull()
})

test("an exact-path rule also guards the files that serve that path", async () => {
  const { get } = setup({ "/area": { basicAuth: { username: "a", password: "b" } } })
  const files = [
    "/area",
    "/area/",
    "/area/index.html",
    "/area.html",
    "/area/index.html.br",
    "/area.html.gz",
    "/area/_payload.json",
    "/area/_search/lang~3Den/_payload.json",
  ]
  for (const path of files) expect([path, (await get(path)).status]).toEqual([path, 401])
  for (const path of files.slice(2))
    expect([path, (await get(path, { headers: { authorization: basic("a:b") } })).status]).toEqual([path, 200])
  expect((await get("/open.txt")).status).toBe(200)
})

test("a /x/* rule guards the index files of the pages below it, and a more specific false lifts one", async () => {
  const { get } = setup({
    "/area/*": { basicAuth: { username: "a", password: "b" } },
    "/area/open": { basicAuth: false },
  })
  expect((await get("/area/other/index.html")).status).toBe(401)
  expect(await (await get("/area/other/index.html", { headers: { authorization: basic("a:b") } })).text()).toBe(
    "<p>area other</p>",
  )
  expect((await get("/area/open/index.html")).status).toBe(200)
  expect(await (await get("/area/open")).text()).toContain("area open")
})

test("a file name stands for its route only when that file answers; otherwise the router's page gets the path's own rule", async () => {
  const rules: Record<string, RouteRule> = {
    "/admin/**": { basicAuth: { username: "a", password: "b" }, ipRestriction: { deny: ["10.0.0.0/8"] } },
    "/admin/help": { basicAuth: false, ipRestriction: false },
    "/api/**": { basicAuth: { username: "a", password: "b" } },
    "/api/doc": { basicAuth: false },
  }
  const serve = (files: Record<string, string>) => {
    const reached: string[] = []
    const handler = createAppHandler({
      routes: [page("help", "/admin/help"), page("rest", "/admin/**:path")],
      adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
      rootId: "r",
      errorPage: "E",
      routeRules: rules,
      runtimeConfig: { public: {} },
      writeLine: () => {},
      files: {
        read: async (path) =>
          path in files ? { open: () => files[path]!, size: files[path]!.length, mtimeMs: 0 } : undefined,
      },
      serverRoutes: rawRoutes([
        {
          name: "api",
          path: "/api/**:rest",
          handler: async () => ({ default: () => (reached.push("api"), { ok: true }) }),
        },
      ]),
    })
    // ipRestriction runs before basicAuth and refuses an unreadable address, so every request carries an allowed one.
    const get = (path: string, init: RequestInit = {}, address = "192.0.2.1") =>
      handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" }, ...init }), { address })
    return { get, reached }
  }
  const missing = serve({})
  for (const path of ["/admin/help.html", "/admin/help/index.html", "/admin/help.gz", "/admin/help/_payload.json"]) {
    const answer = await missing.get(path)
    expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 401, CHALLENGE])
    expect(await answer.text()).not.toContain("<p>rest</p>")
    expect([
      path,
      (await missing.get(path, { headers: { accept: "text/html", authorization: basic("a:b") } }, "10.1.2.3")).status,
    ]).toEqual([path, 403])
  }
  for (const path of ["/api/doc.gz", "/api/doc.html", "/api/doc/index.html"]) {
    const answer = await missing.get(path, { headers: { accept: "application/json" } })
    expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 401, CHALLENGE])
  }
  expect(missing.reached).toEqual([])
  const inside = await missing.get("/admin/help.html", {
    headers: { accept: "text/html", authorization: basic("a:b") },
  })
  expect([inside.status, await inside.text()]).toEqual([200, expect.stringContaining("<p>rest</p>")])
  expect(await (await missing.get("/admin/help")).text()).toContain("<p>help")
  const prerendered = serve({ "admin/help/index.html": "<p>prerendered help</p>", "admin/help/_payload.json": "{}" })
  for (const path of ["/admin/help", "/admin/help/", "/admin/help/index.html", "/admin/help/_payload.json"]) {
    const answer = await prerendered.get(path, {}, "10.1.2.3")
    expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 200, null])
  }
  expect(await (await prerendered.get("/admin/help/index.html")).text()).toBe("<p>prerendered help</p>")
  expect((await prerendered.get("/admin/help.html")).status).toBe(401)
})

test("rule and file lookup agree on the exact name: another case matches neither, and the file is not served", async () => {
  const { get } = setup(RULES)
  for (const path of ["/ADMIN/secret.txt", "/Admin/secret.txt"]) {
    const answer = await get(path)
    expect([path, answer.status, answer.headers.get("www-authenticate"), await answer.text()]).toEqual([
      path,
      404,
      null,
      expect.not.stringContaining("secret file"),
    ])
  }
})

test("a client navigation to a page under the rule gets a reload, so the browser asks for credentials", async () => {
  const { handler } = setup(RULES)
  const fetcher = (input: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${input}`, init))
  expect(await fetchData("/admin/users/_payload.json", undefined, fetcher)).toEqual({ type: "reload" })
  const open = await fetchData("/area/_payload.json", undefined, fetcher)
  expect(open.type).not.toBe("reload")
})
