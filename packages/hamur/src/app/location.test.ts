import { expect, test } from "bun:test"
import { setReroute } from "../shared/reroute.ts"
import { setLinkProtocols } from "../shared/url.ts"
import {
  createHref,
  createPathHref,
  isQueryLocation,
  locationHref,
  pathTarget,
  withBase,
  withoutBase,
  type RouteLocation,
} from "./location.ts"
import { resolveSearch, toResolvedRoute } from "./routes.ts"
import { setSearchCodec } from "./search-codec.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const routes = [
  { name: "index", path: "/", children: [] },
  { name: "blog", path: "/blog", children: [{ name: "blog-slug", path: "/blog/:slug", children: [] }] },
  { name: "docs-path", path: "/docs/**:path?", children: [] },
  { name: "shop-id", path: "/shop/:id?", children: [] },
  { name: "file", path: "/files/:name.:ext", children: [] },
]

test("builds the path of a named route, nested ones included, with params encoded", () => {
  expect(locationHref(routes, { name: "index" })).toBe("/")
  expect(locationHref(routes, { name: "blog-slug", params: { slug: "a b" } })).toBe("/blog/a%20b")
  expect(locationHref(routes, { name: "file", params: { name: "report", ext: "pdf" } })).toBe("/files/report.pdf")
})

test("catch-all params take a list; optional params may be left out", () => {
  expect(locationHref(routes, { name: "docs-path", params: { path: ["guide", "intro"] } })).toBe("/docs/guide/intro")
  expect(locationHref(routes, { name: "docs-path" })).toBe("/docs")
  expect(locationHref(routes, { name: "shop-id" })).toBe("/shop")
})

test("an escaped literal is text, and the characters of a URL that it holds are encoded", () => {
  const escaped = [
    { name: "smileys", path: "/smileys/\\:-)", children: [] },
    { name: "query", path: "/a\\?b", children: [] },
    { name: "tagged", path: "/t/\\::tag", children: [] },
  ]
  expect(locationHref(escaped, { name: "smileys" })).toBe("/smileys/:-)")
  expect(locationHref(escaped, { name: "query" })).toBe("/a%3Fb")
  expect(locationHref(escaped, { name: "tagged", params: { tag: "x y" } })).toBe("/t/:x%20y")
})

test("an optional param with literal text leaves its separator out with it", () => {
  const optional = [
    { name: "lang-docs", path: "/:lang?-docs/intro", children: [] },
    { name: "docs-lang", path: "/docs-:lang?", children: [] },
    { name: "v", path: "/v:n?", children: [] },
  ]
  expect(locationHref(optional, { name: "lang-docs" })).toBe("/docs/intro")
  expect(locationHref(optional, { name: "lang-docs", params: { lang: "en" } })).toBe("/en-docs/intro")
  expect(locationHref(optional, { name: "docs-lang" })).toBe("/docs")
  expect(locationHref(optional, { name: "docs-lang", params: { lang: "en" } })).toBe("/docs-en")
  expect(locationHref(optional, { name: "v" })).toBe("/v")
  expect(locationHref(optional, { name: "v", params: { n: "2" } })).toBe("/v2")
})

test("an optional param before other segments leaves its segment out", () => {
  const optional = [{ name: "lang-about", path: "/:lang?/about", children: [] }]
  expect(locationHref(optional, { name: "lang-about" })).toBe("/about")
  expect(locationHref(optional, { name: "lang-about", params: { lang: "tr" } })).toBe("/tr/about")
})

test("query, hash and baseURL", () => {
  expect(
    locationHref(
      routes,
      { name: "blog-slug", params: { slug: "x" }, query: { tag: ["a", "b"] }, hash: "top" },
      "/base/",
    ),
  ).toBe("/base/blog/x?tag=a&tag=b#top")
})

test("an unknown name or a missing required param throws", () => {
  expect(() => locationHref(routes, { name: "nope" })).toThrow(diagnostic("HAMUR_E3040", 'No route named "nope"'))
  expect(() => locationHref(routes, { name: "blog-slug" })).toThrow('needs the param "slug"')
})

