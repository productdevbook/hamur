import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { swaConfig } from "./azure-output.ts"
import { toCookie, type AzureHttpRequest, type AzureHttpResponse } from "./azure.ts"
import { DETECTION, getPreset, selectPreset } from "./index.ts"
import { parseCookies, serializeCookie } from "../shared/cookie.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff])

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "/api/echo": `export default async (event) => Response.json({ method: event.request.method, url: event.request.url, body: await event.request.text() })`,
  "/api/cookies": `export default () => {
    const headers = new Headers({ "content-type": "text/plain" });
    headers.append("set-cookie", "a=1; Path=/; HttpOnly; SameSite=Lax; Max-Age=60");
    headers.append("set-cookie", "b=2; Secure");
    return new Response("ok", { headers });
  }`,
  "/api/logo.png": `export default () => new Response(new Uint8Array([${[...PNG].join(",")}]), { headers: { "content-type": "image/png" } });`,
}

type Handler = (request: AzureHttpRequest, context?: unknown) => Promise<AzureHttpResponse>

function fake(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {},
): AzureHttpRequest {
  return {
    url,
    method: init.method ?? "GET",
    headers: new Headers(init.headers),
    arrayBuffer: async () => new TextEncoder().encode(init.body ?? "").buffer as ArrayBuffer,
  }
}

const decode = (response: AzureHttpResponse) => new TextDecoder().decode(response.body)
const json = (name: string) => async (app: FakeApp) => Bun.file(join(app.root, name)).json()

async function tree(app: FakeApp, dir: string): Promise<string[]> {
  return (await readdir(join(app.root, dir), { recursive: true }))
    .map((entry) => entry.split("\\").join("/"))
    .toSorted()
}

describe("detection", () => {
  test("azure-swa is chosen by the deploy action's token input, azure-functions never", () => {
    expect(selectPreset({ INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN: "t" })).toBe("azure-swa")
    expect(selectPreset({ AZURE_FUNCTIONS_ENVIRONMENT: "Production" })).toBe("bun")
    expect(selectPreset({})).toBe("bun")
    expect(DETECTION.some((row) => row.preset === "azure-functions")).toBe(false)
  })

  test("both are node targets of the azure runtime that serve no file", () => {
    for (const name of ["azure-swa", "azure-functions"]) {
      const preset = getPreset(name)
      expect({ target: preset.serverTarget, runtime: preset.runtime, serveStatic: preset.serveStatic }).toEqual({
        target: "node",
        runtime: "azure",
        serveStatic: false,
      })
    }
  })
})

describe("cookies", () => {
  test("a Set-Cookie line becomes a Cookie", () => {
    expect(
      toCookie(
        "a=1; Path=/; Domain=x.test; HttpOnly; Secure; SameSite=lax; Max-Age=60; Expires=Wed, 21 Oct 2026 07:28:00 GMT; Partitioned",
      ),
    ).toEqual({
      name: "a",
      value: "1",
      path: "/",
      domain: "x.test",
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      maxAge: 60,
      expires: new Date("Wed, 21 Oct 2026 07:28:00 GMT"),
    })
    expect(toCookie("=x")).toBeUndefined()
  })

  test("a value reads the same after the host percent-encoded it", () => {
    expect(toCookie(serializeCookie("a", "a b"))?.value).toBe("a b")
    for (const line of [
      serializeCookie("a", "a b/ü;=%20"),
      "a=YWI+Yw==; Path=/",
      "a=a%2520b",
      "a=50%",
      "a=a%20b%",
      "a=%E9",
      'a="q r"',
      "a=",
    ]) {
      const sent = `a=${encodeURIComponent(toCookie(line)!.value)}`
      expect([line, parseCookies(sent)]).toEqual([line, parseCookies(line.split(";")[0]!)])
    }
  })
})

