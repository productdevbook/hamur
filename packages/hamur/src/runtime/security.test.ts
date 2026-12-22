import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { redirect } from "../app/redirect.ts"
import { queryOf } from "../app/routes.ts"
import { loadConfig } from "../config/load.ts"
import { merge } from "../shared/merge.ts"
import { parse } from "../shared/serialize.ts"
import { redirectTarget } from "../shared/url.ts"
import { createEvent } from "../server/event.ts"
import { eventHandler } from "../server/handler.ts"
import { getQuery, sendRedirect } from "../server/utils.ts"
import { resolveRuntimeConfig } from "./config.ts"
import { setEnvValues } from "./env.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostic-link.ts"
import { createAppHandler, type AppHandlerOptions, type LazyRoute } from "./handler.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { fromSearch, readsOf } from "../../../../tests/utils/server-reads.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
})

const page = (name: string, path: string, read?: Parameters<typeof readsOf>[0][string]): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
  ...(read ? readsOf({ read }) : {}),
})

const handlerOf = (options: Partial<AppHandlerOptions>) =>
  createAppHandler({ routes: [], adapter: { render: async () => ({ body: "<p>page</p>" }) }, rootId: "r", ...options })

const get = (handler: ReturnType<typeof createAppHandler>, path: string) =>
  handler.fetch(new Request(`http://localhost${path}`))

const HOSTILE = "</script><script>alert(1)</script> <!--<script> \u2028 \u2029 </SCRIPT >"

test("data of a read with </script>, <!-- and U+2028/2029 stays inside the payload script and parses back", async () => {
  const data = { text: HOSTILE, nested: [{ key: HOSTILE }], map: new Map([[HOSTILE, HOSTILE]]) }
  const html = await (await get(handlerOf({ routes: [page("index", "/", () => data)] }), "/")).text()
  const start = html.indexOf('id="__hamur_payload">') + 'id="__hamur_payload">'.length
  const body = html.slice(start, html.indexOf("</script>", start))
  expect(body).not.toMatch(/[<\u2028\u2029]/)
  expect((parse(body) as { reads: { index: { read: unknown } } }).reads.index.read).toEqual(data)
  expect(html.match(/<script\b/g)!.length).toBe(html.match(/<\/script>/g)!.length)
})

test("head attribute values and title are escaped, script innerHTML cannot close its tag or open a comment", async () => {
  const jsonLd = JSON.stringify({ name: HOSTILE })
  const handler = handlerOf({
    routes: [page("index", "/")],
    adapter: {
      render: async (ctx) => {
        ;(ctx.head as { push(input: object): unknown }).push({
          title: `</title><script>alert(1)</script>`,
          htmlAttrs: { lang: `en" onload="alert(1)` },
          meta: [{ name: "description", content: `"><script>alert(1)</script>` }],
          link: [{ rel: "canonical", href: `x" onerror="alert(1)` }],
          script: [{ type: "application/ld+json", innerHTML: jsonLd }],
        })
        return { body: "" }
      },
    },
  })
  const html = await (await get(handler, "/")).text()
  expect(html).toContain("<title>&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt;</title>")
  expect(html).toContain('lang="en&quot; onload=&quot;alert(1)"')
  expect(html).toContain('content="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"')
  expect(html).toContain('href="x&quot; onerror=&quot;alert(1)"')
  const [tag, script] = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)!
  expect(script).not.toMatch(/<\/script|<!--/i)
  expect(JSON.parse(script!)).toEqual({ name: HOSTILE })
  expect(html.replace(tag, "")).not.toMatch(/<script>alert|<!--/)
})

test("merge drops __proto__, constructor and prototype keys at every depth", () => {
  const hostile = JSON.parse(
    '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},"a":{"__proto__":{"polluted":1},"b":1}}',
  )
  const result = merge<Record<string, any>>(hostile, { a: { c: 2 } })
  expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
  expect(Object.keys(result)).toEqual(["a"])
  expect(result.a).toEqual({ b: 1, c: 2 })
  expect(Object.getPrototypeOf(result.a)).toBe(Object.prototype)
  expect(result.polluted).toBeUndefined()
  expect(result.a.polluted).toBeUndefined()
})

