import { expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp } from "../../../../tests/utils/app.ts"
import type { LazyRoute } from "../app/routes.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { createRouter, expandOptional, parsePattern } from "../router/index.ts"
import { loadRedirects } from "../config/redirects.ts"
import { validateConfig } from "../config/validate.ts"
import { env } from "./env-ref.ts"
import { ruleFiles } from "../presets/rule-files.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { redirectKey, type ListedRedirect } from "./redirects.ts"
import { isExternal } from "./url.ts"
import {
  accessRuleOf,
  appRules,
  cachesAnswers,
  compilePattern,
  createAccessRules,
  createRouteRules,
  fillRewrite,
  matchAppRule,
  matchRouteRules,
  matchRule,
  pathSegments,
  rewriteQuery,
  ruleCache,
  ruleNoindex,
  ruleRedirect,
  ruleRewrite,
  ruleTarget,
  sortRouteRules,
  type PathShape,
  type RouteRule,
  type RouteRuleTable,
} from "./route-rules.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

test("exact, one-segment and deep patterns", () => {
  const rules = createRouteRules(
    { "/about": { noindex: true }, "/api/*": { cors: true }, "/blog/**": { swr: 60 } },
    true,
  )
  expect(rules.match("/about").rule).toEqual({ noindex: true })
  expect(rules.match("/about/x").rule).toEqual({})
  expect(rules.match("/api/users").rule).toEqual({ cors: true })
  expect(rules.match("/api").rule).toEqual({})
  expect(rules.match("/api/users/1").rule).toEqual({})
  expect(rules.match("/blog").rule).toEqual({ swr: 60 })
  expect(rules.match("/blog/a/b").rule).toEqual({ swr: 60 })
  expect(rules.match("/blogger").rule).toEqual({})
})

test("matching rules merge with the most specific last, whatever the config order", () => {
  const rules = createRouteRules(
    {
      "/blog/featured": { ssr: true, headers: { "x-c": "exact" } },
      "/blog/*": { headers: { "x-b": "one" }, swr: 10 },
      "/**": { ssr: false, headers: { "x-a": "all", "x-b": "all" } },
      "/blog/**": { swr: 60, headers: { "x-c": "deep" } },
    },
    true,
  )
  expect(rules.match("/blog/featured").rule).toEqual({
    ssr: true,
    swr: 10,
    headers: { "x-a": "all", "x-b": "one", "x-c": "exact" },
  })
  expect(rules.match("/blog/other").rule).toEqual({
    ssr: false,
    swr: 10,
    headers: { "x-a": "all", "x-b": "one", "x-c": "deep" },
  })
  expect(rules.match("/blog/a/b").rule).toEqual({
    ssr: false,
    swr: 60,
    headers: { "x-a": "all", "x-b": "all", "x-c": "deep" },
  })
  expect(rules.match("/").rule).toEqual({ ssr: false, headers: { "x-a": "all", "x-b": "all" } })
  expect(rules.match("/blog/featured").matches.map((m) => m.pattern)).toEqual([
    "/**",
    "/blog/**",
    "/blog/*",
    "/blog/featured",
  ])
})

test("a deeper deep pattern is more specific than a shallower one", () => {
  const rules = createRouteRules({ "/docs/v1/**": { ssr: true }, "/docs/**": { ssr: false } }, true)
  expect(rules.match("/docs/v1/a").rule.ssr).toBe(true)
  expect(rules.match("/docs/v2/a").rule.ssr).toBe(false)
})

test("rule keys like __proto__ do not reach the merged object's prototype", () => {
  const rules = createRouteRules(JSON.parse(`{ "/a": { "__proto__": { "polluted": true }, "ssr": false } }`), true)
  const rule = rules.match("/a").rule
  expect(rule.ssr).toBe(false)
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  expect(Object.getPrototypeOf(rule)).toBe(Object.prototype)
})

test("bad patterns throw", () => {
  expect(() => createRouteRules({ "blog/**": {} }, true)).toThrow('must start with "/"')
  expect(() => createRouteRules({ "/a/**/b": {} }, true)).toThrow('"**" only as its last segment')
})

test("** in a redirect or proxy target takes what ** matched in the pattern that set it", () => {
  const rules = createRouteRules(
    {
      "/old/**": { redirect: "/new/**" },
      "/old/keep/*": { headers: { a: "b" } },
      "/api/**": { proxy: "https://up.example/v1/**" },
    },
    true,
  )
  const old = rules.match("/old/keep/x")
  expect(ruleTarget("/new/**", old, "redirect")).toBe("/new/keep/x")
  expect(ruleTarget("https://up.example/v1/**", rules.match("/api/users/1"), "proxy")).toBe(
    "https://up.example/v1/users/1",
  )
  expect(ruleTarget("/fixed", old, "redirect")).toBe("/fixed")
})

test("a path that ** matched nothing of goes to the redirect or rewrite target without its /**; a proxy target keeps the slash", () => {
  const rules = createRouteRules(
    {
      "/m/**": { redirect: "/films/**" },
      "/all/**": { redirect: "/**" },
      "/asked/**": { redirect: "/films/**?from=m" },
      "/root/**": { redirect: "/**?from=m" },
      "/away/**": { redirect: "https://films.example/list/**" },
      "/inside/**": { redirect: "/films/**/reviews" },
      "/named/**:path": { redirect: "/films/:path" },
      "/shown/**": { rewrite: "/films/**" },
      "/up/**": { proxy: "https://up.example/v1/**" },
    },
    true,
  )
  const redirected = (path: string, search = "") => ruleRedirect(rules.match(path), search)?.to
  expect(redirected("/m", "?a=1")).toBe("/films?a=1")
  expect(redirected("/m/one")).toBe("/films/one")
  expect(redirected("/all")).toBe("/")
  expect(redirected("/asked")).toBe("/films?from=m")
  expect(redirected("/root")).toBe("/?from=m")
  expect(redirected("/away")).toBe("https://films.example/list")
  expect(redirected("/inside")).toBe("/films/reviews")
  expect(redirected("/named")).toBe("/films")
  expect(ruleRewrite(rules.match("/shown"))).toBe("/films")
  expect(ruleTarget("https://up.example/v1/**", rules.match("/up"), "proxy")).toBe("https://up.example/v1/")
})

test("a proxy or redirect target with ** right after the host is refused, so the request cannot choose the host", () => {
  const rules = createRouteRules(
    {
      "/px/**": { proxy: "https://api.internal**" },
      "/rd/**": { redirect: "https://api.internal**" },
    },
    true,
  )
  for (const rest of [".evil.example/x", "@evil.example/x", ":1@evil.example/"]) {
    expect(() => ruleTarget("https://api.internal**", rules.match(`/px/${rest}`), "proxy")).toThrow(
      'Proxy target "https://api.internal**" has ** right after the host',
    )
    expect(() => ruleTarget("https://api.internal**", rules.match(`/rd/${rest}`), "redirect")).toThrow(
      'Redirect target "https://api.internal**" has ** right after the host',
    )
  }
  for (const to of [
    "//api.internal**",
    "\\\\api.internal**",
    "/\\api.internal**",
    "\\/api.internal**",
    " //api.internal**",
  ]) {
    const relative = createRouteRules({ "/px/**": { proxy: to } }, true)
    expect(() => ruleTarget(to, relative.match("/px/@evil.example/x"), "proxy")).toThrow(
      `Proxy target ${JSON.stringify(to)} has ** right after the host`,
    )
  }
  expect(ruleTarget("https://api.internal/**", rules.match("/px/@evil.example/x"), "proxy")).toBe(
    "https://api.internal/@evil.example/x",
  )
  expect(ruleTarget("//api.internal/**", rules.match("/px/@evil.example/x"), "proxy")).toBe(
    "//api.internal/@evil.example/x",
  )
})

test("$ sequences in the matched path are copied as text, not as replacement patterns", () => {
  const rules = createRouteRules({ "/p/**": { proxy: "https://up.example/v1/**?token=x" } }, true)
  for (const rest of ["$&", "$'", "$`", "$$"]) {
    expect(ruleTarget("https://up.example/v1/**?token=x", rules.match(`/p/${rest}`), "proxy")).toBe(
      `https://up.example/v1/${rest}?token=x`,
    )
  }
})

test("prerenderPaths lists the static patterns whose merged rule prerenders", () => {
  const rules = createRouteRules(
    {
      "/about": { prerender: true },
      "/blog/**": { prerender: true },
      "/blog/draft": { prerender: false },
      "/blog/first": {},
      "/x": {},
    },
    true,
  )
  expect(rules.prerenderPaths().sort()).toEqual(["/about", "/blog/first"])
})

test("patterns match percent-encoded paths on their decoded segments", () => {
  const rules = createRouteRules(
    {
      "/blog/çalı": { noindex: true },
      "/blog/a b": { redirect: "/" },
      "/old/**": { redirect: "/new/**" },
    },
    true,
  )
  expect(rules.match("/blog/%C3%A7al%C4%B1").rule).toEqual({ noindex: true })
  expect(rules.match("/blog/a%20b").rule).toEqual({ redirect: "/" })
  expect(rules.match("/blog/a%2Fb").rule).toEqual({})
  expect(rules.match("/blog/%E0%A4%A").rule).toEqual({})
  expect(rules.match("/old/a%20b/c").matches[0]!.rest).toBe("a%20b/c")
})

test("appRules keeps only patterns that set appLayout or scripts: false", () => {
  expect(
    appRules({
      "/a": { swr: 60, headers: { "x-a": "b" } },
      "/b/**": { appLayout: false, redirect: "/c" },
      "/d": { appLayout: "wide", proxy: "https://x.example/secret" },
      "/e/**": { scripts: false },
    }),
  ).toEqual({
    "/b/**": { appLayout: false },
    "/d": { appLayout: "wide" },
    "/e/**": { scripts: false },
  })
})

test("appRules carries noindex from noindex: true and from an x-robots-tag header, in an object or a list", () => {
  const rules = appRules({
    "/a/**": { noindex: true },
    "/b": { headers: { "X-Robots-Tag": "googlebot: NoIndex, nofollow" } },
    "/c": [{ noindex: true }, { when: { has: [{ type: "header", key: "x" }] }, swr: 1 }],
    "/d": [{ headers: { "x-robots-tag": "none" } }],
    "/e": { headers: { "x-robots-tag": "noindexing" } },
    "/f": { headers: { "x-robots-tag": false }, noindex: false },
    "/g": { noindex: true, appLayout: "wide" },
    "/h": [{ when: { has: [{ type: "header", key: "x" }] }, noindex: true }],
    "GET /i": { noindex: true },
  })
  expect(rules).toEqual({
    "/a/**": { noindex: true },
    "/b": { robots: { "X-Robots-Tag": true } },
    "/c": { noindex: true },
    "/d": { robots: { "x-robots-tag": true } },
    "/e": { robots: { "x-robots-tag": false } },
    "/f": { robots: { "x-robots-tag": false }, noindex: false },
    "/g": { appLayout: "wide", noindex: true },
  })
  expect(matchAppRule(rules, "/a/x/y", true).noindex).toBe(true)
  expect(matchAppRule(rules, "/z", true).noindex).toBeUndefined()
  expect(ruleNoindex({ headers: { "x-robots-tag": "index" } })).toBe(false)
})

