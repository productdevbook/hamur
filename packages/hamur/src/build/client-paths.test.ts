import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { emptyClientPaths, hasPayloadFile, type ClientPaths } from "../app/client-paths.ts"
import {
  MAX_DIR_FILES,
  clientPaths,
  payloadListPaths,
  payloadPatterns,
  scanPublicFiles,
  withoutGuardedFiles,
} from "./client-paths.ts"
import type { HamurConfig } from "../config/types.ts"
import { createContext } from "./context.ts"
import type { ServerRouteRecord } from "../scan/server.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

let app: FakeApp | undefined
afterEach(() => app?.cleanup())

const record = (path: string, method?: string) =>
  ({ name: path, path, file: "/x.ts", ...(method ? { method } : {}) }) as ServerRouteRecord
const many = (dir: string, count = MAX_DIR_FILES + 1) =>
  Array.from({ length: count }, (_, index) => `${dir}/${index}.png`)

test("only server routes that answer GET are listed, once each, sorted; proxy and redirect stay empty", () => {
  const list = clientPaths(
    [
      record("/api/b"),
      record("/api/a"),
      record("/api/a", "POST"),
      record("/api/c", "POST"),
      record("/api/d", "GET"),
      record("/api/b", "HEAD"),
    ],
    [],
    {},
    true,
  )
  expect(list).toEqual({ server: ["/api/a", "/api/b", "/api/d"], public: [], proxy: [], redirect: [], rules: {} })
})

