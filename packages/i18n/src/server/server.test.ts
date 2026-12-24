import { describe, expect, mock, test } from "bun:test"
import { isRewrite } from "hamur/app"
import type { HamurEvent } from "hamur/server"
import type { HamurLocale } from "../types.ts"
import { messageStore } from "../runtime/messages.ts"
import { createServerI18n, localePathOf, translationOf } from "./context.ts"

const locales = [
  { code: "en", language: "en", dir: "ltr" as const, name: "English" },
  { code: "fr", language: "fr-FR", dir: "ltr" as const, name: "Français" },
]
const config = {
  locales,
  defaultLocale: "en",
  strategy: "prefix_except_default" as const,
  cookie: "hamur_locale",
  copies: ["fr"],
  routes: {},
  baseURL: "/",
}

function eventOf(url: string, headers: Record<string, string> = {}, locale?: string): HamurEvent {
  const request = new Request(new URL(url, "http://localhost"), { headers })
  return { request, url: new URL(request.url), context: locale ? { locale } : {} } as unknown as HamurEvent
}

describe("resolve", () => {
  const { resolve } = createServerI18n(config)
  const code = (url: string, headers?: Record<string, string>) => resolve(eventOf(url, headers)).code

  test("path prefix, query, cookie, header, default, in that order", () => {
    expect(code("/fr/x", { cookie: "hamur_locale=en" })).toBe("fr")
    expect(code("/x?locale=fr", { cookie: "hamur_locale=en" })).toBe("fr")
    expect(code("/x", { cookie: "hamur_locale=fr", "accept-language": "en" })).toBe("fr")
    expect(code("/x", { "accept-language": "fr-CA" })).toBe("fr")
    expect(code("/x")).toBe("en")
  })

  test("the first segment is read below baseURL", () => {
    const based = createServerI18n({ ...config, baseURL: "/app/" })
    expect(based.resolve(eventOf("/app/fr/x")).code).toBe("fr")
    expect(based.resolve(eventOf("/fr/x")).code).toBe("fr")
    expect(based.resolve(eventOf("/app/x")).code).toBe("en")
  })
})

describe("no_prefix", () => {
  const single = createServerI18n({ ...config, strategy: "no_prefix", copies: [] })
  const entered = (url: string, headers: Record<string, string> = {}) => {
    const event = {
      ...eventOf(url, headers),
      response: { status: 200, headers: new Headers() },
    } as unknown as HamurEvent
    single.enter(event)
    return event
  }

  test("?locale, the cookie, Accept-Language, the default, in that order; a prefix-like path is no locale", () => {
    const code = (url: string, headers?: Record<string, string>) => entered(url, headers).context.locale
    expect(code("/about?locale=fr", { cookie: "hamur_locale=en" })).toBe("fr")
    expect(code("/about", { cookie: "hamur_locale=en", "accept-language": "fr" })).toBe("en")
    expect(code("/about", { cookie: "hamur_locale=de", "accept-language": "fr" })).toBe("fr")
    expect(code("/about")).toBe("en")
    expect(code("/fr/about")).toBe("en")
  })

  test("the door sets cacheVariant and appends Vary; a cache fork resolves from its cacheVariant", () => {
    const event = entered("/about", { "accept-language": "fr" })
    expect(event.context.cacheVariant).toBe("locale:fr")
    expect(event.response.headers.get("vary")).toBe("Cookie, Accept-Language")
    const fork = eventOf("/about")
    fork.context.cacheVariant = "locale:fr"
    expect(single.resolve(fork).code).toBe("fr")
  })

  test("a prefix strategy sets neither", () => {
    const event = { ...eventOf("/fr/x"), response: { status: 200, headers: new Headers() } } as unknown as HamurEvent
    createServerI18n(config).enter(event)
    expect([event.context.locale, event.context.cacheVariant, event.response.headers.get("vary")]).toEqual([
      "fr",
      undefined,
      null,
    ])
  })
})