test("overlapping patterns merge least specific first: the most specific layout wins", () => {
  const rules = appRules({
    "/**": { appLayout: "site" },
    "/admin/**": { appLayout: "wide" },
    "/admin/public/docs": { appLayout: false },
  })
  expect(matchAppRule(rules, "/admin/x", true)).toEqual({ appLayout: "wide" })
  expect(matchAppRule(rules, "/admin/public/docs", true)).toEqual({ appLayout: false })
  expect(matchAppRule(rules, "/other", true)).toEqual({ appLayout: "site" })
  expect(matchAppRule(undefined, "/admin/x", true)).toEqual({})
  expect(matchAppRule({}, "/admin/x", true)).toEqual({})
})

test("the server's table and the client path list's JSON copy give the same rule for every path", () => {
  const config: Record<string, RouteRule> = {
    "/**": { appLayout: "site" },
    "/admin/**": { appLayout: "wide", headers: { "x-a": "b" } },
    "/admin/*": { scripts: false },
    "/admin/public/**": { appLayout: false },
    "/admin/%C3%A9t%C3%A9": { appLayout: "summer" },
  }
  const server = appRules(config)
  const client = JSON.parse(JSON.stringify(appRules(config))) as typeof server
  for (const path of [
    "/",
    "/admin",
    "/admin/x",
    "/admin/x/y",
    "/admin/public",
    "/admin/public/x",
    "/admin/%C3%A9t%C3%A9",
    "/admin/été",
    "/adminx",
    "/%2e%2e/admin/x",
  ]) {
    expect(matchAppRule(client, path, true)).toEqual(matchAppRule(server, path, true))
  }
})

test("appLayout rules segment the path as the page router does, so an empty segment matches no text", () => {
  const rules = appRules({
    "/admin/**": { appLayout: "admin" },
    "/admin/help": { appLayout: "help" },
    "/admin/*/x": { appLayout: "wide" },
  })
  expect(matchAppRule(rules, "/admin/help", true)).toEqual({ appLayout: "help" })
  expect(matchAppRule(rules, "/admin/help/", true)).toEqual({ appLayout: "help" })
  expect(matchAppRule(rules, "/admin//help", true)).toEqual({ appLayout: "admin" })
  expect(matchAppRule(rules, "/admin/help//", true)).toEqual({ appLayout: "admin" })
  expect(matchAppRule(rules, "//admin/help", true)).toEqual({})
  expect(matchAppRule(rules, "/admin//x", true)).toEqual({ appLayout: "admin" })
  expect(matchAppRule(rules, "/admin/a/x", true)).toEqual({ appLayout: "wide" })
  expect(matchAppRule(rules, "/admin/h%65lp", true)).toEqual({ appLayout: "help" })
})

test("every rule key resolves the rule of the page the router serves, an empty segment matching only a last **", () => {
  const guard: RouteRule = {
    basicAuth: { username: "admin", password: "x" },
    ipRestriction: { allow: ["10.0.0.0/8"] },
    headers: { "x-area": "admin" },
    redirect: "/login",
  }
  const help: RouteRule = { basicAuth: false, ipRestriction: false, headers: { "x-area": "help" }, redirect: "/help" }
  const rules = createRouteRules({ "/admin/**": guard, "/admin/help": help }, true)
  const pages = createRouter<"help" | "catch-all" | "root">()
  pages.insert("/admin/help", "help")
  pages.insert("/admin/**:path", "catch-all")
  pages.insert("/**:slug", "root")
  const implied = { help, "catch-all": guard, root: {} }
  const served = {
    "/admin/help": "help",
    "/admin/help/": "help",
    "/admin//help": "catch-all",
    "//admin/help": "root",
    "/admin/help//": "catch-all",
    "/admin/%2Fhelp": "catch-all",
  }
  for (const [path, page] of Object.entries(served)) {
    const data = pages.match(path)!.data
    expect([path, data, rules.match(path).rule]).toEqual([path, page, implied[data]])
  }
  expect(rules.match("/admin//help").matches).toEqual([
    { pattern: "/admin/**", rule: guard, rest: "/help", params: {} },
  ])
  expect(createRouteRules({ "/admin/*": guard }, true).match("/admin//").rule).toEqual({})
  expect(createRouteRules({ "/admin/*/x": guard }, true).match("/admin//x").rule).toEqual({})
})

test("a file name stands for its route only as a served file, and a path with an empty segment stands for none", () => {
  const config: Record<string, RouteRule> = {
    "/admin/**": { basicAuth: { username: "admin", password: "x" }, ipRestriction: { deny: ["0.0.0.0/0"] } },
    "/admin/help": { basicAuth: false, ipRestriction: false },
  }
  for (const key of ["basicAuth", "ipRestriction"] as const) {
    const access = createAccessRules(config, key, true)
    const guarded = config["/admin/**"]![key] as Exclude<RouteRule[typeof key], false | undefined>
    for (const path of ["/admin/help.html", "/admin/help/index.html", "/admin/help.gz", "/admin/help/_payload.json"])
      expect([key, path, access.match(path)]).toEqual([key, path, { files: [], route: guarded }])
    expect(access.match("/admin/help")).toEqual({ files: [], route: false })
    for (const path of [
      "/admin//help",
      "/admin/help//",
      "/admin/help//index.html",
      "/admin//help/index.html",
      "/admin/%2Fhelp",
    ])
      expect([key, path, access.match(path)]).toEqual([key, path, { files: [guarded], route: guarded }])
  }
})

test("an access table is empty when no entry sets its key to a rule, and then matches nothing", () => {
  const basicAuth = { username: "admin", password: "x" }
  expect(createAccessRules({}, "basicAuth", true).empty).toBe(true)
  expect(createAccessRules({ "/a": { noindex: true } }, "basicAuth", true).empty).toBe(true)
  expect(createAccessRules({ "/a": { basicAuth: false } }, "basicAuth", true).empty).toBe(true)
  expect(createAccessRules({ "/a": [{ basicAuth: false }] }, "basicAuth", true).empty).toBe(true)
  expect(createAccessRules({ "/a": { basicAuth } }, "ipRestriction", true).empty).toBe(true)
  expect(createAccessRules({ "/a": { basicAuth } }, "basicAuth", true).empty).toBe(false)
  expect(createAccessRules({ "POST /a": { basicAuth } }, "basicAuth", true).empty).toBe(false)
  expect(
    createAccessRules({ "/a": [{ when: { has: [{ type: "header", key: "x-beta" }] }, basicAuth }] }, "basicAuth", true)
      .empty,
  ).toBe(false)
  const tables: RouteRuleTable[] = [{}, { "/admin/**": { basicAuth: false } }]
  for (const table of tables) {
    const access = createAccessRules(table, "basicAuth", true)
    for (const path of ["/", "/admin//x", "/admin/x.html", "/admin/_payload.json"])
      expect([path, access.match(path)]).toEqual([path, { files: [], route: undefined }])
  }
})

test("the rule of a page covers its files in every percent-encoded spelling the file lookup decodes", () => {
  const basicAuth = { username: "admin", password: "x" }
  const access = createAccessRules({ "/admin": { basicAuth } }, "basicAuth", true)
  for (const path of [
    "/admin/_payload.json",
    "/admin/%5Fpayload.json",
    "/admin/_payload%2Ejson",
    "/%61dmin/%5fpayload%2ejson",
    "/admin/%69ndex.html",
    "/admin%2Ehtml",
    "/admin/_payload%2Ejson%2Egz",
  ])
    expect([path, access.match(path).files]).toEqual([path, [basicAuth]])
  expect(access.match("/other/%5Fpayload.json").files).toEqual([])
})

test("the file of a page's query has the page's access rule, as its _payload.json has", () => {
  const basicAuth = { username: "admin", password: "x" }
  const ipRestriction = { deny: ["0.0.0.0/0"] }
  for (const [key, rule] of [
    ["basicAuth", basicAuth],
    ["ipRestriction", ipRestriction],
  ] as const) {
    const access = createAccessRules({ "/docs/dialog": { [key]: rule } }, key, true)
    for (const path of [
      "/docs/dialog/_search/framework~3Dvue/_payload.json",
      "/docs/dialog/_search/framework~3Dvue/_payload.json.gz",
      "/docs/dialog/%5Fsearch/framework~3Dvue/_payload.json",
    ])
      expect([key, path, access.match(path).files]).toEqual([
        key,
        path,
        access.match("/docs/dialog/_payload.json").files,
      ])
    expect(access.match("/docs/dialog/_payload.json").files).toEqual([rule])
    expect(access.match("/docs/other/_search/framework~3Dvue/_payload.json").files).toEqual([])
  }
})

test("a file has the rule of the route it stands for at every address; a rule on a path's children leaves the path itself", () => {
  const basicAuth = { username: "admin", password: "x" }
  const exact = createAccessRules({ "/admin": { basicAuth }, "/sheet.html": { basicAuth } }, "basicAuth", true)
  for (const path of ["/admin/index", "/admin/%5Fpayload.json", "/%61dmin/%69ndex.html", "/sheet", "/sheet/"])
    expect([path, exact.match(path)]).toEqual([path, { files: [basicAuth], route: undefined }])
  expect(exact.match("/other/index")).toEqual({ files: [], route: undefined })
  const named = createAccessRules(
    { "/a/**": { basicAuth: false }, "/a/:file(.*\\.(?:gz|html))": { basicAuth }, "/b/:file([\\w.]+)": { basicAuth } },
    "basicAuth",
    true,
  )
  for (const path of ["/a", "/a/z.gz", "/a/k", "/a/k.html", "/a/k/_payload.json", "/b/k"])
    expect([path, named.match(path).files]).toEqual([path, [basicAuth]])
  for (const path of ["/a/z.txt", "/b"]) expect([path, named.match(path).files]).toEqual([path, []])
  const children = createAccessRules({ "/*": { basicAuth } }, "basicAuth", true)
  expect(children.match("/")).toEqual({ files: [], route: undefined })
  expect(children.match("/a")).toEqual({ files: [basicAuth], route: basicAuth })
})