test("sockets lists each socket route's pattern, true when its websocket literal sets schema", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-client-paths-"))
  try {
    const file = join(dir, "chat.ts")
    await Bun.write(
      file,
      [
        `import { defineHandler } from "hamur/server";`,
        `export const chat = defineHandler({ route: "/api/chat", websocket: { schema: { message: text }, message() {} } });`,
        `export const raw = defineHandler({ route: "/ws/:room", websocket: { message() {} } });`,
        `export const hidden = defineHandler({ route: "/ws-hidden", websocket: hooks });`,
        `export const spread = defineHandler({ route: "/ws-spread", websocket: { ...base, schema } });`,
        `export const unset = defineHandler({ route: "/ws-unset", websocket: { schema: undefined, message() {} } });`,
        "",
      ].join("\n"),
    )
    const socket = (path: string, name: string) =>
      ({
        ...record(path, "GET"),
        file,
        fn: { id: name, name, file, export: name, raw: true, websocket: true },
      }) as ServerRouteRecord
    const list = clientPaths(
      [
        socket("/ws/:room", "raw"),
        socket("/api/chat", "chat"),
        socket("/ws-hidden", "hidden"),
        socket("/ws-spread", "spread"),
        socket("/ws-unset", "unset"),
        record("/api/a"),
      ],
      [],
      {},
      true,
    )
    expect(list.sockets).toEqual([
      ["/api/chat", true],
      ["/ws-hidden", false],
      ["/ws-spread", false],
      ["/ws-unset", false],
      ["/ws/:room", false],
    ])
    expect(clientPaths([record("/api/a")], [], {}, true).sockets).toBeUndefined()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("synced is the synced state path, present only when it is given", () => {
  expect(clientPaths([], [], {}, true, "/live/sync").synced).toBe("/live/sync")
  expect("synced" in clientPaths([], [], {}, true)).toBe(false)
})

test("fallbackProxy is a flag, present only when server.fallbackProxy is set, and never the URL", async () => {
  expect(clientPaths([], [], {}, true, undefined, true).fallbackProxy).toBe(true)
  expect("fallbackProxy" in clientPaths([], [], {}, true)).toBe(false)
  app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { fallbackProxy: "https://legacy.example/private" } }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const source = await hamur.vfs.source("#hamur/client-paths", "client")
  expect(source).toContain(`"fallbackProxy":true`)
  expect(source).not.toMatch(/legacy\.example|private/)
})

test("proxy and redirect list the route-rule patterns that set them, sorted, and never the targets", () => {
  const list = clientPaths(
    [],
    [],
    {
      "/old/**": { redirect: "/new/**" },
      "/a": { redirect: { to: "https://example.com/secret", status: 301 } },
      "/remote/**": { proxy: "https://upstream.example/private/**" },
      "/blog/**": { swr: 60, headers: { "x-a": "b" } },
    },
    true,
  )
  expect(list).toEqual({ server: [], public: [], proxy: ["/remote/**"], redirect: ["/a", "/old/**"], rules: {} })
  expect(JSON.stringify(list)).not.toMatch(/secret|private|upstream|\/new/)
})

test("redirectWhen carries the entries of a conditional redirect list: host and query conditions whole, a header or cookie as a server condition, never a target", () => {
  const list = clientPaths(
    [],
    [],
    {
      "/craft/**": [
        { when: { missing: [{ type: "host", value: ".*craft.*" }] }, redirect: "https://craft.example.com/**" },
      ],
      "/beta": [
        {
          when: {
            has: [
              { type: "header", key: "x-secret-flag" },
              { type: "query", key: "v", value: "[0-9]+" },
            ],
          },
          swr: 60,
        },
        { when: { has: [{ type: "cookie", key: "session", value: "admin" }] }, redirect: "/hidden" },
      ],
      "/old": { redirect: "/new" },
      "/both": [{ when: { has: [{ type: "query", key: "a" }] }, redirect: "/x" }],
      "GET /both": [{ when: { has: [{ type: "query", key: "b" }] }, redirect: "/y" }],
    },
    true,
  )
  expect(list.redirect).toEqual(["/beta", "/both", "/craft/**", "/old"])
  expect(list.redirectWhen).toEqual({
    "/beta": [
      { has: [{ type: "server" }, { type: "query", key: "v", value: "[0-9]+" }] },
      { redirect: true, has: [{ type: "server" }] },
    ],
    "/craft/**": [{ redirect: true, missing: [{ type: "host", value: ".*craft.*" }] }],
  })
  expect(JSON.stringify(list)).not.toMatch(/secret|session|admin|hidden|craft\.example/)
  expect(clientPaths([], [], { "/old": { redirect: "/new" } }, true)).not.toHaveProperty("redirectWhen")
})

test("rules list the patterns that set appLayout, with that key only", () => {
  const list = clientPaths(
    [],
    [],
    {
      "/admin/**": {
        appLayout: "wide",
        headers: { "x-secret": "s" },
        basicAuth: { username: "u", password: "hidden-pass" },
      },
      "/blog/**": { swr: 60 },
    },
    true,
  )
  expect(list.rules).toEqual({ "/admin/**": { appLayout: "wide" } })
  expect(JSON.stringify(list)).not.toMatch(/secret|hidden-pass/)
})

test("a small public/ is listed file by file", () => {
  expect(clientPaths([], ["/favicon.ico", "/img/a.png", "/img/b.png"], {}, true).public).toEqual([
    "/favicon.ico",
    "/img/a.png",
    "/img/b.png",
  ])
})

test("a directory with more than 50 files, at any depth, is one /<dir>/** entry", () => {
  const exactly = many("/img", MAX_DIR_FILES)
  expect(clientPaths([], ["/robots.txt", ...exactly], {}, true).public).toEqual([...exactly, "/robots.txt"].sort())
  const spread = [...many("/assets/a", 30), ...many("/assets/b", 30)]
  expect(clientPaths([], ["/robots.txt", ...spread, ...many("/fonts")], {}, true).public).toEqual([
    "/assets/**",
    "/fonts/**",
    "/robots.txt",
  ])
})

test("a directory with a page under it is listed file by file; a sibling without one is still collapsed", () => {
  const api = many("/api")
  const docs = [...many("/api/files/a", 30), ...many("/api/files/b", 30)]
  const pages = ["/api/object", "/docs/:slug"]
  const list = clientPaths(
    [],
    [...api, ...docs, ...many("/fonts"), ...many("/docs")],
    {},
    true,
    undefined,
    false,
    pages,
  ).public
  expect(list).toEqual([...api, "/api/files/**", ...many("/docs"), "/fonts/**"].sort())
  expect(clientPaths([], api, {}, true, undefined, false, ["/api"]).public).toEqual([...api].sort())
  expect(clientPaths([], api, {}, true, undefined, false, ["/:slug"]).public).toEqual(["/api/**"])
  expect(clientPaths([], api, {}, true, undefined, false, ["/**:all"]).public).toEqual([...api].sort())
  expect(clientPaths([], api, {}, true, undefined, false, ["/other/page"]).public).toEqual(["/api/**"])
})

test("a guarded file is left out unless a page owns its path once its name is gone", () => {
  const guarded = (path: string) => path.startsWith("/admin/")
  const files = ["/admin/LICENSE", "/admin/plan.pdf", "/admin/deep/notes", "/open.txt"]
  const named = (pages: string[], lazy = false, rules = {}) =>
    withoutGuardedFiles(
      files,
      guarded,
      { pages, paths: clientPaths([], [], rules, true, undefined, false, pages) },
      lazy,
    )
  expect(named(["/"])).toEqual(["/open.txt"])
  expect(named(["/admin/:slug"])).toEqual(["/admin/LICENSE", "/open.txt"])
  expect(named(["/admin/:slug"], true)).toEqual(["/admin/LICENSE", "/admin/plan.pdf", "/open.txt"])
  expect(named(["/"], false, { "/admin/deep/**": { rewrite: "/" } })).toEqual(["/admin/deep/notes", "/open.txt"])
})

test("the client path list of a build names no guarded file, unless the client bundle has the rule", async () => {
  const listOf = async (rules: string, cdnURL = "") => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "x";`,
        "public/reports/acme.pdf": "x",
        "public/open.txt": "x",
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { cdnURL: "${cdnURL}" }, routeRules: { "${rules}": { basicAuth: { username: "a", password: "b" } } } }));`,
    )
    try {
      return await (await createContext({ rootDir: app.root })).vfs.source("#hamur/client-paths", "client")
    } finally {
      await app.cleanup()
      app = undefined
    }
  }
  const some = await listOf("/reports/**")
  expect(some).toContain("/open.txt")
  expect(some).not.toContain("acme")
  expect(await listOf("/**")).toContain("/reports/acme.pdf")
  expect(await listOf("/**", "https://cdn.example.com/")).not.toContain("acme")
})

