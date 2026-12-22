import { describe, expect, test } from "bun:test"
import type { HamurEvent } from "hamur/server"
import { resolveOptions } from "../options.ts"
import { createMatcher, type RouteTable } from "./match.ts"
import {
  allRedirect as directAll,
  redirectAnswer,
  rootRedirect as directRoot,
  type AllRedirectConfig,
  type RootRedirectConfig,
} from "./redirect.ts"

const { locales } = resolveOptions({
  locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
  defaultLocale: "en",
})
const config = (extra: Partial<RootRedirectConfig> = {}): RootRedirectConfig => ({
  locales,
  defaultLocale: "en",
  strategy: "prefix_except_default",
  cookie: "hamur_locale",
  baseURL: "/",
  ...extra,
})

function event(
  url: string,
  headers: Record<string, string> = {},
  context: Record<string, unknown> = {},
  method = "GET",
): HamurEvent {
  const request = new Request(new URL(url, "http://localhost"), { method, headers })
  return {
    request,
    url: new URL(request.url),
    method,
    params: {},
    context,
    response: { status: 200, headers: new Headers() },
    waitUntil() {},
    runtime: { name: "test" },
  } as unknown as HamurEvent
}

const PRIVATE = { vary: "Cookie, Accept-Language", "cache-control": "private, no-store" }

type Answer = (event: HamurEvent, config: RootRedirectConfig, origin?: string) => Response | undefined

describe.each<
  [string, Answer, (event: HamurEvent, config: AllRedirectConfig, origin?: string) => Response | undefined]
