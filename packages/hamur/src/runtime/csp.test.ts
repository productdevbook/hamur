import { expect, test } from "bun:test"
import { resolveCsp } from "../config/defaults.ts"
import type { RenderContext } from "../adapter/types.ts"
import type { ResolvedCsp } from "../config/types.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import type { LogRecord } from "../log/index.ts"
import type { HamurServer } from "../server/plugin.ts"
import { setHeader } from "../server/utils.ts"
import { cspHash } from "../shared/csp.ts"
import { rootPlugins } from "../../../../tests/utils/route.ts"
import { readsOf } from "../../../../tests/utils/server-reads.ts"
import { cspPolicy, headerOnlyPolicy, inlineScripts, reportingEndpoints, withCspMeta, withTrustedTypes } from "./csp.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import { scrollRestoreText } from "./scroll-restore.ts"
import { prehydrate } from "../adapter/prehydrate.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const resolved = (config: Parameters<typeof resolveCsp>[0]) => resolveCsp(config) as ResolvedCsp
const base = resolved({})

test("trustedTypes adds require-trusted-types-for and trusted-types hamur, the adapter's policies, then the app's", () => {
  expect(withTrustedTypes(base, ["vue"])).toBe(base)
  expect(cspPolicy(withTrustedTypes(resolved({ trustedTypes: true })), {})).toBe(
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; require-trusted-types-for 'script'; trusted-types hamur",
  )
  const svelte = withTrustedTypes(resolved({ trustedTypes: { policies: ["dompurify", "hamur"] } }), [
    "svelte-trusted-html",
  ])
  expect(cspPolicy(svelte, { nonce: "N" })).toEndWith(
    "; require-trusted-types-for 'script'; trusted-types hamur svelte-trusted-html dompurify",
  )
  expect(withTrustedTypes(resolved({ trustedTypes: true }), ["vue"], true).directives["trusted-types"]).toEqual([
    "hamur",
    "vue",
    "'allow-duplicates'",
  ])
  expect(
    cspPolicy(withTrustedTypes(resolved({ trustedTypes: true }), ["vue"]), { hashes: ["'sha256-x'"] }, true),
  ).toEndWith("; base-uri 'self'; require-trusted-types-for 'script'; trusted-types hamur vue")
})

test("cspHash is the quoted sha256 source of the text", async () => {
  const expected = new Bun.CryptoHasher("sha256").update("alert(1)").digest("base64")
  expect(await cspHash("alert(1)")).toBe(`'sha256-${expected}'`)
})

test("the base policy; a nonce joins script-src with 'strict-dynamic', and style-src only without 'unsafe-inline'", () => {
  expect(cspPolicy(base, {})).toBe(
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
  )
  expect(cspPolicy(base, { nonce: "N" })).toContain(
    "script-src 'self' 'nonce-N' 'strict-dynamic'; style-src 'self' 'unsafe-inline';",
  )
  expect(cspPolicy({ ...base, strictDynamic: false }, { nonce: "N" })).toContain("script-src 'self' 'nonce-N';")
  const own = resolved({
    directives: {
      "style-src": ["'self'"],
      "script-src-elem": ["'self'"],
      "img-src": false,
      "upgrade-insecure-requests": [],
    },
  })
  expect(cspPolicy(own, { nonce: "N" })).toBe(
    "default-src 'self'; script-src 'self' 'nonce-N' 'strict-dynamic'; style-src 'self' 'nonce-N'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; script-src-elem 'self' 'nonce-N' 'strict-dynamic'; upgrade-insecure-requests",
  )
})

