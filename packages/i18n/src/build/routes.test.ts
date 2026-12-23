import { expect, test } from "bun:test"
import type { RouteRecord } from "hamur/kit"
import { resolveOptions } from "../options.ts"
import type { I18nOptions } from "../types.ts"
import { localizeRoutes } from "./routes.ts"

const records = (): RouteRecord[] => [
  { name: "index", path: "/", file: "/app/app/pages/index.tsx", children: [] },
  {
    name: "about",
    path: "/about",
    file: "/app/app/pages/about.tsx",
    reads: { team: { h: "0123456789abcdef", i: { locale: { "~p": "locale" } } } },
    children: [],
  },
  { name: "blog-slug", path: "/blog/:slug", file: "/app/app/pages/blog/[slug].tsx", children: [] },
  {
    name: "parent",
    path: "/parent",
    file: "/app/app/pages/parent.tsx",
    children: [{ name: "parent-child", path: "/parent/child", file: "/app/app/pages/parent/child.tsx", children: [] }],
  },
]

const options = (extra: Partial<I18nOptions> = {}) =>
  resolveOptions({
    locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
    defaultLocale: "en",
    pages: { about: { fr: "/a-propos", ar: "/hawl" } },
    ...extra,
  })

const flat = (routes: RouteRecord[]): RouteRecord[] => routes.flatMap((route) => [route, ...flat(route.children)])
const byName = (routes: RouteRecord[]) => new Map(flat(routes).map((route) => [route.name, route]))

test("prefix_except_default copies every record for each non-default locale and keeps the originals", () => {
  const input = records()
  const before = structuredClone(input)
  const { routes } = localizeRoutes(input, options(), "/app")
  const named = byName(routes)
  expect(named.get("index___fr")).toEqual({
    name: "index___fr",
    path: "/fr",
    file: "/app/app/pages/index.tsx",
    readParams: { locale: "fr" },
    children: [],
  })
  expect(named.get("about___fr")).toEqual({
    name: "about___fr",
    path: "/fr/a-propos",
    file: "/app/app/pages/about.tsx",
    reads: { team: { h: "0123456789abcdef", i: { locale: { "~p": "locale" } } } },
    readParams: { locale: "fr" },
    children: [],
  })
  expect(named.get("about___ar")?.path).toBe("/ar/hawl")
  expect(named.get("blog-slug___ar")).toMatchObject({ path: "/ar/blog/:slug", file: "/app/app/pages/blog/[slug].tsx" })
  expect(named.get("parent___fr")?.children).toEqual([
    {
      name: "parent-child___fr",
      path: "/fr/parent/child",
      file: "/app/app/pages/parent/child.tsx",
      readParams: { locale: "fr" },
      children: [],
    },
  ])
  const inEnglish = (list: RouteRecord[]): RouteRecord[] =>
    list.map((route) => ({ ...route, readParams: { locale: "en" }, children: inEnglish(route.children) }))
  expect(routes.slice(0, 4)).toEqual(inEnglish(before))
  expect(input).toEqual(before)
  expect(named.has("about___en")).toBe(false)
})

test("the route table holds each base name's pattern per code and the copy set", () => {
  const { table } = localizeRoutes(records(), options())
  expect(table.copies).toEqual(["fr", "ar"])
  expect(table.routes.about).toEqual({ en: "/about", fr: "/fr/a-propos", ar: "/ar/hawl" })
  expect(table.routes["parent-child"]).toEqual({ en: "/parent/child", fr: "/fr/parent/child", ar: "/ar/parent/child" })
})

test("prefix leaves no unprefixed record", () => {
  const { routes, table } = localizeRoutes(records(), options({ strategy: "prefix" }))
  const all = flat(routes)
  expect(all.every((route) => /^\/(en|fr|ar)(\/|$)/.test(route.path))).toBe(true)
  expect(all.every((route) => route.name.includes("___"))).toBe(true)
  expect(byName(routes).get("about___en")?.path).toBe("/en/about")
  expect(table.copies).toEqual(["en", "fr", "ar"])
})

const localesOf = (routes: RouteRecord[]) => flat(routes).map(({ name, readParams }) => [name, readParams])