>([
  ["rootRedirect and allRedirect", directRoot, directAll],
  ["i18nRedirect over redirectAnswer with detect.redirect false", redirectAnswer, redirectAnswer],
])("%s", (_label, rootRedirect, allRedirect) => {
  test("prefix_except_default: Accept-Language fr answers 302 to /fr, private and varying", () => {
    const response = rootRedirect(event("/", { "accept-language": "fr" }), config())!
    expect(response.status).toBe(302)
    expect(Object.fromEntries(response.headers)).toEqual({ location: "/fr", ...PRIVATE })
  })

  test("prefix_except_default: the query is kept and app.baseURL leads", () => {
    expect(
      rootRedirect(event("/docs/?q=1", { "accept-language": "ar" }), config({ baseURL: "/docs/" }))!.headers.get(
        "location",
      ),
    ).toBe("/docs/ar?q=1")
  })

  test("prefix_except_default: a cookie of the default, or no header, lets the page render with the headers set on the event", () => {
    for (const headers of [{ cookie: "hamur_locale=en", "accept-language": "fr" }, {}] as Record<string, string>[]) {
      const e = event("/", headers)
      expect(rootRedirect(e, config())).toBeUndefined()
      expect(Object.fromEntries(e.response.headers)).toEqual(PRIVATE)
    }
  })

  test("a cookie that is not a code falls to the header; detect.cookie false reads no cookie", () => {
    expect(
      rootRedirect(event("/", { cookie: "hamur_locale=xx", "accept-language": "fr" }), config())!.headers.get(
        "location",
      ),
    ).toBe("/fr")
    expect(rootRedirect(event("/", { cookie: "hamur_locale=ar" }), config({ cookie: false }))).toBeUndefined()
    expect(rootRedirect(event("/", { cookie: "hamur_locale=ar" }), config())!.headers.get("location")).toBe("/ar")
  })

  test("prefix: Accept-Language ar answers 302 to /ar", () => {
    const response = rootRedirect(event("/", { "accept-language": "ar" }), config({ strategy: "prefix" }))!
    expect([response.status, response.headers.get("location")]).toEqual([302, "/ar"])
  })

  test("prefix: no locale answers 200 with the locale root page", async () => {
    const response = rootRedirect(
      event("/", {}, { nonce: "n0nce" }),
      config({ strategy: "prefix" }),
      "https://example.com",
    )!
    expect(response.status).toBe(200)
    expect(Object.fromEntries(response.headers)).toEqual({ "content-type": "text/html; charset=utf-8", ...PRIVATE })
    const html = await response.text()
    expect(html).toContain('<meta http-equiv="refresh" content="0; url=/en">')
    expect(html).toContain('<link rel="canonical" href="https://example.com/en">')
    for (const code of ["en", "fr", "ar"]) expect(html).toContain(`<a href="/${code}"`)
    expect(html).toContain('<script nonce="n0nce">')
    expect(html).toContain("location.replace")
  })

  test("prefix: without site.url or nonce the page has no canonical and a bare script; HEAD has no body", async () => {
    const html = await rootRedirect(event("/"), config({ strategy: "prefix" }))!.text()
    expect(html).not.toContain("canonical")
    expect(html).toContain("<script>")
    expect(await rootRedirect(event("/", {}, {}, "HEAD"), config({ strategy: "prefix" }))!.text()).toBe("")
  })

  test("the locale root page script picks from the cookie, then navigator.languages", () => {
    const html = rootRedirect(event("/"), config({ strategy: "prefix", baseURL: "/docs/" }))!
    const run = async (cookie: string, languages: string[], search = "") => {
      const script = /<script>([\s\S]*?)<\/script>/.exec(await html.clone().text())![1]!
      let target = ""
      new Function("document", "navigator", "location", script)(
        { cookie },
        { languages },
        { search, replace: (to: string) => (target = to) },
      )
      return target
    }
    return Promise.all([
      run("", ["fr-CA", "en"]).then((to) => expect(to).toBe("/docs/fr")),
      run("a=1; hamur_locale=ar", ["fr"]).then((to) => expect(to).toBe("/docs/ar")),
      run("", ["de"]).then((to) => expect(to).toBe("/docs/en")),
      run("", ["fr"], "?q=1&r=2").then((to) => expect(to).toBe("/docs/fr?q=1&r=2")),
    ])
  })

  test("the locale root page keeps the query in its refresh, and its script is the same for every query", async () => {
    const page = (url: string) =>
      rootRedirect(event(url), config({ strategy: "prefix" }), "https://example.com")!.text()
    const [plain, asked] = await Promise.all([page("/"), page("/?q=1&r=2")])
    expect(asked).toContain('<meta http-equiv="refresh" content="0; url=/en?q=1&#38;r=2">')
    expect(asked).toContain('<link rel="canonical" href="https://example.com/en">')
    const script = /<script>[\s\S]*?<\/script>/
    expect(script.exec(asked)![0]).toBe(script.exec(plain)![0])
  })

  test("prefix with redirectToDefaultLocale: no cookie and no usable header answers 302 to the default locale, private and varying", () => {
    const prefix = config({ strategy: "prefix", redirectToDefaultLocale: true })
    for (const headers of [{}, { "accept-language": "de" }] as Record<string, string>[]) {
      const response = rootRedirect(event("/", headers), prefix)!
      expect(response.status).toBe(302)
      expect(Object.fromEntries(response.headers)).toEqual({ location: "/en", ...PRIVATE })
    }
    expect(rootRedirect(event("/", {}), { ...prefix, baseURL: "/docs/" })!.headers.get("location")).toBe("/docs/en")
  })

  test("prefix with redirectToDefaultLocale: a target answers as without it", () => {
    const prefix = config({ strategy: "prefix", redirectToDefaultLocale: true })
    expect(rootRedirect(event("/", { "accept-language": "ar" }), prefix)!.headers.get("location")).toBe("/ar")
  })

  test("prefix_and_default redirects like prefix_except_default", () => {
    const both = config({ strategy: "prefix_and_default" })
    expect(rootRedirect(event("/", { "accept-language": "fr" }), both)!.headers.get("location")).toBe("/fr")
    expect(rootRedirect(event("/", {}), both)).toBeUndefined()
  })

  test("no_prefix answers nothing: the page / renders", () => {
    const e = event("/", { "accept-language": "fr" })
    expect(rootRedirect(e, config({ strategy: "no_prefix" }))).toBeUndefined()
    expect(Object.fromEntries(e.response.headers)).toEqual({})
  })

  describe("detect.redirect: all", () => {
    const html = { accept: "text/html,application/xhtml+xml" }
    const except = {
      copies: ["fr", "ar"],
      routes: {
        index: { en: "/", fr: "/fr", ar: "/ar" },
        about: { en: "/about", fr: "/fr/a-propos", ar: "/ar/hawl" },
        post: { en: "/posts/:id", fr: "/fr/articles/:id", ar: "/ar/posts/:id" },
      },
    }
    const withPrefix = {
      copies: ["en", "fr", "ar"],
      routes: {
        index: { en: "/en", fr: "/fr", ar: "/ar" },
        about: { en: "/en/about", fr: "/fr/a-propos", ar: "/ar/hawl" },
      },
    }
    const all = (table: RouteTable = except, extra: Partial<AllRedirectConfig> = {}): AllRedirectConfig => ({
      ...config(),
      copies: table.copies,
      matcher: createMatcher(table),
      ...extra,
    })
    const prefixed = (extra: Partial<AllRedirectConfig> = {}) => all(withPrefix, { strategy: "prefix", ...extra })

    test("an unprefixed page answers 302 to the target's copy, query kept, private and varying", () => {
      const response = allRedirect(event("/about?x=1", { ...html, "accept-language": "fr" }), all())!
      expect(response.status).toBe(302)
      expect(Object.fromEntries(response.headers)).toEqual({ location: "/fr/a-propos?x=1", ...PRIVATE })
      expect(allRedirect(event("/posts/7", { ...html, "accept-language": "fr" }), all())!.headers.get("location")).toBe(
        "/fr/articles/7",
      )
      expect(
        allRedirect(
          event("/docs/about", { ...html, "accept-language": "ar" }),
          all(except, { baseURL: "/docs/" }),
        )!.headers.get("location"),
      ).toBe("/docs/ar/hawl")
    })

    test("the cookie wins over the header; a cookie of the default and no target render the page, varying", () => {
      expect(
        allRedirect(
          event("/about", { ...html, cookie: "hamur_locale=ar", "accept-language": "fr" }),
          all(),
        )!.headers.get("location"),
      ).toBe("/ar/hawl")
      for (const headers of [
        { cookie: "hamur_locale=en", "accept-language": "fr" },
        {},
        { "accept-language": "de" },
      ] as Record<string, string>[]) {
        const e = event("/about", { ...html, ...headers })
        expect(allRedirect(e, all())).toBeUndefined()
        expect(Object.fromEntries(e.response.headers)).toEqual(PRIVATE)
      }
    })

    test("a prefixed path, /api, /_hamur, a file, a non-HTML Accept and an unknown path are untouched", () => {
      const fr = { "accept-language": "fr" }
      for (const [path, headers] of [
        ["/fr/a-propos", html],
        ["/api/about", html],
        ["/_hamur/i18n/fr", html],
        ["/about.png", html],
        ["/about", { accept: "application/json" }],
        ["/about", { accept: "*/*" }],
        ["/about", {}],
        ["/nothing", html],
      ] as [string, Record<string, string>][]) {
        const e = event(path, { ...headers, ...fr })
        expect(allRedirect(e, all())).toBeUndefined()
        expect(Object.fromEntries(e.response.headers)).toEqual({})
      }
    })

    test("/ answers as the root redirect, and no_prefix answers nothing", () => {
      expect(allRedirect(event("/", { ...html, "accept-language": "fr" }), all())!.headers.get("location")).toBe("/fr")
      expect(
        allRedirect(event("/about", { ...html, "accept-language": "fr" }), all(except, { strategy: "no_prefix" })),
      ).toBeUndefined()
    })

    test("prefix: an unprefixed path answers 302 to the target's copy, else to the default locale's", () => {
      expect(
        allRedirect(event("/about", { ...html, "accept-language": "ar" }), prefixed())!.headers.get("location"),
      ).toBe("/ar/hawl")
      const response = allRedirect(event("/about?x=1", html), prefixed())!
      expect(response.status).toBe(302)
      expect(Object.fromEntries(response.headers)).toEqual({ location: "/en/about?x=1", ...PRIVATE })
      expect(allRedirect(event("/a-propos", html), prefixed())!.headers.get("location")).toBe("/en/about")
      expect(allRedirect(event("/en/about", { ...html, "accept-language": "fr" }), prefixed())).toBeUndefined()
      expect(allRedirect(event("/nothing", html), prefixed())).toBeUndefined()
    })

    test("prefix_and_default: a target of the default renders the unprefixed page", () => {
      const both = all(except, { strategy: "prefix_and_default" })
      expect(allRedirect(event("/about", { ...html, "accept-language": "en" }), both)).toBeUndefined()
      expect(allRedirect(event("/about", { ...html, "accept-language": "fr" }), both)!.headers.get("location")).toBe(
        "/fr/a-propos",
      )
    })
  })

  describe("detect.redirect all and a copy that is false", () => {
    const table: RouteTable = {
      copies: ["fr"],
      routes: { blog: { en: "/blog", fr: "/fr/blog" }, about: { en: "/about", fr: "/fr/about" } },
      missing: { blog: ["fr"] },
    }
    const html = { accept: "text/html", "accept-language": "fr" }
    const all: AllRedirectConfig = {
      ...config(),
      copies: table.copies,
      matcher: createMatcher(table),
      missing: table.missing,
    }

    test("a page missing in the target locale is not redirected; another page still is", () => {
      expect(allRedirect(event("/blog", html), all)).toBeUndefined()
      expect(allRedirect(event("/about", html), all)!.headers.get("location")).toBe("/fr/about")
    })
  })
})