test("a nonce joins style-src and style-src-elem only where they hold no 'unsafe-inline'; a hash document adds nothing to them", () => {
  const styles = resolved({ directives: { "style-src": ["'self'"], "style-src-elem": ["'self'", "'unsafe-inline'"] } })
  const policy = cspPolicy(styles, { nonce: "N" })
  expect(policy).toContain("; style-src 'self' 'nonce-N';")
  expect(policy).toContain("; style-src-elem 'self' 'unsafe-inline'")
  expect(policy).not.toContain("'unsafe-inline' 'nonce-N'")
  const elem = resolved({ directives: { "style-src-elem": ["'self'"] } })
  expect(cspPolicy(elem, { nonce: "N" })).toContain("; style-src 'self' 'unsafe-inline'; ")
  expect(cspPolicy(elem, { nonce: "N" })).toEndWith("; style-src-elem 'self' 'nonce-N'")
  expect(cspPolicy(styles, { hashes: ["'sha256-a'"] })).toContain("; style-src 'self'; ")
})

test("a hash document lists the hashes of its inline styles in style-src and style-src-elem, only where they hold no 'unsafe-inline'", () => {
  const styles = resolved({ directives: { "style-src": ["'self'"], "style-src-elem": ["'self'", "'unsafe-inline'"] } })
  const policy = cspPolicy(styles, { styleHashes: ["'sha256-s'"] })
  expect(policy).toContain("; style-src 'self' 'sha256-s';")
  expect(policy).toContain("; style-src-elem 'self' 'unsafe-inline'")
  expect(policy).not.toContain("'unsafe-inline' 'sha256-s'")
  expect(cspPolicy(base, { styleHashes: ["'sha256-s'"] })).toBe(cspPolicy(base, {}))
  expect(cspPolicy(styles, { nonce: "N", styleHashes: ["'sha256-s'"] })).not.toContain("sha256-s")
})

test("a hash document lists its hashes without 'strict-dynamic'; its meta form leaves out what a meta ignores, which the header files carry", () => {
  const csp = resolved({ directives: { sandbox: ["allow-scripts"] } })
  expect(cspPolicy(csp, { hashes: ["'sha256-a'", "'sha256-b'"] })).toContain("script-src 'self' 'sha256-a' 'sha256-b';")
  const meta = cspPolicy(csp, { hashes: ["'sha256-a'"] }, true)
  expect(meta).not.toContain("frame-ancestors")
  expect(meta).not.toContain("sandbox")
  expect(headerOnlyPolicy(csp)).toBe("frame-ancestors 'self'; sandbox allow-scripts")
  expect(headerOnlyPolicy(resolved({ directives: { "frame-ancestors": false } }))).toBeUndefined()
})

test("the meta goes after the charset and viewport metas and base", () => {
  expect(withCspMeta(['<meta charset="utf-8">', '<meta name="viewport">', "<title>x</title>"], "<M>")).toEqual([
    '<meta charset="utf-8">',
    '<meta name="viewport">',
    "<M>",
    "<title>x</title>",
  ])
  expect(
    withCspMeta(
      ['<meta charset="utf-8">', '<meta name="viewport">', '<base href="/a/" data-hamur-head>', "<title>x</title>"],
      "<M>",
    ),
  ).toEqual([
    '<meta charset="utf-8">',
    '<meta name="viewport">',
    '<base href="/a/" data-hamur-head>',
    "<M>",
    "<title>x</title>",
  ])
  expect(withCspMeta(["<title>x</title>"], "<M>")).toEqual(["<M>", "<title>x</title>"])
})

test("inlineScripts finds executed inline scripts only", () => {
  const html = [
    "<script>a()</script>",
    '<script type="module">b()</script>',
    "<SCRIPT type='importmap'>{}</SCRIPT>",
    '<script type="text/javascript" data-x=">">c()</script >',
    '<script type="application/json" id="p">{"d":1}</script>',
    '<script type="application/ld+json">{}</script>',
    '<script src="/e.js"></script>',
    '<script type="module" src="/f.js" nonce="x"></script>',
  ].join("")
  expect(inlineScripts(html)).toEqual(["a()", "b()", "{}", "c()"])
})

const manifest = { entry: "/_hamur/e.js", css: [], routes: {}, importMap: { "#a": "/_hamur/a.js" } }
const IMPORT_MAP = `{"imports":{"#a":"/_hamur/a.js"}}`
const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

