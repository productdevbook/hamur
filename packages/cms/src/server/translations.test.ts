import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { configureAppKey } from "../../../hamur/src/server/crypto/app-key.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { setAuthz } from "../../../hamur/src/server/authz/define.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import { setAppEvents } from "../../../hamur/src/server/app-events.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate, type Migration } from "../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import { createQuery, queryStore } from "../../../content/src/runtime/query.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import { createServerI18n, localePathOf } from "../../../i18n/src/server/context.ts"
import type { ContentEntry } from "@hamur/content"
import type { HamurEvent } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import cmsEvents from "../events.ts"
import { answerAdminApi } from "./admin/api.ts"
import type { AdminEntry, AdminRow } from "./admin/entries.ts"
import { saveSettings, storedSettings } from "./admin/settings.ts"
import type { AdminDeps } from "./admin/types.ts"
import { createEntryStore } from "./entries.ts"
import { pagesFor, type SiteLocales } from "./locales.ts"
import type { MixedFiles } from "./mixed-files.ts"
import { createOutputs } from "./outputs.ts"
import { previewLink, readPreviewLink } from "./preview.ts"
import {
  announceEntry,
  createEntry,
  deleteEntry,
  publishEntry,
  restoreEntry,
  trashEntry,
  unpublishEntry,
  updateEntry,
  type NewEntry,
  type Writer,
} from "./publish.ts"
import { listRedirects, saveRedirect } from "./redirects.ts"
import { createRequestStep } from "./request.ts"
import { useCmsPolicies } from "../../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"

setAppEvents({ events: [async () => ({ default: cmsEvents })], listeners: [] })

const SITE = "https://a.test"
const MINUTE = 60_000

const welcome = {
  collection: "docs",
  id: "welcome",
  stem: "welcome",
  extension: "md",
  path: "/welcome",
  title: "Welcome",
  body: ["root", {}],
} as unknown as ContentEntry
const files: MixedFiles = { collections: ["docs"], files: async (name) => (name === "docs" ? [welcome] : []) }

const store = createStore(
  {
    posts: { type: "page", expose: true, store: "db" },
    docs: { type: "page", expose: true, mixed: true, load: async () => ({ default: [welcome] }) },
  },
  { cache: false },
)

/** The locales of an app that has `@hamur/i18n` with `codes`, the first of them the default one. */
function localesOf(codes: string[], domains?: Record<string, string>): SiteLocales {
  const server = createServerI18n({
    locales: codes.map((code) => ({ code, language: code, dir: "ltr" as const, name: code })),
    defaultLocale: codes[0]!,
    strategy: "prefix_except_default",
    cookie: false,
    copies: domains ? [] : codes.slice(1),
    routes: {
      page: Object.fromEntries(
        codes.map((code, index) => [code, index === 0 || domains ? "/**:path" : `/${code}/**:path`]),
      ),
    },
    baseURL: "/",
    ...(domains ? { domains } : {}),
  } as Parameters<typeof createServerI18n>[0])
  return {
    list: codes.map((code) => ({ code, language: code })),
    defaultLocale: codes[0]!,
    localePath: async (event, path, code) => localePathOf(server, event, path, code as "en"),
  }
}
const LOCALES = localesOf(["en", "fr", "tr"])

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: { status?: number; message: string }) => [error.status, error.message],
  )