test("config merging ignores __proto__ and constructor.prototype from the config file and overrides", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-security-"))
  dirs.push(root)
  const hostile =
    '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},"app":{"__proto__":{"polluted":1}},"runtimeConfig":{"public":{"__proto__":{"polluted":1}}}}'
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ...JSON.parse(${JSON.stringify(hostile)}) }));\n`,
  )
  const config = await loadConfig({ rootDir: root, overrides: JSON.parse(hostile) })
  const record = config as unknown as Record<string, any>
  expect(Object.hasOwn(record, "__proto__")).toBe(false)
  expect(Object.hasOwn(record, "constructor")).toBe(false)
  expect(record.polluted).toBeUndefined()
  expect(record.app.polluted).toBeUndefined()
  expect(record.runtimeConfig.public.polluted).toBeUndefined()
})

test("an env value holding __proto__ that a runtime config key reads is plain data", () => {
  setEnvValues({
    API: JSON.parse('{"__proto__":{"polluted":1}}'),
    SITE: JSON.parse('{"constructor":{"prototype":{"polluted":1}}}'),
  })
  const config = resolveRuntimeConfig({ public: { site: { "~env": "SITE" } }, api: { "~env": "API" } })
  setEnvValues({})
  expect((config.api as Record<string, unknown>).polluted).toBeUndefined()
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
})

const own = (object: object, key: string): unknown => Object.getOwnPropertyDescriptor(object, key)?.value

test("route.query keeps __proto__, constructor and toString as own data", async () => {
  const query = queryOf(new URLSearchParams("__proto__=a&toString=x&constructor=c&constructor=d&hasOwnProperty=h"))
  expect(Object.getPrototypeOf(query)).toBe(Object.prototype)
  expect(Object.keys(query)).toEqual(["__proto__", "toString", "constructor", "hasOwnProperty"])
  expect(own(query, "toString")).toBe("x")
  expect(own(query, "constructor")).toEqual(["c", "d"])
  expect(own(query, "__proto__")).toBe("a")

  let seen!: Record<string, string | string[]>
  await get(
    handlerOf({
      routes: [page("index", "/")],
      adapter: {
        render: async (ctx) => {
          seen = ctx.route.query
          return { body: "" }
        },
      },
    }),
    "/?__proto__=a&toString=x",
  )
  expect(Object.getPrototypeOf(seen)).toBe(Object.prototype)
  expect(own(seen, "toString")).toBe("x")
})

test("redirect targets: paths stay on this origin, http(s) URLs are kept, other schemes are refused", () => {
  const same = [
    "//evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "\\/evil.com",
    "///evil.com",
    " //evil.com",
    "\t//evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "\x00//evil.com",
  ]
  for (const to of same) {
    const target = redirectTarget(to)
    expect(new URL(target, "https://app.test/a").origin).toBe("https://app.test")
    expect(target).toBe("/evil.com")
  }
  for (const to of ["/%2F%2Fevil.com", "/%5Cevil.com", "%2F%2Fevil.com", "/login?next=//evil.com"]) {
    expect(redirectTarget(to)).toBe(to)
    expect(new URL(redirectTarget(to), "https://app.test/a").origin).toBe("https://app.test")
  }
  for (const to of ["https://other.example/x", "http://other.example", "HTTPS://other.example"])
    expect(redirectTarget(to)).toBe(to)
  for (const to of ["https:evil", "http:/evil.com", "HTTP:evil.com"])
    expect(() => redirectTarget(to)).toThrow('has a scheme but no "//"')
  for (const to of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "java\tscript:alert(1)",
    " javascript:alert(1)",
    "data:text/html,x",
    "vbscript:x",
  ]) {
    expect(() => redirectTarget(to)).toThrow(DiagnosticError)
  }
})

const HOSTILE_EXTERNAL = [
  "https://evil.example/phish",
  "HTTPS://evil.example",
  "http://localhost:8080/",
  "https://localhost/",
  "//evil.example",
  "/\\evil.example",
  "\\/evil.example",
  "\\\\evil.example",
  "\\evil.example",
  "///evil.example",
  "\t//evil.example",
  " //evil.example",
  "/\n/evil.example",
  "\x00//evil.example",
]
// http:evil.example is a path to the server's parser on http: and host evil.example to a browser on https:
const SCHEME_WITHOUT_SLASHES = [
  "http:evil.example",
  "http:/evil.example",
  "HTTP:evil.example",
  "https:evil.example",
  "http:\\\\evil.example",
  "ht\ttp:/evil.example",
  " http:evil.example",
]
const BLOCKED_SCHEMES = [
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  "java\tscript:alert(1)",
  " data:text/html,x",
  "vbscript:x",
]
const HOSTILE_SCHEMES = [...BLOCKED_SCHEMES, ...SCHEME_WITHOUT_SLASHES]
const refusedStatus = (to: string) => (BLOCKED_SCHEMES.includes(to) ? 400 : 500)

async function quietly<T>(run: () => Promise<T>): Promise<T> {
  const original = console.error
  console.error = () => {}
  try {
    return await run()
  } finally {
    console.error = original
  }
}

const nextFrom = (where: "middleware" | "read", options?: { external: true }): Partial<AppHandlerOptions> => {
  const go = ({ query }: { query: Record<string, unknown> }) => redirect(String(query.next), options)
  if (where === "read")
    return {
      routes: [
        page("index", "/", {
          fn: ({ next }: { next: string }) => redirect(next, options),
          input: { next: fromSearch("next") },
        }),
      ],
    }
  return {
    routes: [{ ...page("index", "/"), component: async () => ({ default: "index", meta: { middleware: [go] } }) }],
  }
}

for (const where of ["middleware", "read"] as const) {
  test(`redirect(query.next) from a ${where} to another origin answers 500, a blocked scheme 400, without a Location or the target`, async () => {
    const handler = handlerOf(nextFrom(where))
    await quietly(async () => {
      for (const next of [...HOSTILE_EXTERNAL, ...HOSTILE_SCHEMES]) {
        const query = `?next=${encodeURIComponent(next)}`
        const page = await get(handler, `/${query}`)
        expect(page.status).toBe(refusedStatus(next))
        expect(page.headers.get("location")).toBeNull()
        expect(page.headers.get("content-type")).toContain("text/html")
        expect(await page.text()).not.toContain("evil.example")
      }
    })
  })

  test(`redirect(to, { external: true }) from a ${where} answers that Location; other schemes still answer 500 or 400`, async () => {
    const handler = handlerOf(nextFrom(where, { external: true }))
    for (const next of HOSTILE_EXTERNAL) {
      const response = await get(handler, `/?next=${encodeURIComponent(next)}`)
      expect(response.status).toBe(302)
      expect(new URL(response.headers.get("location")!, "http://localhost/").origin).not.toBe("http://localhost")
    }
    expect((await get(handler, `/?next=${encodeURIComponent("https://evil.example/")}`)).headers.get("location")).toBe(
      "https://evil.example/",
    )
    await quietly(async () => {
      for (const next of HOSTILE_SCHEMES) {
        const response = await get(handler, `/?next=${encodeURIComponent(next)}`)
        expect(response.status).toBe(refusedStatus(next))
        expect(response.headers.get("location")).toBeNull()
      }
    })
  })
}

test("paths, encoded slashes and same-origin URLs redirect without external", async () => {
  const handler = handlerOf(nextFrom("read"))
  for (const next of ["/login", "%2F%2Fevil.com", "/%2F%2Fevil.com", "/%5Cevil.com", "http://localhost/about"]) {
    const response = await get(handler, `/?next=${encodeURIComponent(next)}`)
    expect(response.status).toBe(302)
    expect(new URL(response.headers.get("location")!, "http://localhost/").origin).toBe("http://localhost")
  }
  const status = handlerOf({ routes: [page("index", "/", () => redirect("/login", 301))] })
  const moved = await get(status, "/")
  expect(moved.status).toBe(301)
  expect(moved.headers.get("location")).toBe("/login")
})

test("behind trustProxy the forwarded origin is the app's own", async () => {
  const handler = handlerOf({
    server: { trustProxy: true },
    routes: [page("index", "/", () => redirect("https://app.test/about"))],
  })
  const response = await handler.fetch(new Request("http://app.test/", { headers: { "x-forwarded-proto": "https" } }))
  expect(response.status).toBe(302)
  expect(response.headers.get("location")).toBe("https://app.test/about")
  const direct = handlerOf({ routes: [page("index", "/", () => redirect("https://app.test/about"))] })
  await quietly(async () =>
    expect(
      (await direct.fetch(new Request("http://app.test/", { headers: { "x-forwarded-proto": "https" } }))).status,
    ).toBe(500),
  )
})

test("sendRedirect: the table on https://app.test", async () => {
  const event = createEvent(new Request("https://app.test/x"))
  const location = (to: string, options?: Parameters<typeof sendRedirect>[2]) => {
    const response = sendRedirect(event, to, options)
    return [response.status, response.headers.get("location")]
  }
  expect(location("/login")).toEqual([302, "/login"])
  expect(location("https://app.test/a")).toEqual([302, "https://app.test/a"])
  expect(location("https://evil.com/", { external: true })).toEqual([302, "https://evil.com/"])
  expect(location("//evil.com", { external: true, status: 307 })).toEqual([307, "//evil.com"])
  expect(location("/new", 301)).toEqual([301, "/new"])
  await quietly(async () => {
    for (const to of ["https://evil.com/", "//evil.com", "/\\evil.com", ...HOSTILE_EXTERNAL, ...HOSTILE_SCHEMES])
      expect(() => sendRedirect(event, to)).toThrow()
    for (const to of SCHEME_WITHOUT_SLASHES)
      expect(() => sendRedirect(event, to, { external: true })).toThrow(TypeError)
    for (const to of BLOCKED_SCHEMES)
      expect(() => sendRedirect(event, to, { external: true })).toThrow(
        expect.objectContaining({
          status: 400,
          message: expect.stringMatching(/^Link target "(javascript|data|vbscript):…" blocked by app\.linkProtocols$/),
        }),
      )
  })
})

test("sendRedirect behind trustProxy measures the forwarded origin", async () => {
  const event = createEvent(new Request("http://app.test/x", { headers: { "x-forwarded-proto": "https" } }), {
    trustProxy: true,
  })
  expect(sendRedirect(event, "https://app.test/a").status).toBe(302)
  const direct = createEvent(new Request("http://app.test/x", { headers: { "x-forwarded-proto": "https" } }))
  await quietly(async () =>
    expect(() => sendRedirect(direct, "https://app.test/a")).toThrow(
      "needs sendRedirect(event, to, { external: true })",
    ),
  )
})

test("a server route passing ?next= to sendRedirect answers 500, a blocked scheme 400, without a Location, as JSON or the error page", async () => {
  const handler = handlerOf({
    serverRoutes: rawRoutes([
      {
        name: "go",
        path: "/api/go",
        handler: async () => ({ default: eventHandler((event) => sendRedirect(event, String(getQuery(event).next))) }),
      },
    ]),
  })
  const logged: unknown[] = []
  const original = console.error
  console.error = (...args: unknown[]) => void logged.push(args.join(" "))
  try {
    for (const next of [...HOSTILE_EXTERNAL, ...HOSTILE_SCHEMES]) {
      for (const accept of ["application/json", "text/html"]) {
        const response = await handler.fetch(
          new Request(`https://app.test/api/go?next=${encodeURIComponent(next)}`, { headers: { accept } }),
        )
        expect(response.status).toBe(refusedStatus(next))
        expect(response.headers.get("location")).toBeNull()
        expect(response.headers.get("content-type")).toContain(accept)
        expect(await response.text()).not.toContain("evil.example")
      }
    }
  } finally {
    console.error = original
  }
  expect(logged.some((line) => String(line).includes("https://evil.example/phish"))).toBe(true)
  const fine = await handler.fetch(new Request(`https://app.test/api/go?next=${encodeURIComponent("/next")}`))
  expect([fine.status, fine.headers.get("location")]).toEqual([302, "/next"])
})

