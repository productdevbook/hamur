import { afterEach, expect, test } from "bun:test"
import type { ResolvedRoute } from "hamur/adapter"
import { createHead } from "hamur/adapter"
import type { AppContext, Head, HeadDocument, HeadElement } from "hamur/app"
import "../../../hamur/src/app/head-noindex.ts"
import { resolveOptions } from "../options.ts"
import { applyLocaleHead, commitLocaleHead } from "./head.ts"
import { createI18nRuntime, forApp } from "./locale.ts"

const options = resolveOptions({
  locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
  defaultLocale: "en",
})
const routes = {
  about: { en: "/about", fr: "/fr/a-propos", ar: "/ar/hawl" },
  index: { en: "/", fr: "/fr", ar: "/ar" },
}

const runtime = () =>
  createI18nRuntime({
    locales: options.locales,
    defaultLocale: "en",
    strategy: options.strategy,
    cookie: false,
    baseURL: "/",
    copies: ["fr", "ar"],
    routes,
  })

const route = (name: string, path: string, extra: Partial<ResolvedRoute> = {}) =>
  ({ name, path, fullPath: path, params: {}, query: {}, hash: "", meta: {}, matched: [], ...extra }) as ResolvedRoute

const appOf = (siteUrl: string | undefined, baseURL = "/", noindex = false) => {
  const head = createHead({ noindex })
  const app = {
    i18n: runtime(),
    head,
    config: { public: {}, site: { url: siteUrl }, runtimeApp: { baseURL, buildAssetsDir: "/_hamur/" } },
  } as unknown as AppContext
  return { app, head: head as Head }
}

const rendered = (head: Head) => head.render()

test("an error page keeps lang, dir and og:locale and gets no hreflang or canonical link", () => {
  const { app, head } = appOf("https://example.com")
  applyLocaleHead(app, route("about___fr", "/fr/a-propos"))
  applyLocaleHead(app, route("about___fr", "/fr/a-propos"), true)
  const out = rendered(head)
  expect(out.htmlAttrs).toContain('lang="fr-FR"')
  const html = out.head.join("\n")
  expect(html).toContain('property="og:locale" content="fr_FR"')
  expect(html).not.toContain("hreflang")
  expect(html).not.toContain("canonical")
  applyLocaleHead(app, route("about", "/about"))
  expect(rendered(head).head.join("\n")).toContain('rel="canonical" href="https://example.com/about"')
})

test("a French page under /docs/ gets lang, dir, reciprocal hreflang, canonical and og:locale", () => {
  const { app, head } = appOf("https://example.com", "/docs/")
  applyLocaleHead(app, route("about___fr", "/fr/a-propos", { query: { x: "1" }, hash: "#h" }))
  const out = rendered(head)
  expect(out.htmlAttrs).toContain('lang="fr-FR"')
  expect(out.htmlAttrs).toContain('dir="ltr"')
  const html = out.head.join("\n")
  expect(html).toContain('hreflang="en" href="https://example.com/docs/about"')
  expect(html).toContain('hreflang="fr-FR" href="https://example.com/docs/fr/a-propos"')
  expect(html).toContain('hreflang="ar-EG" href="https://example.com/docs/ar/hawl"')
  expect(html).toContain('hreflang="x-default" href="https://example.com/docs/about"')
  expect(html).toMatch(/rel="canonical"[^>]*href="https:\/\/example.com\/docs\/fr\/a-propos"/)
  expect(html).toContain('property="og:locale" content="fr_FR"')
  expect(html).toContain('property="og:locale:alternate" content="en"')
  expect(html).toContain('property="og:locale:alternate" content="ar_EG"')
  expect(html).not.toContain("x=1")
})

test("a noindex page keeps lang, dir, og:locale and the canonical and has no hreflang or og:locale:alternate", () => {
  const { app, head } = appOf("https://example.com")
  applyLocaleHead(app, route("about___fr", "/fr/a-propos"))
  head.push({ meta: [{ name: "robots", content: "noindex, follow" }] })
  const out = rendered(head)
  expect(out.htmlAttrs).toContain('lang="fr-FR"')
  const html = out.head.join("\n")
  expect(html).toContain('property="og:locale" content="fr_FR"')
  expect(html).toContain('rel="canonical" href="https://example.com/fr/a-propos"')
  expect(html).not.toContain("hreflang")
  expect(html).not.toContain("og:locale:alternate")
})

test("a page under a noindex route rule has no hreflang or og:locale:alternate", () => {
  const { app, head } = appOf("https://example.com", "/", true)
  applyLocaleHead(app, route("about___fr", "/fr/a-propos"))
  const html = rendered(head).head.join("\n")
  expect(html).toContain('property="og:locale" content="fr_FR"')
  expect(html).toContain('rel="canonical" href="https://example.com/fr/a-propos"')
  expect(html).not.toContain("hreflang")
  expect(html).not.toContain("og:locale:alternate")
})

