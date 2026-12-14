import { afterEach, expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import { localizeRoutes } from "../build/routes.ts"
import { resolveOptions } from "../options.ts"
import { configOf, createI18nRuntime, domainRoute, forApp, missingCopyOf } from "./locale.ts"
import { messageStore } from "./messages.ts"

const options = resolveOptions({
  locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
  defaultLocale: "en",
  pages: { about: { fr: "/a-propos", ar: "/hawl" } },
})
const { table } = localizeRoutes(
  [
    { name: "index", path: "/", file: "index.tsx", children: [] },
    { name: "about", path: "/about", file: "about.tsx", children: [] },
    { name: "blog-slug", path: "/blog/:slug", file: "blog/[slug].tsx", children: [] },
  ],
  options,
)
const i18n = createI18nRuntime({
  ...table,
  locales: options.locales,
  defaultLocale: "en",
  strategy: options.strategy,
  cookie: "hamur_locale",
})

test("localeOf reads the first segment when it is a prefixed code", () => {
  expect(i18n.localeOf("/fr/x").code).toBe("fr")
  expect(i18n.localeOf("/fr").code).toBe("fr")
  expect(i18n.localeOf("/fr-guide").code).toBe("en")
  expect(i18n.localeOf("/").code).toBe("en")
  expect(i18n.localeOf("/ar/hawl")).toEqual({ code: "ar", language: "ar-EG", dir: "rtl", name: expect.any(String) })
})

test("localePath gives the same page in another locale", () => {
  expect(i18n.localePath("/about", "fr")).toBe("/fr/a-propos")
  expect(i18n.localePath("/fr/a-propos?x=1#h", "en")).toBe("/about?x=1#h")
  expect(i18n.localePath("/", "ar")).toBe("/ar")
  expect(i18n.localePath("/api/x", "fr")).toBe("/api/x")
  expect(i18n.localePath({ name: "blog-slug", params: { slug: "s" } }, "ar")).toBe("/ar/blog/s")
  expect(i18n.localePath({ name: "about", query: { a: ["1", "2"] }, hash: "top" }, "fr")).toBe(
    "/fr/a-propos?a=1&a=2#top",
  )
  expect(() => i18n.localePath({ name: "x" }, "fr")).toThrow('i18n: no route named "x"')
  expect(() => i18n.localePath({ name: "x" }, "fr")).toThrow(expect.objectContaining({ code: "HAMUR_E5845" }))
})

test("switchLocalePath uses the route name, else replaces the prefix of the path", () => {
  expect(
    i18n.switchLocalePath(
      { path: "/fr/a-propos", name: "about___fr", params: {}, query: { x: "1" }, hash: "#h" },
      "ar",
    ),
  ).toBe("/ar/hawl?x=1#h")
  expect(i18n.switchLocalePath({ path: "/fr/nope", name: null, params: {}, query: {}, hash: "" }, "en")).toBe("/nope")
  expect(i18n.switchLocalePath({ path: "/nope", params: {}, query: {}, hash: "" }, "fr")).toBe("/fr/nope")
})

test("routeBaseName drops the locale suffix", () => {
  expect(i18n.routeBaseName("about___fr")).toBe("about")
  expect(i18n.routeBaseName("about")).toBe("about")
})

test("the runtime lists the locales and the default", () => {
  expect(i18n.locales.map((locale) => locale.code)).toEqual(["en", "fr", "ar"])
  expect(i18n.defaultLocale.code).toBe("en")
})

test("timeZone is the config's, UTC when unset", () => {
  expect(i18n.timeZone).toBe("UTC")
  expect(
    createI18nRuntime({
      ...table,
      locales: options.locales,
      defaultLocale: "en",
      strategy: options.strategy,
      cookie: false,
      timeZone: "Asia/Tokyo",
    }).timeZone,
  ).toBe("Asia/Tokyo")
})

const records = [
  { name: "index", path: "/", file: "index.tsx", children: [] },
  { name: "about", path: "/about", file: "about.tsx", children: [] },
]
const runtimeFor = (strategy: "prefix_and_default" | "no_prefix") => {
  const resolved = resolveOptions({ locales: ["en", "fr"], defaultLocale: "en", strategy })
  const { table } = localizeRoutes(records, resolved)
  return createI18nRuntime({
    ...table,
    locales: resolved.locales,
    defaultLocale: "en",
    strategy,
    cookie: "hamur_locale",
  })
}
const at = (path: string) => ({ path, name: null, params: {}, query: {}, hash: "" })

test("prefix_and_default: both URLs are the default locale and the default's path is the unprefixed one", () => {
  const both = runtimeFor("prefix_and_default")
  expect(both.localeOf("/about").code).toBe("en")
  expect(both.localeOf("/en/about").code).toBe("en")
  expect(both.localePath("/about", "en")).toBe("/about")
  expect(both.localePath("/en/about", "en")).toBe("/about")
  expect(both.localePath("/en/about", "fr")).toBe("/fr/about")
  expect(both.localePath("/fr/about", "en")).toBe("/about")
  expect(both.switchLocalePath({ ...at("/en/about"), name: "about___en" }, "en")).toBe("/about")
  expect(both.switchLocalePath(at("/en/zzz"), "en")).toBe("/zzz")
  expect(both.switchLocalePath(at("/about"), "fr")).toBe("/fr/about")
})

test("no_prefix: localePath keeps the path and switchLocalePath the current one", () => {
  const single = runtimeFor("no_prefix")
  expect(single.localePath("/about", "fr")).toBe("/about")
  expect(single.localePath({ name: "about", query: { a: "1" } }, "fr")).toBe("/about?a=1")
  expect(single.switchLocalePath({ ...at("/about"), query: { q: "x" } }, "fr")).toBe("/about?q=x")
  expect(single.localeOf("/fr/about").code).toBe("en")
})

function appContext(modulePayload: Record<string, unknown> = {}, event?: { context: Record<string, unknown> }) {
  const hooks = new Map<string, Array<(...args: unknown[]) => unknown>>()
  return {
    modulePayload,
    ...(event ? { event } : {}),
    config: { public: {}, runtimeApp: { baseURL: "/", buildAssetsDir: "/_hamur/" } },
    hooks: {
      hook: (name: string, fn: (...args: unknown[]) => unknown) =>
        void hooks.set(name, [...(hooks.get(name) ?? []), fn]),
      callHook: async (name: string, ...args: unknown[]) => {
        for (const fn of hooks.get(name) ?? []) await fn(...args)
      },
    },
  } as unknown as AppContext
}

const cookies: string[] = []
const stubDocument = () => {
  messageStore.install({ en: async () => ({ default: {} }), fr: async () => ({ default: {} }) })
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      set cookie(value: string) {
        cookies.push(value)
      },
    },
  })
}
afterEach(() => {
  cookies.length = 0
  delete (globalThis as { document?: unknown }).document
})