test("a route rule redirect whose filled-in target starts with // or /\\ stays on this origin; other schemes are refused", async () => {
  const handler = handlerOf({
    routeRules: {
      "/go/**": { redirect: "//**" },
      "/back/**": { redirect: "/\\**" },
      "/old/**": { redirect: "https://new.example/**" },
      "/bad": { redirect: "javascript:alert(1)" },
    },
  })
  for (const [path, location] of [
    ["/go/evil.com", "/evil.com"],
    ["/back/evil.com/x", "/evil.com/x"],
  ] as const) {
    const response = await get(handler, path)
    expect(response.status).toBe(307)
    expect(response.headers.get("location")).toBe(location)
    expect(new URL(response.headers.get("location")!, "http://localhost/").origin).toBe("http://localhost")
  }
  const external = await get(handler, "/old/x")
  expect([external.status, external.headers.get("location")]).toEqual([307, "https://new.example/x"])
  const bad = await get(handler, "/bad")
  expect(bad.status).toBe(500)
  expect(bad.headers.get("location")).toBeNull()
})

const BAD_NAMES = ["x onload=alert(1) y", 'a"b', "a'b", "a>b", "a/b", "a=b", "a\u0000b", "a\tb", "1a", ""]

test("head attribute names outside [A-Za-z_:][-A-Za-z0-9_:.]* are dropped in production", async () => {
  const bad = Object.fromEntries(BAD_NAMES.map((name) => [name, "1"]))
  const handler = handlerOf({
    routes: [page("index", "/")],
    adapter: {
      render: async (ctx) => {
        ;(ctx.head as { push(input: object): unknown }).push({
          htmlAttrs: { lang: "en", ...bad },
          bodyAttrs: bad,
          meta: [{ name: "a", "data-ok": "1", "xml:lang": "en", ...bad }],
        })
        return { body: "" }
      },
    },
  })
  const html = await (await get(handler, "/")).text()
  expect(html).toContain('<html lang="en" data-hamur-head-attrs="lang">')
  expect(html).toContain("<body>")
  expect(html).toContain('<meta name="a" data-ok="1" xml:lang="en" data-hamur-head>')
  expect(html).not.toContain("onload")
})