test.each<[NonNullable<I18nOptions["strategy"]>, string[]]>([
  ["prefix_except_default", ["", "___fr", "___ar"]],
  ["prefix", ["___en", "___fr", "___ar"]],
  ["prefix_and_default", ["", "___en", "___fr", "___ar"]],
])("under %s each record of each locale has its locale as a param of its reads", (strategy, ends) => {
  const { routes } = localizeRoutes(records(), options({ strategy }))
  const names = flat(records()).map(({ name }) => name)
  expect(localesOf(routes)).toEqual(
    ends.flatMap((end) => names.map((name) => [name + end, { locale: end.slice(3) || "en" }])),
  )
})

test("under no_prefix and with domains no record has a locale", () => {
  const single = localizeRoutes(records(), options({ strategy: "no_prefix", pages: {} }))
  const hosts = localizeRoutes(records(), options({ locales: domainLocales, pages: { about: { fr: "/a-propos" } } }))
  for (const { routes } of [single, hosts]) for (const [, added] of localesOf(routes)) expect(added).toBeUndefined()
})

test("a record keeps its other readParams, and the locale is the module's", () => {
  const input = records().map((record) => ({ ...record, readParams: { area: "shop", locale: "none" } }))
  const named = byName(localizeRoutes(input, options()).routes)
  expect(named.get("about")?.readParams).toEqual({ area: "shop", locale: "en" })
  expect(named.get("about___fr")?.readParams).toEqual({ area: "shop", locale: "fr" })
})

test("a default-locale pages entry moves the original", () => {
  const { routes, table } = localizeRoutes(
    records(),
    options({ pages: { about: { en: "/about-us", fr: "/a-propos" } } }),
  )
  expect(byName(routes).get("about")).toMatchObject({
    name: "about",
    path: "/about-us",
    file: "/app/app/pages/about.tsx",
  })
  expect(table.routes.about?.en).toBe("/about-us")
})

test.each<[string, RouteRecord[], Partial<I18nOptions>, string]>([
  [
    "a route name with ___",
    [{ name: "a___b", path: "/a___b", file: "/app/app/pages/a___b.tsx", children: [] }],
    {},
    'i18n: route name "a___b" (app/pages/a___b.tsx) contains "___", which route copies use',
  ],
  [
    "a pages key that is not a route name",
    records(),
    { pages: { abuot: { fr: "/x" } } },
    'i18n.pages: no route named "abuot"',
  ],
  [
    "a pages code that is not a locale",
    records(),
    { pages: { about: { de: "/uber" } } },
    'i18n.pages.about: "de" is not in i18n.locales',
  ],
  [
    "a path without a leading /",
    records(),
    { pages: { about: { fr: "a-propos" } } },
    'i18n.pages.about.fr "a-propos" must be a route path starting with "/"',
  ],
  [
    "a path that is not a pattern",
    records(),
    { pages: { about: { fr: "/a/**:x/b" } } },
    'i18n.pages.about.fr "/a/**:x/b" must be a route path starting with "/"',
  ],
  [
    "other param names",
    records(),
    { pages: { "blog-slug": { fr: "/article/:id" } } },
    'i18n.pages.blog-slug.fr "/article/:id" must keep the params of "/blog/:slug" (slug)',
  ],
  [
    "another param kind",
    [{ name: "docs-path", path: "/docs/**:path", file: "/app/app/pages/docs/[...path].tsx", children: [] }],
    { pages: { "docs-path": { fr: "/doc/:path" } } },
    'i18n.pages.docs-path.fr "/doc/:path" must keep the params of "/docs/**:path" (path)',
  ],
  [
    "a copy with the shape of another record",
    [...records(), { name: "fr-about", path: "/fr/about", file: "/app/app/pages/fr/about.tsx", children: [] }],
    { pages: {} },
    'i18n: route copy "/fr/about" (about___fr) clashes with "/fr/about" (fr-about, app/pages/fr/about.tsx)',
  ],
])("%s fails", (_, input, extra, message) => {
  expect(() => localizeRoutes(input, options(extra), "/app")).toThrow(message)
})

