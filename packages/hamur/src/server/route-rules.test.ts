import { diagnostic } from "../shared/diagnostic-link.ts"
import { expect, test } from "bun:test"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { matchRouteRules, type RouteRule, type RouteRuleQuery, type RouteRuleTable } from "../shared/route-rules.ts"
import { eventHandler } from "./handler.ts"
import { getRouteRules, setAppRouteRules } from "./route-rules.ts"
import { getRequestURL } from "./utils.ts"
import * as server from "./index.ts"

declare module "hamur" {
  interface HamurModuleRouteRules {
    tag: string
  }
}

interface Row {
  name: string
  rules: RouteRuleTable
  requests: RouteRuleQuery[]
}

const echo = rawRoutes([
  {
    name: "all",
    path: "/**:all?",
    handler: async () => ({
      default: eventHandler((event) => {
        const url = getRequestURL(event)
        return Response.json({ rule: getRouteRules(event), url: `${url.pathname}${url.search}` })
      }),
    }),
  },
])

const cookieHeader = (cookies: Record<string, string> = {}) =>
  Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ")

function headersOf(request: RouteRuleQuery): Headers {
  const headers = new Headers(request.headers)
  if (request.cookies) headers.set("cookie", cookieHeader(request.cookies))
  if (request.host) headers.set("host", request.host)
  return headers
}

const rows: Row[] = [
  {
    name: "nested patterns merge least specific first",
    rules: {
      "/blog/featured": { tag: "exact", headers: { "x-c": "exact" } },
      "/blog/*": { tag: "one", headers: { "x-b": "one" } },
      "/**": { tag: "all", headers: { "x-a": "all", "x-b": "all" } },
      "/blog/**": { tag: "deep", headers: { "x-c": "deep" } },
    },
    requests: [
      { path: "/blog/featured" },
      { path: "/blog/other" },
      { path: "/blog/a/b" },
      { path: "/blog" },
      { path: "/" },
      { path: "/blog/other?x=1" },
    ],
  },
  {
    name: "method keys apply to their method over the method-agnostic rule",
    rules: {
      "GET /feed": { tag: "get" },
      "/feed": { tag: "any", noindex: true },
      "POST /feed": { tag: "post" },
      "PUT /only-put": { tag: "put" },
    },
    requests: [
      { path: "/feed" },
      { method: "GET", path: "/feed" },
      { method: "POST", path: "/feed" },
      { method: "PATCH", path: "/feed" },
      { method: "PUT", path: "/only-put" },
      { method: "GET", path: "/only-put" },
    ],
  },
  {
    name: "conditions read headers, cookies, the query and the host; the first entry that applies wins",
    rules: {
      "/h": [{ when: { has: [{ type: "header", key: "x-beta" }] }, tag: "beta" }],
      "/c": [{ when: { has: [{ type: "cookie", key: "plan", value: "pro|team" }] }, tag: "paid" }, { tag: "free" }],
      "/q": [{ when: { has: [{ type: "query", key: "v", value: "\\d+" }] }, tag: "numeric" }],
      "/host": [{ when: { has: [{ type: "host", value: "(?<tenant>[a-z]+)\\.example\\.com" }] }, tag: "tenant" }],
      "/m": [{ when: { missing: [{ type: "cookie", key: "session" }] }, tag: "anonymous" }],
    },
    requests: [
      { path: "/h", headers: { "x-beta": "1" } },
      { path: "/h" },
      { path: "/c", cookies: { plan: "team" } },
      { path: "/c", cookies: { plan: "none" } },
      { path: "/c" },
      { path: "/q?v=12" },
      { path: "/q?v=a" },
      { path: "/host", host: "acme.example.com" },
      { path: "/host", host: "acme.example.org" },
      { path: "/m" },
      { path: "/m", cookies: { session: "1" } },
    ],
  },
  {
    name: "named params and constraints fill redirect targets",
    rules: {
      "/u/:id(\\d+)": { redirect: "/n/:id" },
      "/u/:name": { redirect: { to: "/p/:name", status: 301 } },
      "/docs/:lang?": { redirect: "/d/:lang" },
      "/fixed/:slug": { redirect: "/posts" },
      "/go/**": { redirect: "/dest/**" },
    },
    requests: [
      { path: "/u/12" },
      { path: "/u/ab" },
      { path: "/u/12?x=1" },
      { path: "/docs" },
      { path: "/docs/en" },
      { path: "/docs/en?x=1" },
      { path: "/fixed/a?x=1" },
      { path: "/go/a/b?x=1" },
      { path: "/u/a/b" },
    ],
  },
  {
    name: "rewrite targets fill ** and params and keep the query",
    rules: {
      "/old/**": { rewrite: "/new/**" },
      "/files/**:path": { rewrite: "/f/:path" },
      "/with-query": { rewrite: "/target?tab=1" },
      "/t/**": [
        {
          when: { has: [{ type: "host", value: "(?<tenant>[a-z]+)\\.example\\.com" }] },
          rewrite: "/tenants/:tenant/**",
        },
      ],
    },
    requests: [
      { path: "/old/a/b" },
      { path: "/old/a?x=1" },
      { path: "/files/a/b" },
      { path: "/with-query?x=1&tab=0" },
      { path: "/t/a/b", host: "acme.example.com" },
      { path: "/t/a", host: "example.org" },
    ],
  },
  {
    name: "a has capture is a param of its entry's redirect",
    rules: {
      "/go": [{ when: { has: [{ type: "header", key: "x-to", value: "(?<to>[a-z]+)" }] }, redirect: "/to/:to" }],
    },
    requests: [{ path: "/go", headers: { "x-to": "docs" } }, { path: "/go" }],
  },
]

