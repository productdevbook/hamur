import { afterEach, beforeEach, expect, test } from "bun:test"
import type { ResolvedRoute } from "hamur/adapter"
import type { AppContext, MiddlewareContext } from "hamur/app"
import { resolveOptions } from "../options.ts"
import { createI18nRuntime } from "./locale.ts"
import middleware from "./middleware.ts"

const options = resolveOptions({ locales: ["en", "fr"], defaultLocale: "en" })
const runtime = (cookie: string | false) =>
  createI18nRuntime({
    locales: options.locales,
    defaultLocale: "en",
    strategy: options.strategy,
    cookie,
    copies: ["fr"],
    routes: { index: { en: "/", fr: "/fr" } },
  })

const route = (path: string) =>
  ({
    name: "",
    path,
    fullPath: path,
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  }) as ResolvedRoute

let written: string[]
let asked: string[]
const original = Object.getOwnPropertyDescriptor(globalThis, "document")

beforeEach(() => {
  written = []
  asked = []
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      get cookie() {
        return ""
      },
      set cookie(value: string) {
        written.push(value)
        asked.push("write")
      },
    },
  })
})

afterEach(() => {
  if (original) Object.defineProperty(globalThis, "document", original)
  else delete (globalThis as { document?: unknown }).document
})

const run = (
  to: string,
  from: string | undefined,
  cookie: string | false = "hamur_locale",
  extra: Partial<MiddlewareContext> = {},
) => {
  const app = {
    i18n: Object.assign(runtime(cookie), { load: async () => {} }),
    cookies: { refresh: (name: string) => void asked.push(`refresh ${name}`) },
    config: { public: {}, runtimeApp: { baseURL: "/", buildAssetsDir: "/_hamur/" } },
  } as unknown as AppContext
  return middleware(route(to), from === undefined ? undefined : route(from), {
    app,
    state: undefined as never,
    context: undefined as never,
    ...extra,
  })
}

test("a navigation that changes the locale writes the cookie", async () => {
  await run("/fr", "/")
  expect(written).toEqual(["hamur_locale=fr; Path=/; Max-Age=31536000; SameSite=Lax"])
})

test("the write is followed by a refresh of the cookie, which drops what was read with the one of before", async () => {
  await run("/fr", "/")
  expect(asked).toEqual(["write", "refresh hamur_locale"])
})

test("the first run, a navigation inside one locale and detect.cookie false write nothing", async () => {
  await run("/fr", undefined)
  await run("/fr", "/fr/x")
  await run("/", "/about")
  await run("/fr", "/", false)
  expect(asked).toEqual([])
})

test("on the server it sets event.context.locale and writes no cookie", async () => {
  const event = { context: {} as Record<string, unknown> }
  await run("/fr/x", "/", "hamur_locale", { event: event as never })
  expect(event.context.locale).toBe("fr")
  expect(written).toEqual([])
})

test("under no_prefix the server keeps the door's locale, a cache fork reads its cacheVariant, and the client writes no cookie", async () => {
  const single = (context: Record<string, unknown> | undefined, to = "/about", from?: string) => {
    const i18n = createI18nRuntime({
      locales: options.locales,
      defaultLocale: "en",
      strategy: "no_prefix",
      cookie: "hamur_locale",
      copies: [],
      routes: {},
    })
    const app = {
      i18n: Object.assign(i18n, { load: async () => {} }),
      config: { public: {}, runtimeApp: { baseURL: "/", buildAssetsDir: "/_hamur/" } },
    } as unknown as AppContext
    return middleware(route(to), from === undefined ? undefined : route(from), {
      app,
      state: undefined as never,
      context: undefined as never,
      ...(context ? { event: { context } as never } : {}),
    })
  }
  const door = { locale: "fr" } as Record<string, unknown>
  const fork = { cacheVariant: "locale:fr" } as Record<string, unknown>
  const none = {} as Record<string, unknown>
  await single(door)
  await single(fork)
  await single(none)
  expect([door.locale, fork.locale, none.locale]).toEqual(["fr", "fr", "en"])
  await single(undefined, "/about", "/")
  expect(written).toEqual([])
})

test("with domains the page renders in the door's locale, another locale's copy is a 404 and an original answers 301 with the query", async () => {
  const domains = { en: "https://example.com", fr: "https://example.fr" }
  const hosted = (locale: string, name: string, path: string, method = "GET") => {
    const i18n = createI18nRuntime({
      locales: options.locales,
      defaultLocale: "en",
      strategy: "prefix_except_default",
      cookie: "hamur_locale",
      copies: [],
      routes: { about: { en: "/about", fr: "/a-propos" } },
      domains,
    })
    const app = {
      i18n: Object.assign(i18n, { load: async () => {} }),
      config: { public: {}, runtimeApp: { baseURL: "/", buildAssetsDir: "/_hamur/" } },
    } as unknown as AppContext
    const context = { locale } as Record<string, unknown>
    const to = { ...route(path), name, query: { q: "1" } } as ResolvedRoute
    return {
      context,
      result: middleware(to, undefined, {
        app,
        state: undefined as never,
        context: undefined as never,
        event: { context, method } as never,
      }),
    }
  }
  const french = hosted("fr", "about___fr", "/a-propos")
  expect(await french.result).toBeUndefined()
  expect(french.context.locale).toBe("fr")
  await expect(hosted("en", "about___fr", "/a-propos").result).rejects.toMatchObject({ status: 404 })
  expect(await hosted("fr", "about", "/about").result).toMatchObject({ to: "/a-propos?q=1", status: 301 })
  expect(await hosted("fr", "about", "/about", "HEAD").result).toMatchObject({ status: 301 })
  expect(await hosted("fr", "about", "/about", "POST").result).toMatchObject({ to: "/a-propos?q=1", status: 308 })
  expect(written).toEqual([])
})