/** Writes one script the adapter records, a `useHead` script, a JSON one, and on `/inject` a script it does not record, as `dangerouslySetInnerHTML` would. */
const adapter = {
  render: async (ctx: RenderContext) => {
    ctx.head.push({ script: [{ innerHTML: "window.head=1" }, { type: "application/ld+json", innerHTML: '{"a":1}' }] })
    ctx.scriptHashes?.push(await cspHash("window.adapter=1"))
    const injected = ctx.route.name === "inject" ? "<script>alert(1)</script>" : ""
    return {
      body: `<script${ctx.nonce ? ` nonce="${ctx.nonce}"` : ""}>window.adapter=1</script><p>${ctx.route.name}</p>${injected}`,
    }
  },
} as never

function memoryLog() {
  const records: LogRecord[] = []
  const plugin = {
    name: "memory-log",
    load: async () =>
      ({
        default: (server: HamurServer) => void server.addLogSink({ write: (record) => void records.push(record) }),
      }) as never,
  }
  return { plugin, warnings: () => records.filter((record) => record.level === "warn").map((record) => record.msg) }
}

const html = (path: string) => new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })

function make(csp: Parameters<typeof resolveCsp>[0], options: { routeRules?: Record<string, RouteRule> } = {}) {
  return createAppHandler({
    routes: [page("index", "/"), page("inject", "/inject"), page("cached", "/cached"), page("own", "/own")],
    adapter,
    rootId: "r",
    manifest,
    errorPage: () => "<h1>error</h1>",
    server: { csp: resolveCsp(csp) },
    writeLine: () => {},
    ...options,
  })
}

test("nonce: the header's nonce is the one on every script, the document is no-store; reportOnly sends Report-Only", async () => {
  const response = await make({ mode: "nonce" }).fetch(html("/"))
  const policy = response.headers.get("content-security-policy")!
  const nonce = policy.match(/'nonce-([^']+)'/)![1]!
  expect(policy).toBe(cspPolicy(base, { nonce }))
  expect(response.headers.get("cache-control")).toBe("no-store")
  const text = await response.text()
  const tags = text.match(/<script[^>]*>/g)!
  expect(tags.length).toBeGreaterThan(3)
  for (const tag of tags) expect(tag).toContain(` nonce="${nonce}"`)

  const reported = await make({ mode: "nonce", reportOnly: true }).fetch(html("/"))
  expect(reported.headers.get("content-security-policy")).toBeNull()
  expect(reported.headers.get("content-security-policy-report-only")).toContain("'nonce-")
})

test("the scroll script follows the root once, carries the nonce, and is listed by its hash; a script-free page has none", async () => {
  const text = scrollRestoreText("r")
  const nonced = await make({ mode: "nonce" }).fetch(html("/"))
  const nonce = nonced.headers.get("content-security-policy")!.match(/'nonce-([^']+)'/)![1]
  const body = await nonced.text()
  expect(body.split(`<script nonce="${nonce}">${text}</script>`)).toHaveLength(2)
  expect(body.indexOf(text)).toBeGreaterThan(body.indexOf('<div id="r">'))
  expect(body.indexOf(text)).toBeLessThan(body.indexOf('id="__hamur_payload"'))

  const hashed = await make({ mode: "hash" }).fetch(html("/"))
  expect(hashed.headers.get("content-security-policy")).toContain(await cspHash(text))
  expect(await hashed.text()).toContain(`<script>${text}</script>`)

  for (const mode of ["nonce", "hash"] as const)
    expect(await (await prehydrateHandler(mode).fetch(html("/bare"))).text()).not.toContain("sessionStorage")
})

