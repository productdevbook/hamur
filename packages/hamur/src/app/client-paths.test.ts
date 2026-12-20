import { expect, test } from "bun:test"
import {
  clientPathReason,
  createPageProbe,
  emptyClientPaths,
  hasPayloadFile,
  hasRedirectRule,
  listedPath,
  nativeReason,
  ruleRewrite,
  startRewrite,
  type ClientPaths,
} from "./client-paths.ts"
import { createRouteTable, type LazyRoute } from "./routes.ts"

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const pages = [
  page("index", "/"),
  page("about", "/about"),
  page("post", "/blog/:slug"),
  page("login", "/login"),
  page("sitemap", "/sitemap.xml"),
  page("catch", "/**:slug"),
]
const list: ClientPaths = {
  server: ["/api/users/:id", "/auth/login", "/feed.xml", "/login", "/proxy/**:rest"],
  public: ["/robots.txt", "/docs/guide.pdf", "/my file.txt", "/images/**"],
  proxy: ["/legacy/**"],
  redirect: ["/old/**"],
}
const check = (routes = pages, paths = list, baseURL = "/") => {
  const probe = createPageProbe(createRouteTable(routes, baseURL), paths, baseURL)
  return (path: string) => clientPathReason(path, paths, probe)
}

test("a server route stays native although a root catch-all page matches", () => {
  const reason = check()
  expect(reason("/api/users/7")).toBe("server-route")
  expect(reason("/auth/login")).toBe("server-route")
  expect(reason("/proxy/a/b")).toBe("server-route")
})

test("a page and a server route of the same shape: the page wins, as it does for an HTML request on the server", () => {
  expect(check()("/login")).toBeUndefined()
  expect(check([...pages, page("user", "/api/users/:name")])("/api/users/7")).toBeUndefined()
})

test("an explicit page of another shape than the server route loses to it, as on the server", () => {
  expect(check([page("one", "/proxy/x/y")])("/proxy/x/y")).toBe("server-route")
})

test("at a layout's address that its optional child answers, the layout's path counts", () => {
  const layout = (name: string, path: string, child: string): LazyRoute => ({
    ...page(name, path),
    children: [page(`${name}-child`, child)],
  })
  const routes = [layout("shop", "/shop", "/shop/:view?"), layout("docs", "/v1.2", "/v1.2/**:path?")]
  const paths: ClientPaths = { ...emptyClientPaths(), server: ["/shop", "/shop/a"], fallbackProxy: true }
  const reason = check(routes, paths)
  expect(reason("/shop")).toBeUndefined()
  expect(reason("/shop/a")).toBe("server-route")
  expect(reason("/shop/b")).toBeUndefined()
  expect(reason("/v1.2")).toBeUndefined()
  expect(reason("/v1.2/a")).toBe("fallback-proxy")
})

test("at an alias of an optional child the layout's path does not count", () => {
  const routes: LazyRoute[] = [
    {
      ...page("docs", "/docs/:lang"),
      children: [{ ...page("docs-path", "/docs/:lang/**:path?"), aliases: ["/:lang/**:path?"] }],
    },
    {
      ...page("shop", "/shop/:id"),
      children: [{ ...page("shop-view", "/shop/:id/**:view?"), aliases: ["/shop/:id-foo/**:view?"] }],
    },
  ]
  const proxied = check(routes, { ...emptyClientPaths(), fallbackProxy: true })
  expect(proxied("/docs/fr")).toBeUndefined()
  expect(proxied("/fr")).toBe("fallback-proxy")
  const served = check(routes, { ...emptyClientPaths(), server: ["/shop/:id"] })
  expect(served("/shop/x")).toBeUndefined()
  expect(served("/shop/x-foo")).toBe("server-route")
})

test("a static alias of a catch-all page is a concrete page", () => {
  const child = { ...page("docs-path", "/docs/**:path?"), aliases: ["/help"] }
  const reason = check([{ ...page("docs", "/docs"), children: [child] }], {
    ...emptyClientPaths(),
    fallbackProxy: true,
  })
  expect(reason("/help")).toBeUndefined()
  expect(reason("/docs/a")).toBe("fallback-proxy")
})

