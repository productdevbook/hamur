import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("server-routes")
})

afterAll(() => fixture.close())

test("swr rules cache GET server routes; POST and a route that sets a cookie run each time", async () => {
  const first = await fixture.json("/api/count")
  expect(await fixture.json("/api/count")).toEqual(first)
  expect((await fixture.fetch("/api/count")).headers.get("cache-control")).toBe(
    "public, s-maxage=60, stale-while-revalidate=31536000",
  )
  const second = await fixture.json("/count2")
  expect(await fixture.json("/count2")).toEqual(second)
  const posted = await (await fixture.fetch("/api/count", { method: "POST" })).json()
  expect(await (await fixture.fetch("/api/count", { method: "POST" })).json()).not.toEqual(posted)
  const cookie = await fixture.json("/count3")
  expect(await fixture.json("/count3")).not.toEqual(cookie)
})

const HTML = { accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" }

test("a handler with route /api/hello answers JSON (K12)", async () => {
  const response = await fixture.fetch("/api/hello")
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
  expect(await response.json()).toEqual({ hello: "world" })
})

test("a handler with route /api answers its text", async () => {
  const response = await fixture.fetch("/api")
  expect(await response.text()).toBe("api root")
})

test("method suffixes pick the handler; HEAD falls back to GET; other methods fall through", async () => {
  expect(await fixture.json("/api/users/7")).toEqual({ id: "7", method: "GET", user: null })
  const deleted = await fixture.fetch("/api/users/7", { method: "DELETE" })
  expect(deleted.status).toBe(202)
  expect(await deleted.json()).toEqual({ deleted: "7" })
  expect((await fixture.fetch("/api/users/7", { method: "HEAD" })).status).toBe(200)
  expect((await fixture.fetch("/api/users/7", { method: "PUT" })).status).toBe(405)
})

test("an unmatched path under /api answers the JSON 404 unless HTML is preferred; elsewhere the HTML 404 page unless JSON is", async () => {
  const answers = async (path: string, headers: Record<string, string>) => {
    const response = await fixture.fetch(path, { headers })
    expect([path, headers, response.status]).toEqual([path, headers, 404])
    return response.headers.get("content-type")
  }
  const json = "application/json; charset=utf-8"
  const page = "text/html; charset=utf-8"
  for (const headers of [{}, { accept: "*/*" }, { accept: "application/json" }] as Record<string, string>[]) {
    expect(await answers("/api/nope", headers)).toBe(json)
  }
  expect(await answers("/api/nope", HTML)).toBe(page)
  for (const headers of [{}, { accept: "*/*" }, HTML] as Record<string, string>[]) {
    expect(await answers("/nope", headers)).toBe(page)
  }
  expect(await answers("/nope", { accept: "application/json" })).toBe(json)
  const missing = await fixture.fetch("/api/nope", { headers: { accept: "application/json" } })
  expect((await missing.json()).message).toBe("Not Found")
})

test("a method with no handler answers 405 with a sorted Allow", async () => {
  const post = await fixture.fetch("/api/users/7", { method: "POST" })
  expect(post.status).toBe(405)
  expect(post.headers.get("allow")).toBe("DELETE, GET, HEAD")
  expect(post.headers.get("content-type")).toBe("application/json; charset=utf-8")
  const del = await fixture.fetch("/api/pair", { method: "DELETE" })
  expect(del.status).toBe(405)
  expect(del.headers.get("allow")).toBe("GET, HEAD, POST")
  const echo = await fixture.fetch("/api/echo", { method: "GET" })
  expect(echo.status).toBe(405)
  expect(echo.headers.get("allow")).toBe("POST")
})

test("OPTIONS on a route with no OPTIONS handler and no CORS rule answers 204 with the Allow of the 405", async () => {
  const options = await fixture.fetch("/api/pair", { method: "OPTIONS" })
  expect(options.status).toBe(204)
  expect(options.headers.get("allow")).toBe("GET, HEAD, OPTIONS, POST")
  expect(await options.text()).toBe("")
  expect((await fixture.fetch("/api/nope", { method: "OPTIONS" })).status).toBe(404)
})

test("a build answers compact JSON even for ?pretty and Accept: text/html", async () => {
  const compact = '{"hello":"world"}'
  expect(await (await fixture.fetch("/api/hello?pretty")).text()).toBe(compact)
  expect(await (await fixture.fetch("/api/hello", { headers: { accept: "text/html" } })).text()).toBe(compact)
})

test("a request that does not prefer HTML and matches no page answers the JSON 404", async () => {
  const response = await fixture.fetch("/nope", { headers: { accept: "application/json" } })
  expect(response.status).toBe(404)
  expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
  const page = await fixture.fetch("/nope", { headers: HTML })
  expect(page.status).toBe(404)
  expect(page.headers.get("content-type")).toContain("text/html")
})

test("catch-all params are arrays", async () => {
  expect(await fixture.json("/api/files/a/b%20c")).toEqual({ path: ["a", "b c"] })
})

test("server/routes mounts without a prefix and keeps a set content type", async () => {
  const response = await fixture.fetch("/feed.xml")
  expect(response.headers.get("content-type")).toBe("application/xml")
  expect(await response.text()).toBe("<feed/>")
})

test("a thrown HamurError is JSON, or the HTML error page when Accept prefers text/html", async () => {
  const json = await fixture.fetch("/api/teapot")
  expect(json.status).toBe(418)
  expect(json.headers.get("content-type")).toBe("application/json; charset=utf-8")
  expect(await json.json()).toEqual({ status: 418, message: "Short and stout", data: { tea: true } })

  const html = await fixture.fetch("/api/teapot", { headers: HTML })
  expect(html.status).toBe(418)
  expect(html.headers.get("content-type")).toBe("text/html; charset=utf-8")
  expect(await html.text()).toContain("Fixture error page")
})

test("another thrown error is a 500 without its message in production", async () => {
  const response = await fixture.fetch("/api/crash")
  expect(response.status).toBe(500)
  const body = await response.text()
  expect(body).not.toContain("hunter2")
  expect(JSON.parse(body)).toEqual({ status: 500, message: "Internal Server Error" })
})

test("order: static files come before server routes", async () => {
  expect(await fixture.html("/robots.txt")).toBe("public file\n")
})

test("order: middleware runs first, shares context and headers, and can end the request", async () => {
  const response = await fixture.fetch("/api/users/1", { headers: { "x-user": "ada" } })
  expect(response.headers.get("x-middleware")).toBe("1")
  expect(await response.json()).toMatchObject({ user: "ada" })
  const page = await fixture.fetch("/", { headers: HTML })
  expect(page.headers.get("x-middleware")).toBe("1")
  const blocked = await fixture.fetch("/blocked")
  expect(blocked.status).toBe(403)
  expect(await blocked.text()).toBe("blocked by middleware")
})

test("page vs route on the same path: the page wins only for GET accepting text/html", async () => {
  const page = await fixture.fetch("/users/3", { headers: HTML })
  expect(await page.text()).toContain("User page")
  expect(await fixture.json("/users/3")).toEqual({ route: "users", id: "3" })
  const post = await fixture.fetch("/users/3", { method: "POST", headers: HTML })
  expect(await post.json()).toEqual({ route: "users", id: "3" })
})

test("pages still answer after server routes", async () => {
  expect(await fixture.html("/")).toContain("<h1>Home</h1>")
  expect((await fixture.fetch("/nope", { headers: HTML })).status).toBe(404)
})

test("event utilities work in a built route: body, query, cookies, status, 400 and 413", async () => {
  const response = await fixture.fetch("/api/echo?tag=a&tag=b", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: "visit=again" },
    body: JSON.stringify({ hi: 1 }),
  })
  expect(response.status).toBe(201)
  expect(response.headers.getSetCookie()).toEqual(["seen=again; Path=/; HttpOnly"])
  expect(await response.json()).toEqual({ body: { hi: 1 }, query: { tag: ["a", "b"] } })

  const bad = await fixture.fetch("/api/echo", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{",
  })
  expect(bad.status).toBe(400)
  expect(await bad.json()).toEqual({ status: 400, message: "Invalid JSON body" })

  const big = await fixture.fetch("/api/echo", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: "x".repeat(65),
  })
  expect(big.status).toBe(413)
})

