import { expect, test } from "bun:test"
import { addLinkResolver, type AppContext } from "hamur/app"
import { resolveLinkTarget } from "hamur/adapter"
import { localizeRoutes } from "../build/routes.ts"
import { resolveOptions } from "../options.ts"
import type { I18nOptions } from "../types.ts"
import { i18nLinkResolver, serverRouteMatcher } from "./link.ts"
import { createI18nRuntime, forApp } from "./locale.ts"

const records = [
  { name: "index", path: "/", file: "index.tsx", children: [] },
  { name: "about", path: "/about", file: "about.tsx", children: [] },
]
const locales: I18nOptions["locales"] = ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }]
const pages = { about: { fr: "/a-propos", ar: "/hawl" } }

function runtimeOf(input: I18nOptions, pageRecords = records) {
  const resolved = resolveOptions(input)
  const { table } = localizeRoutes(pageRecords, resolved)
  return createI18nRuntime({
    ...table,
    locales: resolved.locales,
    defaultLocale: resolved.defaultLocale,
    strategy: resolved.strategy,
    cookie: resolved.detect.cookie,
    baseURL: "/",
  })
}

function appContext(event?: { context: Record<string, unknown> }): AppContext {
  const hooks = new Map<string, Array<(...args: unknown[]) => unknown>>()
  return {
    modulePayload: {},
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

async function serverAt(input: I18nOptions, path: string, event?: { context: Record<string, unknown> }) {
  const app = appContext(event)
  const runtime = forApp(runtimeOf(input), app, true)
  await app.hooks.callHook("page:start", { path, name: null, params: {}, query: {}, hash: "" } as never)
  addLinkResolver(app, i18nLinkResolver(runtime, serverRouteMatcher([])))
  return (to: string, props: Record<string, unknown> = {}, external?: boolean) =>
    resolveLinkTarget(app, to, props, undefined, external)
}

test("on /fr a link to /about is the French copy, locale picks another and locale={false} keeps the path", async () => {
  const link = await serverAt({ locales, defaultLocale: "en", pages }, "/fr/a-propos")
  expect(link("/about").to).toBe("/fr/a-propos")
  expect(link("/about?x=1#h").to).toBe("/fr/a-propos?x=1#h")
  expect(link("/about", { locale: "ar", class: "nav" })).toEqual({ to: "/ar/hawl", props: { class: "nav" } })
  expect(link("/about", { locale: "en" }).to).toBe("/about")
  expect(link("/about", { locale: false })).toEqual({ to: "/about", props: {} })
  expect(link("/").to).toBe("/fr")
})

test("external, /api/ and /_hamur/ targets and a path no page matches are unchanged", async () => {
  const link = await serverAt({ locales, defaultLocale: "en", pages }, "/fr")
  for (const to of [
    "https://example.com/about",
    "//cdn.test/a.js",
    "/api/items?x=1",
    "/api",
    "/_hamur/image/a.png",
    "/robots.txt",
    "/nope",
  ])
    expect(link(to).to).toBe(to)
  expect(link("/about", { locale: "ar" }, true)).toEqual({ to: "/about", props: {} })
})

test("on the default locale's page a link stays unprefixed, and the client follows its route", async () => {
  const link = await serverAt({ locales, defaultLocale: "en", pages }, "/about")
  expect(link("/about").to).toBe("/about")
  const app = appContext()
  const runtime = forApp(runtimeOf({ locales, defaultLocale: "en", pages }), app, false, { path: "/ar/hawl" })
  addLinkResolver(app, i18nLinkResolver(runtime, serverRouteMatcher([])))
  expect(resolveLinkTarget(app, "/about", {}).to).toBe("/ar/hawl")
  await app.hooks.callHook("page:start", { path: "/fr", name: null, params: {}, query: {}, hash: "" } as never)
  expect(resolveLinkTarget(app, "/about", {}).to).toBe("/fr/a-propos")
})

test("under prefix every page path names its locale, so only the locale prop moves it; prefix_and_default localizes the unprefixed path", async () => {
  const prefix = await serverAt({ locales, defaultLocale: "en", pages, strategy: "prefix" }, "/fr")
  expect(prefix("/en/about").to).toBe("/en/about")
  expect(prefix("/en/about", { locale: "fr" }).to).toBe("/fr/a-propos")
  const both = await serverAt({ locales, defaultLocale: "en", pages, strategy: "prefix_and_default" }, "/fr")
  expect(both("/about").to).toBe("/fr/a-propos")
  expect(both("/about", { locale: "en" }).to).toBe("/about")
})

test("no_prefix keeps every path, and still keeps locale off the anchor", async () => {
  const link = await serverAt({ locales, defaultLocale: "en", strategy: "no_prefix" }, "/about", {
    context: { locale: "fr" },
  })
  expect(link("/about").to).toBe("/about")
  expect(link("/about", { locale: "ar" })).toEqual({ to: "/about", props: {} })
})

test("with domains a link to the host's locale stays a path and another locale's is absolute on its domain", async () => {
  const domains: I18nOptions = {
    locales: [
      { code: "en", domain: "https://example.com" },
      { code: "fr", language: "fr-FR", domain: "https://example.fr" },
    ],
    defaultLocale: "en",
    pages: { about: { fr: "/a-propos" } },
  }
  const link = await serverAt(domains, "/a-propos", { context: { locale: "fr" } })
  expect(link("/about").to).toBe("/a-propos")
  expect(link("/about", { locale: "en" }).to).toBe("https://example.com/about")
  expect(link("/about", { locale: false }).to).toBe("/about")
})

test("a path that already names a locale stays, as a language switcher writes it; an explicit locale still moves it", async () => {
  const input: I18nOptions = { locales, defaultLocale: "en", pages }
  const onEnglish = await serverAt(input, "/about")
  expect(onEnglish("/fr/a-propos").to).toBe("/fr/a-propos")
  expect(onEnglish("/fr/a-propos", { locale: "ar" }).to).toBe("/ar/hawl")
  const app = appContext()
  const runtime = forApp(runtimeOf(input), app, true)
  const route = { path: "/fr/a-propos", name: "about___fr", params: {}, query: {}, hash: "" }
  await app.hooks.callHook("page:start", route as never)
  addLinkResolver(app, i18nLinkResolver(runtime, serverRouteMatcher([])))
  expect(resolveLinkTarget(app, runtime.switchLocalePath(route, "ar"), {}).to).toBe("/ar/hawl")
  expect(resolveLinkTarget(app, "/about", {}).to).toBe("/fr/a-propos")
})

test("with a catch-all page, files and server routes stay as written while a page path is localized", async () => {
  const app = appContext()
  const runtime = forApp(
    runtimeOf({ locales, defaultLocale: "en", pages }, [
      ...records,
      { name: "slug", path: "/**:slug", file: "[...slug].tsx", children: [] },
    ]),
    app,
    true,
  )
  await app.hooks.callHook("page:start", { path: "/fr", name: null, params: {}, query: {}, hash: "" } as never)
  addLinkResolver(app, i18nLinkResolver(runtime, serverRouteMatcher(["/auth/login", "/feeds/:name", "/hooks/**:_?"])))
  const link = (to: string) => resolveLinkTarget(app, to, {}).to
  for (const to of [
    "/robots.txt",
    "/logo.svg?v=2",
    "/docs/guide.pdf",
    "/auth/login",
    "/auth/login?next=/x",
    "/feeds/news",
    "/hooks",
    "/hooks/a/b",
    "/api/x",
    "/_hamur/x",
  ])
    expect(link(to)).toBe(to)
  expect(link("/blog/post")).toBe("/fr/blog/post")
  expect(link("/auth/logout")).toBe("/fr/auth/logout")
  expect(link("/about")).toBe("/fr/a-propos")
})

test("an empty locale, as vue gives a bare <Link locale>, is the page's locale", async () => {
  const link = await serverAt({ locales, defaultLocale: "en", pages }, "/fr")
  expect(link("/about", { locale: "" })).toEqual({ to: "/fr/a-propos", props: {} })
  expect(link("/ar/hawl", { locale: "" }).to).toBe("/ar/hawl")
})

test("resolvers made from one matcher each leave server routes, files and /_hamur as written and localize a page", async () => {
  const matcher = serverRouteMatcher(["/auth/login", "/feeds/:name"])
  const resolverOn = async (path: string) => {
    const app = appContext()
    const runtime = forApp(
      runtimeOf({ locales, defaultLocale: "en", pages }, [
        ...records,
        { name: "slug", path: "/**:slug", file: "[...slug].tsx", children: [] },
      ]),
      app,
      true,
    )
    await app.hooks.callHook("page:start", { path, name: null, params: {}, query: {}, hash: "" } as never)
    addLinkResolver(app, i18nLinkResolver(runtime, matcher))
    return (to: string) => resolveLinkTarget(app, to, {}).to
  }
  for (const link of [await resolverOn("/fr"), await resolverOn("/ar")]) {
    for (const to of ["/auth/login", "/feeds/news", "/logo.svg", "/_hamur/x"]) expect(link(to)).toBe(to)
  }
  expect((await resolverOn("/fr"))("/about")).toBe("/fr/a-propos")
  expect((await resolverOn("/ar"))("/about")).toBe("/ar/hawl")
})