test("a public file is native, spaces and escapes included; a /** entry covers everything below the directory", () => {
  const reason = check()
  expect(reason("/robots.txt")).toBe("public")
  expect(reason("/docs/guide.pdf")).toBe("public")
  expect(reason("/my%20file.txt")).toBe("public")
  expect(reason("/images/logo/a.webp")).toBe("public")
  expect(reason("/images")).toBeUndefined()
})

test("a proxy rule pattern is native, with the route-rule wildcards", () => {
  const reason = check()
  expect(reason("/legacy/a/b")).toBe("proxy")
  expect(reason("/legacy")).toBe("proxy")
  expect(reason("/redirected")).toBeUndefined()
})

test("a redirect rule pattern alone does not make a path native", () => {
  expect(check()("/old/x")).toBeUndefined()
})

test("hasRedirectRule matches the redirect patterns with the route-rule wildcards", () => {
  expect(hasRedirectRule("/old/x", list)).toBe(true)
  expect(hasRedirectRule("/old", list)).toBe(true)
  expect(hasRedirectRule("/older", list)).toBe(false)
  expect(hasRedirectRule("/legacy/a", list)).toBe(false)
  expect(hasRedirectRule("/old/x", emptyClientPaths())).toBe(false)
})

test("hasRedirectRule segments the path as the page router does, so an empty segment matches only a last **", () => {
  const paths: ClientPaths = { ...emptyClientPaths(), redirect: ["/admin/help", "/files/*"] }
  expect(hasRedirectRule("/admin/help", paths)).toBe(true)
  expect(hasRedirectRule("/admin/help/", paths)).toBe(true)
  for (const path of ["/admin//help", "//admin/help", "/admin/help//", "/admin/%2Fhelp", "/files//"])
    expect([path, hasRedirectRule(path, paths)]).toEqual([path, false])
  expect(hasRedirectRule("/old//x", list)).toBe(true)
})

test("a conditional redirect is tested against the host and the query of the URL, as the server tests the request", () => {
  const paths: ClientPaths = {
    ...emptyClientPaths(),
    redirect: ["/craft/**", "/beta", "/sale"],
    redirectWhen: {
      "/craft/**": [{ redirect: true, missing: [{ type: "host", value: ".*craft.*" }] }],
      "/beta": [{ redirect: true, has: [{ type: "query", key: "v", value: "[0-9]+" }] }],
      "/sale": [{ has: [{ type: "query", key: "stay" }] }, { redirect: true }],
    },
  }
  const at = (href: string) => new URL(href)
  expect(hasRedirectRule("/craft/post/x", paths, at("https://craft.example.com/craft/post/x"))).toBe(false)
  expect(hasRedirectRule("/craft/post/x", paths, at("https://example.com/craft/post/x"))).toBe(true)
  expect(hasRedirectRule("/beta", paths, at("https://example.com/beta?v=12"))).toBe(true)
  expect(hasRedirectRule("/beta", paths, at("https://example.com/beta?v=x&v=3"))).toBe(true)
  expect(hasRedirectRule("/beta", paths, at("https://example.com/beta?v=x"))).toBe(false)
  expect(hasRedirectRule("/beta", paths, at("https://example.com/beta"))).toBe(false)
  expect(hasRedirectRule("/sale", paths, at("https://example.com/sale?stay"))).toBe(false)
  expect(hasRedirectRule("/sale", paths, at("https://example.com/sale"))).toBe(true)
})

test("a header or cookie condition, or no URL, may hold: the server decides", () => {
  const paths: ClientPaths = {
    ...emptyClientPaths(),
    redirect: ["/a", "/b", "/c"],
    redirectWhen: {
      "/a": [{ redirect: true, has: [{ type: "server" }] }],
      "/b": [{ has: [{ type: "server" }] }, { redirect: true }],
      "/c": [{ redirect: true, has: [{ type: "host", value: "a\\.example" }, { type: "server" }] }],
    },
  }
  const url = new URL("https://b.example/a")
  expect(hasRedirectRule("/a", paths, url)).toBe(true)
  expect(hasRedirectRule("/b", paths, url)).toBe(true)
  expect(hasRedirectRule("/c", paths, url)).toBe(false)
  expect(hasRedirectRule("/c", paths, new URL("https://a.example/c"))).toBe(true)
  expect(hasRedirectRule("/c", paths)).toBe(true)
})

