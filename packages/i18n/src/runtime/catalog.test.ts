import { describe, expect, test } from "bun:test"
import type { HamurEvent } from "hamur/server"
import type { LocaleInfo } from "../types.ts"
import {
  answerCatalog,
  catalogKey,
  createCatalogCache,
  defineCatalog,
  type CatalogDefinition,
  type CatalogStorage,
  type StoredCatalog,
} from "./catalog.ts"
import { createMessageStore } from "./messages.ts"
import { createTranslators } from "./translate.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5838 } from "hamur/diagnostics/i18n/HAMUR_E5838"

const en: LocaleInfo = { code: "en", language: "en", dir: "ltr", name: "English" }
const fr: LocaleInfo = { code: "fr", language: "fr-FR", dir: "ltr", name: "français" }

function memoryStorage(): CatalogStorage & { items: Map<string, { value: StoredCatalog; ttl: number }> } {
  const items = new Map<string, { value: StoredCatalog; ttl: number }>()
  return {
    items,
    getItem: async (key) => (items.has(key) ? JSON.parse(JSON.stringify(items.get(key)!.value)) : undefined),
    setItem: async (key, value, { ttl }) => void items.set(key, { value, ttl }),
  }
}

function setup(
  definition: CatalogDefinition,
  options: { storage?: CatalogStorage; syntax?: "mf1" | "mf2"; timeout?: number } = {},
) {
  const store = createMessageStore()
  store.install({
    en: async () => ({ default: { "home.title": "Home", "home.cta": "Buy" } }),
    fr: async () => ({ default: { "home.title": "Accueil", "home.cta": "Acheter" } }),
  })
  const lines: string[] = []
  let clock = 1_000_000
  const cache = createCatalogCache({
    definition: async () => definition,
    syntax: options.syntax ?? "mf1",
    codes: ["en", "fr"],
    store,
    ...(options.storage ? { storage: () => options.storage! } : {}),
    warn: (line) => void lines.push(line),
    now: () => clock,
    ...(options.timeout === undefined ? {} : { timeout: options.timeout }),
  })
  const translate = createTranslators({ defaultLocale: en, fallback: "default", timeZone: "UTC", dev: false, store })
  return { store, cache, lines, translate, advance: (seconds: number) => void (clock += seconds * 1000) }
}

const background: Promise<unknown>[] = []
const event = { waitUntil: (promise: Promise<unknown>) => void background.push(promise) } as unknown as HamurEvent
const settled = () => Promise.all(background.splice(0))

test("run-time messages win over the file catalog key by key, and t.dynamic reads keys only the run-time catalog has", async () => {
  const { store, cache, translate } = setup(
    defineCatalog({
      load: async (code): Promise<Record<string, string>> =>
        code === "fr" ? { "home.cta": "Profitez-en", "promo.title": "Offre : {n, number} €" } : {},
    }),
  )
  await store.loadAll()
  await cache.ensure("fr", event)
  const t = translate(fr)
  expect((t.t as (key: string) => string)("home.title")).toBe("Accueil")
  expect((t.t as (key: string) => string)("home.cta")).toBe("Profitez-en")
  expect(t.dynamic("promo.title", { n: 12 })).toBe("Offre : 12 €")
  expect(t.dynamic("nowhere")).toBe("nowhere")
  expect(t.dynamic("home.title")).toBe("Accueil")
})

test("concurrent requests for one code share one load, and the parsed catalog is kept for ttl", async () => {
  let calls = 0
  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => (release = resolve))
  const { cache, advance } = setup(
    defineCatalog({
      ttl: 60,
      async load() {
        calls++
        await gate
        return { a: "A" }
      },
    }),
  )
  const pending = Array.from({ length: 10 }, () => cache.ensure("fr", event))
  release()
  const entries = await Promise.all(pending)
  expect(calls).toBe(1)
  expect(new Set(entries).size).toBe(1)
  await cache.ensure("fr", event)
  advance(59)
  await cache.ensure("fr", event)
  expect(calls).toBe(1)
  advance(2)
  await Promise.all([cache.ensure("fr", event), cache.ensure("fr", event)])
  await settled()
  expect(calls).toBe(2)
})

test("once ttl passes the stale catalog answers at once while one load refreshes it in the background", async () => {
  let round = 0
  let release: () => void = () => {}
  const { store, cache, translate, advance } = setup(
    defineCatalog({
      ttl: 10,
      async load() {
        round++
        if (round === 2) await new Promise<void>((resolve) => (release = resolve))
        return { "home.cta": "Round " + round }
      },
    }),
  )
  await store.loadAll()
  await cache.ensure("fr", event)
  advance(11)
  expect((await cache.ensure("fr", event))!.messages).toEqual({ "home.cta": "Round 1" })
  advance(30)
  expect((await cache.ensure("fr", event))!.messages).toEqual({ "home.cta": "Round 1" })
  expect((translate(fr).t as (key: string) => string)("home.cta")).toBe("Round 1")
  expect(background).toHaveLength(1)
  await Bun.sleep(1)
  release()
  await settled()
  expect(round).toBe(2)
  expect((translate(fr).t as (key: string) => string)("home.cta")).toBe("Round 2")
})