test("a file under two access rules needs each of them; the same credentials count once", () => {
  const first = { username: "a", password: "one" }
  const second = { username: "b", password: "two" }
  const access = createAccessRules(
    { "/docs.html": { basicAuth: first }, "/docs/**": { basicAuth: second } },
    "basicAuth",
    true,
  )
  for (const path of ["/docs", "/docs/", "/docs/index.html", "/docs/_payload.json"])
    expect([path, access.match(path).files]).toEqual([path, [first, second]])
  const same = createAccessRules(
    { "/docs.html": { basicAuth: first }, "/docs/**": { basicAuth: { ...first, realm: "Docs" } } },
    "basicAuth",
    true,
  )
  expect(same.match("/docs/index.html").files).toEqual([first])
})

test("a rewrite target fills ** as a redirect does and must be an app path; its query is the request's with the target's keys over it", () => {
  const rules = createRouteRules({ "/old/**": { rewrite: "/new/**" }, "/old/fixed": { rewrite: "/about?tab=1" } }, true)
  expect(ruleTarget("/new/**", rules.match("/old/a/b"), "rewrite")).toBe("/new/a/b")
  expect(ruleTarget("/new/**", rules.match("/old"), "rewrite")).toBe("/new")
  expect(fillRewrite("/about?tab=1", "")).toBe("/about?tab=1")
  for (const to of [
    "https://example.com/x",
    "//evil.example/x",
    "/\\evil.example",
    "relative/x",
    "javascript:alert(1)",
  ]) {
    expect(() => fillRewrite(to, "")).toThrow(`rewrite target must be an app path; use a proxy rule for ${to}`)
  }
  expect(rewriteQuery("/new/a", "?x=1")).toBe("/new/a?x=1")
  expect(rewriteQuery("/new/a", "")).toBe("/new/a")
  expect(rewriteQuery("/about?tab=1", "?tab=2&x=1&x=2")).toBe("/about?x=1&x=2&tab=1")
  expect(rewriteQuery("/about?", "?x=1")).toBe("/about?x=1")
})

test("a ** rest that would leave the target's prefix is the 400 of a malformed path; a filled target is checked again", () => {
  const rules = createRouteRules({ "/en/**": { rewrite: "/**" }, "/old/**": { rewrite: "/new/**" } }, true)
  expect(ruleTarget("/**", rules.match("/en/a/b"), "rewrite")).toBe("/a/b")
  expect(ruleTarget("/**", rules.match("/en"), "rewrite")).toBe("/")
  for (const rest of ["/evil.com/x", "a//b", "..", ".", "%2e%2e/api/login", ".%2E/x", "a/%2e", "a%5Cb", "%E0%A4%A"]) {
    let thrown: unknown
    try {
      fillRewrite("/new/**", rest)
    } catch (error) {
      thrown = error
    }
    expect([rest, (thrown as { status?: number } | undefined)?.status]).toEqual([rest, 400])
  }
  expect(() => ruleTarget("/**", rules.match("/en//evil.com/x"), "rewrite")).toThrow()
  expect(fillRewrite("/new/**", "a%2Fb/c")).toBe("/new/a%2Fb/c")
})

test("a method key applies to that method only, merged over the method-agnostic rule of the same path; GET also covers HEAD", () => {
  const rules = createRouteRules(
    {
      "GET /feed": { swr: 60, headers: { "x-get": "1" } },
      "/feed": { headers: { "x-any": "1", "x-get": "0" } },
      "POST /feed": { noindex: true },
      "HEAD /only-head": { noindex: true },
    },
    true,
  )
  expect(rules.match("/feed", { method: "GET" }).rule).toEqual({ swr: 60, headers: { "x-any": "1", "x-get": "1" } })
  expect(rules.match("/feed", { method: "HEAD" }).rule).toEqual({ swr: 60, headers: { "x-any": "1", "x-get": "1" } })
  expect(rules.match("/feed", { method: "POST" }).rule).toEqual({
    noindex: true,
    headers: { "x-any": "1", "x-get": "0" },
  })
  expect(rules.match("/feed", { method: "PUT" }).rule).toEqual({ headers: { "x-any": "1", "x-get": "0" } })
  expect(rules.match("/feed").rule.swr).toBe(60)
  expect(rules.match("/feed", { method: "GET" }).matches.map((entry) => entry.pattern)).toEqual(["/feed", "GET /feed"])
  expect(rules.match("/only-head", { method: "GET" }).rule).toEqual({})
  expect(rules.match("/only-head", { method: "HEAD" }).rule).toEqual({ noindex: true })
})

test("at an equal pattern the method key ranks last; a more specific pattern still wins over a method key", () => {
  const rules: RouteRuleTable = {
    "GET /feed": { ssr: true },
    "/feed": { ssr: false },
    "GET /**": { swr: 1, ssr: false },
  }
  expect(sortRouteRules(rules).map(([pattern]) => pattern)).toEqual(["/feed"])
  const matched = createRouteRules(rules, true).match("/feed", { method: "GET" })
  expect(matched.matches.map((entry) => entry.pattern)).toEqual(["GET /**", "/feed", "GET /feed"])
  expect(matched.rule).toEqual({ swr: 1, ssr: true })
})

test("header, cookie, query and host conditions, with and without a value; the first entry that applies is the key's rule", () => {
  const rules = createRouteRules(
    {
      "/h": [{ when: { has: [{ type: "header", key: "X-Beta" }] }, noindex: true }],
      "/hv": [{ when: { has: [{ type: "header", key: "x-plan", value: "pro|team" }] }, noindex: true }],
      "/c": [
        { when: { has: [{ type: "cookie", key: "beta", value: "on" }] }, headers: { "x-c": "on" } },
        { when: { has: [{ type: "cookie", key: "beta" }] }, headers: { "x-c": "any" } },
        { headers: { "x-c": "none" } },
      ],
      "/q": [{ when: { has: [{ type: "query", key: "v", value: "\\d+" }] }, ssr: false }],
      "/host": [
        {
          when: { has: [{ type: "host", value: "(?<tenant>[a-z]+)\\.example\\.com" }] },
          headers: { "x-tenant": "yes" },
        },
      ],
      "/m": [{ when: { missing: [{ type: "cookie", key: "session" }] }, redirect: "/login" }],
    },
    true,
  )
  const headers = (init: Record<string, string>) => new Headers(init)
  expect(rules.match("/h", { headers: headers({ "x-beta": "" }) }).rule).toEqual({ noindex: true })
  expect(rules.match("/h", { headers: headers({}) }).rule).toEqual({})
  expect(rules.match("/h").rule).toEqual({})
  expect(rules.match("/hv", { headers: headers({ "x-plan": "team" }) }).rule).toEqual({ noindex: true })
  expect(rules.match("/hv", { headers: headers({ "x-plan": "teams" }) }).rule).toEqual({})
  expect(rules.match("/c", { cookies: { beta: "on" } }).rule).toEqual({ headers: { "x-c": "on" } })
  expect(rules.match("/c", { cookies: { beta: "off" } }).rule).toEqual({ headers: { "x-c": "any" } })
  expect(rules.match("/c", { cookies: {} }).rule).toEqual({ headers: { "x-c": "none" } })
  expect(rules.match("/c", { cookies: JSON.parse(`{ "__proto__": "x" }`) }).rule).toEqual({
    headers: { "x-c": "none" },
  })
  expect(rules.match("/q", { query: new URLSearchParams("v=a&v=12") }).rule).toEqual({ ssr: false })
  expect(rules.match("/q", { query: new URLSearchParams("v=a1") }).rule).toEqual({})
  expect(rules.match("/q", { query: new URLSearchParams("") }).rule).toEqual({})
  expect(rules.match("/host", { host: "acme.example.com" }).rule).toEqual({ headers: { "x-tenant": "yes" } })
  expect(rules.match("/host", { host: "acme.example.com.evil.test" }).rule).toEqual({})
  expect(rules.match("/host").rule).toEqual({})
  expect(rules.match("/m", { cookies: {} }).rule).toEqual({ redirect: "/login" })
  expect(rules.match("/m", { cookies: { session: "1" } }).rule).toEqual({})
  expect(rules.match("/m", { cookies: { session: "1" } }).matches).toEqual([])
})

test("a conditional swr or cache adds the headers its conditions test to cache.varies; one without swr or cache does not", () => {
  const rules = createRouteRules(
    {
      "/a": [
        { when: { has: [{ type: "cookie", key: "beta" }], missing: [{ type: "header", key: "X-Preview" }] }, swr: 60 },
      ],
      "/b": [
        {
          when: {
            has: [
              { type: "header", key: "x-plan" },
              { type: "query", key: "v" },
            ],
          },
          cache: { maxAge: 5, varies: ["accept-language"] },
        },
      ],
      "/c": [{ when: { has: [{ type: "cookie", key: "beta" }] }, headers: { a: "1" } }],
      "/d": [{ when: { has: [{ type: "host", value: "a\\.test" }] }, swr: 1 }],
    },
    true,
  )
  expect(rules.match("/a", { cookies: { beta: "1" }, headers: new Headers() }).rule).toEqual({
    swr: 60,
    cache: { varies: ["cookie", "x-preview"] },
  })
  expect(
    rules.match("/b", { headers: new Headers({ "x-plan": "a" }), query: new URLSearchParams("v=1") }).rule,
  ).toEqual({ cache: { maxAge: 5, varies: ["accept-language", "x-plan"] } })
  expect(rules.match("/c", { cookies: { beta: "1" } }).rule).toEqual({ headers: { a: "1" } })
  expect(rules.match("/d", { host: "a.test" }).rule).toEqual({ swr: 1 })
})

test("a GET-less request at build sees no condition hold, and prerenderPaths reads method-less and GET keys", () => {
  const rules = createRouteRules(
    {
      "GET /a": { prerender: true },
      "POST /b": { prerender: true },
      "/c": [{ when: { has: [{ type: "cookie", key: "x" }] }, ssr: false }],
    },
    true,
  )
  expect(rules.prerenderPaths()).toEqual(["/a"])
  expect(rules.match("/c").rule).toEqual({})
})

test("createAccessRules reads method keys", () => {
  const access = createAccessRules(
    { "POST /admin/**": { basicAuth: { username: "a", password: "b" } } },
    "basicAuth",
    true,
  )
  expect(access.match("/admin/x", { method: "GET" }).route).toBeUndefined()
  expect(access.match("/admin/x", { method: "POST" }).route).toEqual({ username: "a", password: "b" })
})