test("hash: the header lists exactly the import map, the useHead script and the adapter's; an injected script gets no hash", async () => {
  const handler = make({ mode: "hash" })
  const expected = await Promise.all(
    [IMPORT_MAP, "window.head=1", "window.adapter=1", scrollRestoreText("r")].map(cspHash),
  )
  for (const path of ["/", "/inject"]) {
    const response = await handler.fetch(html(path))
    expect(response.headers.get("cache-control")).toBeNull()
    expect(response.headers.get("content-security-policy")).toBe(cspPolicy(base, { hashes: expected }))
    const text = await response.text()
    expect(text).not.toContain("nonce")
    const found = await Promise.all(inlineScripts(text).map(cspHash))
    expect(found.filter((hash) => !expected.includes(hash))).toEqual(
      path === "/inject" ? [await cspHash("alert(1)")] : [],
    )
  }
})

test("hash: a useHead style joins style-src by its hash when style-src has no 'unsafe-inline', and nothing joins it when it has", async () => {
  const styled = {
    render: async (ctx: RenderContext) => {
      ctx.head.push({ style: [{ innerHTML: "hamur-app{display:contents}" }] })
      return { body: "<p>styled</p>" }
    },
  } as never
  const app = (directives: Record<string, string[]>) =>
    createAppHandler({
      routes: [page("index", "/")],
      adapter: styled,
      rootId: "r",
      manifest,
      errorPage: () => "<h1>error</h1>",
      server: { csp: resolveCsp({ mode: "hash", directives }) },
      writeLine: () => {},
    })
  const hash = await cspHash("hamur-app{display:contents}")
  const strict = await app({ "style-src": ["'self'"] }).fetch(html("/"))
  expect(strict.headers.get("content-security-policy")).toContain(`; style-src 'self' ${hash};`)
  expect(await strict.text()).toContain("<style data-hamur-head>hamur-app{display:contents}</style>")
  const open = await app({}).fetch(html("/"))
  expect(open.headers.get("content-security-policy")).toContain("; style-src 'self' 'unsafe-inline';")
})

test("hamur dev sends Report-Only and warns once per path for an inline script it did not record; the dev tooling's scripts are known", async () => {
  const memory = memoryLog()
  const handler = createAppHandler({
    routes: [page("index", "/"), page("inject", "/inject")],
    adapter,
    rootId: "r",
    manifest,
    server: { csp: resolveCsp({ mode: "hash" }) },
    dev: true,
    devScripts: ["window.dev=1"],
    serverRoot: rootPlugins([memory.plugin]),
    writeLine: () => {},
  })
  handler.hooks.hook("render:html", (parts) => void parts.head.push("<script>window.dev=1</script>"))
  for (const path of ["/", "/inject", "/inject"]) {
    const response = await handler.fetch(html(path))
    expect(response.headers.get("content-security-policy")).toBeNull()
    expect(response.headers.get("content-security-policy-report-only")).toContain("'sha256-")
    await response.text()
  }
  expect(memory.warnings()).toEqual([
    diagnostic(
      "HAMUR_W2022",
      "/inject has an inline <script> that the hash policy does not allow (Hamur and the adapter did not write it); move it to a file or into useHead",
    ),
  ])

  const nonce = createAppHandler({
    routes: [page("index", "/")],
    adapter,
    rootId: "r",
    manifest,
    server: { csp: resolveCsp({}) },
    dev: true,
    writeLine: () => {},
  })
  const answer = await nonce.fetch(html("/"))
  expect(answer.headers.get("content-security-policy-report-only")).toContain("'nonce-")
})

test("a script a render:html hook adds gets no hash, and hamur dev warns for it", async () => {
  const memory = memoryLog()
  const handler = createAppHandler({
    routes: [page("index", "/")],
    adapter,
    rootId: "r",
    manifest,
    server: { csp: resolveCsp({ mode: "hash" }) },
    dev: true,
    serverRoot: rootPlugins([memory.plugin]),
    writeLine: () => {},
  })
  handler.hooks.hook("render:html", (parts) => void parts.bodyAppend.push("<script>window.hook=1</script>"))
  const response = await handler.fetch(html("/"))
  expect(response.headers.get("content-security-policy-report-only")).not.toContain(await cspHash("window.hook=1"))
  expect(await response.text()).toContain("<script>window.hook=1</script>")
  expect(memory.warnings()).toEqual([
    diagnostic(
      "HAMUR_W2022",
      "/ has an inline <script> that the hash policy does not allow (Hamur and the adapter did not write it); move it to a file or into useHead",
    ),
  ])
})