for (const row of rows) {
  test(`matchRouteRules, getRouteRules and the handler agree: ${row.name}`, async () => {
    const handler = createAppHandler({
      routes: [],
      serverRoutes: echo,
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      routeRules: row.rules,
    })
    for (const request of row.requests) {
      const label = `${request.method ?? "GET"} ${request.path}`
      const matched = matchRouteRules(row.rules, request)
      const headers = headersOf(request)
      const answer = await handler.fetch(
        new Request(`http://${request.host ?? "localhost"}${request.path}`, {
          method: request.method ?? "GET",
          headers,
          redirect: "manual",
        }),
      )
      if (matched.redirect) {
        expect([label, answer.status, answer.headers.get("location")]).toEqual([
          label,
          matched.redirect.status,
          matched.redirect.to,
        ])
        expect(matched.rewrite).toBeUndefined()
      } else {
        expect([label, answer.status]).toEqual([label, 200])
        const seen = (await answer.json()) as { rule: RouteRule; url: string }
        if (matched.rewrite !== undefined) expect([label, seen.url]).toEqual([label, matched.rewrite])
        else expect([label, seen.rule, seen.url]).toEqual([label, matched.rule, request.path])
      }
      expect([
        label,
        getRouteRules({ ...(request.method ? { method: request.method } : {}), path: request.path, headers }),
      ]).toEqual([label, matched.rule])
    }
  })
}

