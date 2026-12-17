import { expect, test } from "bun:test"
import { createRouter } from "../../../hamur/src/router/index.ts"
import { createMatcher, expandOptional, parsePagePath, parsePattern } from "./match.ts"

const PATTERNS = [
  "/",
  "/blog/:slug",
  "/blog/new",
  "/files/report-:id.pdf",
  "/files/:name",
  "/users/:id?",
  "/docs/**:path",
  "/shop/**:rest?",
  "/a/:x/c",
  "/a/b/d",
  "/café",
]

const PATHS = [
  "/",
  "/blog/new",
  "/blog/hello",
  "/files/report-7.pdf",
  "/files/other.pdf",
  "/users",
  "/users/3",
  "/docs/a/b",
  "/shop",
  "/shop/x/y",
  "/a/b/c",
  "/a/b/d",
  "/caf%C3%A9",
  "/blog/new/",
  "/nope/x",
]

const matcher = createMatcher({
  copies: [],
  routes: Object.fromEntries(PATTERNS.map((pattern) => [pattern, { en: pattern }])),
})

test.each(PATHS)("%s matches as the core router does", (path) => {
  const core = createRouter<string>()
  for (const pattern of PATTERNS) core.insert(pattern, pattern)
  const expected = core.match(path)
  const actual = matcher.matchPath(path)
  expect(actual && { data: actual.name, params: actual.params }).toEqual(expected)
})

test("the six segment forms rank static, mixed, param, optional, catch-all, optional catch-all", () => {
  expect(matcher.matchPath("/blog/new")?.name).toBe("/blog/new")
  expect(matcher.matchPath("/files/report-7.pdf")).toEqual({
    name: "/files/report-:id.pdf",
    code: "en",
    params: { id: "7" },
  })
  expect(matcher.matchPath("/shop")).toEqual({ name: "/shop/**:rest?", code: "en", params: { rest: [] } })
  expect(matcher.matchPath("/a/b/c")).toEqual({ name: "/a/:x/c", code: "en", params: { x: "b" } })
})

test("one trailing / is ignored and segments are percent-decoded; a bad escape matches nothing", () => {
  const routes = createMatcher({ copies: ["fr"], routes: { about: { en: "/about", fr: "/fr/a-propos" } } })
  expect(routes.matchPath("/fr/a-propos/")).toEqual({ name: "about", code: "fr", params: {} })
  expect(matcher.matchPath("/caf%C3%A9")?.name).toBe("/café")
  expect(matcher.matchPath("/blog/%E0%A4%A")).toBeUndefined()
})

test("buildPath fills a pattern and encodes params", () => {
  const routes = createMatcher({
    copies: ["fr"],
    routes: {
      "blog-slug": { en: "/blog/:slug", fr: "/fr/blog/:slug" },
      docs: { en: "/docs/**:path?", fr: "/fr/docs/**:path?" },
      user: { en: "/u/:id?", fr: "/fr/u/:id?" },
    },
  })
  expect(routes.buildPath("blog-slug", "fr", { slug: "a b" })).toBe("/fr/blog/a%20b")
  expect(routes.buildPath("docs", "en", { path: ["a", "b c"] })).toBe("/docs/a/b%20c")
  expect(routes.buildPath("docs", "fr", {})).toBe("/fr/docs")
  expect(routes.buildPath("user", "en")).toBe("/u")
  expect(() => routes.buildPath("blog-slug", "en", {})).toThrow('i18n: route "blog-slug" needs the param "slug"')
  expect(() => routes.buildPath("x", "en")).toThrow('i18n: no route named "x"')
  expect(() => routes.buildPath("x", "en")).toThrow(expect.objectContaining({ code: "HAMUR_E5845" }))
  expect(() => routes.buildPath("blog-slug", "en", {})).toThrow(expect.objectContaining({ code: "HAMUR_E5849" }))
  expect(() => createMatcher({ copies: ["fr"], routes: { only: { en: "/only" } } }).buildPath("only", "fr")).toThrow(
    expect.objectContaining({ code: "HAMUR_E5848" }),
  )
})

test("parsePattern rejects what the core router rejects", () => {
  for (const pattern of ["about", "/a//b", "/:a/:a", "/**:x/b", "/:x?/y", "/a:b:c"])
    expect(() => parsePattern(pattern)).toThrow()
})