test("a load that hangs fails after the timeout, the first render gets the file catalogs, and it is logged once per ttl", async () => {
  let calls = 0
  const { store, cache, lines, translate } = setup(
    defineCatalog({
      load: () => {
        calls++
        return new Promise<Record<string, string>>(() => {})
      },
    }),
    { timeout: 20 },
  )
  await store.loadAll()
  const entry = await Promise.race([cache.ensure("fr", event), Bun.sleep(2000).then(() => "hung")])
  expect(entry).toMatchObject({ failed: true })
  await cache.ensure("fr", event)
  expect(calls).toBe(1)
  expect(lines).toEqual([
    '[hamur] i18n: catalog load("fr") failed: load did not answer within 0.02 s; the file catalogs answer',
  ])
  expect((translate(fr).t as (key: string) => string)("home.cta")).toBe("Acheter")
})

test("an error from reading the loaded messages, not a syntax error, goes through the failure path", async () => {
  const { store, cache, lines, translate } = setup(
    defineCatalog({
      load: async () => ({
        get "home.cta"(): string {
          throw new RangeError("bad getter")
        },
      }),
    }),
  )
  await store.loadAll()
  expect((await cache.ensure("fr", event))?.failed).toBe(true)
  expect(lines).toEqual(['[hamur] i18n: catalog load("fr") failed: bad getter; the file catalogs answer'])
  expect((translate(fr).t as (key: string) => string)("home.cta")).toBe("Acheter")
})

test("a run-time message that throws at render gives the file message of that key", async () => {
  const { store, cache, translate } = setup(
    defineCatalog({ load: async () => ({ "home.cta": "{n} offres", "home.title": "Bienvenue" }) }),
  )
  await store.loadAll()
  await cache.ensure("fr", event)
  const t = translate(fr)
  expect(
    t.dynamic("home.cta", {
      n: {
        toString: () => {
          throw new Error("no text")
        },
      },
    }),
  ).toBe("Acheter")
  expect(t.dynamic("home.cta", { n: 3 })).toBe("3 offres")
  expect(t.dynamic("home.title")).toBe("Bienvenue")
})

test("a failing load logs once per ttl, the file catalogs answer, and the next ttl tries again", async () => {
  let calls = 0
  const { store, cache, lines, translate, advance } = setup(
    defineCatalog({
      async load() {
        calls++
        throw new Error("CMS is down")
      },
    }),
  )
  await store.loadAll()
  await Promise.all([cache.ensure("fr", event), cache.ensure("fr", event)])
  await cache.ensure("fr", event)
  expect(calls).toBe(1)
  expect(lines).toEqual(['[hamur] i18n: catalog load("fr") failed: CMS is down; the file catalogs answer'])
  expect((translate(fr).t as (key: string) => string)("home.cta")).toBe("Acheter")
  advance(301)
  await cache.ensure("fr", event)
  await settled()
  expect(calls).toBe(2)
  expect(lines).toHaveLength(2)
})

test("a failure after a success drops the run-time messages", async () => {
  let fail = false
  const { store, cache, translate, advance } = setup(
    defineCatalog({
      ttl: 10,
      load: async () => {
        if (fail) throw new Error("gone")
        return { "home.cta": "Profitez-en" }
      },
    }),
  )
  await store.loadAll()
  await cache.ensure("fr", event)
  expect((translate(fr).t as (key: string) => string)("home.cta")).toBe("Profitez-en")
  fail = true
  advance(11)
  await cache.ensure("fr", event)
  await settled()
  expect((translate(fr).t as (key: string) => string)("home.cta")).toBe("Acheter")
})

test("a load that returns no object fails with its reason", async () => {
  const { cache, lines } = setup(defineCatalog({ load: async () => null as never }))
  expect((await cache.ensure("fr", event))?.failed).toBe(true)
  expect(lines).toHaveLength(1)
  expect(lines[0]).toStartWith(
    '[hamur] i18n: catalog load("fr") failed: HAMUR_E5841 load must return an object of message strings (got null)',
  )
  expect(lines[0]).toEndWith("; the file catalogs answer")
})