test("withBase puts an app path under baseURL", () => {
  expect(withBase("/about", "/app/")).toBe("/app/about")
  expect(withBase("/", "/app/")).toBe("/app/")
  expect(withBase("/about?x=1#top", "/app")).toBe("/app/about?x=1#top")
  expect(withBase("/about", "/")).toBe("/about")
  expect(withBase("/", "/")).toBe("/")
})

test("withBase leaves absolute, protocol-relative, ?/#-only and relative targets alone", () => {
  for (const to of [
    "https://example.com/x",
    "mailto:a@b.c",
    "tel:123",
    "//cdn.test/a.js",
    "?page=2",
    "#top",
    "./x",
    "../pricing",
    "about",
    "about/team?x=1",
  ])
    expect(withBase(to, "/app/")).toBe(to)
})

test("withoutBase maps an href under baseURL back to the app path", () => {
  expect(withoutBase("/app/about", "/app/")).toBe("/about")
  expect(withoutBase("/app/", "/app/")).toBe("/")
  expect(withoutBase("/app", "/app/")).toBe("/")
  expect(withoutBase("/app?x=1", "/app/")).toBe("/?x=1")
  expect(withoutBase("/app/about?x=1#top", "/app/")).toBe("/about?x=1#top")
  expect(withoutBase("/about", "/")).toBe("/about")
  expect(withoutBase("/application", "/app/")).toBe("/application")
  for (const to of ["https://example.com/app/x", "//cdn.test/app/a.js", "?page=2", "#top", "../pricing", "about"])
    expect(withoutBase(to, "/app/")).toBe(to)
  for (const to of ["/", "/about", "/about?x=1#top"]) expect(withoutBase(withBase(to, "/app/"), "/app/")).toBe(to)
})

test("createHref with trailingSlash always ends a page path in a slash, before query and hash, and leaves files, the root and /_hamur/", () => {
  const href = createHref([{ name: "blog-slug", path: "/blog/:slug", children: [] }], "/app/", "always")
  expect(href("/about?a=1#h")).toBe("/app/about/?a=1#h")
  expect(href({ name: "blog-slug", params: { slug: "x" } })).toBe("/app/blog/x/")
  expect(href("/")).toBe("/app/")
  expect(href("/logo.png")).toBe("/app/logo.png")
  expect(href("/_hamur/data")).toBe("/app/_hamur/data")
  expect(href("https://example.com/a")).toBe("https://example.com/a")
})

test("createHref puts a string under the base and resolves a named route there, throwing as locationHref does", () => {
  const href = createHref([{ name: "blog-slug", path: "/blog/:slug", children: [] }], "/app/")
  expect(href("/about")).toBe("/app/about")
  expect(href("https://example.com/x")).toBe("https://example.com/x")
  expect(href({ name: "blog-slug", params: { slug: "x" } })).toBe("/app/blog/x")
  expect(() => href({ name: "nope" })).toThrow(diagnostic("HAMUR_E3040", 'No route named "nope"'))
  expect(() => href({ name: "blog-slug" })).toThrow('Route "blog-slug" needs the param "slug"')
})

test("withBase and createHref turn a target whose scheme app.linkProtocols does not list into #", () => {
  const href = createHref([], "/app/")
  for (const to of [
    "javascript:alert(1)",
    " JaVa\tScript:x",
    "\x00javascript:x",
    "java\nscript:x",
    "data:text/html,x",
    "vbscript:x",
    "about:blank",
  ]) {
    expect(withBase(to, "/app/")).toBe("#")
    expect(href(to)).toBe("#")
  }
  for (const to of ["mailto:a@b.c", "tel:123", "sms:123", "HTTPS://example.com/x"]) expect(href(to)).toBe(to)
  try {
    setLinkProtocols(["https"])
    expect(withBase("mailto:a@b.c", "/")).toBe("#")
    expect(withBase("http://example.com", "/")).toBe("#")
    expect(withBase("https://example.com", "/")).toBe("https://example.com")
    expect(withBase("/x", "/app/")).toBe("/app/x")
  } finally {
    setLinkProtocols()
  }
})