test("auto: a page is a nonce page, a page under swr a hash page whose cached answer keeps its header", async () => {
  const handler = make({}, { routeRules: { "/cached": { swr: 60 } } })
  const plain = await handler.fetch(html("/"))
  expect(plain.headers.get("content-security-policy")).toContain("'nonce-")
  const expected = cspPolicy(base, {
    hashes: await Promise.all([IMPORT_MAP, "window.head=1", "window.adapter=1", scrollRestoreText("r")].map(cspHash)),
  })
  const first = await handler.fetch(html("/cached"))
  const second = await handler.fetch(html("/cached"))
  for (const response of [first, second]) {
    expect(response.headers.get("content-security-policy")).toBe(expected)
    expect(response.headers.get("cache-control")).toContain("s-maxage=60")
  }
  expect(await second.text()).toBe(await first.text())
})

test("nonce: a page under swr or cache is never stored, so each visitor gets a nonce of its own", async () => {
  const handler = make(
    { mode: "nonce" },
    {
      routeRules: {
        "/inject": { swr: 60 },
        "/own": { cache: { maxAge: 60 }, headers: { "cache-control": "public, s-maxage=600" } },
      },
    },
  )
  for (const path of ["/inject", "/own"]) {
    const nonces = new Set<string>()
    for (let visit = 0; visit < 2; visit++) {
      const response = await handler.fetch(html(path))
      expect(response.headers.get("cache-control")).toBe("no-store")
      const nonce = response.headers.get("content-security-policy")!.match(/'nonce-([^']+)'/)![1]!
      expect(await response.text()).toContain(`<script type="importmap" nonce="${nonce}">`)
      nonces.add(nonce)
    }
    expect(nonces.size).toBe(2)
  }
})

test("nonce: HEAD of a page under a rule's public cache-control answers no-store, as GET does", async () => {
  const handler = make(
    { mode: "nonce" },
    { routeRules: { "/own": { headers: { "cache-control": "public, s-maxage=600" } } } },
  )
  for (const method of ["GET", "HEAD"]) {
    const response = await handler.fetch(new Request(html("/own"), { method }))
    expect([method, response.status, response.headers.get("cache-control")]).toEqual([method, 200, "no-store"])
  }
})

test("nonce: the import map is serialised once per handler; each request's tag carries its own nonce around the same map", async () => {
  let serialised = 0
  const importMap = Object.defineProperty({ ...manifest.importMap }, "toJSON", {
    value(key: string) {
      if (key === "imports") serialised++
      return { ...this }
    },
  })
  const handler = createAppHandler({
    routes: [page("index", "/")],
    adapter,
    rootId: "r",
    manifest: { ...manifest, importMap },
    server: { csp: resolveCsp({ mode: "nonce" }) },
    writeLine: () => {},
  })
  const nonces: string[] = []
  for (let visit = 0; visit < 2; visit++) {
    const response = await handler.fetch(html("/"))
    const nonce = response.headers.get("content-security-policy")!.match(/'nonce-([^']+)'/)![1]!
    expect((await response.text()).match(/<script type="importmap"[^>]*>[^<]*<\/script>/g)).toEqual([
      `<script type="importmap" nonce="${nonce}">${IMPORT_MAP}</script>`,
    ])
    nonces.push(nonce)
  }
  expect(new Set(nonces).size).toBe(2)
  expect(serialised).toBe(1)
})

