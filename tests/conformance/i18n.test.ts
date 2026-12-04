import { afterAll, beforeAll, describe, test } from "bun:test"
import { buildFixture, type Fixture } from "../utils/app.ts"
import { useNoPrefix } from "../utils/i18n-no-prefix.ts"

const LIBRARIES = ["react", "vue", "preact", "svelte", "solid", "html", "angular"]
const BASE = "https://k54.test"
const LOCALES = [
  { code: "en", language: "en", label: "Date" },
  { code: "fr", language: "fr-FR", label: "Date" },
  { code: "ar", language: "ar-EG", label: "التاريخ" },
]
const DATE_OPTIONS = { dateStyle: "medium", timeStyle: "short", timeZone: "Pacific/Auckland" } as const
const BOLD = { en: "Hello <b>Ada</b>!", fr: "Bonjour <b>Ada</b> !", ar: "مرحبا <b>Ada</b>!" }
const PAGES = [
  { name: "home", paths: { en: "/", fr: "/fr", ar: "/ar" } },
  { name: "about", paths: { en: "/about", fr: "/fr/a-propos", ar: "/ar/hawl" } },
  { name: "posts-id", paths: { en: "/posts/1", fr: "/fr/posts/1", ar: "/ar/posts/1" } },
]

function same(expected: unknown, found: unknown): boolean {
  return JSON.stringify(expected) === JSON.stringify(found)
}

function expectAt(library: string, path: string, what: string, expected: unknown, found: unknown): void {
  if (!same(expected, found))
    throw new Error(
      `i18n-${library} ${path}: ${what}: expected ${JSON.stringify(expected)}, found ${JSON.stringify(found)}`,
    )
}

const root = (html: string) => html.match(/<div id="__hamur">([\s\S]*?)<\/div><script/)?.[1] ?? ""
const heading = (html: string) => root(html).match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? ""
const htmlTag = (html: string) => html.match(/<html[^>]*>/)?.[0] ?? ""
const attribute = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? null
const links = (html: string) =>
  [...html.matchAll(/<link\s[^>]*>/g)].map((match) => ({
    rel: attribute(match[0], "rel"),
    hreflang: attribute(match[0], "hreflang"),
    href: attribute(match[0], "href"),
  }))
const alternates = (html: string) =>
  links(html)
    .filter((link) => link.rel === "alternate" && link.hreflang !== null)
    .sort((a, b) => a.hreflang!.localeCompare(b.hreflang!))
const canonicals = (html: string) =>
  links(html)
    .filter((link) => link.rel === "canonical")
    .map((link) => link.href)