test("under a prefix strategy locale follows the route and setLocale navigates to switchLocalePath", async () => {
  const went: string[] = []
  const app = appContext()
  const runtime = forApp(runtimeFor("prefix_and_default"), app, false, {
    path: "/fr/about",
    navigate: async (to) => void went.push(to),
  })
  expect(runtime.locale.code).toBe("fr")
  await app.hooks.callHook("page:start", { ...at("/about"), name: "about" } as never)
  expect(runtime.locale.code).toBe("en")
  await runtime.setLocale("fr")
  expect(went).toEqual(["/fr/about"])
  await expect(runtime.setLocale("de" as never)).rejects.toThrow('i18n: "de" is not in i18n.locales')
  await expect(runtime.setLocale("de" as never)).rejects.toMatchObject({ code: "HAMUR_E5842" })
})

test("setLocale under a prefix strategy without a navigator throws HAMUR_E5847", async () => {
  const runtime = forApp(runtimeFor("prefix_and_default"), appContext(), false, { path: "/fr/about" })
  await expect(runtime.setLocale("fr")).rejects.toMatchObject({ code: "HAMUR_E5847" })
})

test("a value that is no i18n runtime throws HAMUR_E5843", () => {
  expect(() => configOf({} as never)).toThrow(expect.objectContaining({ code: "HAMUR_E5843" }))
})