describe("a signed URL", () => {
  const expires = (seconds: number) => Math.floor(Date.now() / 1000) + seconds
  const signed = (path: string, seconds = 60) => `${path}?expires=${expires(seconds)}&signature=${"A".repeat(43)}`
  const french = { accept: "text/html", "accept-language": "fr" }
  const table: RouteTable = { copies: ["fr"], routes: { about: { en: "/about", fr: "/fr/about" } } }
  const all: AllRedirectConfig = { ...config(), copies: table.copies, matcher: createMatcher(table) }

  test("is left to its page, by root and all, with no header of the redirect", () => {
    for (const [path, to] of [
      ["/", config()],
      ["/", config({ strategy: "prefix_and_default" })],
      ["/", all],
      ["/about", all],
    ] as const) {
      const request = event(signed(path), french)
      expect(redirectAnswer(request, to)).toBeUndefined()
      expect([...request.response.headers]).toEqual([])
    }
  })

  test("that expired or is malformed is redirected as any other", () => {
    for (const url of [signed("/", -1), signed("/").slice(0, -1), `/?signature=${"A".repeat(43)}`])
      expect(redirectAnswer(event(url, french), config())?.status).toBe(302)
  })

  test("is still redirected under prefix, where no page answers without a prefix", () => {
    const response = redirectAnswer(event(signed("/"), french), config({ strategy: "prefix" }))!
    expect(response.headers.get("location")).toStartWith("/fr?expires=")
  })
})