test("an answer that already has a content-security-policy keeps it; an error page gets the policy", async () => {
  const handler = createAppHandler({
    routes: [
      {
        ...page("own", "/own"),
        ...readsOf({
          policy: (_input, { event }) => void setHeader(event, "content-security-policy", "default-src 'none'"),
        }),
      },
    ],
    adapter,
    rootId: "r",
    manifest,
    errorPage: () => "<h1>error</h1>",
    server: { csp: resolveCsp({}) },
    writeLine: () => {},
  })
  const own = await handler.fetch(html("/own"))
  expect(own.headers.get("content-security-policy")).toBe("default-src 'none'")
  const missing = await handler.fetch(html("/missing"))
  expect(missing.status).toBe(404)
  const nonce = missing.headers.get("content-security-policy")!.match(/'nonce-([^']+)'/)![1]
  expect(await missing.text()).toContain(`<script type="importmap" nonce="${nonce}">`)
})

test("a file the server serves carries the directives a meta cannot hold", async () => {
  const handler = createAppHandler({
    routes: [page("index", "/")],
    adapter,
    rootId: "r",
    server: { csp: resolveCsp({}) },
    files: {
      read: async (path) =>
        path === "about/index.html" ? { open: () => "<p>about</p>", size: 12, mtimeMs: 0 } : undefined,
    },
    writeLine: () => {},
  })
  const file = await handler.fetch(html("/about/index.html"))
  expect(file.status).toBe(200)
  expect(file.headers.get("content-security-policy")).toBe("frame-ancestors 'self'")
})

test("report adds report-uri and report-to hamur, which a meta leaves out and the header files carry", () => {
  const csp = resolved({ report: true })
  expect(csp.report).toBe("/_hamur/reports")
  expect(cspPolicy(csp, {})).toEndWith("; frame-ancestors 'self'; report-uri /_hamur/reports; report-to hamur")
  const meta = cspPolicy(csp, { hashes: ["'sha256-a'"] }, true)
  expect(meta).not.toContain("report-")
  expect(headerOnlyPolicy(csp)).toBe("frame-ancestors 'self'; report-uri /_hamur/reports; report-to hamur")
  expect(cspPolicy(resolveCsp({ report: true }, "/app/r") as ResolvedCsp, {})).toEndWith(
    "; report-uri /app/r; report-to hamur",
  )
  expect(reportingEndpoints(csp)).toEqual([["reporting-endpoints", 'hamur="/_hamur/reports"']])
  expect(reportingEndpoints(base)).toEqual([])
})

test("with report on, a page, an error page and a served file send Reporting-Endpoints beside the policy; an app's own policy gets neither", async () => {
  const handler = createAppHandler({
    routes: [
      page("index", "/"),
      {
        ...page("own", "/own"),
        ...readsOf({
          policy: (_input, { event }) => void setHeader(event, "content-security-policy", "default-src 'none'"),
        }),
      },
    ],
    adapter,
    rootId: "r",
    manifest,
    errorPage: () => "<h1>error</h1>",
    server: { csp: resolveCsp({ report: true }, "/base/_hamur/reports") },
    files: {
      read: async (path) =>
        path === "about/index.html" ? { open: () => "<p>about</p>", size: 12, mtimeMs: 0 } : undefined,
    },
    writeLine: () => {},
  })
  for (const path of ["/", "/missing", "/about/index.html"]) {
    const response = await handler.fetch(html(path))
    expect(response.headers.get("content-security-policy")).toContain(
      "; report-uri /base/_hamur/reports; report-to hamur",
    )
    expect(response.headers.get("reporting-endpoints")).toBe('hamur="/base/_hamur/reports"')
    await response.text()
  }
  const own = await handler.fetch(html("/own"))
  expect(own.headers.get("content-security-policy")).toBe("default-src 'none'")
  expect(own.headers.get("reporting-endpoints")).toBeNull()
  const off = make({})
  expect((await off.fetch(html("/"))).headers.get("reporting-endpoints")).toBeNull()
})