test("no matching page is native", () => {
  expect(check([page("index", "/")])("/nothing")).toBe("no-page")
  expect(check([page("index", "/")])("/data.json")).toBe("no-page")
})

test("under the fallbackProxy flag a path no concrete page matches is native, a catch-all match included", () => {
  const flagged: ClientPaths = { ...list, fallbackProxy: true }
  const reason = check(pages, flagged)
  expect(reason("/no/such/page")).toBe("fallback-proxy")
  expect(check([page("index", "/")], flagged)("/nothing")).toBe("fallback-proxy")
  expect(check([page("docs", "/docs/**:rest?")], flagged)("/docs/a/b")).toBe("fallback-proxy")
  expect(reason("/about")).toBeUndefined()
  expect(reason("/blog/hello")).toBeUndefined()
  expect(reason("/api/users/7")).toBe("server-route")
  expect(reason("/legacy/a")).toBe("proxy")
  expect(reason("/robots.txt")).toBe("public")
  expect(check()("/no/such/page")).toBeUndefined()
})

test("an extension is native unless the page's last segment is text ending in it", () => {
  const reason = check()
  expect(reason("/report.csv")).toBe("extension")
  expect(reason("/a/b/archive.tar.gz")).toBe("extension")
  expect(reason("/blog/v1.2")).toBe("extension")
  expect(reason("/sitemap.xml")).toBeUndefined()
  expect(
    check([page("rss", "/feed-:lang.xml"), page("catch", "/**:slug")], emptyClientPaths())("/feed-en.xml"),
  ).toBeUndefined()
  expect(reason("/v1.2/notes")).toBeUndefined()
  expect(reason("/.well-known")).toBeUndefined()
})

test("plain pages are not native", () => {
  const reason = check()
  expect(reason("/about")).toBeUndefined()
  expect(reason("/blog/hello")).toBeUndefined()
  expect(reason("/no/such/page")).toBeUndefined()
})

test("a malformed escape matches no page", () => {
  expect(check()("/api/users/%E0%A4%A")).toBe("no-page")
})

test("nativeReason works on pathnames below baseURL and ignores others", () => {
  const table = createRouteTable(pages, "/app/")
  const probe = createPageProbe(table, list, "/app/")
  expect(nativeReason("/app/api/users/7", "/app/", list, probe)).toBe("server-route")
  expect(nativeReason("/app/robots.txt", "/app/", list, probe)).toBe("public")
  expect(nativeReason("/app/about", "/app/", list, probe)).toBeUndefined()
  expect(nativeReason("/elsewhere/robots.txt", "/app/", list, probe)).toBeUndefined()
})

test("lists copied into the same object are read again (the dev client-paths module)", () => {
  const paths: ClientPaths = { server: [], public: [], proxy: [], redirect: [] }
  const reason = check([page("index", "/")], paths)
  expect(reason("/added.png")).toBe("no-page")
  Object.assign(paths, { public: ["/added.png"] })
  expect(reason("/added.png")).toBe("public")
  Object.assign(paths, { public: [] })
  expect(reason("/added.png")).toBe("no-page")
})

test("a rewrite rule's source is a page of the navigator, its target filled in as the server fills it; a null target is native", () => {
  const paths: ClientPaths = {
    ...emptyClientPaths(),
    rewrite: [
      ["/old/**", "/new/**"],
      ["/old/fixed", "/about?tab=1"],
      ["/beta", null],
    ],
  }
  expect(ruleRewrite("/old/a/b", "?x=1", paths)).toBe("/new/a/b?x=1")
  expect(ruleRewrite("/old/fixed", "?tab=2&x=1", paths)).toBe("/about?x=1&tab=1")
  expect(ruleRewrite("/beta", "", paths)).toBeNull()
  expect(ruleRewrite("/elsewhere", "", paths)).toBeUndefined()
  const reason = check([page("about", "/about")], paths)
  expect(reason("/old/a")).toBeUndefined()
  expect(reason("/beta")).toBe("rewrite")
  expect(reason("/old//evil.com")).toBe("rewrite")
})