describe("domains", () => {
  const domains = { en: "https://example.com", fr: "https://example.fr" }
  const hosted = (dev = false) => createServerI18n({ ...config, copies: [], domains, dev })
  const entered = (server: ReturnType<typeof hosted>, url: string, headers: Record<string, string> = {}) => {
    const event = {
      ...eventOf(url, headers),
      response: { status: 200, headers: new Headers() },
    } as unknown as HamurEvent
    server.enter(event)
    return event
  }

  test("the host of the request URL picks the locale, over ?locale, the cookie and Accept-Language", () => {
    const event = entered(hosted(), "https://example.fr/a-propos?locale=en", {
      cookie: "hamur_locale=en",
      "accept-language": "en",
    })
    expect(event.context.locale).toBe("fr")
    expect(entered(hosted(), "https://example.com/about", { "accept-language": "fr" }).context.locale).toBe("en")
  })

  test("a host no domain names gets the default locale; X-Forwarded-Host counts only through getRequestURL, which ignores it without trustProxy", () => {
    expect(entered(hosted(), "http://localhost/a-propos?locale=fr", { "accept-language": "fr" }).context.locale).toBe(
      "en",
    )
    expect(entered(hosted(), "http://localhost/a-propos", { "x-forwarded-host": "example.fr" }).context.locale).toBe(
      "en",
    )
  })

  test("the other scheme's default port on the request URL still matches the host", () => {
    expect(entered(hosted(), "http://example.fr:443/a-propos").context.locale).toBe("fr")
    expect(entered(hosted(), "https://example.fr:80/a-propos").context.locale).toBe("fr")
    expect(entered(hosted(), "http://example.fr:8080/a-propos").context.locale).toBe("en")
  })

  test("the host's locale goes in cacheVariant, which a cache fork keeps, and the answer gets no Vary", () => {
    const event = entered(hosted(), "https://example.fr/a-propos")
    expect([event.context.cacheVariant, event.response.headers.get("vary")]).toEqual(["locale:fr", null])
    expect(entered(hosted(), "https://unknown.test/").context.cacheVariant).toBe("locale:en")
  })

  test("in hamur dev an unknown host falls to ?locale, the cookie and Accept-Language, and the answer varies on them", () => {
    const dev = hosted(true)
    const event = entered(dev, "http://localhost/?locale=fr")
    expect([event.context.locale, event.context.cacheVariant, event.response.headers.get("vary")]).toEqual([
      "fr",
      "locale:fr",
      "Cookie, Accept-Language",
    ])
    expect(entered(dev, "http://localhost/", { "accept-language": "fr" }).context.locale).toBe("fr")
    expect(entered(dev, "https://example.com/?locale=fr").context.locale).toBe("en")
  })
})

describe("missingPage", () => {
  const trio = [
    ...locales,
    { code: "es", language: "es", dir: "ltr" as const, name: "Español" },
    { code: "es-ar", language: "es-AR", dir: "ltr" as const, name: "Español (Argentina)" },
  ]
  const withMode = (
    missingPage: "404" | "redirect" | "rewrite",
    extra: Partial<typeof config> & { fallback?: Record<string, string[]>; missing?: Record<string, string[]> } = {},
  ) =>
    createServerI18n({
      ...config,
      copies: ["fr"],
      routes: { blog: { en: "/blog", fr: "/fr/blog" }, post: { en: "/posts/:id", fr: "/fr/posts/:id" } },
      missing: { blog: ["fr"], post: ["fr"] },
      missingPage,
      ...extra,
    })
  const answer = (server: ReturnType<typeof withMode>, url: string, method = "GET") => {
    const request = new Request(new URL(url, "http://localhost"), { method })
    return server.missing({
      request,
      url: new URL(request.url),
      method,
      context: {},
      response: { status: 200, headers: new Headers({ "x-keep": "1" }) },
    } as unknown as HamurEvent)
  }

  test('"404" answers nothing, so the 404 page renders', () => {
    expect(answer(withMode("404"), "/fr/blog")).toBeUndefined()
  })

  test('"redirect" answers 302 to the first copy of the chain, query kept, headers kept', () => {
    const response = answer(withMode("redirect"), "/fr/blog?x=1") as Response
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/blog?x=1")
    expect(response.headers.get("x-keep")).toBe("1")
    expect((answer(withMode("redirect"), "/fr/posts/7") as Response).headers.get("location")).toBe("/posts/7")
    expect(
      (answer(withMode("redirect", { baseURL: "/docs/" }), "/docs/fr/blog") as Response).headers.get("location"),
    ).toBe("/docs/blog")
  })

  test('"rewrite" returns a rewrite to that page', () => {
    const value = answer(withMode("rewrite"), "/fr/posts/7")
    expect(isRewrite(value)).toBe(true)
    expect(isRewrite(value) && value.to).toBe("/posts/7")
  })

  test("the first locale of the chain that has the page holds it", () => {
    const server = createServerI18n({
      ...config,
      locales: trio,
      copies: ["fr", "es", "es-ar"],
      routes: { blog: { en: "/blog", fr: "/fr/blog", es: "/es/blog", "es-ar": "/es-ar/blog" } },
      missing: { blog: ["fr", "es-ar"] },
      missingPage: "redirect",
      fallback: { "es-ar": ["es"] },
    })
    expect((answer(server, "/es-ar/blog") as Response).headers.get("location")).toBe("/es/blog")
    expect((answer(server, "/fr/blog") as Response).headers.get("location")).toBe("/blog")
  })

  test("a page that exists, another method and a path outside baseURL are left alone", () => {
    expect(answer(withMode("redirect"), "/blog")).toBeUndefined()
    expect(answer(withMode("redirect"), "/fr/blog", "POST")).toBeUndefined()
    expect(answer(withMode("redirect", { baseURL: "/docs/" }), "/fr/blog")).toBeUndefined()
  })
})