test("an invalid head attribute name throws in dev", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-head-dev-"))
  dirs.push(dir)
  const entry = join(dir, "entry.ts")
  await writeFile(
    entry,
    [
      `import { createHead } from ${JSON.stringify(join(import.meta.dir, "../app/head.ts"))};`,
      `const ok = createHead();`,
      `ok.push({ htmlAttrs: { lang: "en", "data-x": "1" } });`,
      `const bad = createHead();`,
      `bad.push({ meta: [{ name: "a", "x onload=alert(1) y": "1" }] });`,
      `let error = "";`,
      `try { bad.render(); } catch (e) { error = e instanceof Error ? e.message : String(e); }`,
      `console.log(JSON.stringify({ ok: ok.render().htmlAttrs, error }));`,
    ].join("\n"),
  )
  const output = await Bun.build({
    entrypoints: [entry],
    outdir: join(dir, "out"),
    target: "bun",
    define: { "import.meta.dev": "true" },
  })
  expect(output.success).toBe(true)
  const run = Bun.spawnSync([process.execPath, output.outputs[0]!.path])
  expect(JSON.parse(run.stdout.toString())).toEqual({
    ok: 'lang="en" data-x="1" data-hamur-head-attrs="data-x,lang"',
    error: diagnostic("HAMUR_E3026", 'Invalid head attribute name "x onload=alert(1) y"'),
  })
})
