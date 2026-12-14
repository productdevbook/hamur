import { afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import type { AppContext } from "hamur/app"
import type { LocaleInfo, RichJoin } from "../types.ts"
import { createFormatters } from "./format.ts"
import { configOf, createI18nRuntime, forApp } from "./locale.ts"
import { createMessageStore, messageStore, type Catalog } from "./messages.ts"
import { createTranslators } from "./translate.ts"

const en: LocaleInfo = { code: "en", language: "en", dir: "ltr", name: "English" }
const fr: LocaleInfo = { code: "fr", language: "fr-FR", dir: "ltr", name: "français" }

const catalogs: Record<string, Catalog> = {
  en: {
    "only.en": "Only in English",
    hello: (a) => `Hello ${String("name" in a ? a.name : "{name}")}`,
    count: (a, f) => f.p(a.n, 0, { one: "one item", other: (c) => `${c} items` }, false),
    shared: "Shared EN",
    "home.bold": (a) => [
      "Hello ",
      { tag: "b", children: [String(a.name)] },
      " and ",
      { tag: "i", children: ["more"] },
      "!",
    ],
  },
  fr: { shared: "Partagé FR", hello: (a) => `Bonjour ${String("name" in a ? a.name : "{name}")}` },
}

async function setup(options: { dev?: boolean; fallback?: "default" | false; load?: string[] } = {}) {
  const store = createMessageStore()
  store.install(
    Object.fromEntries(Object.entries(catalogs).map(([code, catalog]) => [code, async () => ({ default: catalog })])),
  )
  for (const code of options.load ?? ["en", "fr"]) await store.load(code)
  const translate = createTranslators({
    defaultLocale: en,
    fallback: options.fallback ?? "default",
    timeZone: "UTC",
    dev: options.dev ?? false,
    store,
  })
  return { store, translate }
}

let warn: ReturnType<typeof spyOn>
beforeEach(() => {
  warn = spyOn(console, "warn").mockImplementation(() => {})
})
afterEach(() => warn.mockRestore())

test("a message is returned as it is, a function is called with the arguments and the formatters", async () => {
  const { translate } = await setup()
  const t = translate(fr).t as (key: string, args?: Record<string, unknown>) => string
  expect(t("shared")).toBe("Partagé FR")
  expect(t("hello", { name: "Ada" })).toBe("Bonjour Ada")
  expect((translate(en).t as (key: string, args?: Record<string, unknown>) => string)("count", { n: 3 })).toBe(
    "3 items",
  )
})

test("a missing key gives the default locale's message with fallback default, the key with false", async () => {
  const keyOnly = (await setup({ fallback: false })).translate(fr).t as (key: string) => string
  expect(keyOnly("only.en")).toBe("only.en")
  const { translate } = await setup()
  expect((translate(fr).t as (key: string) => string)("only.en")).toBe("Only in English")
  expect((translate(fr).t as (key: string) => string)("nowhere")).toBe("nowhere")
})

test("a missing argument renders {name}", async () => {
  const { translate } = await setup()
  expect((translate(en).t as (key: string, args?: Record<string, unknown>) => string)("hello")).toBe("Hello {name}")
})

test("in dev a missing key and a missing argument log once per key and locale; in production never", async () => {
  const dev = await setup({ dev: true })
  const t = dev.translate(fr).t as (key: string, args?: Record<string, unknown>) => string
  t("only.en")
  t("only.en")
  t("hello")
  t("hello")
  dev.translate(en).t("hello" as never)
  expect(warn.mock.calls.map((call: unknown[]) => call[0])).toEqual([
    '[hamur] i18n: missing "only.en" in fr',
    '[hamur] i18n: "hello" in fr needs the argument "name"',
    '[hamur] i18n: "hello" in en needs the argument "name"',
  ])
  warn.mockClear()
  const production = (await setup({ dev: false })).translate(fr).t as (
    key: string,
    args?: Record<string, unknown>,
  ) => string
  production("only.en")
  production("hello")
  production("nowhere")
  expect(warn).not.toHaveBeenCalled()
})

test("translator() before load() throws", async () => {
  const { translate } = await setup({ load: ["en"] })
  expect(() => translate(fr)).toThrow('i18n: locale "fr" is not loaded')
  expect(() => translate(fr)).toThrow(expect.objectContaining({ code: "HAMUR_E5850" }))
  expect(translate(en).locale).toBe(en)
})

test("n() and d() use the locale and the configured time zone", async () => {
  const { translate } = await setup()
  const t = translate(fr)
  expect(t.n(1234.5)).toBe("1 234,5")
  expect(t.d(new Date(Date.UTC(2026, 9, 28, 23, 30)), { dateStyle: "short", timeStyle: "short" })).toBe(
    "28/10/2026 23:30",
  )
})

test("a store loads a locale once and rejects a locale with no messages", async () => {
  let calls = 0
  const store = createMessageStore()
  store.install({ en: async () => (calls++, { default: {} }) })
  await Promise.all([store.load("en"), store.load("en")])
  await store.load("en")
  expect(calls).toBe(1)
  await expect(store.load("zz")).rejects.toThrow('i18n: no messages for locale "zz"')
})

test("in dev a key the build filled from the default logs as missing once", async () => {
  const store = createMessageStore()
  store.install({
    en: async () => ({ default: { k: "EN" } }),
    fr: async () => ({ default: { k: "EN" }, fallbacks: ["k"] }),
  })
  await store.load("en")
  await store.load("fr")
  const t = createTranslators({ defaultLocale: en, fallback: "default", timeZone: "UTC", dev: true, store })(fr).t as (
    key: string,
  ) => string
  expect([t("k"), t("k")]).toEqual(["EN", "EN"])
  expect(warn.mock.calls.map((call: unknown[]) => call[0])).toEqual(['[hamur] i18n: missing "k" in fr'])
})

const de: LocaleInfo = { code: "de", language: "de-DE", dir: "ltr", name: "Deutsch" }
const it: LocaleInfo = { code: "it", language: "it-IT", dir: "ltr", name: "Italiano" }

async function appRuntime() {
  const when: Catalog = { when: (a, f) => `Am ${f.d(a.when, { dateStyle: "long" })}` }
  messageStore.install({ de: async () => ({ default: when }), it: async () => ({ default: when }) })
  await messageStore.load("de")
  await messageStore.load("it")
  return createI18nRuntime({
    locales: [de, it],
    defaultLocale: "de",
    strategy: "prefix_except_default",
    cookie: false,
    copies: ["it"],
    routes: {},
    timeZone: "UTC",
  })
}

function appContext(modulePayload: Record<string, unknown> = {}) {
  const hooks = new Map<string, Array<(...args: unknown[]) => unknown>>()
  return {
    modulePayload,
    hooks: {
      hook: (name: string, fn: (...args: unknown[]) => unknown) =>
        void hooks.set(name, [...(hooks.get(name) ?? []), fn]),
      callHook: async (name: string, ...args: unknown[]) => {
        for (const fn of hooks.get(name) ?? []) await fn(...args)
      },
    },
  } as unknown as AppContext
}

test("on the server forApp's translators record d(), n() and a date argument of t() in app.modulePayload.i18n, one table per app", async () => {
  const i18n = await appRuntime()
  const [a, b] = [appContext(), appContext()]
  const [first, second] = [forApp(i18n, a, true), forApp(i18n, b, true)]
  const at = Date.UTC(2026, 0, 2, 23, 30)
  await Promise.all([a, b].map((app) => app.hooks.callHook("page:start", {} as never)))
  await Promise.all([
    (async () => {
      await Bun.sleep(5)
      first.translator("de").d(at, { dateStyle: "medium" })
      ;(first.translator("de").t as (key: string, args: object) => string)("when", { when: new Date(at) })
    })(),
    (async () => {
      second.translator("it").n(42)
    })(),
  ])
  const shared = i18n.translator("de")
  shared.n(7)
  expect(a.modulePayload.i18n).toEqual({
    texts: {
      [`d|de-DE|${JSON.stringify({ timeZone: "UTC", dateStyle: "medium" })}`]: {
        [String(at)]: createFormatters("de-DE", "UTC").d(at, { dateStyle: "medium" }),
      },
      [`d|de-DE|${JSON.stringify({ timeZone: "UTC", dateStyle: "long" })}`]: {
        [String(at)]: createFormatters("de-DE", "UTC").d(at, { dateStyle: "long" }),
      },
    },
  })
  expect(b.modulePayload.i18n).toEqual({ texts: { "n|it-IT|{}": { "42": "42" } } })
  expect(first.translator("de")).not.toBe(shared)
  expect(configOf(first)).toBe(configOf(i18n))
})

test("on the server nothing before the render's page:start records, a d() that throws leaves no table, and page:error starts the error page's own table", async () => {
  const i18n = await appRuntime()
  const app = appContext()
  const runtime = forApp(i18n, app, true)
  runtime.translator("de").n(1000)
  runtime.translator("de").d(5)
  expect(app.modulePayload).toEqual({})
  await app.hooks.callHook("page:start", {} as never)
  expect(() => runtime.translator("de").d(new Date(Number.NaN))).toThrow(RangeError)
  expect(app.modulePayload).toEqual({})
  runtime.translator("de").n(1234)
  expect(app.modulePayload.i18n).toEqual({
    texts: { "n|de-DE|{}": { "1234": createFormatters("de-DE", "UTC").n(1234) } },
  })
  await app.hooks.callHook("page:error", {} as never)
  expect(app.modulePayload).toEqual({})
  runtime.translator("de").n(-0)
  runtime.translator("de").n(0)
  expect(app.modulePayload.i18n).toEqual({
    texts: { "n|de-DE|{}": { "-0": createFormatters("de-DE", "UTC").n(-0), "0": "0" } },
  })
})

test("on the client the server's text holds through app:mounted, a re-render and a refresh; the first navigation deletes the table", async () => {
  const i18n = await appRuntime()
  const at = Date.UTC(2026, 0, 2, 23, 30)
  const key = `d|de-DE|${JSON.stringify({ timeZone: "UTC", dateStyle: "medium" })}`
  const app = appContext({ i18n: { texts: { [key]: { [String(at)]: "server text" } } } })
  const runtime = forApp(i18n, app, false)
  const shown = () => runtime.translator("de").d(at, { dateStyle: "medium" })
  const route = {
    path: "/",
    name: "index",
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  } as never
  await app.hooks.callHook("page:start", route)
  expect(shown()).toBe("server text")
  await app.hooks.callHook("app:mounted", app)
  expect(shown()).toBe("server text")
  await app.hooks.callHook("page:start", route, { refresh: true, action: "refresh", startTime: 0 } as never)
  expect(shown()).toBe("server text")
  expect(app.modulePayload.i18n).toEqual({ texts: { [key]: { [String(at)]: "server text" } } })
  await app.hooks.callHook("page:start", route, { action: "push", startTime: 0 } as never)
  expect("i18n" in app.modulePayload).toBe(false)
  expect(shown()).toBe(createFormatters("de-DE", "UTC").d(at, { dateStyle: "medium" }))
  expect(app.modulePayload).toEqual({})
})

const join = (parts: readonly (string | { node: string })[]): string =>
  parts.map((part) => (typeof part === "string" ? "[" + part + "]" : part.node)).join("")

test("t on a message with tags returns its text without them", async () => {
  const { translate } = await setup()
  expect(
    (translate(en).t as (key: string, args?: Record<string, unknown>) => string)("home.bold", { name: "Ada" }),
  ).toBe("Hello Ada and more!")
})

test("rich calls the handler of a tag with its chunks and renders a tag without one as its chunks", async () => {
  const { translate } = await setup()
  const rich = translate(en).rich as unknown as (
    key: string,
    args: object,
    handlers: Record<string, (chunks: string) => string>,
    join: RichJoin<string>,
  ) => string
  expect(rich("home.bold", { name: "Ada" }, { b: (chunks) => "<b>" + chunks + "</b>" }, join)).toBe(
    "[Hello ]<b>[Ada]</b>[ and ][more][!]",
  )
})

test("rich on a plain message and on a missing key gives one part", async () => {
  const { translate } = await setup()
  const rich = translate(fr).rich as unknown as (
    key: string,
    args: object,
    handlers: object,
    join: RichJoin<string>,
  ) => string
  expect(rich("shared", {}, {}, join)).toBe("[Partagé FR]")
  expect(rich("nowhere", {}, {}, join)).toBe("[nowhere]")
})

test("a run-time catalog wins over the file catalog key by key, also through the default locale's fallback; dynamic reads untyped keys", async () => {
  const { store, translate } = await setup()
  store.setRemote("fr", { shared: "Partagé à l'exécution", "remote.only": (a) => `Promo ${String(a.n)}` })
  store.setRemote("en", { "only.en": "Only in English, at run time" })
  const t = translate(fr)
  expect((t.t as (key: string) => string)("shared")).toBe("Partagé à l'exécution")
  expect((t.t as (key: string, args?: Record<string, unknown>) => string)("hello", { name: "Ada" })).toBe("Bonjour Ada")
  expect((t.t as (key: string) => string)("only.en")).toBe("Only in English, at run time")
  expect(t.dynamic("remote.only", { n: 3 })).toBe("Promo 3")
  expect(t.dynamic("missing.everywhere")).toBe("missing.everywhere")
  expect(t.dynamic("constructor")).toBe("constructor")
  store.setRemote("fr", undefined)
  expect((t.t as (key: string) => string)("shared")).toBe("Partagé FR")
})

test("a key a locale lacks is taken from its chain before the default", async () => {
  const es: LocaleInfo = { code: "es", language: "es", dir: "ltr", name: "español" }
  const esAr: LocaleInfo = { code: "es-ar", language: "es-AR", dir: "ltr", name: "español (Argentina)" }
  const chained: Record<string, Catalog> = {
    en: { "cart.title": "Cart", "cart.empty": "Empty" },
    es: { "cart.title": "Carrito" },
    "es-ar": {},
  }
  const store = createMessageStore()
  store.install(
    Object.fromEntries(Object.entries(chained).map(([code, catalog]) => [code, async () => ({ default: catalog })])),
  )
  for (const code of Object.keys(chained)) await store.load(code)
  const t = createTranslators({
    defaultLocale: en,
    fallback: { "es-ar": ["es"] },
    locales: [en, es, esAr],
    timeZone: "UTC",
    dev: false,
    store,
  })(esAr).t as (key: string) => string
  expect(t("cart.title")).toBe("Carrito")
  expect(t("cart.empty")).toBe("Empty")
  expect(t("nope")).toBe("nope")
})