test("a document starts on payload.rewrite, else on the list's rewrite of its location (a host's 200 line serves the target's file without one)", () => {
  const paths: ClientPaths = {
    ...emptyClientPaths(),
    rewrite: [
      ["/old/**", "/new/**"],
      ["/beta", null],
    ],
  }
  expect(startRewrite("/new/z", new URL("http://localhost/old/a"), "/", paths)).toBe("/new/z")
  expect(startRewrite(undefined, new URL("http://localhost/old/a?x=1"), "/", paths)).toBe("/new/a?x=1")
  expect(startRewrite(undefined, new URL("http://localhost/docs/old/a"), "/docs/", paths)).toBe("/new/a")
  expect(startRewrite(undefined, new URL("http://localhost/beta"), "/", paths)).toBeUndefined()
  expect(startRewrite(undefined, new URL("http://localhost/new/a"), "/", paths)).toBeUndefined()
  expect(startRewrite(undefined, new URL("http://localhost/old//evil.com"), "/", paths)).toBeUndefined()
  expect(startRewrite(undefined, new URL("http://localhost/elsewhere/old/a"), "/docs/", paths)).toBeUndefined()
  expect(startRewrite(undefined, new URL("http://localhost/old/a"), "/", undefined)).toBeUndefined()
})

test("hasPayloadFile follows the most specific pattern", () => {
  const paths = { ...emptyClientPaths(), prerender: ["/docs/**", "!/docs/live/**", "/docs/live/a"] }
  const read = (path: string) => hasPayloadFile(path, paths)
  expect(["/docs", "/docs/x/y", "/docs/live/a"].map(read)).toEqual([true, true, true])
  expect(["/", "/docs/live", "/docs/live/b", "/docsx"].map(read)).toEqual([false, false, false, false])
  expect(hasPayloadFile("/docs", emptyClientPaths())).toBe(false)
})

test("hasPayloadFile also reads a path the payload list holds, in its decoded form without a trailing slash", () => {
  const listed = new Set(["/", "/docs/çalı", "/a b"])
  expect(
    ["/", "/docs/%C3%A7al%C4%B1", "/docs/çalı/", "/a%20b"].map((path) =>
      hasPayloadFile(path, emptyClientPaths(), listed),
    ),
  ).toEqual([true, true, true, true])
  expect(hasPayloadFile("/docs", emptyClientPaths(), listed)).toBe(false)
  expect(hasPayloadFile("/live", { ...emptyClientPaths(), prerender: ["/live"] }, new Set())).toBe(true)
  expect(listedPath("/x%2Fy/%2E%2E/b/")).toBe("/x%2Fy/%2E%2E/b")
})

test("hasPayloadFile reads the file of a key with a query only when the list holds path?query; listedPath keeps ? and # encoded", () => {
  const listed = new Set(["/docs/dialog", "/docs/dialog?framework=vue", "/a%3Fb?lang=en"])
  const covered = { ...emptyClientPaths(), prerender: ["/docs/**"] }
  expect(hasPayloadFile("/docs/dialog", emptyClientPaths(), listed, "framework=vue")).toBe(true)
  expect(hasPayloadFile("/docs/dialog/", emptyClientPaths(), listed, "framework=vue")).toBe(true)
  expect(hasPayloadFile("/docs/dialog", emptyClientPaths(), listed, "framework=cobol")).toBe(false)
  expect(hasPayloadFile("/docs/dialog", covered, new Set(), "framework=vue")).toBe(false)
  expect(hasPayloadFile("/docs/dialog", covered, undefined, "framework=vue")).toBe(false)
  expect(hasPayloadFile("/docs/dialog", emptyClientPaths(), listed, "")).toBe(true)
  expect(listedPath("/a%3Fb")).toBe("/a%3Fb")
  expect(listedPath("/a%23b")).toBe("/a%23b")
  expect(hasPayloadFile("/a%3Fb", emptyClientPaths(), listed, "lang=en")).toBe(true)
})