test("a cache from another key varies on the headers a matching key's conditions test, whichever entry applied", () => {
  const rules = createRouteRules(
    {
      "/**": { swr: 60 },
      "/feed": [{ when: { has: [{ type: "header", key: "X-Beta" }] }, ssr: false }],
      "/plain": [{ when: { has: [{ type: "cookie", key: "a" }] }, headers: { a: "1" } }],
    },
    true,
  )
  expect(rules.match("/feed", { headers: new Headers({ "x-beta": "1" }) }).rule).toEqual({
    swr: 60,
    ssr: false,
    cache: { varies: ["x-beta"] },
  })
  expect(rules.match("/feed", { headers: new Headers() }).rule).toEqual({ swr: 60, cache: { varies: ["x-beta"] } })
  expect(rules.match("/plain", { cookies: {} }).rule).toEqual({ swr: 60, cache: { varies: ["cookie"] } })
  expect(rules.match("/other").rule).toEqual({ swr: 60 })
  expect(
    createRouteRules({ "/feed": [{ when: { has: [{ type: "header", key: "x-beta" }] }, ssr: false }] }, true).match(
      "/feed",
    ).rule,
  ).toEqual({})
})

test("variants lists every rule a GET of the path can get, one per entry choice of each conditional key", () => {
  const rules = createRouteRules(
    {
      "/news": [{ when: { has: [{ type: "cookie", key: "beta" }] }, swr: 60 }],
      "/**": { headers: { a: "1" } },
      "/x": [{ when: { has: [{ type: "query", key: "q" }] }, ssr: false }, { noindex: true }, { swr: 1 }],
      "POST /x": { swr: 5 },
    },
    true,
  )
  expect(rules.variants("/news")).toEqual([
    { headers: { a: "1" }, swr: 60, cache: { varies: ["cookie"] } },
    { headers: { a: "1" } },
  ])
  expect(rules.variants("/x")).toEqual([
    { headers: { a: "1" }, ssr: false },
    { headers: { a: "1" }, noindex: true },
  ])
  expect(rules.variants("/y")).toEqual([{ headers: { a: "1" } }])
})

test("a CORS preflight matches the method keys of the method it asks for", () => {
  const rules = createRouteRules({ "POST /api/**": { cors: true }, "/api/**": { headers: { a: "1" } } }, true)
  const preflight = (method: string, origin = true) =>
    rules.match("/api/x", {
      method: "OPTIONS",
      headers: new Headers({
        ...(origin ? { origin: "https://a.test" } : {}),
        "access-control-request-method": method,
      }),
    }).rule
  expect(preflight("POST")).toEqual({ headers: { a: "1" }, cors: true })
  expect(preflight("post")).toEqual({ headers: { a: "1" }, cors: true })
  expect(preflight("PUT")).toEqual({ headers: { a: "1" } })
  expect(preflight("POST", false)).toEqual({ headers: { a: "1" } })
})

test("method keys and entry lists are checked at load with the design's messages", () => {
  const problems = (routeRules: unknown) => validateConfig({ routeRules } as never)
  expect(
    problems({
      "GET /feed": { swr: 60 },
      "/": [{ when: { has: [{ type: "cookie", key: "beta" }] }, rewrite: "/beta" }, { headers: { a: "1" } }],
    }),
  ).toEqual([])
  for (const key of ["get /feed", "GET  /feed", "FETCH /feed", "GET\t/feed"]) {
    expect(problems({ [key]: {} })).toEqual([
      `routeRules key ${JSON.stringify(key)}: the method is upper case, one of GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS, then one space`,
    ])
  }
  expect(problems({ "GET /a/**/b": {} })).toEqual([
    'Route rule pattern "/a/**/b" may use "**" only as its last segment',
  ])
  expect(problems({ "/": [{ swr: 1 }, "x"] })).toEqual(['routeRules["/"][1] must be a rule object'])
  expect(problems({ "/": [{ when: {}, swr: 1 }] })).toEqual(['routeRules["/"][0].when must set has or missing'])
  expect(problems({ "/": [{ when: { has: [{ type: "ip", key: "a" }] } }] })).toEqual([
    'routeRules["/"][0].when.has[0].type must be header, cookie, query or host',
  ])
  expect(problems({ "/": [{ when: { has: [{ type: "host", key: "a", value: "a" }] } }] })).toEqual([
    'routeRules["/"][0].when.has[0]: a host condition takes value, not key',
  ])
  const [bad] = problems({ "/": [{ when: { missing: [{ type: "query", key: "a", value: "[a" }] } }] })
  expect(bad).toStartWith('routeRules["/"][0].when.missing[0].value is not a valid regular expression: ')
  expect(
    problems({
      "/x": [
        { when: { has: [{ type: "cookie", key: "a" }] }, basicAuth: { username: "a", password: "b" }, prerender: true },
      ],
    }),
  ).toEqual([
    'routeRules["/x"][0] sets basicAuth in an entry list, where an entry applies only when no earlier one does; set basicAuth on a method-less key whose value is a rule, not a list',
    'routeRules["/x"][0] sets prerender under when; a conditional entry takes redirect, rewrite, proxy, headers, noindex, swr, cache and ssr',
  ])
  expect(
    problems({
      "/login": [
        { when: { has: [{ type: "header", key: "x-a" }] }, headers: { a: "1" } },
        { rateLimit: { limit: 1, window: 60 }, ipRestriction: { deny: ["10.0.0.0/8"] }, cors: true },
      ],
    }),
  ).toEqual(
    ["ipRestriction", "rateLimit", "cors"].map(
      (name) =>
        `routeRules["/login"][1] sets ${name} in an entry list, where an entry applies only when no earlier one does; set ${name} on a method-less key whose value is a rule, not a list`,
    ),
  )
  expect(
    problems({
      "/login": { rateLimit: { limit: 1, window: 60 } },
      "GET /login": [{ when: { has: [{ type: "header", key: "x-a" }] }, headers: { a: "1" } }],
    }),
  ).toEqual([])
  expect(problems({ "/x": [{ when: { has: [{ type: "cookie", key: "a" }] }, rewrite: 5 }] })).toEqual([
    'routeRules["/x"][0].rewrite must be an app path string (got 5)',
  ])
  expect(() => createRouteRules({ "get /feed": {} }, true)).toThrow(
    'routeRules key "get /feed": the method is upper case',
  )
})

const home: LazyRoute = { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }
const handlerOf = (routeRules: RouteRuleTable, redirects?: Map<string, ListedRedirect>) =>
  createAppHandler({
    routes: [home],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    errorPage: "E",
    routeRules,
    ...(redirects ? { redirects } : {}),
  })