test("server/plugins hooks see every response", async () => {
  expect((await fixture.fetch("/api/hello")).headers.get("x-plugin")).toBe("stamp")
  expect((await fixture.fetch("/", { headers: HTML })).headers.get("x-plugin")).toBe("stamp")
})

test("server.openapi off: the path falls through and .output/server carries no OpenAPI code", async () => {
  expect((await fixture.fetch("/_hamur/openapi.json")).status).toBe(404)
  const dir = join(fixture.root, ".output/server")
  const files = [...new Bun.Glob("**/*").scanSync({ cwd: dir, dot: true })]
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) {
    const text = await Bun.file(join(dir, file)).text()
    expect({ file, createOpenAPI: text.includes("createOpenAPI"), version: text.includes('"3.2.0"') }).toEqual({
      file,
      createOpenAPI: false,
      version: false,
    })
  }
})

test("a JavaScript handler in server/api serves GET", async () => {
  expect(await fixture.json("/api/plain")).toEqual({ from: "js" })
})

test("public/ dotfiles are not published; public/.well-known/ is", async () => {
  for (const path of ["/.env", "/%2eenv", "/a/.hidden"]) expect((await fixture.fetch(path)).status).toBe(404)
  expect(await (await fixture.fetch("/.well-known/security.txt")).text()).toBe("Contact: mailto:security@example.com\n")
  expect(await Bun.file(join(fixture.root, ".output/public/.env")).exists()).toBe(false)
  expect(await Bun.file(join(fixture.root, ".output/public/a/.hidden")).exists()).toBe(false)
})