test("on a hash page the integrity sources join script-src with 'strict-dynamic', unless strictDynamic is false", () => {
  const sources = { hashes: ["'sha256-map'"], integrity: ["'sha384-entry'", "'sha384-chunk'"] }
  expect(cspPolicy(base, sources)).toContain(
    "; script-src 'self' 'sha256-map' 'sha384-entry' 'sha384-chunk' 'strict-dynamic'; ",
  )
  expect(cspPolicy(base, sources, true)).toContain(
    "; script-src 'self' 'sha256-map' 'sha384-entry' 'sha384-chunk' 'strict-dynamic'; ",
  )
  expect(cspPolicy(resolved({ strictDynamic: false }), sources)).toContain("; script-src 'self' 'sha256-map'; ")
  expect(cspPolicy(base, { hashes: ["'sha256-map'"], integrity: [] })).toContain("; script-src 'self' 'sha256-map'; ")
})

test("on a hash page with build.sri, a useHead modulepreload of a build chunk (as @hamur/i18n's preloadMessages pushes) carries integrity and its digest joins script-src", async () => {
  const integrity = {
    "/_hamur/e.js": "sha384-ZQ==",
    "/_hamur/a.js": "sha384-YQ==",
    "/_hamur/messages-de.js": "sha384-ZGU=",
  }
  const map = await cspHash(JSON.stringify({ imports: manifest.importMap, integrity }))
  const preloading = {
    render: async (ctx: RenderContext) => {
      ctx.scriptHashes?.push(map)
      ctx.head.push({
        link: [
          { rel: "modulepreload", href: "/_hamur/messages-de.js" },
          { rel: "modulepreload", href: "/_hamur/e.js" },
          { rel: "modulepreload", href: "/elsewhere.js" },
        ],
      })
      return { body: "<p>page</p>" }
    },
  } as never
  const handler = createAppHandler({
    routes: [page("index", "/")],
    adapter: preloading,
    rootId: "r",
    manifest: { ...manifest, integrity },
    crossOrigin: "anonymous",
    server: { csp: resolveCsp({ mode: "hash" }) },
    writeLine: () => {},
  })
  const response = await handler.fetch(html("/"))
  const scroll = await cspHash(scrollRestoreText("r"))
  expect(response.headers.get("content-security-policy")).toContain(
    `; script-src 'self' ${map} ${scroll} 'sha384-ZQ==' 'sha384-ZGU=' 'strict-dynamic';`,
  )
  const text = await response.text()
  expect(text).toContain(
    '<link rel="modulepreload" href="/_hamur/messages-de.js" integrity="sha384-ZGU=" crossorigin="anonymous" data-hamur-head>',
  )
  expect(text).toContain('<link rel="modulepreload" href="/elsewhere.js" data-hamur-head>')
  expect(text).toContain(
    '<script type="module" src="/_hamur/e.js" integrity="sha384-ZQ==" crossorigin="anonymous" fetchpriority="low"></script>',
  )
})

/** A head script whose innerHTML is a function and an element its onPrehydrate script is called with. */
const prehydrating = {
  render: async (ctx: RenderContext) => {
    ctx.head.push({ script: [{ innerHTML: () => void (document.documentElement.dataset.c612Head = "1") }] })
    const id = prehydrate(ctx.app, (el) => void (document.documentElement.dataset.c612 = el.tagName))
    return { body: `<main><section data-hamur-p="${id}"><p>${ctx.route.name}</p></section><p>after</p></main>` }
  },
} as never

function prehydrateHandler(mode: "nonce" | "hash") {
  const bare: LazyRoute = {
    name: "bare",
    path: "/bare",
    children: [],
    component: async () => ({ default: "bare", meta: { scripts: false } }),
  } as unknown as LazyRoute
  return createAppHandler({
    routes: [page("index", "/"), bare],
    adapter: prehydrating,
    rootId: "r",
    manifest,
    server: { csp: resolveCsp({ mode }) },
    writeLine: () => {},
  })
}