test("a copy whose params are named differently still clashes by shape", () => {
  const input = [
    ...records(),
    { name: "fr-blog-id", path: "/fr/blog/:id", file: "/app/app/pages/fr/blog/[id].tsx", children: [] },
  ]
  expect(() => localizeRoutes(input, options(), "/app")).toThrow(
    'i18n: route copy "/fr/blog/:slug" (blog-slug___fr) clashes with "/fr/blog/:id" (fr-blog-id, app/pages/fr/blog/[id].tsx)',
  )
})

test("a nested index that keeps its parent's path is no clash", () => {
  const input: RouteRecord[] = [
    {
      name: "parent",
      path: "/parent",
      file: "/app/app/pages/parent.tsx",
      children: [{ name: "parent-index", path: "/parent", file: "/app/app/pages/parent/index.tsx", children: [] }],
    },
  ]
  expect(byName(localizeRoutes(input, options({ pages: {} })).routes).get("parent-index___fr")?.path).toBe("/fr/parent")
})

test("a page with an escaped or optional-group path is copied per locale and enters the route table", () => {
  const input: RouteRecord[] = [
    {
      name: "smileys-x+3a-x+29",
      path: "/smileys/\\:-)",
      file: "/app/app/pages/smileys/[x+3a]-[x+29].tsx",
      children: [],
    },
    { name: "lang-docs", path: "/:lang?-docs", file: "/app/app/pages/[[lang]]-docs.tsx", children: [] },
  ]
  const { routes, table } = localizeRoutes(input, options({ pages: {} }), "/app")
  expect(byName(routes).get("smileys-x+3a-x+29___fr")?.path).toBe("/fr/smileys/\\:-)")
  expect(table.routes["lang-docs"]).toEqual({ en: "/:lang?-docs", fr: "/fr/:lang?-docs", ar: "/ar/:lang?-docs" })
})

test("a page with an optional param before other segments is copied, and i18n.pages may move the param", () => {
  const input = (extra: RouteRecord[] = []): RouteRecord[] => [
    { name: "region-about", path: "/:region?/about", file: "/app/app/pages/[[region]]/about.tsx", children: [] },
    ...extra,
  ]
  const pages = { "region-about": { fr: "/a-propos/:region?" } }
  expect(localizeRoutes(input(), options({ pages }), "/app").table.routes["region-about"]).toEqual({
    en: "/:region?/about",
    fr: "/fr/a-propos/:region?",
    ar: "/ar/:region?/about",
  })
  expect(() =>
    localizeRoutes(input(), options({ pages: { "region-about": { fr: "/:region/a-propos" } } }), "/app"),
  ).toThrow('must keep the params of "/:region?/about" (region)')
  const own: RouteRecord = { name: "ar-about", path: "/ar/about", file: "/app/app/pages/ar/about.tsx", children: [] }
  expect(() => localizeRoutes(input([own]), options({ pages: {} }), "/app")).toThrow(
    'route copy "/ar/:region?/about" (region-about___ar) clashes with "/ar/about"',
  )
})

test("prefix_and_default keeps the originals first, then copies every locale including the default", () => {
  const { routes, table } = localizeRoutes(records(), options({ strategy: "prefix_and_default" }))
  expect(routes.slice(0, 4).map((route) => route.name)).toEqual(["index", "about", "blog-slug", "parent"])
  const named = byName(routes)
  expect(named.get("about")?.path).toBe("/about")
  expect(named.get("about___en")).toMatchObject({
    name: "about___en",
    path: "/en/about",
    file: "/app/app/pages/about.tsx",
  })
  expect(named.get("index___en")?.path).toBe("/en")
  expect(named.get("about___fr")?.path).toBe("/fr/a-propos")
  expect(table.copies).toEqual(["en", "fr", "ar"])
  expect(table.routes.about).toEqual({ en: "/about", fr: "/fr/a-propos", ar: "/ar/hawl" })
  expect(table.aliases?.about).toEqual({ en: "/en/about" })
})