test("under no_prefix the client starts from the payload's locale; setLocale writes the cookie, loads the chunk and refreshes once", async () => {
  stubDocument()
  let refreshes = 0
  const went: string[] = []
  const app = appContext({ i18n: { locale: "fr" } })
  const runtime = forApp(runtimeFor("no_prefix"), app, false, {
    path: "/about",
    navigate: async (to) => void went.push(to),
    refresh: async () => void refreshes++,
  })
  expect(runtime.locale.code).toBe("fr")
  await runtime.setLocale("en")
  expect(runtime.locale.code).toBe("en")
  expect(cookies).toEqual(["hamur_locale=en; Path=/; Max-Age=31536000; SameSite=Lax"])
  expect(messageStore.get("en")).toBeDefined()
  expect([refreshes, went]).toEqual([1, []])
  await expect(runtime.setLocale("de" as never)).rejects.toThrow('i18n: "de" is not in i18n.locales')
  expect(forApp(runtimeFor("no_prefix"), appContext(), false).locale.code).toBe("en")
})

test("under no_prefix the server writes the request's locale in the payload, and an error page keeps it", async () => {
  const app = appContext({}, { context: { locale: "fr" } })
  const runtime = forApp(runtimeFor("no_prefix"), app, true)
  expect(runtime.locale.code).toBe("fr")
  await app.hooks.callHook("page:start", at("/about") as never)
  expect(app.modulePayload.i18n).toEqual({ locale: "fr" })
  await app.hooks.callHook("page:error", {} as never)
  expect(app.modulePayload.i18n).toEqual({ locale: "fr" })
  const fork = forApp(runtimeFor("no_prefix"), appContext({}, { context: { cacheVariant: "locale:fr" } }), true)
  expect(fork.locale.code).toBe("fr")
})

test("on the server setLocale moves event.context.locale and cacheVariant together", async () => {
  stubDocument()
  const event = { context: { locale: "en", cacheVariant: "locale:en" } as Record<string, unknown> }
  const runtime = forApp(runtimeFor("no_prefix"), appContext({}, event), true)
  await runtime.setLocale("fr")
  expect([event.context.locale, event.context.cacheVariant, runtime.locale.code]).toEqual(["fr", "locale:fr", "fr"])
  expect(cookies).toEqual([])
})

test("a document opened with ?locale keeps that locale in the cookie; one without it writes none", () => {
  stubDocument()
  forApp(runtimeFor("no_prefix"), appContext({ i18n: { locale: "fr" } }), false, { path: "/about", queryLocale: "fr" })
  expect(cookies).toEqual(["hamur_locale=fr; Path=/; Max-Age=31536000; SameSite=Lax"])
  cookies.length = 0
  forApp(runtimeFor("no_prefix"), appContext({ i18n: { locale: "fr" } }), false, { path: "/about" })
  forApp(runtimeFor("no_prefix"), appContext({ i18n: { locale: "en" } }), false, { path: "/about", queryLocale: "xx" })
  expect(cookies).toEqual([])
})

const domainRuntime = () => {
  const resolved = resolveOptions({
    locales: [
      { code: "en", domain: "https://example.com" },
      { code: "fr", language: "fr-FR", domain: "https://example.fr" },
    ],
    defaultLocale: "en",
    pages: { about: { fr: "/a-propos" } },
  })
  const { table } = localizeRoutes(records, resolved)
  return createI18nRuntime({
    ...table,
    locales: resolved.locales,
    defaultLocale: "en",
    strategy: resolved.strategy,
    cookie: "hamur_locale",
  })
}