describe.each(LIBRARIES)("i18n-%s", (library) => {
  let app: Fixture

  const page = async (path: string, headers: Record<string, string> = {}) => {
    const response = await app.fetch(path, { headers: { accept: "text/html", ...headers }, redirect: "manual" })
    return { response, html: await response.text() }
  }

  beforeAll(async () => {
    app = await buildFixture(`i18n-${library}`)
  }, 120_000)

  afterAll(() => app.close())

  test('K54 · /fr/a-propos renders French on the server with <html lang="fr-FR">', async () => {
    const { response, html } = await page("/fr/a-propos")
    expectAt(library, "/fr/a-propos", "status", 200, response.status)
    expectAt(library, "/fr/a-propos", "<html lang>", "fr-FR", attribute(htmlTag(html), "lang"))
    expectAt(library, "/fr/a-propos", "<html dir>", "ltr", attribute(htmlTag(html), "dir"))
    expectAt(library, "/fr/a-propos", "h1", "À propos", heading(html))
  })

  test('K54 · <Link to="/about"> on /fr renders href="/fr/a-propos" on the server, and the switcher links are as written', async () => {
    const { html } = await page("/fr")
    const hrefs = [...root(html).matchAll(/<a\s[^>]*>/g)].map((match) => ({
      href: attribute(match[0], "href"),
      locale: attribute(match[0], "locale"),
    }))
    expectAt(
      library,
      "/fr",
      "the hrefs of the nav links",
      ["/", "/fr", "/ar", "/fr/a-propos"],
      hrefs.slice(0, 4).map((link) => link.href),
    )
    expectAt(
      library,
      "/fr",
      "locale attributes",
      [],
      hrefs.filter((link) => link.locale !== null),
    )
  })

  test('K54 · /ar/hawl renders Arabic on the server with lang="ar-EG" dir="rtl"', async () => {
    const { response, html } = await page("/ar/hawl")
    expectAt(library, "/ar/hawl", "status", 200, response.status)
    expectAt(library, "/ar/hawl", "<html lang>", "ar-EG", attribute(htmlTag(html), "lang"))
    expectAt(library, "/ar/hawl", "<html dir>", "rtl", attribute(htmlTag(html), "dir"))
    expectAt(library, "/ar/hawl", "h1", "حول", heading(html))
  })

  test('K54 · the default locale has no prefix and renders English with lang="en"', async () => {
    const { html } = await page("/about")
    expectAt(library, "/about", "<html lang>", "en", attribute(htmlTag(html), "lang"))
    expectAt(library, "/about", "h1", "About", heading(html))
  })

  for (const { name, paths } of PAGES) {
    for (const locale of LOCALES) {
      const path = paths[locale.code as keyof typeof paths]

      test(`K54 · ${path} has the three absolute hreflang links, x-default, and a canonical without query (${name})`, async () => {
        const { html } = await page(`${path}?utm=k54#frag`)
        const expected = [
          ...LOCALES.map((entry) => ({
            rel: "alternate",
            hreflang: entry.language,
            href: `${BASE}${paths[entry.code as keyof typeof paths]}`,
          })),
          { rel: "alternate", hreflang: "x-default", href: `${BASE}${paths.en}` },
        ].sort((a, b) => a.hreflang.localeCompare(b.hreflang))
        expectAt(library, path, "hreflang links", expected, alternates(html))
        expectAt(library, path, "canonical", [`${BASE}${path}`], canonicals(html))
      })

      test(`K54 · ${path} is reciprocal: every alternate it lists lists the same set (${name})`, async () => {
        const first = alternates((await page(path)).html)
        for (const link of first) {
          const target = new URL(link.href!)
          expectAt(library, path, `alternate ${link.hreflang} origin`, BASE, target.origin)
          const other = await page(target.pathname)
          expectAt(library, target.pathname, `hreflang links as listed by ${path}`, first, alternates(other.html))
        }
      })
    }
  }

  test("K54 · /fr/posts/1 passes the French text of the loader's handler through useTranslation(event)", async () => {
    const { html } = await page("/fr/posts/1")
    expectAt(
      library,
      "/fr/posts/1",
      "visible text",
      ["Article", "Post 1", "Loader: Bonjour depuis le loader"],
      [...root(html).matchAll(/<(?:h1|p)>([\s\S]*?)<\/(?:h1|p)>/g)].map((match) => match[1]!),
    )
  })

  for (const locale of LOCALES) {
    const path = PAGES[0]!.paths[locale.code as keyof (typeof PAGES)[0]["paths"]]
    test(`K54 · t.rich("home.bold", { name: "Ada" }, { b }) renders <b>Ada</b> inside the sentence on ${path}`, async () => {
      const { html } = await page(path)
      const lines = [...root(html).matchAll(/<p>([\s\S]*?)<\/p>/g)].map((match) =>
        match[1]!.replace(/<!--[\s\S]*?-->/g, "").replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, ""),
      )
      expectAt(library, path, "rich line", BOLD[locale.code as keyof typeof BOLD], lines[1])
    })

    test(`K54 · ${path} prints the d() text of Date.UTC(2026, 0, 2, 23, 30) in Pacific/Auckland`, async () => {
      const { html } = await page(path)
      const expected = new Intl.DateTimeFormat(locale.language, DATE_OPTIONS).format(Date.UTC(2026, 0, 2, 23, 30))
      const lines = [...root(html).matchAll(/<p>([\s\S]*?)<\/p>/g)].map((match) =>
        match[1]!.replace(/<!--[\s\S]*?-->/g, "").replace(/&nbsp;|&#160;|&#xa0;/gi, "\u00a0"),
      )
      expectAt(library, path, "date line", `${locale.label}: ${expected}`, lines[0])
    })
  }

  test("K54 · / with Accept-Language: fr and no cookie answers 302 to /fr with Vary and Cache-Control", async () => {
    const { response } = await page("/", { "accept-language": "fr" })
    expectAt(library, "/", "status", 302, response.status)
    expectAt(library, "/", "location", "/fr", response.headers.get("location"))
    expectAt(library, "/", "vary", "Cookie, Accept-Language", response.headers.get("vary"))
    expectAt(library, "/", "cache-control", "private, no-store", response.headers.get("cache-control"))
  })

  test("K54 · / without Accept-Language renders English", async () => {
    const { response, html } = await page("/")
    expectAt(library, "/", "status", 200, response.status)
    expectAt(library, "/", "<html lang>", "en", attribute(htmlTag(html), "lang"))
    expectAt(library, "/", "h1", "Home", heading(html))
  })

  test("K54 · /fr/nope answers 404 with the French error page", async () => {
    const { response, html } = await page("/fr/nope")
    expectAt(library, "/fr/nope", "status", 404, response.status)
    expectAt(library, "/fr/nope", "h1", "Page introuvable", heading(html))
  })

  test("K54 · /nope answers 404 with the English error page", async () => {
    const { response, html } = await page("/nope")
    expectAt(library, "/nope", "status", 404, response.status)
    expectAt(library, "/nope", "h1", "Page not found", heading(html))
  })
})