const fetchOf = (routeRules: RouteRuleTable, redirects?: Map<string, ListedRedirect>) => {
  const handler = handlerOf(routeRules, redirects)
  return (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
}

test("a :name param fills the redirect target and the request query is kept", async () => {
  const get = fetchOf({ "/blog/:slug": { redirect: "/posts/:slug" }, "/fixed/:slug": { redirect: "/posts" } })
  const answer = await get("/blog/a?x=1")
  expect(answer.status).toBe(307)
  expect(answer.headers.get("location")).toBe("/posts/a?x=1")
  expect((await get("/fixed/a?x=1")).headers.get("location")).toBe("/posts")
  expect((await get("/blog/a/b")).status).not.toBe(307)
})

test(":name?, **:name and a regex constraint match as the route syntax reads them, a constraint ranking over a plain param", () => {
  const rules = createRouteRules(
    {
      "/u/:id(\\d+)": { headers: { a: "number" } },
      "/u/:name": { headers: { a: "name" } },
      "/docs/:lang?": { redirect: "/d/:lang" },
      "/files/**:path": { rewrite: "/f/:path" },
    },
    true,
  )
  expect(rules.match("/u/12").rule).toEqual({ headers: { a: "number" } })
  expect(rules.match("/u/ab").rule).toEqual({ headers: { a: "name" } })
  expect(rules.match("/u/12").matches.map(({ pattern, params }) => [pattern, { ...params }])).toEqual([
    ["/u/:name", { name: "12" }],
    ["/u/:id(\\d+)", { id: "12" }],
  ])
  expect(rules.match("/u/1x").matches.map(({ pattern }) => pattern)).toEqual(["/u/:name"])
  expect(ruleTarget("/d/:lang", rules.match("/docs"), "redirect")).toBe("/d")
  expect(ruleTarget("/d/:lang", rules.match("/docs/en"), "redirect")).toBe("/d/en")
  expect(rules.match("/docs/en/x").rule).toEqual({})
  expect(ruleTarget("/f/:path", rules.match("/files/a/b"), "rewrite")).toBe("/f/a/b")
  expect(ruleTarget("/f/:path", rules.match("/files"), "rewrite")).toBe("/f")
  expect(createRouteRules({ "/:x?": { redirect: "/:x" } }, true).match("/").matches).toHaveLength(1)
  expect(ruleTarget("/:x", createRouteRules({ "/:x?": { redirect: "/:x" } }, true).match("/"), "redirect")).toBe("/")
})

test("a has capture is a param of its entry's targets", async () => {
  const rules = createRouteRules(
    {
      "/t/**": [
        {
          when: { has: [{ type: "host", value: "(?<tenant>[a-z]+)\\.example\\.com" }] },
          rewrite: "/tenants/:tenant/**",
        },
      ],
    },
    true,
  )
  const matched = rules.match("/t/a/b", { host: "acme.example.com" })
  expect(ruleTarget("/tenants/:tenant/**", matched, "rewrite")).toBe("/tenants/acme/a/b")
  expect(rules.match("/t/a", { host: "example.org" }).rule).toEqual({})
  const get = fetchOf({
    "/go": [{ when: { has: [{ type: "header", key: "x-to", value: "(?<to>[a-z]+)" }] }, redirect: "/to/:to" }],
  })
  expect((await get("/go", { headers: { "x-to": "docs" } })).headers.get("location")).toBe("/to/docs")
})

test("a param value from the request never makes a target external or another host", async () => {
  const origin = "https://app.test"
  const get = fetchOf({
    "/go/:x": { redirect: "/:x" },
    "/rest/**:p": { redirect: "/:p" },
    "/h": [{ when: { has: [{ type: "header", key: "x-to", value: "(?<to>.*)" }] }, redirect: "/:to" }],
  })
  const answers = [
    ...[
      "/go/%2F%2Fevil.com",
      "/go/%2Fevil.com",
      "/go/%2E%2E",
      "/go/%5Cevil.com",
      "/go/%5C%5Cevil.com",
      "/rest/%2F%2Fevil.com/x",
      "/rest//evil.com",
      "/rest/%2E%2E/x",
    ].map((path) => get(path)),
    ...["//evil.com", "/\\evil.com", "\\\\evil.com", "..", "%2F%2Fevil.com", "https://evil.com"].map((to) =>
      get("/h", { headers: { "x-to": to } }),
    ),
  ]
  for (const answer of await Promise.all(answers)) {
    const location = answer.headers.get("location")
    if (location !== null) expect(isExternal(location, origin)).toBe(false)
  }
  expect((await get("/go/%2F%2Fevil.com")).headers.get("location")).toBe("/%2F%2Fevil.com")
  expect((await get("/go/%5Cevil.com")).status).toBe(400)
  expect((await get("/h", { headers: { "x-to": ".." } })).status).toBe(400)
  const go = createRouteRules({ "/go/:x": { redirect: "/:x" } }, true)
  for (const path of ["/go/..", "/go/%2E%2E", "/go/%5C", "/go/\\evil.com"])
    expect(() => ruleTarget("/:x", go.match(path), "redirect")).toThrow()
  const proxy = createRouteRules(
    {
      "/api/:x": { proxy: "https://up.example/v1/:x" },
      "/u/:x": { proxy: "https://:x.example/v1" },
    },
    true,
  )
  for (const path of ["/api/@evil.com", "/api/%40evil.com"])
    expect(new URL(ruleTarget("https://up.example/v1/:x", proxy.match(path), "proxy")).host).toBe("up.example")
  expect(() => ruleTarget("https://up.example/v1/:x", proxy.match("/api/%2E%2E"), "proxy")).toThrow()
  expect(() => ruleTarget("https://up.example/v1/:x", proxy.match("/api/%2F%2Fevil.com"), "proxy")).toThrow()
  expect(ruleTarget("https://:x.example/v1", proxy.match("/u/evil.com"), "proxy")).toBe("https://:x.example/v1")
  expect(() =>
    ruleTarget("/:x", createRouteRules({ "/r/:x": { rewrite: "/:x" } }, true).match("/r/%5C"), "rewrite"),
  ).toThrow()
})

test("named params, constraints, permanent and target params are checked at load with the design's messages", () => {
  const problems = (config: Record<string, unknown>) => validateConfig(config as never)
  expect(
    problems({
      routeRules: {
        "/blog/:slug": { redirect: "/posts/:slug" },
        "/a/:id(\\d+)": { rewrite: "/b/:id" },
        "/c/**:rest": { proxy: "https://up.example/:rest" },
        "/d/:x?": {},
      },
    }),
  ).toEqual([])
  expect(problems({ routeRules: { "/a": { redirect: { to: "/b", permanent: true } } } })).toEqual([
    'routeRules["/a"].redirect has no key "permanent"; write status: 308',
  ])
  expect(
    problems({
      routeRules: {
        "/a": { redirect: { to: "/b", statusCode: 301 } },
        "/b": { redirect: { to: "/c", stauts: 301, query: true } },
        "/c": { cache: { maxage: 60 } },
        "/d": { cors: { origins: ["https://example.com"] } },
        "/e": [{ when: { has: [{ type: "header", key: "x-a", vlaue: "1" }], mising: [] }, redirect: "/f" }],
        "/f": { redirect: { to: "/g", status: undefined } },
      },
    }),
  ).toEqual([
    'routeRules["/a"].redirect has no key "statusCode"; write status: 301',
    'routeRules["/b"].redirect has no key "stauts"; did you mean "status"?',
    'routeRules["/b"].redirect has no key "query"; use to or status',
    'routeRules["/c"].cache has no key "maxage"; did you mean "maxAge"?',
    'routeRules["/d"].cors has no key "origins"; did you mean "origin"?',
    'routeRules["/e"][0].when has no key "mising"; did you mean "missing"?',
    'routeRules["/e"][0].when.has[0] has no key "vlaue"; did you mean "value"?',
  ])
  expect(problems({ routeRules: { "/a/:x": { redirect: "/b/:y" } } })).toEqual([
    'routeRules["/a/:x"].redirect uses :y, which the key does not define',
  ])
  expect(problems({ routeRules: { "/a/:x": { rewrite: "/b/:y", proxy: "https://up.example/:z" } } })).toEqual([
    'routeRules["/a/:x"].rewrite uses :y, which the key does not define',
    'routeRules["/a/:x"].proxy uses :z, which the key does not define',
  ])
  expect(
    problems({
      routeRules: {
        "/t": [
          { when: { has: [{ type: "host", value: "(?<tenant>[a-z]+)\\.example\\.com" }] }, rewrite: "/t/:tenant" },
          { rewrite: "/t/:tenant" },
        ],
      },
    }),
  ).toEqual(['routeRules["/t"][1].rewrite uses :tenant, which the key does not define'])
  expect(problems({ routeRules: { "/a/:x/:x": {} } })).toEqual(['Route rule pattern "/a/:x/:x" names :x twice'])
  const [constraint] = problems({ routeRules: { "/a/:id([0-9+)": {} } })
  expect(constraint).toStartWith(
    'Route rule pattern "/a/:id([0-9+)": the constraint of :id is not a valid regular expression: ',
  )
  expect(problems({ routeRules: { "/a/:p(a/b)": {} } })).toEqual([
    'Route rule pattern "/a/:p(a/b)": a constraint matches one segment and cannot hold "/"',
  ])
  expect(problems({ routeRules: { "/shop/:a-:b": {} } })).toEqual([
    'Route rule pattern "/shop/:a-:b" mixes text and a param in one segment; use whole-segment params',
  ])
  expect(problems({ redirects: "redirects.txt" })).toEqual([
    'redirects must name a .json or .csv file (got "redirects.txt")',
  ])
  expect(problems({ redirects: "redirects.csv" })).toEqual([])
})

test("the redirects file is read with the design's messages", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-redirects-"))
  const read = async (name: string, text?: string) => {
    if (text !== undefined) await writeFile(join(dir, name), text)
    return loadRedirects({ rootDir: dir, redirects: name, app: { caseSensitive: false } })
  }
  try {
    expect(await read("ok.csv", 'from,to,status\n/A,/b\n\n"/c,d",https://example.com/x,301\n')).toEqual([
      { from: "/A", to: "/b", status: 307 },
      { from: "/c,d", to: "https://example.com/x", status: 301 },
    ])
    expect(
      await read(
        "ok.json",
        JSON.stringify([
          { from: "/a", to: "/b", status: 308 },
          { from: "/c", to: "/d" },
        ]),
      ),
    ).toEqual([
      { from: "/a", to: "/b", status: 308 },
      { from: "/c", to: "/d", status: 307 },
    ])
    await expect(read("missing.json")).rejects.toThrow("redirects: cannot read missing.json (ENOENT)")
    await expect(read("h.csv", "source,target\n/a,/b\n")).rejects.toThrow(
      "h.csv line 1: HAMUR_E0051 the header must be from,to or from,to,status",
    )
    await expect(read("p.csv", "from,to\n/a,/b\n\n/blog/*,/x\n")).rejects.toThrow(
      'p.csv line 4: HAMUR_E0041 from "/blog/*" is not an exact path; use routeRules for patterns',
    )
    await expect(read("q.csv", "from,to\n/a?x=1,/b\n")).rejects.toThrow(
      'q.csv line 2: HAMUR_E0040 from "/a?x=1" has a query; a redirect matches the path only',
    )
    await expect(read("w.json", JSON.stringify([{ from: "/a", to: "/b/**" }]))).rejects.toThrow(
      'w.json entry 1: HAMUR_E0042 to "/b/**" has a wildcard; use routeRules for patterns',
    )
    await expect(read("s.csv", "from,to,status\n/a,/b,304\n")).rejects.toThrow(
      "s.csv line 2: HAMUR_E0043 status 304 is not a redirect status; use 301, 302, 307 or 308",
    )
    await expect(
      read(
        "r.json",
        JSON.stringify([
          { from: "/a", to: "/b" },
          { from: "/A/", to: "/c" },
        ]),
      ),
    ).rejects.toThrow('r.json: HAMUR_E0047 "/A/" is listed twice (entries 1 and 2)')
    await expect(read("k.json", JSON.stringify([{ from: "/a", to: "/b", statusCode: 301 }]))).rejects.toThrow(
      'HAMUR_E0289 Unknown key in the redirects JSON: k.json entry 1 has no key "statusCode"; write status: 301',
    )
    await expect(read("t.json", JSON.stringify([{ from: "/a", to: "javascript:alert(1)" }]))).rejects.toThrow(
      't.json entry 1: HAMUR_E0044 Redirect target "javascript:alert(1)" uses the scheme "javascript:"; only http: and https: are allowed',
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("named params go into _redirects as :name, **:name as * and :splat; a regex constraint stays on the function", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify", routeRules: { "/u/:id": { redirect: "/users/:id" }, "/docs/**:path": { redirect: "/d/:path" }, "/n/:id(\\\\d+)": { redirect: "/num/:id" }, "/l/:lang?": { redirect: "/lang/:lang" } } }));`,
  )
  try {
    const { redirects } = ruleFiles(await createContext({ rootDir: app.root }))
    expect(redirects).toContain("/u/:id /users/:id 307\n")
    expect(redirects).toContain("/docs/* /d/:splat 307\n")
    expect(redirects).toContain("/docs /d 307\n")
    expect(redirects).toContain("/l/:lang /lang/:lang 307\n")
    expect(redirects).toContain("/l /lang 307\n")
    expect(redirects).not.toContain("/num")
  } finally {
    await app.cleanup()
  }
})

test("a 10 000-entry redirects file answers a listed path 301; cloudflare writes what fits in 2 000 static lines and the worker answers the rest", async () => {
  const entries = Array.from({ length: 10000 }, (_, i) => ({ from: `/old/${i}`, to: `/new/${i}`, status: 301 }))
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, "redirects.json": JSON.stringify(entries) },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", redirects: "redirects.json", routeRules: { "/u/:id": { redirect: "/users/:id" } } }));`,
  )
  const lines: string[] = []
  const log = console.log
  console.log = (line: string) => void lines.push(String(line))
  try {
    const started = performance.now()
    await build(await createContext({ rootDir: app.root }))
    const took = Math.round(performance.now() - started)
    console.log = log
    console.log(`built 10000 redirects in ${took} ms (information only)`)
    expect(
      lines.filter((line) =>
        line.includes(
          "redirects: 2000 of 10000 entries are in _redirects (Cloudflare reads 2000 static redirects); the worker answers the other 8000",
        ),
      ),
    ).toHaveLength(1)
    const written = (await Bun.file(join(app.root, ".output/public/_redirects")).text()).trimEnd().split("\n")
    expect(written).toHaveLength(2001)
    expect(written[0]).toBe("/old/0 /new/0 301")
    expect(written[1999]).toBe("/old/1999 /new/1999 301")
    expect(written[2000]).toBe("/u/:id /users/:id 307")
    const worker = (await import(join(app.root, ".output/server/index.mjs"))).default as {
      fetch(request: Request): Promise<Response>
    }
    for (const path of ["/old/5", "/old/9999"]) {
      const answer = await worker.fetch(new Request(`http://x${path}`))
      expect([answer.status, answer.headers.get("location")]).toEqual([301, path.replace("old", "new")])
    }
    expect((await worker.fetch(new Request("http://x/old/10000"))).status).not.toBe(301)
  } finally {
    console.log = log
    await app.cleanup()
  }
})

test("the redirects file is answered before the route rules, by its decoded path", async () => {
  const listed = new Map<string, ListedRedirect>([
    [redirectKey("/a b", true), { to: "/file", status: 308 }],
    [redirectKey("/r", true), { to: "/file", status: 302 }],
  ])
  const get = fetchOf({ "/r": { redirect: "/rule" } }, listed)
  expect([(await get("/r/")).status, (await get("/r")).headers.get("location")]).toEqual([302, "/file"])
  expect((await get("/a%20b")).status).toBe(308)
})

test("an encoded slash of a redirects from is part of its segment, not a separator", async () => {
  const get = fetchOf({}, new Map([[redirectKey("/items/a/b", true), { to: "/two", status: 302 }]]))
  expect((await get("/items/a/b")).status).toBe(302)
  expect((await get("/items/a%2Fb")).status).not.toBe(302)
  const keys = ["/items/a/b", "/items/a%2Fb", "/items/a%252Fb"].map((path) => redirectKey(path, true))
  expect(new Set(keys).size).toBe(3)
  expect(redirectKey("/items/a%2fb", true)).toBe(keys[1]!)
})

test("a redirects file from that is a file of the output fails the build", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "public/about.txt": "about",
      "redirects.csv": "from,to\n/about.txt,/about\n",
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", redirects: "redirects.csv" }));`,
  )
  try {
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      'redirects.csv: "/about.txt" is also the file public/about.txt, which answers before a redirect',
    )
  } finally {
    await app.cleanup()
  }
})

test("a proxy or redirect ** is checked as a rewrite's is, and a relative proxy target stays on the request's origin", () => {
  const status = (run: () => unknown) => {
    try {
      run()
    } catch (error) {
      return (error as { status?: number }).status
    }
    return undefined
  }
  const rules = createRouteRules(
    {
      "/p/**": { proxy: "/**" },
      "/q/**": { proxy: "/x/**" },
      "/r/**": { redirect: "/new/**" },
    },
    true,
  )
  expect(status(() => ruleTarget("/**", rules.match("/p//evil.com/x"), "proxy"))).toBe(400)
  expect(status(() => ruleTarget("/x/**", rules.match("/q//evil.com/x"), "proxy"))).toBe(400)
  expect(status(() => ruleTarget("/new/**", rules.match("/r/%2E%2E/x"), "redirect"))).toBe(400)
  expect(ruleTarget("/x/**", rules.match("/q/a/b"), "proxy")).toBe("/x/a/b")
  expect(
    status(() =>
      ruleTarget("/:a/x", createRouteRules({ "/s/:a": { proxy: "/:a/x" } }, true).match("/s/%2Fevil.com"), "proxy"),
    ),
  ).toBe(400)
  expect(
    ruleTarget(
      "//up.example/**",
      createRouteRules({ "/t/**": { proxy: "//up.example/**" } }, true).match("/t/a"),
      "proxy",
    ),
  ).toBe("//up.example/a")
})

test("a proxy or external redirect param whose decoded text holds / is a 400; a rewrite keeps that reading", () => {
  const rules = createRouteRules(
    {
      "/f/:name": { proxy: "https://api.example/files/:name" },
      "/g/:name": { redirect: "https://api.example/files/:name" },
      "/h/:name": { rewrite: "/files/:name" },
    },
    true,
  )
  expect(() => ruleTarget("https://api.example/files/:name", rules.match("/f/..%2Fadmin"), "proxy")).toThrow()
  expect(() => ruleTarget("https://api.example/files/:name", rules.match("/g/..%2Fadmin"), "redirect")).toThrow()
  expect(ruleTarget("/files/:name", rules.match("/h/a%2Fb"), "rewrite")).toBe("/files/a%2Fb")
  expect(ruleTarget("https://api.example/files/:name", rules.match("/f/a%20b"), "proxy")).toBe(
    "https://api.example/files/a%20b",
  )
})

test("an absolute target with a param must write its host out; at run time a param never fills the host", () => {
  const problems = (routeRules: unknown) => validateConfig({ routeRules } as never)
  for (const to of ["http:/:h/x", "https:///:h/x", "https://:h.example/x", "//:h/x"]) {
    expect(problems({ "/a/:h": { proxy: to } })).toEqual([
      `routeRules["/a/:h"].proxy target ${JSON.stringify(to)} must be scheme://host with the host written out, as in https://example.com/x`,
    ])
  }
  expect(problems({ "/a/:h": { redirect: "https:/:h" } })).toEqual([
    'routeRules["/a/:h"].redirect target "https:/:h" must be scheme://host with the host written out, as in https://example.com/x',
  ])
  expect(
    problems({ "/a/:h": { proxy: "https://up.example:8443/:h" }, "/b/:h": { redirect: "//docs.example/:h" } }),
  ).toEqual([])
  const rules = createRouteRules({ "/a/:h": { proxy: "http:/:h/x" }, "/b/:h": { proxy: "https:///:h/x" } }, true)
  expect(ruleTarget("http:/:h/x", rules.match("/a/evil.com"), "proxy")).toBe("http:/:h/x")
  expect(ruleTarget("https:///:h/x", rules.match("/b/evil.com"), "proxy")).toBe("https:///:h/x")
})

test("an env value may start a redirect or proxy target only; its params are checked against the key", () => {
  const problems = (routeRules: unknown) => validateConfig({ routeRules } as never)
  expect(
    problems({
      "/docs/**": { proxy: `${env("DOCS_URL")}/docs/**` },
      "/p/:id": { redirect: { to: `${env("DOCS_URL")}/posts/:id`, status: 302 } },
    }),
  ).toEqual([])
  expect(problems({ "/a/**": { rewrite: `${env("DOCS_URL")}/**` } })).toEqual([
    'routeRules["/a/**"].rewrite reads env "DOCS_URL"; a rewrite target is an app path, written out',
  ])
  expect(problems({ "/b": { proxy: `https://a.example/${env("DOCS_URL")}` } })).toEqual([
    'routeRules["/b"].proxy target "https://a.example/{env:DOCS_URL}" must start with its one env value',
  ])
  expect(problems({ "/c/:id": { proxy: `${env("DOCS_URL")}/:slug` } })).toEqual([
    'routeRules["/c/:id"].proxy uses :slug, which the key does not define',
  ])
})

test("a redirects file to with a control character fails naming its line; non-ASCII is percent-encoded", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-redirects-"))
  try {
    await writeFile(join(dir, "c.csv"), "from,to\n/a,/b\u0001c\n")
    await expect(loadRedirects({ rootDir: dir, redirects: "c.csv", app: { caseSensitive: true } })).rejects.toThrow(
      'c.csv line 2: HAMUR_E0045 to "/b\\u0001c" holds a control character, which a Location header cannot carry',
    )
    await writeFile(join(dir, "u.json"), JSON.stringify([{ from: "/a", to: "/café?q=ü" }]))
    expect(await loadRedirects({ rootDir: dir, redirects: "u.json", app: { caseSensitive: true } })).toEqual([
      { from: "/a", to: "/caf%C3%A9?q=%C3%BC", status: 307 },
    ])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("rule and file redirects that an access rule may cover stay out of _redirects, named in one warning", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ PW: { default: "" } });\n`,
      "redirects.json": JSON.stringify([
        { from: "/admin/secret", to: "https://internal.example/x" },
        { from: "/public", to: "/p" },
      ]),
    },
    `import { env } from "hamur";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify", redirects: "redirects.json", routeRules: { "/admin/**": { basicAuth: { username: "a", password: env("PW") } }, "/admin/old": { redirect: "/admin/new" }, "/old": { redirect: "/new" } } }));`,
  )
  try {
    const { redirects, listed, held } = ruleFiles(await createContext({ rootDir: app.root }))
    expect(redirects).toBe("/old /new 307\n")
    expect(listed).toEqual(["/public /p 307"])
    expect(held).toEqual(['route rule "/admin/old"', 'redirects.json "/admin/secret"'])
  } finally {
    await app.cleanup()
  }
})

test("a redirect line is left out of _redirects when a more specific key that the file cannot hold may match under it", async () => {
  const routeRules = JSON.stringify({
    "/docs/**": { redirect: "/wide" },
    "/docs/:page(a|b)/:fw": { redirect: "/narrow" },
    "/news/**": { redirect: "/n" },
    "POST /news/post": { redirect: "/p" },
    "/blog/**": { redirect: "/b" },
    "/blog/x": [{ when: { has: [{ type: "header", key: "x-a" }] }, redirect: "/bx" }],
    "/other/**": { redirect: "/o" },
  })
  const entries = [
    { from: "/docs/a/exact", to: "/e" },
    { from: "/keep", to: "/k" },
  ]
  const read = async (preset: string) => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";`, "redirects.json": JSON.stringify(entries) },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", redirects: "redirects.json", routeRules: ${routeRules} }));`,
    )
    try {
      return ruleFiles(await createContext({ rootDir: app.root }))
    } finally {
      await app.cleanup()
    }
  }
  for (const preset of ["cloudflare", "cloudflare-pages", "netlify"]) {
    const { redirects, listed } = await read(preset)
    expect(redirects).toBe("/other /o 307\n/other/* /o 307\n")
    expect(listed).toEqual(["/keep /k 307"])
  }
  const { redirects, listed } = await read("static")
  expect(redirects).toContain("/docs/* /wide 307")
  expect(redirects).toContain("/news/* /n 307")
  expect(redirects).toContain("/blog/* /b 307")
  expect(listed).toEqual(["/docs/a/exact /e 307", "/keep /k 307"])
})

test("isr merges into the cache settings like swr and gives the lifetime over a broader swr, cache or profile", () => {
  const cacheOf = (rules: RouteRuleTable, path: string) => ruleCache(createRouteRules(rules, true).match(path).rule)
  expect(cacheOf({ "/news": { isr: 2 } }, "/news")).toEqual({ swr: true, maxAge: 2 })
  expect(cacheOf({ "/news": { isr: true } }, "/news")).toEqual({ swr: true, maxAge: 31536000 })
  expect(cacheOf({ "/**": { swr: 60 }, "/news": { isr: 600 } }, "/news")).toEqual({ swr: true, maxAge: 600 })
  expect(cacheOf({ "/**": { swr: 60 }, "/news": { isr: 600 } }, "/other")).toEqual({ swr: true, maxAge: 60 })
  expect(cacheOf({ "/**": { swr: "hours" }, "/news": { isr: 5 } }, "/news")).toEqual({ swr: true, maxAge: 5 })
  expect(
    cacheOf(
      { "/**": { cache: { maxAge: 9, swr: false, tags: ["posts"], staleMaxAge: 30 } }, "/news": { isr: 5 } },
      "/news",
    ),
  ).toEqual({ maxAge: 5, swr: true, tags: ["posts"], staleMaxAge: 30 })
  expect(cacheOf({ "/**": { cache: false }, "/news": { isr: 5 } }, "/news")).toEqual({ swr: true, maxAge: 5 })
  expect(cacheOf({ "/**": { isr: 60 }, "/admin/**": { isr: false } }, "/admin/users")).toBeUndefined()
  expect(cacheOf({ "/**": { isr: 60 }, "/admin/**": { isr: false } }, "/news")).toEqual({ swr: true, maxAge: 60 })
  expect(cacheOf({ "/**": { swr: 60 }, "/admin/**": { isr: false } }, "/admin")).toEqual({ swr: true, maxAge: 60 })
  expect(cacheOf({ "/x": { swr: 10, cache: { staleMaxAge: 5 } } }, "/x")).toEqual({
    swr: true,
    maxAge: 10,
    staleMaxAge: 5,
  })
  expect(cachesAnswers({ isr: 1 })).toBe(true)
  expect(cachesAnswers({ isr: false })).toBe(false)
  expect(cachesAnswers({ isr: 0 })).toBe(false)
})

test("isr values and an isr beside swr or a cache lifetime on one pattern are load errors; isr is refused under when", () => {
  expect(
    validateConfig({
      routeRules: {
        "/x": { isr: 60 },
        "/y": { isr: true },
        "/z": { isr: false, swr: 5 },
        "/w": { isr: 5, cache: { tags: ["a"] } },
      },
    } as never),
  ).toEqual([])
  expect(validateConfig({ routeRules: { "/x": { isr: "1h" } } } as never)).toEqual([
    'routeRules["/x"].isr must be a positive number of seconds, true or false (got "1h")',
  ])
  expect(validateConfig({ routeRules: { "/x": { isr: 0 } } } as never)).toEqual([
    'routeRules["/x"].isr must be a positive number of seconds, true or false (got 0)',
  ])
  expect(validateConfig({ routeRules: { "/x": { isr: 60, swr: 10 } } } as never)).toEqual([
    'routeRules["/x"] sets isr and swr; isr already caches these paths',
  ])
  expect(validateConfig({ routeRules: { "/x": { isr: 60, cache: { maxAge: 10 } } } } as never)).toEqual([
    'routeRules["/x"] sets isr and cache.maxAge; isr already caches these paths',
  ])
  expect(validateConfig({ routeRules: { "/x": { isr: 60, cache: { profile: "hours" } } } } as never)).toEqual([
    'routeRules["/x"] sets isr and cache.profile; isr already caches these paths',
  ])
  expect(validateConfig({ routeRules: { "/x": { isr: 60, cache: "hours" } } } as never)).toEqual([
    'routeRules["/x"] sets isr and cache; isr already caches these paths',
  ])
  expect(
    validateConfig({ routeRules: { "/x": [{ when: { has: [{ type: "query", key: "a" }] }, isr: 5 }] } } as never),
  ).toEqual([
    'routeRules["/x"][0] sets isr under when; a conditional entry takes redirect, rewrite, proxy, headers, noindex, swr, cache and ssr',
  ])
})

test("a narrower swr, cache or cache: false drops a broader isr, in a plain key and in a when entry", () => {
  const ruleOf = (rules: RouteRuleTable, path: string, query = "") =>
    createRouteRules(rules, true).match(path, { query: new URLSearchParams(query) }).rule
  const rules: RouteRuleTable = {
    "/**": { isr: 60 },
    "/account/**": { cache: false },
    "/api/**": { swr: 5 },
    "/tagged": { cache: { tags: ["t"] } },
    "/preview": [{ when: { has: [{ type: "query", key: "draft" }] }, cache: false }],
  }
  expect(ruleCache(ruleOf(rules, "/account/settings"))).toBeUndefined()
  expect(ruleOf(rules, "/account/settings").isr).toBeUndefined()
  expect(ruleCache(ruleOf(rules, "/api/items"))).toEqual({ swr: true, maxAge: 5 })
  expect(ruleCache(ruleOf(rules, "/tagged"))).toEqual({ tags: ["t"] })
  expect(ruleCache(ruleOf(rules, "/preview", "draft=1"))).toBeUndefined()
  expect(ruleCache(ruleOf(rules, "/preview"))).toEqual({ swr: true, maxAge: 60 })
  expect(ruleCache(ruleOf(rules, "/news"))).toEqual({ swr: true, maxAge: 60 })
  expect(createRouteRules(rules, true).variants("/account/x").map(ruleCache)).toEqual([undefined])
})

test("a routeRules key with a wrong method and a pattern the router cannot read throw a coded error", () => {
  expect(() => createRouteRules({ "get /a": {} }, true)).toThrow(
    /^HAMUR_E2470 routeRules key "get \/a": the method is upper case, one of GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS, then one space/,
  )
  expect(() => createRouteRules({ "blog/**": {} }, true)).toThrow(
    /^HAMUR_E2471 Route rule pattern "blog\/\*\*" must start with "\/"/,
  )
})

test("under app.caseSensitive false a pattern matches every path the router finds its text by, and exactly by default", () => {
  const texts = ["admin", "Admin", "ADMIN", "k", "K", "\u212a", "i", "\u0130", "i\u0307", "\u03c3", "\u03c2", "\u03a3"]
  const shapes: Array<[route: (text: string) => string, rule: (text: string) => string, tail: string]> = [
    [(text) => `/${text}`, (text) => `/${text}`, ""],
    [(text) => `/x/${text}`, (text) => `/x/${text}`, ""],
    [(text) => `/${text}/:id`, (text) => `/${text}/*`, "/One"],
    [(text) => `/${text}/**:rest`, (text) => `/${text}/**`, "/One/Two"],
  ]
  let found = 0
  for (const [route, rule, tail] of shapes)
    for (const own of texts)
      for (const asked of texts) {
        const router = createRouter<true>({ caseSensitive: false })
        router.insert(route(own), true)
        const path = `${rule(asked).replace(/\/\*+$/, "")}${tail}`
        const { raw, decoded } = pathSegments(path)
        const hit = (caseSensitive: boolean) =>
          matchRule(compilePattern(rule(own), caseSensitive), decoded, raw) !== undefined
        if (router.match(path)) {
          found++
          expect([own, path, hit(false)]).toEqual([own, path, true])
        }
        expect([own, path, hit(true)]).toEqual([own, path, own === asked])
      }
  expect(found).toBeGreaterThan(shapes.length * texts.length)
})

test("under app.caseSensitive false a constraint reads the text in any case, and params and ** keep the case of the path", () => {
  const rules = createRouteRules(
    { "/Team/:name([a-z]+)": { noindex: true }, "/old/**": { redirect: "/new/**" } },
    false,
  )
  expect(rules.match("/team/ANN").matches.map(({ params }) => ({ ...params }))).toEqual([{ name: "ANN" }])
  expect(rules.match("/team/a1").matches).toEqual([])
  expect(rules.match("/OLD/Read/Me").matches.map(({ rest }) => rest)).toEqual(["Read/Me"])
  const upper = createRouteRules({ "/:code([^a-z]+)": { noindex: true } }, false)
  expect([upper.match("/ABC").rule.noindex, upper.match("/12").rule.noindex]).toEqual([true, true])
})

test("keys that differ in case only both match under app.caseSensitive false, and a key that lifts a rule lifts it in any case", () => {
  const basicAuth = { username: "admin", password: "secret" }
  const both = { "/about": { headers: { a: "1" } }, "/About": { headers: { b: "2" } } }
  expect(createRouteRules(both, false).match("/ABOUT").rule).toEqual({ headers: { a: "1", b: "2" } })
  expect(createRouteRules(both, true).match("/ABOUT").rule).toEqual({})
  const access = accessRuleOf({ "/admin/**": { basicAuth }, "/admin/Open": { basicAuth: false } }, false)
  expect(["/Admin/a", "/admin/a/_payload.json", "/ADMIN/open", "/other"].map((path) => access(path)?.key)).toEqual([
    "basicAuth",
    "basicAuth",
    undefined,
    undefined,
  ])
  expect(matchAppRule({ "/Admin/**": { scripts: false } }, "/admin/x", false)).toEqual({ scripts: false })
  expect(matchAppRule({ "/Admin/**": { scripts: false } }, "/admin/x", true)).toEqual({})
})

test("matchRouteRules matches by the case of the path unless told otherwise", () => {
  const rules = { "/admin/**": { noindex: true } }
  expect(matchRouteRules(rules, { path: "/Admin/a" }).patterns).toEqual([])
  expect(matchRouteRules(rules, { path: "/Admin/a" }, { caseSensitive: false }).patterns).toEqual(["/admin/**"])
})

test("under app.caseSensitive false a key whose redirect or rewrite is its own path in another case fails at load", () => {
  const problems = (routeRules: Record<string, unknown>, app: Record<string, unknown> = { caseSensitive: false }) =>
    validateConfig({ app, routeRules } as never)
  const own = (key: string, name: string, to: string) =>
    `routeRules[${JSON.stringify(key)}].${name} goes to "${to}", the same path under app.caseSensitive: false; remove it, a page answers 301 for its lower-case path already`
  expect(problems({ "/About": { redirect: "/about" } })).toEqual([own("/About", "redirect", "/about")])
  expect(problems({ "/About": { redirect: { to: "/about?x=1", status: 301 } } })).toEqual([
    own("/About", "redirect", "/about?x=1"),
  ])
  expect(problems({ "/a/B": { rewrite: "/A/b" } })).toEqual([own("/a/B", "rewrite", "/A/b")])
  expect(problems({ "POST /About": { redirect: { to: "/about", status: 303 } } })).toEqual([])
  expect(problems({ "POST /About": { redirect: { to: "/about", status: 307 } } })).toEqual([
    own("POST /About", "redirect", "/about"),
  ])
  expect(problems({ "/About": { redirect: "/about" } }, { caseSensitive: true })).toEqual([])
  expect(problems({ "/About": { redirect: "/contact" } })).toEqual([])
  for (const [key, to] of [
    ["/Blog/**", "/blog/**"],
    ["/Blog/**", "/blog"],
    ["/Team/:name", "/team/:name"],
    ["/Item/:id(\\d+)", "/item/:id"],
    ["/Guide/:lang?", "/guide/:lang"],
    ["/:name([a-z]+)", "/About"],
  ] as const)
    for (const name of ["redirect", "rewrite"]) {
      expect(problems({ [key]: { [name]: to } })).toEqual([own(key, name, to)])
      expect(problems({ [key]: { [name]: to } }, { caseSensitive: true })).toEqual([])
    }
  for (const [key, to] of [
    ["/Blog/**", "/archive/blog/**"],
    ["/Blog/**", "/news/**"],
    ["/Blog/:slug", "/blog/post/:slug"],
    ["/:a/x/:b", "/:b/X/:a"],
    ["/Item/:id(\\d+)", "/item/latest"],
  ] as const)
    expect([key, problems({ [key]: { redirect: to } })]).toEqual([key, []])
  const missing = [{ type: "query", key: "x" }]
  expect(problems({ "/About": [{ when: { missing }, redirect: "/about?x=1" }] })).toEqual([])
  const based = { caseSensitive: false, baseURL: "/docs/" }
  expect(problems({ "/About": { redirect: "/docs/about" } }, based)).toEqual([own("/About", "redirect", "/docs/about")])
  expect(problems({ "/About": { redirect: "/about" } }, based)).toEqual([])
})

const shapeOf = (route: string, caseSensitive = true): PathShape => ({
  patterns: expandOptional(route).map((path) => parsePattern(path)),
  caseSensitive,
})

test("a rule that is never matched matches no path of the route, and one that is always matched every path", () => {
  let seed = 7
  const below = (limit: number) => (seed = (seed * 48271) % 2147483647) % limit
  const pick = <T>(list: readonly T[]): T => list[below(list.length)]!
  const TEXTS = ["a", "A", "b", "a b", "\u017f", "\u03c2"]
  const pattern = (inner: (at: number) => string, last: readonly string[]) => {
    const segments = Array.from({ length: below(4) }, (_, at) => inner(at))
    if (below(3) === 0) segments.push(pick(last))
    return `/${segments.join("/")}`
  }
  const route = () =>
    pattern((at) => pick([...TEXTS, `:p${at}`, `v:p${at}`, `:p${at}.html`]), [":last?", "**:last", "**:last?"])
  const rule = () => pattern((at) => pick([...TEXTS, "*", `:p${at}`, `:p${at}(a|b)`]), [":last?", "**", "**:last"])
  const SEGMENTS = [
    "a",
    "A",
    "b",
    "%61",
    "a%20b",
    "A%20B",
    "va",
    "a.html",
    "S",
    "%CF%83",
    "%CE%A3",
    "%C5%BF",
    "%2F",
    "",
  ]
  const path = () => `/${Array.from({ length: below(5) }, () => pick(SEGMENTS)).join("/")}${pick(["", "", "/"])}`

  const seen = { true: { never: 0, always: 0, maybe: 0 }, false: { never: 0, always: 0, maybe: 0 } }
  for (let round = 0; round < 6000; round++) {
    const own = below(4) === 0 ? `/${pick(["a", ":lang"])}/:mid?/${pick(["a", "b"])}` : route()
    const key = rule()
    const caseSensitive = below(2) > 0
    // A server route is matched exactly under either setting
    const exactRoute = caseSensitive || below(2) > 0
    const router = createRouter<true>({ caseSensitive: exactRoute })
    for (const one of expandOptional(own)) router.insert(one, true)
    const rules = createRouteRules({ [key]: { ssr: false } }, caseSensitive)
    const { constant, keys } = rules.within({ method: "GET", shapes: [shapeOf(own, exactRoute)] })
    const certainty = !constant ? "maybe" : keys.size ? "always" : "never"
    for (let tried = 0; tried < 40; tried++) {
      const asked = path()
      if (!router.match(asked)) continue
      seen[`${caseSensitive}`][certainty]++
      if (certainty === "maybe") continue
      const matches = rules.match(asked).matches.length === 1
      if (matches !== (certainty === "always"))
        throw new Error(
          `rule ${key} is ${certainty} for ${own} (caseSensitive ${caseSensitive}, exact route ${exactRoute}), not for ${asked}`,
        )
    }
  }
  for (const counts of Object.values(seen)) expect(Math.min(...Object.values(counts))).toBeGreaterThan(200)
})

test("within keeps the rules that may match a route, in the order match merges them", () => {
  const rules = createRouteRules(
    {
      "/**": { headers: { "x-all": "1" } },
      "/blog/**": { headers: { "x-blog": "1" }, bodyLimit: 1 },
      "/blog/special": { basicAuth: { username: "a", password: "b" } },
      "/shop/**": { rateLimit: { limit: 1, window: 1 } },
    },
    true,
  )
  const special = rules.within({ method: "GET", shapes: [shapeOf("/blog/:slug")] })
  expect(special.constant).toBeUndefined()
  expect([...special.keys].sort()).toEqual(["basicAuth", "bodyLimit", "headers"])
  for (const path of ["/blog/x", "/blog/special", "/blog/%73pecial/"])
    expect(special.match(path)).toEqual(rules.match(path))
  const settled = rules.within({ method: "GET", shapes: [shapeOf("/blog/:slug/edit")] })
  const asked = rules.match("/blog/x/edit")
  expect(settled.constant?.rule).toEqual(asked.rule)
  expect(settled.constant?.matches.map(({ pattern }) => pattern)).toEqual(asked.matches.map(({ pattern }) => pattern))
  expect([...rules.within({ method: "GET", shapes: [] }).keys]).toHaveLength(4)
  expect(
    rules.within({ method: "GET", shapes: [shapeOf("/:page"), shapeOf("/about")] }).constant?.matches,
  ).toHaveLength(1)
})

test("within keeps a rule written in another case unless caseSensitive", () => {
  const within = (caseSensitive: boolean, exactRoute: boolean, route: string) =>
    createRouteRules({ "/Admin/**": { noindex: true } }, caseSensitive).within({
      method: "GET",
      shapes: [shapeOf(route, exactRoute)],
    })
  expect(within(true, true, "/admin/:id").constant?.matches).toHaveLength(0)
  expect(within(true, true, "/Admin/:id").constant?.matches).toHaveLength(1)
  expect(within(false, true, "/admin/:id").constant?.matches).toHaveLength(1)
  for (const route of ["/admin/:id", "/Admin/:id"]) {
    const scoped = within(false, false, route)
    expect([...scoped.keys]).toEqual(["noindex"])
    expect(scoped.match("/ADMIN/a").rule).toEqual({ noindex: true })
  }
})

test("a condition, a target that takes text of the path and any OPTIONS request leave a rule to the request", () => {
  const settled = (table: RouteRuleTable, method: string, route: string) =>
    createRouteRules(table, true).within({ method, shapes: [shapeOf(route)] }).constant?.matches.length
  const has = [{ type: "header" as const, key: "x-a" }]
  expect(settled({ "/a": [{ when: { has }, swr: 1 }, { swr: 2 }] }, "GET", "/a")).toBeUndefined()
  expect(settled({ "/a": [{ when: { missing: has }, swr: 1 }] }, "GET", "/a")).toBeUndefined()
  expect(settled({ "/a": [{ swr: 2 }] }, "GET", "/a")).toBe(1)
  expect(settled({ "/a/:id": { redirect: "/b/:id" } }, "GET", "/a/:x")).toBeUndefined()
  expect(settled({ "/a": { redirect: "/b" } }, "GET", "/a")).toBe(1)
  expect(settled({ "GET /a": { cors: true } }, "HEAD", "/a")).toBe(1)
  expect(settled({ "GET /a": { cors: true } }, "POST", "/a")).toBe(0)
  expect(settled({ "POST /a": { cors: true } }, "PURGE", "/a")).toBe(0)
  expect(settled({ "POST /a": { cors: true } }, "OPTIONS", "/a")).toBeUndefined()
  expect(settled({ "/a": { cors: true } }, "OPTIONS", "/a")).toBeUndefined()
  expect(settled({ "POST /a": { cors: true } }, "OPTIONS", "/b")).toBe(0)
})

test("a redirect keeps the request query before a fragment unless the target sets its own query", () => {
  const redirect = (to: string) =>
    ruleRedirect(createRouteRules({ "/old/:id": { redirect: to } }, true).match("/old/42"), "?lang=fr")?.to
  expect(redirect("/products/:id#reviews")).toBe("/products/42?lang=fr#reviews")
  expect(redirect("/products/:id#reviews?sort")).toBe("/products/42?lang=fr#reviews?sort")
  expect(redirect("/products/:id?lang=en#reviews")).toBe("/products/42?lang=en#reviews")
})

test("an absent optional segment leaves a rooted target before a query or fragment", () => {
  const match = createRouteRules({ "/start/:lang?": { rewrite: "/:lang?source=start" } }, true).match("/start")
  expect(ruleRewrite(match)).toBe("/?source=start")
  expect(ruleTarget("/:lang#top", match, "rewrite")).toBe("/#top")
})

test("parentheses inside a constraint character class are literal", () => {
  const rules = createRouteRules({ "/books/:slug([^)]+)": { noindex: true } }, true)
  expect(rules.match("/books/one").rule.noindex).toBe(true)
  expect(rules.match("/books/one)").rule.noindex).toBeUndefined()
})

test("navigation merges indexing exceptions independently of robots headers", () => {
  const table = {
    "/docs/**": { noindex: true },
    "/docs/public": { noindex: false },
    "/private/**": { headers: { "X-Robots-Tag": "noindex" } },
    "/private/a": { noindex: false },
    "/private/b": { headers: { "X-Robots-Tag": "index" } },
  }
  const client = JSON.parse(JSON.stringify(appRules(table))) as ReturnType<typeof appRules>
  const server = createRouteRules(table, true)
  for (const path of ["/docs/public", "/docs/other", "/private/a", "/private/b"]) {
    expect(!!matchAppRule(client, path, true).noindex).toBe(ruleNoindex(server.match(path).rule))
  }
})