test("on example.fr switchLocalePath(en) is absolute on the English domain, and a path in the host's locale stays relative", async () => {
  const app = appContext({}, { context: { locale: "fr" } })
  const runtime = forApp(domainRuntime(), app, true)
  const route = { path: "/a-propos", name: "about___fr", params: {}, query: {}, hash: "" }
  expect(runtime.locale.code).toBe("fr")
  expect(runtime.switchLocalePath(route, "en")).toBe("https://example.com/about")
  expect(runtime.switchLocalePath(route, "fr")).toBe("/a-propos")
  expect(runtime.localePath("/about", "fr")).toBe("/a-propos")
  expect(runtime.localePath({ name: "about", query: { q: "1" } }, "en")).toBe("https://example.com/about?q=1")
  expect(runtime.localePath("https://other.test/x", "en")).toBe("https://other.test/x")
  await app.hooks.callHook("page:start", { ...route } as never)
  expect(app.modulePayload.i18n).toEqual({ locale: "fr" })
})

test("the client starts from the payload's locale, and setLocale is a document navigation to the other domain", async () => {
  const went: string[] = []
  const app = appContext({ i18n: { locale: "fr" } })
  const runtime = forApp(domainRuntime(), app, false, { path: "/a-propos", navigate: async (to) => void went.push(to) })
  expect(runtime.locale.code).toBe("fr")
  await app.hooks.callHook("page:start", {
    path: "/a-propos",
    name: "about___fr",
    params: {},
    query: {},
    hash: "",
  } as never)
  await runtime.setLocale("en")
  expect(went).toEqual(["https://example.com/about"])
})

test("domainRoute renders a shared or own path, 404s another locale's copy and sends an original to the host locale's path", () => {
  const i18n = domainRuntime()
  const about = (name: string) => ({ name, params: {}, query: { x: "1" } })
  expect(domainRoute(i18n, about("about___fr"), "fr")).toBe(true)
  expect(domainRoute(i18n, about("about"), "en")).toBe(true)
  expect(domainRoute(i18n, about("index"), "fr")).toBe(true)
  expect(domainRoute(i18n, about("about___fr"), "en")).toBe(false)
  expect(domainRoute(i18n, about("about"), "fr")).toBe("/a-propos?x=1")
  expect(domainRoute(runtimeFor("prefix_and_default"), about("about___fr"), "en")).toBe(true)
})

test("missingCopyOf names a copy that is false and no other path", () => {
  const withMissing = createI18nRuntime({
    ...table,
    routes: { ...table.routes, blog: { en: "/blog", fr: "/fr/blog", ar: "/ar/blog" } },
    missing: { blog: ["fr"] },
    locales: options.locales,
    defaultLocale: "en",
    strategy: options.strategy,
    cookie: false,
  })
  expect(missingCopyOf(withMissing, "/fr/blog")).toEqual({ name: "blog", code: "fr", params: {} })
  expect(missingCopyOf(withMissing, "/ar/blog")).toBeUndefined()
  expect(missingCopyOf(withMissing, "/blog")).toBeUndefined()
  expect(missingCopyOf(i18n, "/fr/blog")).toBeUndefined()
  expect(withMissing.switchLocalePath({ path: "/blog", name: "blog", params: {}, query: {}, hash: "" }, "fr")).toBe(
    "/fr/blog",
  )
})

function siteApp(site: { url?: string } | undefined, baseURL = "/") {
  const app = appContext()
  Object.assign(app.config, { site, runtimeApp: { baseURL, buildAssetsDir: "/_hamur/" } })
  return app
}