describe.each(LIBRARIES)("i18n-%s · no_prefix", (library) => {
  let app: Fixture

  const page = async (path: string, headers: Record<string, string> = {}) => {
    const response = await app.fetch(path, { headers: { accept: "text/html", ...headers }, redirect: "manual" })
    return { response, html: await response.text() }
  }

  beforeAll(async () => {
    app = await buildFixture(`i18n-${library}`, { prepare: useNoPrefix })
  }, 120_000)

  afterAll(() => app.close())

  test('K54 · /about with Accept-Language: fr renders French with <html lang="fr-FR"> and Vary', async () => {
    const { response, html } = await page("/about", { "accept-language": "fr" })
    expectAt(library, "/about", "status", 200, response.status)
    expectAt(library, "/about", "<html lang>", "fr-FR", attribute(htmlTag(html), "lang"))
    expectAt(library, "/about", "h1", "À propos", heading(html))
    const vary = response.headers.get("vary") ?? ""
    expectAt(library, "/about", "vary", [true, true], [vary.includes("Cookie"), vary.includes("Accept-Language")])
  })

  test('K54 · /about with Accept-Language: ar renders Arabic with lang="ar-EG" dir="rtl"', async () => {
    const { html } = await page("/about", { "accept-language": "ar" })
    expectAt(library, "/about", "<html lang>", "ar-EG", attribute(htmlTag(html), "lang"))
    expectAt(library, "/about", "<html dir>", "rtl", attribute(htmlTag(html), "dir"))
    expectAt(library, "/about", "h1", "حول", heading(html))
  })

  test("K54 · the cookie hamur_locale=en wins over Accept-Language: fr, and no header renders English", async () => {
    const cookie = await page("/about", { cookie: "hamur_locale=en", "accept-language": "fr" })
    expectAt(library, "/about", "<html lang> with the cookie", "en", attribute(htmlTag(cookie.html), "lang"))
    expectAt(library, "/about", "h1 with the cookie", "About", heading(cookie.html))
    const plain = await page("/")
    expectAt(library, "/", "<html lang>", "en", attribute(htmlTag(plain.html), "lang"))
    expectAt(library, "/", "h1", "Home", heading(plain.html))
  })

  test("K54 · /about writes no hreflang link and one canonical without a locale", async () => {
    const { html } = await page("/about?utm=k54", { "accept-language": "fr" })
    expectAt(library, "/about", "hreflang links", [], alternates(html))
    expectAt(library, "/about", "canonical", [`${BASE}/about`], canonicals(html))
  })

  test("K54 · /posts/1 passes the locale of the request through useTranslation(event)", async () => {
    const { html } = await page("/posts/1", { "accept-language": "fr" })
    expectAt(
      library,
      "/posts/1",
      "visible text",
      ["Article", "Post 1", "Loader: Bonjour depuis le loader"],
      [...root(html).matchAll(/<(?:h1|p)>([\s\S]*?)<\/(?:h1|p)>/g)].map((match) => match[1]!),
    )
  })
})