async function migrationsOf(dialect: Dialect): Promise<Migration[]> {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

const silent = { dev: false, warn: () => {} }
beforeAll(() => configureAppKey(btoa("k".repeat(32)), silent))
afterAll(() => configureAppKey(undefined, silent))

function suite(
  name: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  { skip, exec }: { skip?: string; exec?: boolean } = {},
) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    let db: Database
    const tenant = "base"
    const start = Date.now() - 60 * MINUTE
    /** A moment of the test, `minutes` after its first one. */
    const at = (minutes: number) => new Date(start + minutes * MINUTE)
    const visit = (path = "/", origin = SITE) => createEvent(new Request(new URL(path, origin)))
    const writer = (now = at(0), more: Partial<Writer> = {}): Writer => ({
      db,
      tenant,
      user: "ada",
      now,
      locales: LOCALES,
      pageIn: async (path, locale) => (await pagesFor(visit(), LOCALES, "/").at(path, locale)).path,
      mixed: { files: async (collection) => (collection === "docs" ? [welcome] : undefined), maxRows: 100 },
      announce: (announcement) => announceEntry(db, announcement),
      ...more,
    })
    const drop = async () => {
      const tables = (await migrationsOf(dialect)).flatMap(({ sql }) =>
        [...sql.matchAll(/^create table (\w+)/gm)].map((m) => m[1]!),
      )
      for (const table of [...tables, "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }
    const readAs = (defaultLocale: string | undefined) =>
      setDbStore(
        createEntryStore({
          database: () => db,
          request: async (event) => ({ tenant, drafts: false, now: new Date(), ...(event ? { event } : {}) }),
          ...(defaultLocale ? { defaultLocale } : {}),
        }),
      )

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      const migrations = await migrationsOf(dialect)
      if (exec) for (const file of migrations) await db.exec(file.sql)
      else await migrate(db, migrations)
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values (${tenant}, 'ada', 'admin', ${new Date()}), (${tenant}, 'dee', 'contributor', ${new Date()})`
      await useCmsPolicies({
        database: () => db,
        user: async (event) => event.request.headers.get("x-user") ?? undefined,
        tenant: () => tenant,
        files,
      })
    })
    afterAll(async () => {
      setAuthz(undefined)
      if (dialect !== "sqlite") await drop()
      await db.close()
    })
    beforeEach(async () => {
      mountStorage("cache", memoryDriver())
      for (const table of [
        "cms_entries",
        "cms_revisions",
        "cms_audit",
        "cms_redirects",
        "cms_redirect_sets",
        "cms_tenants",
        "cms_usage",
        "cms_collections",
      ])
        await db.exec(`delete from ${table}`)
      await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (${tenant}, ${tenant}, 'Base', 'small', 'active', '{}', ${new Date()})`
      readAs("en")
    })

    const make = (id: string, more: Partial<NewEntry> = {}, by = writer()) =>
      createEntry(by, "posts", { id, path: `/${id}`, data: { title: id }, ...more })
    /** A published entry, at version 2. */
    const live = async (id: string, more: Partial<NewEntry> = {}, collection = "posts") => {
      await createEntry(writer(), collection, { id, path: `/${id}`, data: { title: id }, ...more })
      await publishEntry(writer(), collection, id, { version: 1 })
    }
    const row = (id: string) =>
      db.first<{
        translation_of: string | null
        locale: string
      }>`select translation_of, locale from cms_entries where tenant_id = ${tenant} and id = ${id}`

    const deps = (more: Partial<AdminDeps> = {}): AdminDeps => ({
      admin: {
        path: "/admin",
        baseURL: "/",
        trailingSlash: "ignore",
        assets: { styles: [] },
        collections: ["posts", "docs"].map((name) => ({ name, type: "page" as const, schema: {} })),
      },
      schemas: {},
      appCollections: ["posts", "docs"],
      db: () => db,
      user: async (event) => event.request.headers.get("x-user") ?? undefined,
      tenant: () => tenant,
      site: () => ({ origin: SITE, name: "Site" }),
      login: "/login",
      announce: (announcement) => announceEntry(db, announcement),
      mixed: { ...files, maxRows: 100 },
      locales: LOCALES,
      ...more,
    })
    const ask = async <T = unknown>(
      path: string,
      {
        json,
        method = json ? "POST" : "GET",
        user = "ada",
        using = deps(),
      }: {
        json?: unknown
        method?: string
        user?: string
        using?: AdminDeps
      } = {},
    ): Promise<[number, T]> => {
      const headers = {
        "x-user": user,
        ...(json ? { "content-type": "application/json", "sec-fetch-site": "same-origin" } : {}),
      }
      const request = new Request(`${SITE}/admin/api/${path}`, {
        method,
        headers,
        ...(json ? { body: JSON.stringify(json) } : {}),
      })
      const response = await answerAdminApi(createEvent(request), using)
      return [response.status, (await response.json()) as T]
    }
    const translationsOf = async (path: string, using?: AdminDeps) =>
      (await ask<AdminEntry>(path, using ? { using } : {}))[1].translations

    describe("the links", () => {
      test("a translation is linked to the first entry, whichever of its group it was made from", async () => {
        await make("hello")
        await make("bonjour", { locale: "fr", translationOf: "hello" })
        await make("merhaba", { locale: "tr", translationOf: "bonjour" })
        expect(await row("bonjour")).toEqual({ translation_of: "hello", locale: "fr" })
        expect(await row("merhaba")).toEqual({ translation_of: "hello", locale: "tr" })
      })

      test("a locale is taken once, by the source too, and an entry without a locale has the default one", async () => {
        await make("hello")
        await make("bonjour", { locale: "fr", translationOf: "hello" })
        const taken = (locale: string) => [409, `posts/hello has an entry in ${locale} already`]
        expect(await failure(make("salut", { locale: "fr", translationOf: "hello" }))).toEqual(taken("fr"))
        expect(await failure(make("hi", { locale: "en", translationOf: "bonjour" }))).toEqual(taken("en"))
        expect(await row("salut")).toBeUndefined()
      })

      test("of two people who translate at once one is refused and one entry is made", async () => {
        await make("hello")
        const answers = await Promise.all(
          ["bonjour", "salut"].map((id) => failure(make(id, { locale: "fr", translationOf: "hello" }))),
        )
        expect(answers.filter(Boolean)).toEqual([[409, "posts/hello has an entry in fr already"]])
        const made = await db.sql`select id from cms_entries where tenant_id = ${tenant} and locale = 'fr'`
        expect(made).toHaveLength(1)
      })

      test("a locale the app does not list, none at all, a source that is gone or in the trash, and an app without locales are refused", async () => {
        await make("hello")
        expect(await failure(make("x", { locale: "de" }))).toEqual([
          400,
          'locale must be one of i18n.locales, en, fr, tr (got "de")',
        ])
        expect(await failure(make("x", { translationOf: "hello" }))).toEqual([
          400,
          "a translation needs a locale: en, fr, tr",
        ])
        const translated = { locale: "fr", translationOf: "hello" }
        expect(await failure(make("x", { ...translated, translationOf: "nobody" }))).toEqual([
          404,
          "posts/nobody does not exist",
        ])
        const { locales: _, ...without } = writer()
        expect(await failure(make("x", translated, without))).toEqual([409, "Translations need @hamur/i18n in the app"])
        await make("own", { locale: "de" }, without)
        await trashEntry(writer(), "posts", "hello", { version: 1 })
        expect(await failure(make("x", translated))).toEqual([409, "posts/hello is in the trash; restore it first"])
      })

      test("a translation in the trash leaves its place, and is not restored while another has it", async () => {
        await make("hello")
        await make("bonjour", { locale: "fr", translationOf: "hello" })
        await trashEntry(writer(), "posts", "bonjour", { version: 1 })
        await make("salut", { locale: "fr", translationOf: "hello" })
        expect(await failure(restoreEntry(writer(), "posts", "bonjour", { version: 2 }))).toEqual([
          409,
          "posts/hello has an entry in fr already",
        ])
        await trashEntry(writer(), "posts", "salut", { version: 1 })
        expect(await restoreEntry(writer(), "posts", "bonjour", { version: 2 })).toMatchObject({ status: "draft" })
      })

      test("translations stay together when their source is trashed and deleted for good", async () => {
        await make("hello")
        await make("bonjour", { locale: "fr", translationOf: "hello" })
        await trashEntry(writer(), "posts", "hello", { version: 1 })
        await deleteEntry(writer(), "posts", "hello", { version: 2 })
        await make("merhaba", { locale: "tr", translationOf: "bonjour" })
        expect(await row("merhaba")).toEqual({ translation_of: "hello", locale: "tr" })
        expect((await translationsOf("c/posts/bonjour"))!.map(({ locale, state, id }) => [locale, state, id])).toEqual([
          ["en", "missing", undefined],
          ["fr", "draft", "bonjour"],
          ["tr", "draft", "merhaba"],
        ])
      })

      test("a file entry is translated by a row of its collection", async () => {
        const create = (id: string, locale: string) =>
          createEntry(writer(), "docs", { id, path: `/${id}`, locale, translationOf: "welcome", data: { title: id } })
        await create("bienvenue", "fr")
        expect(await failure(create("hi", "en"))).toEqual([409, "docs/welcome has an entry in en already"])
        expect(await translationsOf("c/docs/welcome")).toEqual([
          { locale: "en", state: "published", id: "welcome", source: true },
          { locale: "fr", state: "draft", id: "bienvenue" },
          { locale: "tr", state: "missing" },
        ])
      })
    })

    test("the plan limits the locales a site has entries in, of two new ones at once too", async () => {
      // No plan holds the base site.
      const acme = "acme"
      await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (${acme}, ${acme}, 'Acme', 'small', 'active', '{}', ${new Date()})`
      const held = writer(at(0), { tenant: acme, limits: { small: { locales: 2 } } })
      await make("hello", {}, held)
      const answers = await Promise.all(
        ["fr", "tr"].map((locale) => failure(make(locale, { locale, translationOf: "hello" }, held))),
      )
      const full = [403, "This site's plan allows 2 locales. Delete some or change the plan."]
      expect(answers.filter(Boolean)).toEqual([full])
      const [used, other] = answers[0] ? ["tr", "fr"] : ["fr", "tr"]
      await make("more", { locale: used }, held)
      await make("in-default", { locale: "en" }, held)
      expect(await failure(make("one-more", { locale: other }, held))).toEqual(full)
    })

    describe("an outdated translation", () => {
      const outdated = async () =>
        (await translationsOf("c/posts/hello"))!.filter((one) => one.outdated).map(({ locale }) => locale)
      beforeEach(async () => {
        await live("hello")
        await make("bonjour", { locale: "fr", translationOf: "hello" }, writer(at(1)))
      })

      test("is marked once the fields or the body of its source change, until it is saved", async () => {
        expect(await outdated()).toEqual([])
        await updateEntry(writer(at(2)), "posts", "hello", { version: 2, data: { title: "Hello again" } })
        expect(await outdated()).toEqual(["fr"])
        const [, list] = await ask<{ items: AdminRow[] }>("c/posts")
        expect(list.items.map(({ id, outdated, translationOf }) => [id, outdated, translationOf]).toSorted()).toEqual([
          ["bonjour", true, "hello"],
          ["hello", undefined, undefined],
        ])
        await updateEntry(writer(at(3)), "posts", "bonjour", { version: 1, data: { title: "bonjour" } })
        expect(await outdated()).toEqual([])
        await updateEntry(writer(at(4)), "posts", "hello", { version: 3, body: ["root", {}, ["p", {}, "New"]] })
        expect(await outdated()).toEqual(["fr"])
      })

      test("is not marked by a save that changes nothing, a new path, an unpublish, a publish or the trash", async () => {
        await updateEntry(writer(at(2)), "posts", "hello", { version: 2, data: { title: "hello" }, path: "/hi" })
        await unpublishEntry(writer(at(3)), "posts", "hello", { version: 3 })
        await publishEntry(writer(at(4)), "posts", "hello", { version: 4 })
        expect(await outdated()).toEqual([])
        await updateEntry(writer(at(5)), "posts", "hello", { version: 5, data: { title: "Changed" } })
        await trashEntry(writer(at(6)), "posts", "hello", { version: 6 })
        expect(await translationsOf("c/posts/bonjour")).toEqual([
          { locale: "en", state: "missing" },
          { locale: "fr", state: "draft", id: "bonjour" },
          { locale: "tr", state: "missing" },
        ])
      })
    })

    describe("the admin API", () => {
      test("an entry lists each locale with its state, and a locale the config no longer has", async () => {
        await live("hello")
        await make("bonjour", { locale: "fr", translationOf: "hello" })
        await live("merhaba", { locale: "tr", translationOf: "hello" })
        expect(await translationsOf("c/posts/merhaba")).toEqual([
          { locale: "en", state: "published", id: "hello", source: true },
          { locale: "fr", state: "draft", id: "bonjour" },
          { locale: "tr", state: "published", id: "merhaba" },
        ])
        expect(await translationsOf("c/posts/hello", deps({ locales: localesOf(["en", "fr"]) }))).toEqual([
          { locale: "en", state: "published", id: "hello", source: true },
          { locale: "fr", state: "draft", id: "bonjour" },
          { locale: "tr", state: "published", id: "merhaba", removed: true },
        ])
      })

      test("a contributor translates another member's entry, and a source that is not there is 404", async () => {
        await live("hello")
        const translated = { id: "bonjour", locale: "fr", translationOf: "hello", data: { title: "Bonjour" } }
        expect(await ask("c/posts", { user: "dee", json: translated })).toEqual([201, { id: "bonjour", version: 1 }])
        expect(await ask("c/posts", { json: { ...translated, id: "x", translationOf: "nobody" } })).toEqual([
          404,
          { message: 'no entry "nobody" in collection "posts" on this site' },
        ])
        expect(await ask("c/posts", { json: { ...translated, translationOf: 1 } })).toEqual([
          400,
          { message: "translationOf must be a string (got 1)" },
        ])
      })

      test("the fallback is a setting of the site, which an app without @hamur/i18n neither shows nor takes", async () => {
        const read = async (using = deps()) => (await ask<Record<string, unknown>>("settings", { using }))[1]
        expect(await read()).toMatchObject({ version: 0, localeFallback: false })
        const save = (json: Record<string, unknown>, using = deps()) =>
          ask("settings", { method: "PATCH", json: { version: 0, ...json }, using })
        expect(await save({ localeFallback: "yes" })).toEqual([
          422,
          { message: 'settings.localeFallback must be true or false (got "yes")' },
        ])
        const without = deps({ locales: undefined })
        expect(await save({ localeFallback: true }, without)).toEqual([
          409,
          { message: "Translations need @hamur/i18n in the app" },
        ])
        expect((await save({ localeFallback: true }))[0]).toBe(200)
        expect(await read()).toMatchObject({ version: 1, localeFallback: true })
        expect(await read(without)).not.toHaveProperty("localeFallback")
      })

      test("without @hamur/i18n an entry has no translations and any locale is taken", async () => {
        const using = deps({ locales: undefined })
        expect((await ask("c/posts", { json: { id: "a", locale: "xx", data: {} }, using }))[0]).toBe(201)
        expect((await ask<AdminEntry>("c/posts/a", { using }))[1]).not.toHaveProperty("translations")
        expect(await ask("c/posts", { json: { locale: "fr", translationOf: "a", data: {} }, using })).toEqual([
          409,
          { message: "Translations need @hamur/i18n in the app" },
        ])
      })
    })

    describe(".locale()", () => {
      const titles = async (locale: string, collection = "posts", event: HamurEvent = visit()) =>
        (
          (await createQuery((query) => queryStore(store, collection, query, event))
            .locale(locale)
            .all()) as Array<{ title: string }>
        )
          .map(({ title }) => title)
          .toSorted()
      const fallBack = async () =>
        saveSettings(db, tenant, "ada", { localeFallback: true }, await storedSettings(db, tenant))

      test("reads the entries of the locale, and with the fallback those it misses in the default one", async () => {
        await live("hello")
        await live("bonjour", { locale: "fr", translationOf: "hello" })
        await live("news")
        await make("nouvelles", { locale: "fr", translationOf: "news" })
        await live("seul", { locale: "fr" })
        expect(await titles("fr")).toEqual(["bonjour", "seul"])
        expect(await titles("en")).toEqual(["hello", "news"])
        expect(await titles("tr")).toEqual([])
        await fallBack()
        expect(await titles("fr")).toEqual(["bonjour", "news", "seul"])
        expect(await titles("en")).toEqual(["hello", "news"])
        expect(await titles("tr")).toEqual(["hello", "news"])
        const counted = createQuery((query) => queryStore(store, "posts", query, visit()))
        expect(await counted.locale("fr").where("title", "<>", "seul").count()).toBe(2)
      })

      test("a translation in a preview counts as there", async () => {
        await live("hello")
        await make("bonjour", { locale: "fr", translationOf: "hello" })
        await fallBack()
        setDbStore(createEntryStore({ database: () => db, defaultLocale: "en" }))
        expect(await titles("fr")).toEqual(["hello"])
        const link = await previewLink("/fr/bonjour", { tenant, collection: "posts", id: "bonjour" })
        const event = visit(link)
        await readPreviewLink(event)
        expect(await titles("fr", "posts", event)).toEqual(["bonjour"])
      })

      test("a collection of files and rows is read the same way", async () => {
        await live("about", {}, "docs")
        await live("bienvenue", { locale: "fr", translationOf: "welcome" }, "docs")
        expect(await titles("fr", "docs")).toEqual(["bienvenue"])
        await fallBack()
        expect(await titles("fr", "docs")).toEqual(["about", "bienvenue"])
        expect(await titles("tr", "docs")).toEqual(["Welcome", "about"])
      })

      test("without @hamur/i18n it is the stored locale alone", async () => {
        readAs(undefined)
        await live("hello")
        await live("bonjour", { locale: "fr" })
        await fallBack()
        expect(await titles("fr")).toEqual(["bonjour"])
      })
    })

    describe("the redirects", () => {
      const site = () => ({ db, tenant, pages: pagesFor(visit(), LOCALES, "/") })
      const answer = async (path: string, locales = LOCALES, origin = SITE) => {
        const step = createRequestStep({ database: () => db, baseURL: "/", adminPath: "/admin", locales })
        const response = await step(visit(path, origin))
        return response && [response.status, response.headers.get("location")]
      }
      const readsAll = async (entries: readonly unknown[]) => entries.map(() => true)

      test("a translation that moves redirects between the paths of its locale, and leaves the other locale's alone", async () => {
        await live("about", { locale: "en" })
        await live("a-propos", { locale: "fr", path: "/about", translationOf: "about" })
        await updateEntry(writer(), "posts", "a-propos", { version: 2, path: "/a-propos" })
        expect(await answer("/fr/about?x=1")).toEqual([301, "/fr/a-propos?x=1"])
        expect(await answer("/about")).toBeUndefined()
        expect((await listRedirects(site(), readsAll)).items).toMatchObject([
          { from: "/fr/about", to: "/fr/a-propos", entry: "posts/a-propos", heldBy: null },
        ])
      })

      test("a redirect from the path of a live page in its locale is refused, and its stored path alone is free", async () => {
        await live("bonjour", { locale: "fr" })
        expect(await failure(saveRedirect(site(), { from: "/fr/bonjour", to: "/x" }))).toEqual([
          409,
          "/fr/bonjour is the path of a live entry; a redirect cannot hide it",
        ])
        await saveRedirect(site(), { from: "/bonjour", to: "/fr/bonjour" })
        expect(await answer("/bonjour")).toEqual([301, "/fr/bonjour"])
      })

      test("a page in a locale with a domain of its own is answered there", async () => {
        const domains = localesOf(["en", "fr"], { en: SITE, fr: "https://example.fr" })
        await live("bonjour", { locale: "fr" })
        await updateEntry(writer(), "posts", "bonjour", { version: 2, path: "/salut" })
        await db.exec("update cms_redirects set from_path = '/bonjour'")
        expect(await answer("/bonjour", domains, "https://example.fr")).toEqual([301, "/salut"])
        expect(await answer("/bonjour", domains)).toEqual([301, "https://example.fr/salut"])
      })
    })

    test("the sitemap has the page of each live entry in its locale, with the live ones of its group as alternates", async () => {
      await live("hello")
      await live("bonjour", { locale: "fr", translationOf: "hello" })
      await make("merhaba", { locale: "tr", translationOf: "hello" })
      await live("news")
      const sitemap = async (locales = LOCALES) => {
        const outputs = createOutputs({
          pages: ["posts"],
          query: ((event: HamurEvent, collection: string) =>
            createQuery((query) => queryStore(store, collection, query, event))) as unknown as Parameters<
            typeof createOutputs
          >[0]["query"],
          database: () => db,
          locales,
          baseURL: "/",
          adminPath: "/admin",
          llms: { raw: false, title: undefined, description: undefined, sections: [] },
          llmsFull: {},
        })
        const { entries } = await outputs.sitemap(visit(), { offset: 0, limit: 100 })
        return entries
          .map(({ loc, alternates }) => [loc, alternates?.map(({ hreflang, href }) => `${hreflang} ${href}`)])
          .toSorted()
      }
      const group = ["en /hello", "fr /fr/bonjour", "x-default /hello"]
      expect(await sitemap()).toEqual([
        ["/fr/bonjour", group],
        ["/hello", group],
        ["/news", undefined],
      ])
      mountStorage("cache", memoryDriver())
      const abroad = ["en /hello", "fr https://example.fr/bonjour", "x-default /hello"]
      expect(await sitemap(localesOf(["en", "fr"], { en: SITE, fr: "https://example.fr" }))).toEqual([
        ["/hello", abroad],
        ["/news", undefined],
      ])
      await unpublishEntry(writer(), "posts", "bonjour", { version: 2 })
      expect(await sitemap()).toEqual([
        ["/hello", undefined],
        ["/news", undefined],
      ])
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
suite(
  "d1 (fake env.DB over bun:sqlite)",
  "sqlite",
  () => openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
  { exec: true },
)
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_translations")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_translations")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