describe("the azure-functions preset", () => {
  let app: FakeApp
  const exported = {} as Record<string, unknown>
  let handler: Handler

  beforeAll(async () => {
    app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "azure-functions" }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    Object.assign(exported, await import(join(app.root, ".output/server/index.mjs")))
    handler = exported.handler as Handler
  }, 60_000)

  afterAll(() => app.cleanup())

  test("the Functions app is host.json, package.json, functions.mjs and the entry, with no static config", async () => {
    const files = await tree(app, ".output/server")
    for (const name of ["host.json", "package.json", "functions.mjs", "index.mjs"]) expect(files).toContain(name)
    expect(await Bun.file(join(app.root, ".output/public/staticwebapp.config.json")).exists()).toBe(false)
    expect(await Bun.file(join(app.root, ".output/public/robots.txt")).exists()).toBe(true)
  })

  test("host.json drops the route prefix so the function answers at the root", async () => {
    const host = await json(".output/server/host.json")(app)
    expect(host.version).toBe("2.0")
    expect(host.extensions).toEqual({ http: { routePrefix: "" } })
  })

  test("package.json names the registering file as main and lists @azure/functions as a dependency", async () => {
    expect(await json(".output/server/package.json")(app)).toMatchObject({
      type: "module",
      main: "functions.mjs",
      dependencies: { "@azure/functions": "^4.0.0" },
    })
  })

  test("functions.mjs registers one anonymous function on {*path}", async () => {
    const source = await Bun.file(join(app.root, ".output/server/functions.mjs")).text()
    expect(source).toContain('import { app } from "@azure/functions";')
    expect(source).toContain('app.http("server", { route: "{*path}"')
    expect(source).toContain('authLevel: "anonymous"')
  })

  test("the entry exports handler and nothing else", () => {
    expect(Object.keys(exported)).toEqual(["handler"])
  })

  test("a fake HttpRequest reaches a page", async () => {
    const page = await handler(fake("http://localhost:7071/about", { headers: { accept: "text/html" } }))
    expect(page.status).toBe(200)
    expect(decode(page)).toContain("<h1>about</h1>")
    expect(page.headers["content-type"]).toStartWith("text/html")
  })

  test("a POST body, its method and the query reach the app", async () => {
    const answer = await handler(
      fake("http://localhost:7071/api/echo?x=1", {
        method: "POST",
        body: "hello",
        headers: { "content-type": "text/plain" },
      }),
    )
    expect(JSON.parse(decode(answer))).toEqual({
      method: "POST",
      url: "http://localhost:7071/api/echo?x=1",
      body: "hello",
    })
  })

  test("x-ms-original-url is ignored outside Static Web Apps, so a client cannot change the path", async () => {
    const answer = await handler(fake("http://localhost:7071/about", { headers: { "x-ms-original-url": "/" } }))
    expect(decode(answer)).toContain("<h1>about</h1>")
  })

  test("set-cookie lines go to cookies and are not in headers", async () => {
    const answer = await handler(fake("http://localhost:7071/api/cookies"))
    expect(answer.cookies).toEqual([
      { name: "a", value: "1", path: "/", httpOnly: true, sameSite: "Lax", maxAge: 60 },
      { name: "b", value: "2", secure: true },
    ])
    expect(answer.headers["set-cookie"]).toBeUndefined()
  })

  test("a binary body is an ArrayBuffer of the same bytes", async () => {
    const answer = await handler(fake("http://localhost:7071/api/logo.png"))
    expect(answer.headers["content-type"]).toBe("image/png")
    expect(new Uint8Array(answer.body!)).toEqual(PNG)
  })

  test("a public file is a 404 because the function serves no file", async () => {
    expect((await handler(fake("http://localhost:7071/robots.txt"))).status).toBe(404)
  })
})

const RULES = {
  "/old": { redirect: "/new" },
  "/moved/**": { redirect: "/dest/**" },
  "/docs/**": { headers: { "x-docs": "1" } },
  "/a/*/b": { headers: { "x-a": "1" } },
  "/p/:id": { headers: { "x-p": "1" } },
  "/page": { noindex: true },
}