test("no_prefix returns the record list unchanged and lists one path per page", () => {
  const input = records()
  const { routes, table } = localizeRoutes(input, options({ strategy: "no_prefix", pages: {} }))
  expect(routes).toBe(input)
  expect(flat(routes).some((route) => route.name.includes("___"))).toBe(false)
  expect(table.copies).toEqual([])
  expect(table.routes.about).toEqual({ en: "/about" })
})

const domainLocales = [
  { code: "en", domain: "https://example.com" },
  { code: "fr", language: "fr-FR", domain: "https://example.fr" },
  { code: "fr-be", language: "fr-BE", domain: "https://example.be" },
  { code: "ar", language: "ar-EG", domain: "https://example.eg" },
]

test("with domains a copy is made only for a localized path that differs, without a prefix", () => {
  const { routes, table } = localizeRoutes(
    records(),
    options({ locales: domainLocales, pages: { about: { fr: "/a-propos", "fr-be": "/a-propos", ar: "/hawl" } } }),
  )
  expect(routes.slice(0, 4).map((route) => route.name)).toEqual(["index", "about", "blog-slug", "parent"])
  expect(routes.slice(4).map((route) => [route.name, route.path])).toEqual([
    ["about___fr", "/a-propos"],
    ["about___ar", "/hawl"],
  ])
  expect(table.copies).toEqual([])
  expect(table.domains).toEqual({
    en: "https://example.com",
    fr: "https://example.fr",
    "fr-be": "https://example.be",
    ar: "https://example.eg",
  })
  expect(table.routes.about).toEqual({ en: "/about", fr: "/a-propos", ar: "/hawl", "fr-be": "/a-propos" })
  expect(table.routes.index).toEqual({ en: "/", fr: "/", "fr-be": "/", ar: "/" })
  expect(table.routes["parent-child"]).toEqual({
    en: "/parent/child",
    fr: "/parent/child",
    "fr-be": "/parent/child",
    ar: "/parent/child",
  })
})

test("with domains a moved original gives the other locales a copy at the page's own path", () => {
  const { routes, table } = localizeRoutes(
    records(),
    options({ locales: domainLocales.slice(0, 2), pages: { about: { en: "/about-us" } } }),
  )
  expect(byName(routes).get("about")?.path).toBe("/about-us")
  expect(byName(routes).get("about___fr")?.path).toBe("/about")
  expect(table.routes.about).toEqual({ en: "/about-us", fr: "/about" })
})

test("with domains a localized path that is another page's clashes", () => {
  expect(() =>
    localizeRoutes(
      records(),
      options({ locales: domainLocales.slice(0, 2), pages: { about: { fr: "/blog/:slug" } } }),
      "/app",
    ),
  ).toThrow('i18n.pages.about.fr "/blog/:slug" must keep the params of "/about" (none)')
  expect(() =>
    localizeRoutes(
      records(),
      options({ locales: domainLocales.slice(0, 2), pages: { about: { fr: "/parent" } } }),
      "/app",
    ),
  ).toThrow('i18n: route copy "/parent" (about___fr) clashes with "/parent" (parent, app/pages/parent.tsx)')
})

test("a page that is false in a locale gets no copy, and the table keeps a missing copy", () => {
  const { routes, table } = localizeRoutes(records(), options({ pages: { about: { fr: false, ar: "/hawl" } } }), "/app")
  const named = byName(routes)
  expect(named.has("about___fr")).toBe(false)
  expect(named.get("about___ar")?.path).toBe("/ar/hawl")
  expect(table.routes.about).toEqual({ en: "/about", fr: "/fr/about", ar: "/ar/hawl" })
  expect(table.missing).toEqual({ about: ["fr"] })
})

test("a child that is false is left out of its parent's copy", () => {
  const { routes, table } = localizeRoutes(records(), options({ pages: { "parent-child": { fr: false } } }), "/app")
  expect(byName(routes).get("parent___fr")?.children).toEqual([])
  expect(table.routes["parent-child"]!.fr).toBe("/fr/parent/child")
  expect(table.missing).toEqual({ "parent-child": ["fr"] })
})

test("a table without a false page has no missing entry", () => {
  expect(localizeRoutes(records(), options(), "/app").table.missing).toBeUndefined()
})