describe("translationOf", () => {
  test("a named translator selects its own messages, numbers and dates on the same event", async () => {
    messageStore.install({
      en: async () => ({ default: { hello: "Hello" } }),
      fr: async () => ({ default: { hello: "Bonjour" } }),
    })
    const server = createServerI18n(config)
    const event = eventOf("/about", {}, "en")
    const [fr, en] = await Promise.all([translationOf(server, event, "fr"), translationOf(server, event)])
    expect([fr.t.dynamic("hello"), en.t("hello")]).toEqual(["Bonjour", "Hello"])
    expect(fr.n(1.5)).toBe("1,5")
    expect(fr.d(0, { month: "long" })).toBe("janvier")
    expect(event.context.locale).toBe("en")
  })

  test("an unknown code reports the configured locales", async () => {
    const server = createServerI18n(config)
    const event = eventOf("/fr/about", {}, "fr")
    await expect(translationOf(server, event, "de" as never)).rejects.toMatchObject({
      code: "HAMUR_E5842",
      text: 'i18n: "de" is not in i18n.locales (en, fr)',
    })
  })

  test("loads a locale's messages once per process and resolves an event the middleware did not see", async () => {
    const sv = mock(async () => ({ default: { hi: "Hej" } }))
    const da = mock(async () => ({ default: { hi: "Hej da" } }))
    messageStore.install({ sv, da })
    const own = [
      { code: "sv", language: "sv", dir: "ltr" as const, name: "Svenska" },
      { code: "da", language: "da", dir: "ltr" as const, name: "Dansk" },
    ]
    const server = createServerI18n({ ...config, locales: own, defaultLocale: "sv", copies: ["da"] })
    const first = await translationOf(server, eventOf("/x", { "accept-language": "da" }))
    const second = await translationOf(server, eventOf("/y", {}, "da"))
    expect([first.t("hi"), second.t("hi")]).toEqual(["Hej da", "Hej da"])
    expect(first.locale.code).toBe("da")
    expect(da).toHaveBeenCalledTimes(1)
    expect(sv).not.toHaveBeenCalled()
  })
})

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

test("event.context.locale is HamurLocale | undefined", () => {
  const typed: Equal<HamurEvent["context"]["locale"], HamurLocale | undefined> = true
  expect(typed).toBe(true)
})

describe("localePath", () => {
  const routes = {
    about: { en: "/about", fr: "/fr/a-propos" },
    post: { en: "/blog/:slug", fr: "/fr/blog/:slug" },
  }
  const path = (server: ReturnType<typeof createServerI18n>, to: Parameters<typeof localePathOf>[2], code: string) =>
    localePathOf(server, eventOf("/admin"), to, code as HamurLocale)

  test("the path of the page in the locale, query and hash kept; one already there or that no page matches unchanged", () => {
    const server = createServerI18n({ ...config, routes })
    expect(path(server, "/about?x=1#a", "fr")).toBe("/fr/a-propos?x=1#a")
    expect(path(server, "/blog/a%20b", "fr")).toBe("/fr/blog/a%20b")
    expect(path(server, "/fr/blog/a%20b", "fr")).toBe("/fr/blog/a%20b")
    expect(path(server, "/fr/a-propos", "en")).toBe("/about")
    expect(path(server, "/nothing", "fr")).toBe("/nothing")
    expect(path(server, { name: "post", params: { slug: "a" } }, "fr")).toBe("/fr/blog/a")
  })

  test("an unknown locale and an unknown route name throw as a render's does", () => {
    const server = createServerI18n({ ...config, routes })
    expect(() => path(server, "/about", "xx")).toThrow("HAMUR_E5842")
    expect(() => path(server, { name: "nope" }, "fr")).toThrow("HAMUR_E5845")
  })

  test("with domains it is absolute, app.baseURL included, for a locale of another host than the request's", () => {
    const server = createServerI18n({
      ...config,
      baseURL: "/app/",
      copies: [],
      routes: { about: { en: "/about", fr: "/a-propos" } },
      domains: { en: "https://example.com", fr: "https://example.fr" },
    })
    const on = (host: string, code: string) =>
      localePathOf(server, eventOf(`https://${host}/app/admin`), "/about", code as HamurLocale)
    expect([on("example.com", "en"), on("example.com", "fr")]).toEqual(["/about", "https://example.fr/app/a-propos"])
    expect([on("example.fr", "fr"), on("example.fr", "en")]).toEqual(["/a-propos", "https://example.com/app/about"])
  })
})