test("scanPublicFiles lists nested files and .well-known/ but no other dotfile, and nothing for a missing directory", async () => {
  app = await createApp({
    "public/robots.txt": "x",
    "public/.well-known/security.txt": "x",
    "public/img/a.png": "x",
    "public/.env": "x",
    "public/.git/config": "x",
    "public/a/.hidden": "x",
  })
  expect(await scanPublicFiles(`${app.root}/public`)).toEqual([
    "/.well-known/security.txt",
    "/img/a.png",
    "/robots.txt",
  ])
  expect(await scanPublicFiles(`${app.root}/nothing`)).toEqual([])
})

test("#hamur/client-paths exports the list, and the client entry passes it to start", async () => {
  app = await createApp({
    "app/pages/[...slug].ts": "export default () => 'not found';\n",
    "/api/users/:id": "export default () => ({});\n",
    "POST /api/echo": "export default () => ({});\n",
    "/auth/login": "export default () => 'login';\n",
    "public/robots.txt": "User-agent: *\n",
  })
  const hamur = await createContext({ rootDir: app.root })
  const source = await hamur.vfs.source("#hamur/client-paths", "client")
  expect(JSON.parse(source.replace(/^export default /, "").replace(/;\s*$/, "")) as ClientPaths).toEqual({
    server: ["/api/users/:id", "/auth/login"],
    public: ["/robots.txt"],
    proxy: [],
    redirect: [],
    rules: {},
    payloads: true,
  })
  const entry = await hamur.vfs.source("#hamur/client-entry", "client")
  expect(entry).toContain('import paths from "#hamur/client-paths"')
  expect(entry).toMatch(/start\(\{[^}]*\bpaths\b/)
})

test("the static preset's client path list says the build writes _payloads.json and names no prerender pattern", async () => {
  app = await createApp(
    { "app/pages/index.ts": "export default () => 'home';\n" },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", routeRules: { "/docs/**": { prerender: true } } }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const source = await hamur.vfs.source("#hamur/client-paths", "client")
  const paths = JSON.parse(source.replace(/^export default /, "").replace(/;\s*$/, "")) as ClientPaths
  expect(paths.payloads).toBe(true)
  expect(paths.prerender).toBeUndefined()
})

test("a static build with ssr: false says _payloads.json names every payload file; a hash history, a server preset and dev do not", async () => {
  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  const { root } = app
  const payloadsOf = async (overrides: HamurConfig, dev = false) => {
    const hamur = await createContext({ rootDir: root, dev, overrides: { ssr: false, ...overrides } })
    const source = await hamur.vfs.source("#hamur/client-paths", "client")
    return (JSON.parse(source.replace(/^export default /, "").replace(/;\s*$/, "")) as ClientPaths).payloads
  }
  expect(await payloadsOf({ preset: "static" })).toBe("all")
  expect(await payloadsOf({ preset: "static", app: { history: "hash" } })).toBeUndefined()
  expect(await payloadsOf({ preset: "bun" })).toBeUndefined()
  expect(await payloadsOf({ preset: "static" }, true)).toBeUndefined()
})

test("rewrite lists each rewrite rule with its target, least specific first; none without a rewrite rule", () => {
  const list = clientPaths(
    [],
    [],
    {
      "/old/a": { rewrite: "/new/special" },
      "/old/**": { rewrite: "/new/**" },
      "/x": { redirect: "/y" },
    },
    true,
  )
  expect(list.rewrite).toEqual([
    ["/old/**", "/new/**"],
    ["/old/a", "/new/special"],
  ])
  expect(clientPaths([], [], { "/x": { redirect: "/y" } }, true)).not.toHaveProperty("rewrite")
})

test("payloadPatterns lists the keys whose merged rule prerenders, and ends it for a narrower key that does not", () => {
  const basicAuth = { username: "u", password: "hidden-pass" }
  expect(
    payloadPatterns(
      {
        "/docs/**": { prerender: true },
        "/docs/live": { prerender: false },
        "/docs/seen": { headers: { "x-a": "b" } },
        "/docs/fresh": { isr: 60 },
        "/docs/staff/**": { basicAuth },
        "/docs/office": { ipRestriction: { allow: ["192.0.2.0/24"] } },
        "/docs/spa": { ssr: false },
        "/about": { prerender: true },
      },
      true,
    ).toSorted(),
  ).toEqual(
    ["/docs/**", "!/docs/live", "!/docs/fresh", "!/docs/staff/**", "!/docs/office", "!/docs/spa", "/about"].toSorted(),
  )
  expect(payloadPatterns({ "/": { prerender: true }, "/*": { basicAuth } }, true)).toEqual([])
  expect(payloadPatterns({ "/a/**": { prerender: true, basicAuth }, "/a/b": { basicAuth: false } }, true)).toEqual([
    "/a/b",
  ])
})

test("under app.caseSensitive false an access rule in another case covers a page too", () => {
  const basicAuth = { username: "u", password: "hidden-pass" }
  const rules = {
    "/Docs/**": { prerender: true as const },
    "/docs/staff/**": { basicAuth },
    "/team/:name([a-z]+)": { basicAuth },
  }
  const inside = { "/docs/**": { basicAuth }, "/Docs/staff": { prerender: true as const } }
  expect(payloadPatterns(inside, true)).toEqual(["/Docs/staff"])
  expect(payloadPatterns(inside, false)).toEqual([])
  const written = ["/Docs/Staff/a", "/Docs/open", "/Team/ANN", "/team/a1"]
  expect(payloadListPaths({ ...rules, "/Docs/**": {} }, written, [], true).paths).toEqual(written)
  expect(payloadListPaths({ ...rules, "/Docs/**": {} }, written, [], false).paths).toEqual(["/Docs/open", "/team/a1"])
})

test("payloadListPaths lists the file of a query as path?query even under a prerender pattern, and leaves it out under a guard or isr", () => {
  const basicAuth = { username: "u", password: "hidden-pass" }
  expect(
    payloadListPaths(
      {
        "/docs/**": { prerender: true },
        "/staff/**": { basicAuth },
        "/fresh": { isr: 60 },
      },
      [
        "/docs/dialog",
        "/docs/dialog?framework=vue",
        "/blog/%C3%A7al%C4%B1?lang=en",
        "/a%3Fb?lang=en",
        "/?lang=de",
        "/staff/a?lang=en",
        "/fresh?lang=en",
      ],
      [],
      true,
    ),
  ).toEqual({ paths: ["/?lang=de", "/a%3Fb?lang=en", "/blog/çalı?lang=en", "/docs/dialog?framework=vue"], empty: [] })
})

test("payloadListPaths puts an empty key in empty only, also under a prerender pattern, and leaves it out under a guard, isr or ssr: false", () => {
  const basicAuth = { username: "u", password: "hidden-pass" }
  const rules = {
    "/docs/**": { prerender: true },
    "/staff/**": { basicAuth },
    "/fresh": { isr: 60 },
    "/spa": { ssr: false },
  }
  const written = ["/", "/about", "/blog/%C3%A7al%C4%B1", "/docs/intro", "/docs/data", "/staff/a", "/fresh", "/spa"]
  expect(
    payloadListPaths(rules, written, ["/", "/blog/%C3%A7al%C4%B1", "/docs/intro", "/staff/a", "/fresh", "/spa"], true),
  ).toEqual({ paths: ["/about"], empty: ["/", "/blog/çalı", "/docs/intro"] })
  expect(payloadListPaths(rules, written, [], true)).toEqual({ paths: ["/", "/about", "/blog/çalı"], empty: [] })
})

test("payloadPatterns leaves out a page whose file an access rule names", () => {
  const basicAuth = { username: "u", password: "hidden-pass" }
  for (const [guard, path] of [
    ["/a.html", "/a"],
    ["/a/index.html", "/a"],
    ["/:x/b.html", "/a/b"],
    ["/a/:name(.*\\.html)", "/a/b"],
    ["/index.html", "/"],
  ] as const) {
    const rules = { "/**": { prerender: true }, [guard]: { basicAuth } }
    const paths = { ...clientPaths([], [], rules, true), prerender: payloadPatterns(rules, true) }
    expect([guard, hasPayloadFile(path, paths), hasPayloadFile("/other/page", paths)]).toEqual([guard, false, true])
  }
})

test("payloadPatterns leaves out the pages an access rule covers inside a prerendered pattern", () => {
  const basicAuth = { username: "u", password: "hidden-pass" }
  const reads = (rules: Parameters<typeof payloadPatterns>[0], path: string) =>
    hasPayloadFile(path, { ...emptyClientPaths(), prerender: payloadPatterns(rules, true) })
  const crossing = { "/:t/admin": { basicAuth }, "/acme/*": { prerender: true as const } }
  expect(["/acme/admin", "/acme/home"].map((path) => reads(crossing, path))).toEqual([false, true])
  const files = { "/:t/admin/*": { basicAuth }, "/acme/*": { prerender: true as const } }
  expect(["/acme/admin", "/acme/home"].map((path) => reads(files, path))).toEqual([false, true])
  const lifted = { ...crossing, "/acme/admin": { basicAuth: false as const } }
  expect(reads(lifted, "/acme/admin")).toBe(true)
})

test("a server build's client path list has the prerendered patterns; dev and a static build have none", async () => {
  app = await createApp(
    { "app/pages/about.ts": `export const meta = { rules: { prerender: true } };\nexport default () => "about";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  const source = async (preset: "bun" | "node" | "cloudflare" | "vercel" | "netlify" | "static", dev = false) =>
    (await createContext({ rootDir: app!.root, dev, overrides: { preset } })).vfs.source(
      "#hamur/client-paths",
      "client",
    )
  for (const preset of ["bun", "node", "cloudflare", "vercel", "netlify"] as const)
    expect(await source(preset)).toContain(`"prerender":["/about"]`)
  expect(await source("static")).not.toContain(`"prerender"`)
  expect(await source("bun", true)).not.toContain(`"prerender"`)
})

test("with caseSensitive false a public folder is not collapsed over a page of another case", () => {
  const files = many("/Docs")
  const listed = (caseSensitive: boolean) =>
    clientPaths([], files, {}, caseSensitive, undefined, false, ["/docs/help"]).public
  expect(listed(true)).toEqual(["/Docs/**"])
  expect(listed(false)).toEqual([...files].sort())
})