test("absoluteLocalePath puts site.url and app.baseURL before localePath", () => {
  const base = forApp(runtimeFor("prefix_and_default"), siteApp({ url: "https://example.com" }), true)
  expect(base.absoluteLocalePath("/about", "fr")).toBe("https://example.com/fr/about")
  expect(base.absoluteLocalePath("/fr/about?x=1", "en")).toBe("https://example.com/about?x=1")
  expect(base.absoluteLocalePath("https://other.test/x", "fr")).toBe("https://other.test/x")
  const root = forApp(i18n, siteApp({ url: "https://example.com" }), true)
  expect(root.absoluteLocalePath("/about", "fr")).toBe("https://example.com/fr/a-propos")
  expect(root.absoluteLocalePath({ name: "about" }, "ar")).toBe("https://example.com/ar/hawl")
  expect(forApp(i18n, siteApp({ url: "https://example.com" }, "/docs/"), true).absoluteLocalePath("/about", "fr")).toBe(
    "https://example.com/docs/fr/a-propos",
  )
  expect(forApp(i18n, siteApp({ url: "https://example.com/" }), true).absoluteLocalePath("/about", "fr")).toBe(
    "https://example.com/fr/a-propos",
  )
})

test("absoluteLocalePath without a code reads the current locale", () => {
  const app = siteApp({ url: "https://example.com" })
  const runtime = forApp(i18n, app, false, { path: "/fr/a-propos" })
  expect(runtime.absoluteLocalePath("/about")).toBe("https://example.com/fr/a-propos")
  expect(() => runtime.absoluteLocalePath("/about", "de" as never)).toThrow('i18n: "de" is not in i18n.locales')
  expect(() => runtime.absoluteLocalePath("/about", "de" as never)).toThrow(
    expect.objectContaining({ code: "HAMUR_E5842" }),
  )
})

test("with locales[].domain each locale answers on its own origin, over site.url", () => {
  const runtime = forApp(domainRuntime(), siteApp({ url: "https://site.test" }), true)
  expect(runtime.absoluteLocalePath("/about", "en")).toBe("https://example.com/about")
  expect(runtime.absoluteLocalePath("/about", "fr")).toBe("https://example.fr/a-propos")
  expect(runtime.allLocalePaths("/about")).toEqual([
    { code: "en", language: "en", url: "https://example.com/about" },
    { code: "fr", language: "fr-FR", url: "https://example.fr/a-propos" },
  ])
  expect(forApp(domainRuntime(), siteApp(undefined), true).absoluteLocalePath("/about", "fr")).toBe(
    "https://example.fr/a-propos",
  )
})

test("with neither site.url nor a domain both helpers throw their own name", () => {
  const runtime = forApp(i18n, siteApp(undefined), true)
  expect(() => runtime.absoluteLocalePath("/about", "fr")).toThrow(
    "i18n: absoluteLocalePath needs site.url or locales[].domain",
  )
  expect(() => runtime.allLocalePaths("/about")).toThrow("i18n: allLocalePaths needs site.url or locales[].domain")
  expect(() => i18n.absoluteLocalePath("/about", "fr")).toThrow("i18n: absoluteLocalePath needs the app's i18n")
  expect(() => i18n.absoluteLocalePath("/about", "fr")).toThrow(expect.objectContaining({ code: "HAMUR_E5844" }))
  expect(() => runtime.allLocalePaths("/about")).toThrow(expect.objectContaining({ code: "HAMUR_E5846" }))
})

test("allLocalePaths lists every locale's copy of a page and leaves a missing copy out", () => {
  const resolved = resolveOptions({
    locales: ["en", { code: "fr", language: "fr-FR" }],
    defaultLocale: "en",
    pages: { blog: { fr: false } },
  })
  const { table: missingTable } = localizeRoutes(
    [...records, { name: "blog", path: "/blog", file: "blog.tsx", children: [] }],
    resolved,
  )
  const runtime = forApp(
    createI18nRuntime({
      ...missingTable,
      locales: resolved.locales,
      defaultLocale: "en",
      strategy: resolved.strategy,
      cookie: false,
    }),
    siteApp({ url: "https://example.com" }),
    true,
  )
  expect(runtime.allLocalePaths("/about").map((entry) => entry.url)).toEqual([
    "https://example.com/about",
    "https://example.com/fr/about",
  ])
  expect(runtime.allLocalePaths("/blog?x=1").map((entry) => entry.code)).toEqual(["en"])
  expect(runtime.allLocalePaths({ name: "blog" }).map((entry) => entry.code)).toEqual(["en"])
})