test("on a nonce page the head script of a function innerHTML and the onPrehydrate script carry the nonce, the latter right after its element", async () => {
  const response = await prehydrateHandler("nonce").fetch(html("/"))
  const nonce = response.headers
    .get("content-security-policy")!
    .match(/'nonce-([^']+)'/)![1]!
    .replace(/[+/=]/g, "\\$&")
  const text = await response.text()
  const head = text.slice(0, text.indexOf("</head>"))
  const [, source] = head.match(
    new RegExp(`<script nonce="${nonce}" data-hamur-head="s">\\(([^<]*)\\)\\(\\)</script>`),
  )!
  expect(source).toContain('dataset.c612Head = "1"')
  expect(head.indexOf('data-hamur-head="s"')).toBeLessThan(text.indexOf('<script type="module"'))
  const body = text.slice(text.indexOf("<main>"), text.indexOf("</main>") + 7)
  const [, script] = body.match(
    new RegExp(
      `^<main><section data-hamur-p="p0"><p>index</p></section><script nonce="${nonce}">([\\s\\S]*?)</script><p>after</p></main>$`,
    ),
  )!
  expect(script).toContain(`document.documentElement.dataset.c612 = el.tagName`)
  expect(script).toEndWith(`(document.querySelector("[data-hamur-p=p0]"))`)
})

test("on a hash page the hashes of both scripts join script-src, and every inline script of the page is allowed", async () => {
  const response = await prehydrateHandler("hash").fetch(html("/"))
  const policy = response.headers.get("content-security-policy")!
  const text = await response.text()
  expect(text).not.toContain("nonce")
  const scripts = inlineScripts(text)
  expect(scripts.some((script) => script.includes("c612Head"))).toBe(true)
  expect(scripts.some((script) => script.includes("[data-hamur-p=p0]"))).toBe(true)
  for (const script of scripts) expect(policy).toContain(await cspHash(script))
})

test("a script-free page writes the head script, allowed by the policy, and not the onPrehydrate script", async () => {
  for (const mode of ["nonce", "hash"] as const) {
    const response = await prehydrateHandler(mode).fetch(html("/bare"))
    const policy = response.headers.get("content-security-policy")!
    const text = await response.text()
    expect(text).toContain('<section data-hamur-p="p0"><p>bare</p></section><p>after</p>')
    const scripts = inlineScripts(text)
    expect(scripts, mode).toHaveLength(1)
    expect(scripts[0]).toContain('dataset.c612Head = "1"')
    if (mode === "hash") expect(policy).toContain(await cspHash(scripts[0]!))
    else expect(text).toContain(`<script nonce="${policy.match(/'nonce-([^']+)'/)![1]}" data-hamur-head="s">`)
  }
})

test("a hash document lists the digest of a page script's own integrity, so it runs under 'strict-dynamic'; without one it falls under 'self'", async () => {
  const copy = { type: "module", src: "/_hamur/copy.js", "data-hamur-script": "" }
  const bare = {
    ...page("bare", "/bare"),
    component: async () => ({ default: "bare", meta: { scripts: false } }),
  } as unknown as LazyRoute
  const scriptSources = async (script: Record<string, string>, path: string) => {
    const handler = createAppHandler({
      routes: [page("index", "/"), bare],
      adapter: {
        render: async (ctx: RenderContext) => {
          ctx.head.push({ script: [script] })
          return { body: "<p>page</p>" }
        },
      } as never,
      rootId: "r",
      manifest,
      server: { csp: resolveCsp({ mode: "hash" }) },
      writeLine: () => {},
    })
    const policy = (await handler.fetch(html(path))).headers.get("content-security-policy")!
    return policy
      .split("; ")
      .find((directive) => directive.startsWith("script-src "))!
      .split(" ")
  }
  for (const path of ["/", "/bare"]) {
    expect(await scriptSources({ ...copy, integrity: "sha384-Y29weQ==" }, path), path).toEqual(
      expect.arrayContaining(["'self'", "'sha384-Y29weQ=='", "'strict-dynamic'"]),
    )
    const plain = await scriptSources(copy, path)
    expect(plain).toContain("'self'")
    expect(plain).not.toContain("'strict-dynamic'")
  }
})