describe("the azure-swa preset", () => {
  let app: FakeApp
  let handler: Handler
  const records: LogRecord[] = []

  beforeAll(async () => {
    app = await createApp(
      {
        ...FILES,
        "public/staticwebapp.config.json": JSON.stringify({
          routes: [{ route: "/admin*", allowedRoles: ["administrator"] }],
          responseOverrides: { "404": { rewrite: "/404.html" } },
          globalHeaders: { "x-own": "yes" },
          platform: { language: "x" },
        }),
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "azure-swa", routeRules: ${JSON.stringify(RULES)} }));`,
    )
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    try {
      await build(await createContext({ rootDir: app.root }))
    } finally {
      remove()
    }
    handler = (await import(join(app.root, ".output/server/index.mjs"))).handler
  }, 60_000)

  afterAll(() => app.cleanup())

  test("host.json keeps Azure's api prefix", async () => {
    const host = await json(".output/server/host.json")(app)
    expect(host.version).toBe("2.0")
    expect(host.extensions).toBeUndefined()
  })

  test("the output has the Functions app and the static config beside the public files", async () => {
    const files = await tree(app, ".output/server")
    for (const name of ["host.json", "package.json", "functions.mjs", "index.mjs"]) expect(files).toContain(name)
    const publicFiles = await tree(app, ".output/public")
    expect(publicFiles).toContain("staticwebapp.config.json")
    expect(publicFiles).toContain("robots.txt")
  })

  test("the merge keeps every key of the app's own file, its routes first", async () => {
    const config = await json(".output/public/staticwebapp.config.json")(app)
    expect(config.responseOverrides).toEqual({ "404": { rewrite: "/404.html" } })
    expect(config.routes[0]).toEqual({ route: "/admin*", allowedRoles: ["administrator"] })
    expect(config.globalHeaders["x-own"]).toBe("yes")
    expect(config.globalHeaders["x-content-type-options"]).toBe("nosniff")
    expect(config.platform).toEqual({ language: "x", apiRuntime: "node:22" })
  })

  test("navigationFallback rewrites to the function under /api", async () => {
    expect((await json(".output/public/staticwebapp.config.json")(app)).navigationFallback).toEqual({
      rewrite: "/api/server",
      exclude: [],
    })
  })

  test("route rules become routes: redirects, headers, noindex and the immutable build assets", async () => {
    const { routes } = await json(".output/public/staticwebapp.config.json")(app)
    expect(routes).toContainEqual({
      route: "/_hamur/*",
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    })
    expect(routes).toContainEqual({ route: "/old", redirect: "/new", statusCode: 307 })
    expect(routes).toContainEqual({ route: "/docs", headers: { "x-docs": "1" } })
    expect(routes).toContainEqual({ route: "/docs/*", headers: { "x-docs": "1" } })
    expect(routes).toContainEqual({ route: "/p/*", headers: { "x-p": "1" } })
    expect(routes).toContainEqual({ route: "/page", headers: { "x-robots-tag": "noindex" } })
  })

  test("a wildcard in the middle and a redirect that captures are left out with a warning naming the rule", async () => {
    const { routes } = await json(".output/public/staticwebapp.config.json")(app)
    expect(routes.some((route: { route: string }) => route.route.startsWith("/a/"))).toBe(false)
    expect(routes.some((route: { route: string }) => route.route.startsWith("/moved"))).toBe(false)
    const warnings = records.filter((record) => record.level === "warn").map((record) => String(record.msg))
    expect(
      warnings.some((message) => message.includes('"/a/*/b"') && message.includes("staticwebapp.config.json")),
    ).toBe(true)
    expect(warnings.some((message) => message.includes('"/moved/**"') && message.includes("redirect"))).toBe(true)
  })

  test("the build warns that the API runs on Node 22", () => {
    const warnings = records.filter((record) => record.level === "warn").map((record) => String(record.msg))
    expect(warnings).toContain(
      diagnostic(
        "HAMUR_W2075",
        "Azure Static Web Apps runs the API on Node 22, below Hamur's Node 24; the build targets Node 22 APIs only",
      ),
    )
  })

  test("a fake HttpRequest rewritten by the fallback reaches the page its original URL names", async () => {
    const page = await handler(
      fake("https://x.azurestaticapps.net/api/server", {
        headers: { "x-ms-original-url": "https://x.azurestaticapps.net/about?q=1" },
      }),
    )
    expect(page.status).toBe(200)
    expect(decode(page)).toContain("<h1>about</h1>")
    const echoed = await handler(
      fake("https://x.azurestaticapps.net/api/server", {
        method: "POST",
        body: "b",
        headers: { "x-ms-original-url": "/api/echo?z=2" },
      }),
    )
    expect(JSON.parse(decode(echoed))).toEqual({
      method: "POST",
      url: "https://x.azurestaticapps.net/api/echo?z=2",
      body: "b",
    })
  })

  test("a direct /api call without the header uses the URL as it is", async () => {
    const answer = await handler(fake("https://x.azurestaticapps.net/api/echo"))
    expect(JSON.parse(decode(answer)).url).toBe("https://x.azurestaticapps.net/api/echo")
  })
})

describe("the app's own apiRuntime and size", () => {
  test("an apiRuntime in the app's file is kept", async () => {
    const created = await createApp(
      { ...FILES, "public/staticwebapp.config.json": JSON.stringify({ platform: { apiRuntime: "node:20" } }) },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "azure-swa" }));`,
    )
    try {
      await build(await createContext({ rootDir: created.root }))
      expect((await json(".output/public/staticwebapp.config.json")(created)).platform).toEqual({
        apiRuntime: "node:20",
      })
    } finally {
      await created.cleanup()
    }
  }, 60_000)

  test("a staticwebapp.config.json that does not parse, is not an object or has a key of the wrong type fails the build", async () => {
    const failing = async (text: string, message: string) => {
      const created = await createApp(
        { ...FILES, "public/staticwebapp.config.json": text },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "azure-swa" }));`,
      )
      try {
        await expect(build(await createContext({ rootDir: created.root }))).rejects.toThrow(message)
      } finally {
        await created.cleanup()
      }
    }
    await failing("{not json", "HAMUR_E2140 ")
    await failing("1", "HAMUR_E2130 ")
    await failing(JSON.stringify({ routes: {} }), "HAMUR_E2167 staticwebapp.config.json routes must be an array")
    await failing(JSON.stringify({ platform: [] }), "HAMUR_E2167 staticwebapp.config.json platform must be an object")
  }, 120_000)

  test("a config over 20 KB fails the build", async () => {
    const routes = Array.from({ length: 400 }, (_, index) => ({
      route: `/section-${index}/page*`,
      headers: { "x-n": String(index) },
    }))
    const created = await createApp(
      { ...FILES, "public/staticwebapp.config.json": JSON.stringify({ routes }) },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "azure-swa" }));`,
    )
    try {
      await expect(build(await createContext({ rootDir: created.root }))).rejects.toThrow(
        "HAMUR_E2141 staticwebapp.config.json is",
      )
    } finally {
      await created.cleanup()
    }
  }, 60_000)
})

const ruleContext = (routeRules: unknown) =>
  ({
    routeRules,
    options: {
      app: { baseURL: "/", buildAssetsDir: "/_hamur/", caseSensitive: true },
      server: { securityHeaders: {}, csp: false },
      publicDir: join(import.meta.dir, "no-such-dir"),
      rootDir: join(import.meta.dir, "no-such-dir"),
    },
  }) as unknown as HamurContext

test("a route that can match a path under an access rule has no cache header", async () => {
  const headers = { "cache-control": "public, s-maxage=60", "x-a": "1" }
  const ipRestriction = { allow: ["10.0.0.0/8"] }
  const routesOf = async (rules: Record<string, unknown>) => (await swaConfig(ruleContext(rules))).config.routes
  expect(await routesOf({ "/**": { headers }, "/open": { headers }, "/_hamur/fn/**": { ipRestriction } })).toEqual([
    { route: "/open", headers },
    { route: "/", headers: { "x-a": "1" } },
    { route: "/*", headers: { "x-a": "1" } },
  ])
  expect(await routesOf({ "/admin/**": { ipRestriction } })).toEqual([
    { route: "/_hamur/*", headers: { "Cache-Control": "public, max-age=31536000, immutable" } },
  ])
})