test("an indexable page keeps the reciprocal set", () => {
  const { app, head } = appOf("https://example.com")
  applyLocaleHead(app, route("about___fr", "/fr/a-propos"))
  head.push({ meta: [{ name: "robots", content: "index, follow" }] })
  const html = rendered(head).head.join("\n")
  expect(html.match(/hreflang=/g)).toHaveLength(4)
  expect(html.match(/og:locale:alternate/g)).toHaveLength(2)
})

test("the Arabic page is rtl", () => {
  const { app, head } = appOf("https://example.com")
  applyLocaleHead(app, route("index___ar", "/ar"))
  expect(rendered(head).htmlAttrs).toContain('dir="rtl"')
})

test("navigations patch the one entry", () => {
  const { app, head } = appOf("https://example.com")
  applyLocaleHead(app, route("about", "/about"))
  applyLocaleHead(app, route("about___fr", "/fr/a-propos"))
  applyLocaleHead(app, route("index___ar", "/ar"))
  const out = rendered(head)
  expect(out.htmlAttrs).toContain('lang="ar-EG"')
  expect(out.head.filter((tag) => tag.includes('rel="canonical"'))).toHaveLength(1)
  expect(out.head.filter((tag) => tag.includes('property="og:locale"'))).toHaveLength(1)
  expect(out.head.filter((tag) => tag.includes('hreflang="x-default"'))).toHaveLength(1)
  expect(out.head.join("\n")).toContain('rel="canonical" href="https://example.com/ar"')
})

test("a page's own canonical wins", () => {
  const { app, head } = appOf("https://example.com")
  applyLocaleHead(app, route("about", "/about"))
  head.push({ link: [{ rel: "canonical", href: "https://example.com/own" }] })
  const html = rendered(head).head.join("\n")
  expect(html).toContain('href="https://example.com/own"')
  expect(html.match(/rel="canonical"/g)).toHaveLength(1)
})

test("without site.url only lang, dir and og:locale are written", () => {
  const { app, head } = appOf(undefined)
  applyLocaleHead(app, route("about___fr", "/fr/a-propos"))
  const html = rendered(head).head.join("\n")
  expect(html).not.toContain("hreflang")
  expect(html).not.toContain("canonical")
  expect(html).toContain('property="og:locale" content="fr_FR"')
})

test("under no_prefix lang, dir and og:locale follow the request's locale, and no hreflang or og:locale:alternate is written", () => {
  const head = createHead()
  const hooks = { hook: () => {} }
  const app = {
    head,
    hooks,
    modulePayload: {},
    event: { context: { locale: "ar" } },
    config: {
      public: {},
      site: { url: "https://example.com" },
      runtimeApp: { baseURL: "/", buildAssetsDir: "/_hamur/" },
    },
  } as unknown as AppContext
  const base = createI18nRuntime({
    locales: options.locales,
    defaultLocale: "en",
    strategy: "no_prefix",
    cookie: "hamur_locale",
    baseURL: "/",
    copies: [],
    routes: {},
  })
  ;(app as AppContext & { i18n: unknown }).i18n = forApp(base, app, true)
  applyLocaleHead(app, route("about", "/about", { query: { x: "1" } }))
  const out = rendered(head as Head)
  expect(out.htmlAttrs).toContain('lang="ar-EG"')
  expect(out.htmlAttrs).toContain('dir="rtl"')
  const html = out.head.join("\n")
  expect(html).toContain('property="og:locale" content="ar_EG"')
  expect(html).not.toContain("og:locale:alternate")
  expect(html).not.toContain("hreflang")
  expect(html).toMatch(/rel="canonical"[^>]*href="https:\/\/example.com\/about"/)
})

interface FakeElement extends HeadElement {
  attrs: Map<string, string>
  parent: FakeElement | undefined
  children: FakeElement[]
  append(child: HeadElement): void
  prepend(child: HeadElement): void
  querySelectorAll(selector: string): FakeElement[]
}

function fakeElement(tagName: string): FakeElement {
  const attrs = new Map<string, string>()
  const el: FakeElement = {
    tagName: tagName.toUpperCase(),
    textContent: "",
    attrs,
    parent: undefined,
    children: [],
    getAttributeNames: () => [...attrs.keys()],
    getAttribute: (name) => attrs.get(name) ?? null,
    setAttribute: (name, value) => void attrs.set(name, String(value)),
    removeAttribute: (name) => void attrs.delete(name),
    remove() {
      if (el.parent) el.parent.children.splice(el.parent.children.indexOf(el), 1)
      el.parent = undefined
    },
    append(child) {
      ;(child as FakeElement).parent = el
      el.children.push(child as FakeElement)
    },
    prepend(child) {
      ;(child as FakeElement).parent = el
      el.children.unshift(child as FakeElement)
    },
    querySelectorAll: (selector) => el.children.filter((child) => child.attrs.has(selector.slice(1, -1))),
  }
  return el
}