test("createHref with hash writes an app path as #/<path> below the base and leaves other targets alone", () => {
  const href = createHref([{ name: "blog-slug", path: "/blog/:slug", children: [] }], "/app/", "ignore", true)
  expect(href("/about?a=1#h")).toBe("#/about?a=1#h")
  expect(href("/")).toBe("#/")
  expect(href({ name: "blog-slug", params: { slug: "x" } })).toBe("#/blog/x")
  expect(href("https://example.com/a")).toBe("https://example.com/a")
})

test("createHref applies output of app/reroute.ts to app paths and named routes under baseURL; the hash history and trailing slashes see the shown path", () => {
  setReroute({
    output(url) {
      const match = /^\/tenants\/[^/]+(\/.*)$/.exec(url.pathname)
      if (match) return match[1] + url.search
    },
  })
  try {
    const table = [{ name: "tenant-a", path: "/tenants/:tenant/a", children: [] }]
    expect(createHref(table, "/")("/tenants/acme/a")).toBe("/a")
    expect(createHref(table, "/app/")("/tenants/acme/a?x=1#h")).toBe("/app/a?x=1#h")
    expect(createHref(table, "/")({ name: "tenant-a", params: { tenant: "acme" } })).toBe("/a")
    expect(createHref(table, "/")("/blog")).toBe("/blog")
    expect(createHref(table, "/")("https://example.com/tenants/acme/a")).toBe("https://example.com/tenants/acme/a")
    expect(createHref(table, "/", undefined, true)("/tenants/acme/a")).toBe("#/a")
    expect(createHref(table, "/", "always")("/tenants/acme/a")).toBe("/a/")
  } finally {
    setReroute(undefined)
  }
})

test("createHref hands output the origin it was given", () => {
  setReroute({ output: (url) => `/at/${url.host}${url.pathname}` })
  try {
    expect(createHref([], "/", undefined, false, "https://craft.example.com")("/a")).toBe("/at/craft.example.com/a")
    expect(createHref([], "/")("/a")).toBe("/at/localhost/a")
  } finally {
    setReroute(undefined)
  }
})

test("createPathHref writes a path as createHref does", () => {
  setReroute({ output: (url) => (url.pathname === "/tenants/acme/a" ? "/a" : undefined) })
  try {
    for (const [baseURL, trailingSlash] of [["/"], ["/app/"], ["/", "always"]] as [string, string?][])
      for (const path of ["/tenants/acme/a?x=1#h", "/blog", "https://example.com/tenants/acme/a"])
        expect(createPathHref(baseURL, trailingSlash)(path)).toBe(createHref([], baseURL, trailingSlash)(path))
    expect(createPathHref("/app/", "always")("/tenants/acme/a")).toBe("/app/a/")
  } finally {
    setReroute(undefined)
  }
})

test("a { path } location is the app path with its query and hash, under baseURL", () => {
  const search = { path: "/search", query: { q: "a b", tags: ["x", "y"], page: 2 }, hash: "top" }
  expect(locationHref([], search)).toBe("/search?q=a+b&tags=x&tags=y&page=2#top")
  expect(locationHref([], search, "/base/")).toBe("/base/search?q=a+b&tags=x&tags=y&page=2#top")
  expect(createHref([], "/base/")({ path: "/" })).toBe("/base/")
})

test("a { query } location is a relative URL; an empty query clears the one the page has", () => {
  const at = (to: RouteLocation) =>
    new URL(locationHref(routes, to, "/base/"), "http://localhost/base//x?old=1#old").href
  expect(at({ query: { page: 2 }, hash: "#top" })).toBe("http://localhost/base//x?page=2#top")
  expect(new URL(at({ query: {} })).search).toBe("")
  expect([isQueryLocation({ query: {} }), isQueryLocation({ path: "/a", query: {} }), isQueryLocation("?a=1")]).toEqual(
    [true, false, false],
  )
})