test("patterns lists the keys that applied, least specific first, and params the key params and captures of the rule that set a target", () => {
  const table: RouteRuleTable = {
    "/blog/**": { tag: "deep" },
    "/blog/:slug": { redirect: "/posts/:slug" },
    "GET /blog/x": { tag: "x" },
    "POST /blog/x": { tag: "post" },
  }
  const matched = matchRouteRules(table, { path: "/blog/x" })
  expect(matched.patterns).toEqual(["/blog/**", "/blog/:slug", "GET /blog/x"])
  expect(matched.params).toEqual({ slug: "x" })
  expect(matched.redirect).toEqual({ to: "/posts/x", status: 307 })
  expect(matched.rule).toEqual({ tag: "x", redirect: "/posts/:slug" })
  expect(matchRouteRules(table, { method: "post", path: "/blog/x" }).patterns).toEqual([
    "/blog/**",
    "/blog/:slug",
    "POST /blog/x",
  ])
  expect(matchRouteRules({ "/admin/**": {} }, { path: "/admin" }).patterns).toEqual(["/admin/**"])
  expect(matchRouteRules({ "/admin/**": {} }, { path: "/administrator" }).patterns).toEqual([])
  expect(matchRouteRules({}, { path: "/" })).toEqual({ rule: {}, patterns: [], params: {} })
})

test("a rewrite is one hop with the request's query over the target's, and a redirect wins over it", () => {
  const table: RouteRuleTable = {
    "/a": { rewrite: "/b?x=1" },
    "/b": { rewrite: "/c" },
    "/both": { redirect: "/r", rewrite: "/w" },
  }
  expect(matchRouteRules(table, { path: "/a?y=2&x=0" }).rewrite).toBe("/b?y=2&x=1")
  expect(matchRouteRules(table, { path: "/a#top" }).rewrite).toBe("/b?x=1")
  expect(matchRouteRules(table, { path: "/both" })).toMatchObject({ redirect: { to: "/r", status: 307 } })
  expect(matchRouteRules(table, { path: "/both" }).rewrite).toBeUndefined()
})

test("matchRouteRules takes cookies as given and the host from the host header, a method in any case, GET by default", () => {
  const table: RouteRuleTable = {
    "/c": [{ when: { has: [{ type: "cookie", key: "a", value: "1" }] }, tag: "yes" }],
    "/h": [{ when: { has: [{ type: "host", value: "acme\\.test" }] }, tag: "yes" }],
    "POST /p": { tag: "post" },
    "/p": { tag: "any" },
  }
  expect(matchRouteRules(table, { path: "/c", cookies: { a: "1" } }).rule).toEqual({ tag: "yes" })
  expect(matchRouteRules(table, { path: "/c", headers: { cookie: "a=1" } }).rule).toEqual({})
  expect(matchRouteRules(table, { path: "/h", headers: { host: "acme.test:3000" } }).rule).toEqual({ tag: "yes" })
  expect(matchRouteRules(table, { path: "/h", host: "acme.test" }).rule).toEqual({ tag: "yes" })
  expect(matchRouteRules(table, { path: "/p" }).rule).toEqual({ tag: "any" })
  expect(matchRouteRules(table, { method: "post", path: "/p" }).rule).toEqual({ tag: "post" })
})

test("getRouteRules({ path }) reads the cookie header, freezes the rule and, without a running app handler, throws pointing at matchRouteRules", () => {
  setAppRouteRules(undefined)
  expect(() => getRouteRules({ path: "/x" })).toThrow(
    diagnostic(
      "HAMUR_E2432",
      "getRouteRules({ path }) needs a running app handler; in a test, call matchRouteRules(routeRules, { path })",
    ),
  )
  createAppHandler({
    routes: [],
    serverRoutes: echo,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    routeRules: { "/x": [{ when: { has: [{ type: "cookie", key: "k", value: "v" }] }, headers: { a: "1" } }] },
  })
  const rule = getRouteRules({ path: "/x", headers: { cookie: "k=v" } })
  expect(rule).toEqual({ headers: { a: "1" } })
  expect(Object.isFrozen(rule)).toBe(true)
  expect(Object.isFrozen(rule.headers)).toBe(true)
  expect(getRouteRules({ method: "GET", path: "/x" })).toEqual({})
  setAppRouteRules(undefined)
})

test("hamur/server exports matchRouteRules and no matchesMiddleware", () => {
  expect(server.matchRouteRules).toBe(matchRouteRules)
  expect("matchesMiddleware" in server).toBe(false)
})