test("a GET method key caches GET (and HEAD) only; POST to the same path runs every time", async () => {
  const first = await fixture.json("/feed")
  expect(await fixture.json("/feed")).toEqual(first)
  expect((await fixture.fetch("/feed")).headers.get("cache-control")).toBe(
    "public, s-maxage=60, stale-while-revalidate=31536000",
  )
  const posted = await (await fixture.fetch("/feed", { method: "POST" })).json()
  const again = await fixture.fetch("/feed", { method: "POST" })
  expect(again.headers.get("cache-control")).toBeNull()
  expect(await again.json()).not.toEqual(posted)
})

test("a conditional rewrite serves its target when the cookie is there and the path itself when it is not", async () => {
  const beta = await fixture.fetch("/", { headers: { ...HTML, cookie: "beta=1" } })
  expect(beta.status).toBe(200)
  expect(await beta.text()).toContain("<h1>Beta</h1>")
  const plain = await fixture.fetch("/", { headers: { ...HTML, cookie: "other=1" } })
  expect(await plain.text()).toContain("<h1>Home</h1>")
})

test("vercel writes a conditional headers entry as a config.json route with has", async () => {
  const vercel = await buildFixture("server-routes", {
    preset: "vercel",
    config: {
      routeRules: { "/beta": [{ when: { has: [{ type: "cookie", key: "beta" }] }, headers: { "x-beta": "1" } }] },
    },
  })
  try {
    const { routes } = (await Bun.file(join(vercel.root, ".vercel/output/config.json")).json()) as {
      routes: Array<Record<string, unknown>>
    }
    expect(routes).toContainEqual({
      src: "^/beta/?$",
      caseSensitive: true,
      has: [{ type: "cookie", key: "beta" }],
      headers: { "x-beta": "1" },
      continue: true,
    })
  } finally {
    await vercel.close()
  }
}, 120_000)

test("the static preset leaves method keys and conditional rules out of _redirects and lists them in its warning", async () => {
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void warnings.push(line)
  let built: Fixture | undefined
  try {
    built = await buildFixture("server-routes", { preset: "static" })
  } finally {
    console.warn = warn
  }
  try {
    const dropped = warnings.find((line) => line.includes("serves files only")) ?? ""
    expect(dropped).toContain('\n  route rule "GET /feed" swr (method key)')
    expect(dropped).toContain('\n  route rule "/" rewrite (condition)')
    const redirects = Bun.file(join(built!.root, ".output/public/_redirects"))
    expect((await redirects.exists()) ? await redirects.text() : "").not.toContain("/beta")
  } finally {
    await built?.close()
  }
}, 120_000)