const INNER = ["/:lang?/about", "/tr/:lang?/about", "/:lang?/docs/**:rest?", "/team", "/shop/:kind?/:id"]
const inner = createMatcher({
  copies: ["tr"],
  routes: {
    about: { en: INNER[0]!, tr: INNER[1]! },
    docs: { en: INNER[2]! },
    team: { en: INNER[3]! },
    item: { en: INNER[4]! },
  },
})

test.each([
  ["/about", "about", "en", {}],
  ["/de/about", "about", "en", { lang: "de" }],
  ["/tr/about", "about", "tr", {}],
  ["/tr/de/about", "about", "tr", { lang: "de" }],
  ["/docs", "docs", "en", { rest: [] }],
  ["/de/docs/a/b", "docs", "en", { lang: "de", rest: ["a", "b"] }],
  ["/shop/7", "item", "en", { id: "7" }],
  ["/shop/shoes/7", "item", "en", { kind: "shoes", id: "7" }],
] as const)(
  "%s matches a page with an optional param before other segments, and is built again",
  (path, ...expected) => {
    const [name, code, params] = expected
    expect(inner.matchPath(path)).toEqual({ name, code, params: params as Record<string, string | string[]> })
    expect(inner.buildPath(name, code, params as Record<string, string | string[]>)).toBe(path)
    const core = createRouter<string>()
    for (const pattern of INNER) for (const form of expandOptional(pattern)) core.insert(form, pattern)
    expect(core.match(path)?.params).toEqual(params as Record<string, string | string[]>)
  },
)

test("a page path has at most one optional param before other segments", () => {
  expect(parsePagePath("/:lang?/about")).toEqual([
    { kind: "optional", name: "lang" },
    { kind: "static", text: "about" },
  ])
  expect(parsePagePath("/:a?/:b?").map((segment) => segment.kind)).toEqual(["optional", "optional"])
  for (const path of ["/:a?/:b?/x", "/:a?/:a", "/**:rest/x", "about", ":a?/x"])
    expect(() => parsePagePath(path)).toThrow()
})

const ESCAPED = ["/smileys/\\:-)", "/t/\\::tag", "/:lang?-docs", "/docs-:n?", "/v:n?", "/:lang?-docs/:page", "/a\\\\b"]
const ESCAPED_PATHS = [
  "/smileys/:-)",
  "/smileys/%3A-)",
  "/t/:x",
  "/docs",
  "/en-docs",
  "/en-gb-docs",
  "/docs-2",
  "/docs-",
  "/v",
  "/v3",
  "/docs/intro",
  "/en-docs/intro",
  "/a%5Cb",
]
const escaped = createMatcher({
  copies: [],
  routes: Object.fromEntries(ESCAPED.map((pattern) => [pattern, { en: pattern }])),
})

test.each(ESCAPED_PATHS)("%s matches as the core router does with escapes and optional groups", (path) => {
  const core = createRouter<string>()
  for (const pattern of ESCAPED) core.insert(pattern, pattern)
  const expected = core.match(path)
  const actual = escaped.matchPath(path)
  expect(actual && { data: actual.name, params: actual.params }).toEqual(expected)
})

test("parsePattern reads a backslash as an escape and :name? beside text as an optional group", () => {
  expect(parsePattern("/smileys/\\:-)")[1]).toEqual({ kind: "static", text: ":-)" })
  expect(parsePattern("/:lang?-docs")[0]).toEqual({
    kind: "mixed",
    parts: [{ param: "lang", optional: true }, "-docs"],
  })
  expect(() => parsePattern("/a\\")).toThrow('trailing "\\"')
  expect(() => parsePattern("/:a?-:b?")).toThrow()
})

test("buildPath leaves an optional param with text out together with its separator", () => {
  const routes = createMatcher({
    copies: [],
    routes: { docs: { en: "/:lang?-docs" }, tail: { en: "/docs-:lang?" }, smile: { en: "/s/\\:-)" } },
  })
  expect(routes.buildPath("docs", "en")).toBe("/docs")
  expect(routes.buildPath("docs", "en", { lang: "en" })).toBe("/en-docs")
  expect(routes.buildPath("tail", "en")).toBe("/docs")
  expect(routes.buildPath("tail", "en", { lang: "fr" })).toBe("/docs-fr")
  expect(routes.buildPath("smile", "en")).toBe("/s/:-)")
})