test("a message that fails to parse is skipped and logged once per ttl", async () => {
  const { cache, lines, advance } = setup(
    defineCatalog({ load: async () => ({ ok: "Fine", "promo.title": "Sale {" }) }),
  )
  expect({ ...(await cache.ensure("fr", event))!.messages }).toEqual({ ok: "Fine" })
  await cache.ensure("fr", event)
  expect(lines).toEqual(['[hamur] i18n: catalog fr "promo.title": unclosed "{" (column 7)'])
  advance(301)
  await cache.ensure("fr", event)
  await settled()
  expect(lines).toHaveLength(2)
})

test("the source messages are kept in storage under i18n:catalog:<code> for ttl, and another process reads it without a load", async () => {
  const storage = memoryStorage()
  let calls = 0
  const definition = defineCatalog({
    ttl: 120,
    load: async () => {
      calls++
      return { "promo.title": "{count, plural, one {# offre} other {# offres}}" }
    },
  })
  await setup(definition, { storage }).cache.ensure("fr", event)
  expect([...storage.items.keys()]).toEqual([catalogKey("fr")])
  expect(catalogKey("fr")).toBe("i18n:catalog:fr")
  expect(storage.items.get("i18n:catalog:fr")!.ttl).toBe(120)
  expect(Object.keys(storage.items.get("i18n:catalog:fr")!.value).sort()).toEqual(["expires", "messages", "syntax"])
  const other = setup(definition, { storage })
  await other.store.loadAll()
  await other.cache.ensure("fr", event)
  expect(calls).toBe(1)
  expect(other.translate(fr).dynamic("promo.title", { count: 2 })).toBe("2 offres")
})

test("a stored catalog of the other syntax is not read", async () => {
  const storage = memoryStorage()
  let calls = 0
  const definition = defineCatalog({
    load: async () => {
      calls++
      return { a: "A" }
    },
  })
  await setup(definition, { storage }).cache.ensure("fr", event)
  await setup(definition, { storage, syntax: "mf2" }).cache.ensure("fr", event)
  expect(calls).toBe(2)
})

test("a code that is not configured loads nothing", async () => {
  let calls = 0
  const { cache } = setup(
    defineCatalog({
      load: async () => {
        calls++
        return {}
      },
    }),
  )
  expect(await cache.ensure("de", event)).toBeUndefined()
  expect(calls).toBe(0)
})

test("defineCatalog refuses a missing load and a ttl that is not a positive number of seconds", () => {
  expect(() => defineCatalog({} as never)).toThrow("defineCatalog needs load(code, event)")
  expect(() => defineCatalog({ load: async () => ({}), ttl: 0 })).toThrow(
    "defineCatalog: ttl must be a positive number of seconds (got 0)",
  )
  expect(() => defineCatalog({} as never)).toThrow(expect.objectContaining({ code: "HAMUR_E5839" }))
  expect(() => defineCatalog({ load: async () => ({}), ttl: 0 })).toThrow(
    expect.objectContaining({ code: "HAMUR_E5840" }),
  )
})

describe("GET <baseURL>_hamur/i18n/<code>", () => {
  const answer = async (
    method: string,
    path: string,
    definition = defineCatalog({ ttl: 90, load: async () => ({ "promo.title": "Offre" }) }),
  ) => {
    const { cache } = setup(definition)
    return answerCatalog(new Request("http://localhost" + path, { method }), cache, event)
  }

  test("GET answers the run-time messages as JSON with Cache-Control public, max-age=<ttl>", async () => {
    const response = await answer("GET", "/_hamur/i18n/fr")
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("public, max-age=90")
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(await response.json()).toEqual({ "promo.title": "Offre" })
  })

  test("HEAD answers the headers without a body, below a baseURL too", async () => {
    const response = await answer("HEAD", "/app/_hamur/i18n/fr")
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("public, max-age=90")
    expect(await response.text()).toBe("")
  })

  test("an unknown code is 404 and another method 405 with Allow: GET, HEAD", async () => {
    expect((await answer("GET", "/_hamur/i18n/de")).status).toBe(404)
    expect((await answer("GET", "/_hamur/i18n/%E0%A4%A")).status).toBe(404)
    const post = await answer("POST", "/_hamur/i18n/fr")
    expect(post.status).toBe(405)
    expect(post.headers.get("allow")).toBe("GET, HEAD")
  })

  test("after a failed load the answer is an empty object that is not stored", async () => {
    const response = await answer(
      "GET",
      "/_hamur/i18n/fr",
      defineCatalog({ load: async () => Promise.reject(new Error("down")) }),
    )
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(await response.json()).toEqual({})
  })
})

test("HAMUR_E5838 is the error of an i18n.catalog file without a defineCatalog default", () => {
  const error = new DiagnosticError(HAMUR_E5838, {})
  expect(error.code).toBe("HAMUR_E5838")
  expect(error.text).toBe("the file of i18n.catalog must export default defineCatalog({ … })")
})