const fakeDocument = () => {
  const doc = {
    title: "",
    head: fakeElement("head"),
    documentElement: fakeElement("html"),
    body: fakeElement("body"),
    createElement: fakeElement,
  }
  return doc satisfies HeadDocument
}

afterEach(() => {
  delete (globalThis as { document?: unknown }).document
})

test("commitLocaleHead writes lang and the canonical to the document after a navigation", () => {
  const doc = fakeDocument()
  ;(globalThis as { document?: unknown }).document = doc
  const { app } = appOf("https://example.com")
  app.head = createHead({ document: doc })
  applyLocaleHead(app, route("about___fr", "/fr/a-propos"))
  commitLocaleHead(app)
  const canonical = () => doc.head.children.find((el) => el.getAttribute("rel") === "canonical")?.getAttribute("href")
  expect([doc.documentElement.getAttribute("lang"), canonical()]).toEqual(["fr-FR", "https://example.com/fr/a-propos"])
  applyLocaleHead(app, route("about", "/about"))
  commitLocaleHead(app)
  expect([doc.documentElement.getAttribute("lang"), canonical()]).toEqual(["en", "https://example.com/about"])
  const own = app.head.push({ link: [{ rel: "canonical", href: "https://example.com/own" }] })
  commitLocaleHead(app)
  expect(canonical()).toBe("https://example.com/own")
  own.dispose()
})

test("commitLocaleHead does nothing without a document", () => {
  const { app, head } = appOf("https://example.com")
  applyLocaleHead(app, route("about", "/about"))
  expect(() => commitLocaleHead(app)).not.toThrow()
  expect(rendered(head).htmlAttrs).toContain('lang="en"')
})

test("with domains each hreflang and the canonical take their locale's domain, without site.url", () => {
  const head = createHead()
  const base = {
    locales: options.locales.slice(0, 2),
    defaultLocale: "en",
    strategy: options.strategy,
    cookie: false as const,
    baseURL: "/",
    copies: [],
    routes: { about: { en: "/about", fr: "/a-propos" } },
  }
  const i18n = createI18nRuntime({ ...base, domains: { en: "https://example.com", fr: "https://example.fr" } })
  const app = {
    head,
    modulePayload: {},
    event: { context: { locale: "fr" } },
    hooks: { hook: () => {} },
    config: { public: {}, site: {}, runtimeApp: { baseURL: "/docs/", buildAssetsDir: "/_hamur/" } },
  } as unknown as AppContext
  ;(app as AppContext & { i18n: unknown }).i18n = forApp(i18n, app, true)
  applyLocaleHead(app, route("about___fr", "/a-propos"))
  const out = (head as Head).render()
  expect(out.htmlAttrs).toContain('lang="fr-FR"')
  const html = out.head.join("\n")
  expect(html).toContain('hreflang="en" href="https://example.com/docs/about"')
  expect(html).toContain('hreflang="fr-FR" href="https://example.fr/docs/a-propos"')
  expect(html).toContain('hreflang="x-default" href="https://example.com/docs/about"')
  expect(html).toMatch(/rel="canonical"[^>]*href="https:\/\/example.fr\/docs\/a-propos"/)
})

test("a copy that is false has no hreflang and no og:locale:alternate; switchLocalePath still names it", () => {
  const head = createHead()
  const app = {
    head,
    config: {
      public: {},
      site: { url: "https://example.com" },
      runtimeApp: { baseURL: "/", buildAssetsDir: "/_hamur/" },
    },
  } as unknown as AppContext
  const i18n = createI18nRuntime({
    locales: options.locales,
    defaultLocale: "en",
    strategy: options.strategy,
    cookie: false,
    baseURL: "/",
    copies: ["fr", "ar"],
    routes: { blog: { en: "/blog", fr: "/fr/blog", ar: "/ar/blog" } },
    missing: { blog: ["fr"] },
  })
  ;(app as AppContext & { i18n: unknown }).i18n = i18n
  expect(i18n.switchLocalePath({ path: "/blog", name: "blog", params: {}, query: {}, hash: "" }, "fr")).toBe("/fr/blog")
  applyLocaleHead(app, route("blog", "/blog"))
  const html = rendered(head as Head).head.join("\n")
  expect(html).toContain('hreflang="ar-EG" href="https://example.com/ar/blog"')
  expect(html).toContain('hreflang="en" href="https://example.com/blog"')
  expect(html).not.toContain('hreflang="fr-FR"')
  expect(html).not.toContain('content="fr_FR"')
  expect(html).toMatch(/rel="canonical"[^>]*href="https:\/\/example.com\/blog"/)
})