test("a null or undefined query value is left out, in a list too, and a null param is missing", () => {
  const query = { a: null, b: undefined, c: ["1", null, undefined, "2"] }
  expect(locationHref(routes, { name: "blog", query })).toBe("/blog?c=1&c=2")
  expect(locationHref(routes, { path: "/blog", query })).toBe("/blog?c=1&c=2")
  expect(locationHref(routes, { query })).toBe("?c=1&c=2")
  for (const [name, param] of [
    ["blog-slug", "slug"],
    ["file", "name"],
  ] as const)
    expect(() => locationHref(routes, { name, params: { [param]: null as never, ext: "pdf" } })).toThrow(
      `Route "${name}" needs the param "${param}"`,
    )
  expect(locationHref(routes, { name: "shop-id", params: { id: null as never } })).toBe("/shop")
  expect(locationHref(routes, { name: "docs-path", params: { path: null as never } })).toBe("/docs")
})

test("an object that is none of the three locations throws with the reason", () => {
  for (const [to, reason] of [
    [{ path: "/a?b=1" }, 'its path holds a query or a hash; write them as "query" and "hash"'],
    [{ path: "/a#b" }, 'its path holds a query or a hash; write them as "query" and "hash"'],
    [{ path: "a" }, 'its path does not start with "/"'],
    [{ name: "blog", path: "/blog" }, "it has both a name and a path"],
    [{ hash: "top" }, "it has no name, path or query"],
  ] as const)
    expect(() => locationHref(routes, to as never)).toThrow(
      diagnostic("HAMUR_E3079", `Cannot resolve the location ${JSON.stringify(to)}: ${reason}`),
    )
})

test("pathTarget gives the path of a target that needs no route table and throws for a named route", () => {
  const named = (name: string) => new Error(`no table for ${name}`)
  expect(pathTarget("/a", named)).toBe("/a")
  expect(pathTarget({ path: "/a", query: { b: 1 } }, named)).toBe("/a?b=1")
  expect(() => pathTarget({ name: "blog" }, named)).toThrow("no table for blog")
})

test("the query of a location is written as Link query writes it, so resolveSearch reads back what was given", async () => {
  const list = { name: "list", path: "/list", children: [], component: async () => ({}) }
  const search = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value: unknown) => ({ value }),
      jsonSchema: {
        input: () => ({
          type: "object",
          properties: { range: { type: "object" }, page: { type: "number" }, tags: { type: "array" } },
        }),
        output: () => ({}),
      },
    },
  }
  const query = { range: { min: 1 }, page: 2, tags: ["a", "b"] }
  const href = locationHref([list], { name: "list", query })
  expect(decodeURIComponent(href)).toBe('/list?range={"min":1}&page=2&tags=a&tags=b')
  const url = new URL(href, "http://localhost")
  const match = { params: {}, path: "/list", chain: [list] } as never
  const modules = [{ default: {}, search }] as never
  expect((await resolveSearch(toResolvedRoute(url, match, modules), modules)).search).toEqual(query)
  expect(locationHref([list], { name: "list", query: { tag: ["b", "a b"], q: "x&y" } })).toBe(
    "/list?tag=b&tag=a+b&q=x%26y",
  )
})

test("the query of every location goes through the codec of app/search.ts", () => {
  setSearchCodec({ parse: () => ({}), stringify: (value) => `q=${btoa(JSON.stringify(value))}` })
  try {
    const query = { page: 2 }
    for (const [to, path] of [
      [{ name: "blog", query }, "/blog"],
      [{ path: "/blog", query }, "/blog"],
      [{ query }, ""],
    ] as const)
      expect(locationHref(routes, to)).toBe(`${path}?q=${btoa('{"page":2}')}`)
  } finally {
    setSearchCodec(undefined)
  }
})
