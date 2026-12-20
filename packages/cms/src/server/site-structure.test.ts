import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import {
  cachedHandler,
  cacheTag,
  revalidateTag,
  setCacheBroadcast,
  setCdnPurge,
} from "../../../hamur/src/server/cache.ts"
import { setServerRuntimeConfig } from "../../../hamur/src/server/config.ts"
import { configureAppKey } from "../../../hamur/src/server/crypto/app-key.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { setFileAccess } from "../../../hamur/src/server/file-access.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import openClient from "../../../db/src/connectors/client.ts"
import { fakeMysqlPool } from "../../../db/src/connectors/client-fakes.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate, type Migration } from "../../../db/src/runtime/migrate.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import { createQuery, queryStore } from "../../../content/src/runtime/query.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import type { ContentEntry } from "@hamur/content"
import { appGrant, isOpen } from "@hamur/content/db"
import type { HamurEvent } from "hamur/server"
import { createSqlFragment } from "hamur/server/internal"
import { setAppEvents } from "../../../hamur/src/server/app-events.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import cmsEvents from "../events.ts"
import { saveSettings, storedSettings, type SettingsChange } from "./admin/settings.ts"
import { collectionTag, menusTag, settingsTag } from "./cache-tags.ts"
import { NO_PURGE } from "./cdn.ts"
import {
  collectionInput,
  createCollection,
  deleteCollection,
  listCollections,
  updateCollection,
} from "./collections.ts"
import { createEntryStore } from "./entries.ts"
import {
  announceMenus,
  createMenu,
  createMenuReader,
  deleteMenu,
  listMenus,
  menuItems,
  updateMenu,
  type MenuAnnouncement,
} from "./menus.ts"
import type { MixedFiles } from "./mixed-files.ts"
import {
  announceEntry,
  createEntry,
  publishEntry,
  readJson,
  restoreEntry,
  runDue,
  sweepDue,
  trashEntry,
  unpublishEntry,
  updateEntry,
  type Writer,
} from "./publish.ts"
import { createOutputs } from "./outputs.ts"
import { previewLink, readPreviewLink } from "./preview.ts"
import { deleteRedirect, listRedirects, REDIRECT_PAGE, saveRedirect } from "./redirects.ts"
import { createRequestStep } from "./request.ts"
import { createTenantReader } from "./tenants.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"

setAppEvents({ events: [async () => ({ default: cmsEvents })], listeners: [] })

const readsAll = async (entries: readonly unknown[]) => entries.map(() => true)

const store = createStore(
  {
    posts: { type: "page", expose: true, store: "db" },
    header: { type: "data", expose: true, store: "db" },
  },
  { cache: false },
)

const HOUR = 3_600_000
const silent = { dev: false, warn: () => {} }

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: { status?: number; message: string }) => ({ status: error.status, message: error.message }),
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

function suite(
  name: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  { skip, exec }: { skip?: string; exec?: boolean } = {},
) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    let db: Database
    const tenant = "base"
    const writer = (now = new Date()): Writer => ({
      db,
      tenant,
      user: "ada",
      now,
      announce: (announcement) => announceEntry(db, announcement),
    })
    const drop = async () => {
      const tables = (await migrationsOf(dialect)).flatMap(({ sql }) =>
        [...sql.matchAll(/^create table (\w+)/gm)].map((m) => m[1]!),
      )
      for (const table of [...tables, "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      const files = await migrationsOf(dialect)
      if (exec) for (const file of files) await db.exec(file.sql)
      else await migrate(db, files)
    })

    afterAll(async () => {
      if (dialect !== "sqlite") await drop()
      await db.close()
    })

    beforeEach(async () => {
      mountStorage("cache", memoryDriver())
      mountStorage("structure-answers", memoryDriver())
      for (const table of [
        "cms_entries",
        "cms_revisions",
        "cms_audit",
        "cms_redirects",
        "cms_redirect_sets",
        "cms_menus",
        "cms_menu_writes",
        "cms_tenants",
        "cms_collections",
      ])
        await db.exec(`delete from ${table}`)
      setDbStore(
        createEntryStore({
          database: () => db,
          request: async (event) => ({ tenant, drafts: false, now: new Date(), ...(event ? { event } : {}) }),
        }),
      )
    })

    /** A published entry at `path`, at version 2. */
    const live = async (id: string, path = `/${id}`, now = new Date()) => {
      await createEntry(writer(now), "posts", { id, path, data: { title: id } })
      await publishEntry(writer(now), "posts", id, { version: 1 })
    }
    const site = () => ({
      db,
      tenant,
      announce: (announcement: MenuAnnouncement) => announceMenus(db, announcement),
    })
    const save = async (change: SettingsChange) =>
      saveSettings(db, tenant, "ada", change, await storedSettings(db, tenant))
    const rows = async () =>
      (await listRedirects(site(), readsAll)).items.map(({ from, to, source }) => [from, to, source])
    const answer = async (path: string, files?: MixedFiles, trailingSlash?: string) => {
      const step = createRequestStep({
        database: () => db,
        baseURL: "/",
        adminPath: "/admin",
        mayRead: async () => true,
        ...(files ? { files } : {}),
        ...(trailingSlash ? { trailingSlash } : {}),
      })
      const response = await step(createEvent(new Request(new URL(path, "https://a.test"))))
      return response && [response.status, response.headers.get("location"), response.headers.get("cache-control")]
    }
    const useMenu = createMenuReader({
      database: () => db,
      entries: (event, collection, ids) =>
        createQuery<{ id: string; path?: string }>((query) => queryStore(store, collection, query, event))
          .where("id", "IN", ids)
          .select("id", "path")
          .all(),
    })
    const useTenant = createTenantReader({ database: () => db })
    /** What `read` gives through a cached answer. */
    const cached = (read: (event: HamurEvent) => Promise<unknown>, path = "/page") => {
      const page = cachedHandler(async (event) => JSON.stringify((await read(event)) ?? null), {
        maxAge: 600,
        base: "structure-answers",
      })
      return async () =>
        JSON.parse(await (await runHandler(page, createEvent(new Request(`http://base.test${path}`)))).text())
    }

    describe("slug changes", () => {
      test("a slug change of a live entry writes a row that follows it, answered 301 and no-store", async () => {
        await live("a")
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
        expect(await rows()).toEqual([["/a", "/b", "slug"]])
        expect((await listRedirects(site(), readsAll)).items[0]).toMatchObject({
          entry: "posts/a",
          heldBy: null,
          status: 301,
        })
        expect(await answer("/a?x=1")).toEqual([301, "/b?x=1", "no-store"])
        expect(await answer("/b")).toBeUndefined()
      })

      test("three renames and a rename back answer in one hop", async () => {
        await live("a")
        for (const [version, path] of [
          [2, "/b"],
          [3, "/c"],
          [4, "/d"],
        ] as const)
          await updateEntry(writer(), "posts", "a", { version, path })
        for (const path of ["/a", "/b", "/c"]) expect(await answer(path), path).toEqual([301, "/d", "no-store"])
        await updateEntry(writer(), "posts", "a", { version: 5, path: "/a" })
        expect(await answer("/a")).toBeUndefined()
        for (const path of ["/b", "/c", "/d"]) expect(await answer(path), path).toEqual([301, "/a", "no-store"])
        expect((await listRedirects(site(), readsAll)).items.map(({ from, heldBy }) => [from, heldBy])).toEqual([
          ["/a", "posts/a"],
          ["/b", null],
          ["/c", null],
          ["/d", null],
        ])
      })

      test("a save that loses and one of the same path write no row", async () => {
        await live("a")
        expect(await failure(updateEntry(writer(), "posts", "a", { version: 1, path: "/b" }))).toMatchObject({
          status: 409,
        })
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/a" })
        expect(await rows()).toEqual([])
      })

      test("renaming an entry visitors do not read changes no row, whoever renames it and however often", async () => {
        await live("other", "/taken")
        await updateEntry(writer(), "posts", "other", { version: 2, path: "/free" })
        const before = await rows()
        const rename = async (id: string, version: number, paths: string[]) => {
          for (const [index, path] of paths.entries())
            await updateEntry(writer(), "posts", id, { version: version + index, path })
          expect(await rows(), id).toEqual(before)
        }
        await createEntry(writer(), "posts", { id: "draft", path: "/draft", data: {} })
        await rename("draft", 1, ["/taken", "/draft-2", "/taken", "/draft-3"])
        await live("gone")
        await unpublishEntry(writer(), "posts", "gone", { version: 2 })
        await rename("gone", 3, ["/taken", "/gone-2", "/free-2"])
        await createEntry(writer(), "posts", { id: "later", path: "/later", data: {} })
        await publishEntry(writer(), "posts", "later", { version: 1, at: new Date(Date.now() + HOUR) })
        await rename("later", 2, ["/later-2"])
        const past = new Date(Date.now() - HOUR)
        await createEntry(writer(past), "posts", { id: "over", path: "/over", data: {} })
        await publishEntry(writer(past), "posts", "over", { version: 1, until: new Date(Date.now() - 1000) })
        await rename("over", 2, ["/over-2"])
        expect(await answer("/taken")).toEqual([301, "/free", "no-store"])
        for (const path of ["/gone", "/draft", "/later", "/over"]) expect(await answer(path), path).toBeUndefined()
      })

      test("a slug change leaves a hand-made row of the old path and takes one that follows another entry", async () => {
        await live("a")
        await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
          values (${tenant}, '/a', '/hand', 302, 'manual', ${new Date()})`
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
        expect(await answer("/a")).toEqual([302, "/hand", "no-store"])
        await live("c", "/b-2")
        await updateEntry(writer(), "posts", "c", { version: 2, path: "/c" })
        await updateEntry(writer(), "posts", "a", { version: 3, path: "/b-2" })
        await updateEntry(writer(), "posts", "a", { version: 4, path: "/e" })
        expect((await listRedirects(site(), readsAll)).items.map(({ from, entry }) => [from, entry])).toEqual([
          ["/a", null],
          ["/b", "posts/a"],
          ["/b-2", "posts/a"],
        ])
      })

      test("a row follows its entry only while it is live, also after renames no row was written for", async () => {
        await live("a")
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
        await unpublishEntry(writer(), "posts", "a", { version: 3 })
        expect(await answer("/a")).toBeUndefined()
        expect(await rows()).toEqual([["/a", null, "slug"]])
        await updateEntry(writer(), "posts", "a", { version: 4, path: "/c" })
        await publishEntry(writer(), "posts", "a", { version: 5 })
        expect(await answer("/a")).toEqual([301, "/c", "no-store"])
        expect(await answer("/b")).toBeUndefined()
      })

      test("a path outside ASCII is matched from the request's encoded path and sent encoded", async () => {
        await live("k", "/çay")
        await updateEntry(writer(), "posts", "k", { version: 2, path: "/kahve şekerli?" })
        expect(await answer("/çay")).toEqual([301, "/kahve%20%C5%9Fekerli%3F", "no-store"])
        await updateEntry(writer(), "posts", "k", { version: 3, path: "/kahve" })
        expect(await answer("/çay")).toEqual([301, "/kahve", "no-store"])
        expect(await answer("/kahve%20%C5%9Fekerli%3F")).toEqual([301, "/kahve", "no-store"])
      })
    })

    describe("manual redirects", () => {
      test("a redirect is inert while an entry is live at its path and answers again after each end, kept by every write", async () => {
        const hand = [302, "/x", "no-store"]
        await saveRedirect(site(), { from: "/p", to: "/x", status: 302 })
        await createEntry(writer(), "posts", { id: "p", path: "/p", data: {} })
        expect(await answer("/p")).toEqual(hand)
        await publishEntry(writer(), "posts", "p", { version: 1 })
        expect(await answer("/p")).toBeUndefined()
        expect((await listRedirects(site(), readsAll)).items).toMatchObject([
          { from: "/p", to: "/x", heldBy: "posts/p" },
        ])
        await unpublishEntry(writer(), "posts", "p", { version: 2 })
        expect(await answer("/p")).toEqual(hand)
        await publishEntry(writer(), "posts", "p", { version: 3 })
        await trashEntry(writer(), "posts", "p", { version: 4 })
        expect(await answer("/p")).toEqual(hand)
        await restoreEntry(writer(), "posts", "p", { version: 5 })
        expect(await answer("/p")).toBeUndefined()
      })

      test("a published_at that comes and an unpublish_at that passes count with no write and no sweep", async () => {
        const start = Date.now()
        await saveRedirect(site(), { from: "/s", to: "/x" })
        await createEntry(writer(), "posts", { id: "s", path: "/s", data: {} })
        await publishEntry(writer(), "posts", "s", {
          version: 1,
          at: new Date(start + HOUR),
          until: new Date(start + 2 * HOUR),
        })
        try {
          const seen = []
          for (const hours of [0, 1.5, 2.5]) {
            setSystemTime(new Date(start + hours * HOUR))
            seen.push(await answer("/s"))
          }
          expect(seen).toEqual([[301, "/x", "no-store"], undefined, [301, "/x", "no-store"]])
        } finally {
          setSystemTime()
        }
      })

      test("an entry of another tenant makes no row inert and follows none", async () => {
        await saveRedirect(site(), { from: "/p", to: "/x" })
        const other = { ...writer(), tenant: "other" }
        await createEntry(other, "posts", { id: "p", path: "/p", data: {} })
        await publishEntry(other, "posts", "p", { version: 1 })
        expect(await answer("/p")).toEqual([301, "/x", "no-store"])
      })

      test("a redirect from a live entry's path is the 409 word for word; a draft's path is free", async () => {
        await live("a")
        expect(await failure(saveRedirect(site(), { from: "/a", to: "/b" }))).toEqual({
          status: 409,
          message: "/a is the path of a live entry; a redirect cannot hide it",
        })
        await createEntry(writer(), "posts", { id: "d", path: "/d", data: {} })
        expect(await saveRedirect(site(), { from: "/d", to: "/b", status: 302 })).toEqual({
          from: "/d",
          to: "/b",
          status: 302,
        })
      })

      test("a redirect is stored as typed over any row of its path", async () => {
        await live("a")
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
        expect(await saveRedirect(site(), { from: "/a", to: "/c?x=1#y" })).toEqual({
          from: "/a",
          to: "/c?x=1#y",
          status: 301,
        })
        expect((await listRedirects(site(), readsAll)).items).toMatchObject([
          { from: "/a", to: "/c?x=1#y", source: "manual", entry: null },
        ])
      })

      test("a redirect saved to keep what is there adds one, and leaves a hand-made one and one of a slug change", async () => {
        const keep = { keep: true }
        const made = { from: "/k", to: "/x", status: 301 }
        for (let time = 0; time < 2; time++)
          expect(await saveRedirect(site(), { from: "/k", to: "/x" }, keep)).toEqual(made)
        await live("a")
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
        const before = await rows()
        for (const from of ["/k", "/a"])
          expect(await failure(saveRedirect(site(), { from, to: "/other" }, keep))).toEqual({
            status: 409,
            message: `${from} has a redirect already, which stays as it is`,
          })
        expect(await rows()).toEqual(before)
        await saveRedirect(site(), { from: "/t", to: "/x", status: 302 })
        expect(await saveRedirect(site(), { from: "/t", to: "/x", status: 301 }, keep)).toEqual({
          from: "/t",
          to: "/x",
          status: 302,
        })
      })

      test("a redirect that a slug change beat to its path is refused and leaves no audit row", async () => {
        await live("a", "/b")
        const audit = () => db.sql`select id from cms_audit where tenant_id = ${tenant} and action = 'redirect'`
        const before = await audit()
        const beaten = new Proxy(db, {
          get: (target, key) => {
            const value = Reflect.get(target, key)
            return key === "batch"
              ? async (...args: unknown[]) => {
                  await db.run`insert into cms_redirects (tenant_id, from_path, status, source, collection, entry_id, created_at)
                    values (${tenant}, '/a', 301, 'slug', 'posts', 'a', ${new Date()})`
                  return value.apply(target, args)
                }
              : value
          },
        })
        expect(
          await failure(saveRedirect({ ...site(), db: beaten }, { from: "/a", to: "/x" }, { keep: true })),
        ).toMatchObject({ status: 409 })
        expect(await audit()).toEqual(before)
        expect(await rows()).toEqual([["/a", "/b", "slug"]])
      })

      test("a chain is followed to its last target in one hop, and to an entry that is live in its middle", async () => {
        await saveRedirect(site(), { from: "/a", to: "/b?b=1" })
        await saveRedirect(site(), { from: "/b", to: "/c#end" })
        expect(await answer("/a?x=1")).toEqual([301, "/c?b=1#end", "no-store"])
        expect(await answer("/b?x=1")).toEqual([301, "/c?x=1#end", "no-store"])
        await live("middle", "/b")
        expect(await answer("/a")).toEqual([301, "/b?b=1", "no-store"])
        expect(await answer("/b")).toBeUndefined()
        await updateEntry(writer(), "posts", "middle", { version: 2, path: "/moved" })
        expect(await answer("/a")).toEqual([301, "/c?b=1#end", "no-store"])
        await saveRedirect(site(), { from: "/c", to: "/middle" })
        await live("last", "/middle")
        await updateEntry(writer(), "posts", "last", { version: 2, path: "/end" })
        expect(await answer("/a")).toEqual([301, "/end?b=1#end", "no-store"])
        await deleteRedirect(site(), "/c")
        await saveRedirect(site(), { from: "/c", to: "/admin/x" })
        expect(await answer("/a")).toEqual([301, "/admin/x?b=1#end", "no-store"])
      })

      test("a permanent status becomes temporary when a later row of the chain is; a first temporary one stays", async () => {
        const chain = async (first: number, second: number) => {
          await saveRedirect(site(), { from: "/a", to: "/b", status: first })
          await saveRedirect(site(), { from: "/b", to: "/c", status: second })
          return (await answer("/a"))?.[0]
        }
        expect([await chain(301, 302), await chain(308, 307), await chain(301, 308), await chain(302, 301)]).toEqual([
          302, 307, 301, 302,
        ])
      })

      test("a walk follows ten rows and leaves the rest to the next request", async () => {
        for (let i = 0; i < 12; i++) await saveRedirect(site(), { from: `/w${i}`, to: `/w${i + 1}` })
        expect(await answer("/w0")).toEqual([301, "/w10", "no-store"])
        expect(await answer("/w10")).toEqual([301, "/w12", "no-store"])
      })

      test("a redirect that would loop is a 409, with a query on the way and through an inert row too, and a wrong one a 400", async () => {
        await saveRedirect(site(), { from: "/a", to: "/b" })
        await live("a")
        for (const [from, to] of [
          ["/b", "/a"],
          ["/b", "/a?x=1"],
          ["/c", "/c#top"],
        ])
          expect(await failure(saveRedirect(site(), { from, to }))).toEqual({
            status: 409,
            message: `a redirect from ${from} to ${to} would loop`,
          })
        for (const input of [
          { from: "b", to: "/a" },
          { from: "//b", to: "/a" },
          { from: "/b?x", to: "/a" },
          { from: "/b", to: "https://evil.test" },
          { from: "/b", to: "/c", status: 200 },
        ])
          expect(await failure(saveRedirect(site(), input))).toMatchObject({ status: 400 })
        expect(await rows()).toEqual([["/a", "/b", "manual"]])
      })

      test("two saves at once that would loop together leave one row and one 409", async () => {
        for (let round = 0; round < 5; round++) {
          await db.exec("delete from cms_redirects")
          if (round % 2) await db.exec("delete from cms_redirect_sets")
          const outcomes = await Promise.all([
            failure(saveRedirect(site(), { from: "/a", to: "/b" })),
            failure(saveRedirect(site(), { from: "/b", to: "/a" })),
          ])
          const [refused] = outcomes.filter((outcome) => outcome !== undefined)
          expect(outcomes.filter((outcome) => outcome === undefined)).toHaveLength(1)
          expect(refused!.status).toBe(409)
          expect(refused!.message).toMatch(/^a redirect from (\/a to \/b|\/b to \/a) would loop$/)
          expect(await rows()).toHaveLength(1)
        }
      })

      test("a save another one beats between its walk and its batch walks again, and gives up after five", async () => {
        let beaten = 0
        const beating = (times: number) =>
          ({
            ...db,
            batch: async (statements: Parameters<Database["batch"]>[0]) => {
              if (beaten++ < times) await saveRedirect(site(), { from: "/b", to: `/a?${beaten}` })
              return db.batch(statements)
            },
          }) as Database
        expect(await failure(saveRedirect({ db: beating(1), tenant }, { from: "/a", to: "/b" }))).toEqual({
          status: 409,
          message: "a redirect from /a to /b would loop",
        })
        beaten = 0
        expect(await failure(saveRedirect({ db: beating(9), tenant }, { from: "/c", to: "/d" }))).toEqual({
          status: 409,
          message: "The redirects of this site changed while this one was saved. Save it again.",
        })
        expect(beaten).toBe(5)
        beaten = 0
        await saveRedirect({ db: beating(4), tenant }, { from: "/c", to: "/d" })
        expect(await rows()).toEqual([
          ["/b", "/a?4", "manual"],
          ["/c", "/d", "manual"],
        ])
      })

      test("the list is paged by from, and a delete removes one row of the site", async () => {
        for (let i = 0; i <= REDIRECT_PAGE; i++)
          await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
            values (${tenant}, ${`/r${String(i).padStart(3, "0")}`}, '/x', 301, 'manual', ${new Date()})`
        const first = await listRedirects(site(), readsAll)
        expect([first.items.length, first.nextCursor]).toEqual([REDIRECT_PAGE, "/r049"])
        const rest = await listRedirects(site(), readsAll, first.nextCursor!)
        expect([rest.items.map(({ from }) => from), rest.nextCursor]).toEqual([["/r050"], null])
        expect(await failure(deleteRedirect({ db, tenant: "other" }, "/r050"))).toMatchObject({ status: 404 })
        await deleteRedirect(site(), "/r050")
        expect((await listRedirects(site(), readsAll, "/r049")).items).toEqual([])
      })
    })

    describe("the form of a path", () => {
      test("a renamed entry's old path redirects with a slash at its end too, to the form the app answers", async () => {
        await live("a", "/old/")
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/new/" })
        expect((await listRedirects(site(), readsAll)).items).toMatchObject([{ from: "/old", to: "/new" }])
        for (const path of ["/old", "/old/", "/old//"]) {
          expect(await answer(path), path).toEqual([301, "/new", "no-store"])
          expect(await answer(path, undefined, "always"), path).toEqual([301, "/new/", "no-store"])
        }
        expect(await answer("/new/")).toBeUndefined()
        await saveRedirect(site(), { from: "/file", to: "/guide.pdf" })
        await saveRedirect(site(), { from: "/home", to: "/" })
        await saveRedirect(site(), { from: "/top", to: "/new?a=1#b" })
        expect(await answer("/file/", undefined, "always")).toEqual([301, "/guide.pdf", "no-store"])
        expect(await answer("/home/", undefined, "always")).toEqual([301, "/", "no-store"])
        expect(await answer("/top/", undefined, "always")).toEqual([301, "/new/?a=1#b", "no-store"])
      })

      test("a save of the same path with a slash writes no row, and two entries cannot differ by one", async () => {
        await live("a")
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/a/" })
        expect(await rows()).toEqual([])
        expect(await failure(createEntry(writer(), "posts", { id: "b", path: "/a/", data: {} }))).toEqual({
          status: 409,
          message: "/a is the path of another entry",
        })
      })

      test("a redirect from a live entry's path in another form is refused, and one stored before it hides nothing", async () => {
        await saveRedirect(site(), { from: "/b/", to: "/x/" })
        expect(await rows()).toEqual([["/b", "/x", "manual"]])
        await live("a")
        await live("b")
        for (const path of ["/b", "/b/"]) expect(await answer(path, undefined, "always"), path).toBeUndefined()
        for (const from of ["/a/", "/./a", "/x/../a/", "/x/%2E%2e/a", "/x\\..\\a"])
          expect(await failure(saveRedirect(site(), { from, to: "/x" })), from).toEqual({
            status: 409,
            message: "/a is the path of a live entry; a redirect cannot hide it",
          })
      })

      test("a target that leads back once a browser resolves it would loop, and one that leaves the site is refused", async () => {
        for (const to of ["/a/", "/./a", "/x/../a", "/x/%2e%2E/a/?q#h", "/x\\..\\a", "/../a"])
          expect(await failure(saveRedirect(site(), { from: "/a", to })), to).toEqual({
            status: 409,
            message: `a redirect from /a to ${to} would loop`,
          })
        expect(await failure(saveRedirect(site(), { from: "/a/", to: "/a" }))).toMatchObject({ status: 409 })
        for (const path of ["/.//evil.test", "/x/..//evil.test", "/.\\/evil.test"]) {
          expect(await failure(saveRedirect(site(), { from: "/a", to: path })), path).toMatchObject({ status: 400 })
          expect(await failure(saveRedirect(site(), { from: path, to: "/a" })), path).toMatchObject({ status: 400 })
        }
        expect(await saveRedirect(site(), { from: "/x/../a/", to: "/y/./z/../w/?p=/../q#/./r" })).toEqual({
          from: "/a",
          to: "/y/w?p=/../q#/./r",
          status: 301,
        })
        await deleteRedirect(site(), "/a/")
        expect(await rows()).toEqual([])
      })

      test("a row stored in another way neither loops nor leaves the site", async () => {
        await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
          values (${tenant}, '/a', '/x/../a', 301, 'manual', ${new Date()}), (${tenant}, '/b', '/.//evil.test', 301, 'manual', ${new Date()})`
        expect(await answer("/a")).toBeUndefined()
        expect(await answer("/b")).toBeUndefined()
      })
    })

    describe("redirects and file entries", () => {
      const docs = [{ collection: "docs", id: "intro", path: "/intro", title: "Intro" }] as unknown as ContentEntry[]
      const files: MixedFiles = { collections: ["docs"], files: async () => docs }
      const mixedSite = () => ({ db, tenant, files })
      const mixedWriter = (): Writer => ({
        ...writer(),
        mixed: { maxRows: 100, files: async (name) => (name === "docs" ? docs : undefined) },
      })
      const ask = (path: string) => answer(path, files)

      test("a path only a file holds makes a row inert and is refused in from", async () => {
        await saveRedirect(site(), { from: "/intro", to: "/x" })
        expect(await answer("/intro")).toEqual([301, "/x", "no-store"])
        expect(await ask("/intro")).toBeUndefined()
        expect((await listRedirects(mixedSite(), readsAll)).items).toMatchObject([{ heldBy: "docs/intro" }])
        expect(await failure(saveRedirect(mixedSite(), { from: "/intro", to: "/x" }))).toEqual({
          status: 409,
          message: "/intro is the path of a live entry; a redirect cannot hide it",
        })
      })

      test("an edit that moves a file entry redirects from the file's path once it is published, and follows it back", async () => {
        const { version } = await updateEntry(mixedWriter(), "docs", "intro", { version: 0, path: "/start" })
        expect((await listRedirects(mixedSite(), readsAll)).items).toMatchObject([
          { from: "/intro", to: "/intro", entry: "docs/intro", heldBy: "docs/intro" },
        ])
        expect(await ask("/intro")).toBeUndefined()
        await publishEntry(mixedWriter(), "docs", "intro", { version })
        expect(await ask("/intro")).toEqual([301, "/start", "no-store"])
        await updateEntry(mixedWriter(), "docs", "intro", { version: version + 1, path: "/begin" })
        expect(await ask("/intro")).toEqual([301, "/begin", "no-store"])
        expect(await ask("/start")).toEqual([301, "/begin", "no-store"])
        await unpublishEntry(mixedWriter(), "docs", "intro", { version: version + 2 })
        expect(await ask("/intro")).toBeUndefined()
        expect(await ask("/start")).toEqual([301, "/intro", "no-store"])
        await updateEntry(mixedWriter(), "docs", "intro", { version: version + 3, path: "/again" })
        expect((await listRedirects(mixedSite(), readsAll)).items.map(({ from, to }) => [from, to])).toEqual([
          ["/intro", "/intro"],
          ["/start", "/intro"],
        ])
      })

      test("an edit that keeps the file's path writes no row", async () => {
        await updateEntry(mixedWriter(), "docs", "intro", { version: 0, data: { title: "Changed" } })
        expect(await rows()).toEqual([])
      })
    })

    describe("redirects, outputs and preview links", () => {
      beforeAll(() => {
        setServerRuntimeConfig({ public: {} })
        setFileAccess(undefined)
      })
      afterAll(() => setServerRuntimeConfig(undefined))

      const outputs = (llms: string[] = []) =>
        createOutputs({
          pages: ["posts"],
          query: ((event: HamurEvent, collection: string) =>
            createQuery((query) => queryStore(store, collection, query, event))) as unknown as Parameters<
            typeof createOutputs
          >[0]["query"],
          granted: async (_event, name) => appGrant(name),
          database: () => db,
          baseURL: "/",
          adminPath: "/admin",
          llms: {
            raw: true,
            title: llms.length ? "Site" : undefined,
            description: undefined,
            sections: llms.map((collection) => ({ title: collection, collection })),
          },
          llmsFull: {},
        })
      const ask = async (at: ReturnType<typeof outputs>, path: string) => {
        const event = createEvent(new Request(new URL(path, "https://a.test")))
        const step = createRequestStep({
          database: () => db,
          baseURL: "/",
          adminPath: "/admin",
          mayRead: async () => true,
          outputAt: at.at,
        })
        const response = (await step(event)) ?? (await at.answer(event))
        return response && [response.status, response.headers.get("location") ?? response.headers.get("content-type")]
      }
      const row = (from: string, to = "/x") => db.run`insert into cms_redirects
        (tenant_id, from_path, to_path, status, source, created_at)
        values (${tenant}, ${from}, ${to}, 301, 'manual', ${new Date()})`
      const feeds = [{ path: "/g%C3%BCncel.xml", collections: ["posts"] }]
      const tenantRow = () => db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at)
        values (${tenant}, 'base', 'Base', 'pro', 'active', '{"theme":"dark"}', ${new Date()})`

      test("a row at the path of a feed, llms.txt or a page's Markdown is inert while the output answers", async () => {
        const body = ["root", {}, ["p", {}, "Hi"]]
        await createEntry(writer(), "posts", { id: "a", path: "/a", data: { title: "A" }, body })
        for (const from of ["/güncel.xml", "/llms.txt", "/llms-full.txt", "/a.md"]) await row(from)
        await row("/old", "/llms.txt")
        await tenantRow()
        const none = outputs()
        for (const path of ["/güncel.xml", "/llms.txt", "/llms-full.txt", "/a.md"])
          expect(await ask(none, path), path).toEqual([301, "/x"])
        await publishEntry(writer(), "posts", "a", { version: 1 })
        await save({ feeds })
        const all = outputs(["posts"])
        expect(await ask(all, "/güncel.xml")).toEqual([200, expect.stringContaining("application/rss+xml")])
        expect(await ask(all, "/llms.txt")).toEqual([200, "text/plain; charset=utf-8"])
        expect(await ask(all, "/llms-full.txt")).toEqual([200, "text/plain; charset=utf-8"])
        expect(await ask(all, "/a.md")).toEqual([200, "text/markdown; charset=utf-8"])
        expect(await ask(all, "/old")).toEqual([301, "/llms.txt"])
        await save({ feeds: [] })
        all.forgetFeeds(tenant)
        await unpublishEntry(writer(), "posts", "a", { version: 2 })
        expect(await ask(all, "/güncel.xml")).toEqual([301, "/x"])
        expect(await ask(all, "/a.md")).toEqual([301, "/x"])
      })

      test("a redirect from an output's path is refused, and one the output came after is listed as inactive", async () => {
        await tenantRow()
        const { at, forgetFeeds } = outputs()
        const visit = createEvent(new Request("https://a.test/admin/api/redirects"))
        const held = { ...site(), outputAt: (path: string) => at(visit, path) }
        await saveRedirect(held, { from: "/güncel.xml", to: "/x" })
        await save({ feeds })
        forgetFeeds(tenant)
        expect((await listRedirects(held, readsAll)).items).toMatchObject([{ from: "/güncel.xml", heldBy: "a feed" }])
        expect(await failure(saveRedirect(held, { from: "/g%C3%BCncel.xml", to: "/y" }))).toEqual({
          status: 409,
          message: "/güncel.xml is the path of a feed; a redirect cannot hide it",
        })
      })

      test("a valid preview link skips the redirect of its path; a changed one does not", async () => {
        configureAppKey(btoa("k".repeat(32)), silent)
        try {
          await createEntry(writer(), "posts", { id: "a", path: "/a", data: {} })
          await saveRedirect(site(), { from: "/a", to: "/x" })
          const step = createRequestStep({
            database: () => db,
            baseURL: "/",
            adminPath: "/admin",
            mayRead: async () => true,
          })
          const open = async (link: string) => {
            const event = createEvent(new Request(new URL(link, "https://a.test")))
            await readPreviewLink(event)
            return (await step(event))?.status
          }
          const link = await previewLink("/a", { tenant, collection: "posts", id: "a" })
          expect(await open(link)).toBeUndefined()
          expect(await open(link.replace("posts%2Fa", "posts%2Fb"))).toBe(301)
        } finally {
          configureAppKey(undefined, silent)
        }
      })
    })

    describe("menus", () => {
      test("useMenu gives each entry its current path, so a slug change keeps a cached menu right", async () => {
        await live("a")
        await createMenu(site(), "main", [
          { label: "A", entry: "posts/a", children: [{ label: "Out", url: "https://x.test" }] },
        ])
        const read = cached((event) => useMenu(event, "main"))
        const menu = (url: string) => [
          { label: "A", entry: "posts/a", url, children: [{ label: "Out", url: "https://x.test" }] },
        ]
        expect(await read()).toEqual(menu("/a"))
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
        expect(await read()).toEqual(menu("/b"))
      })

      test("a menu write drops a cached menu by the menus tag, a menu made after the page was cached too", async () => {
        const read = cached((event) => useMenu(event, "main"))
        expect(await read()).toEqual([])
        await createMenu(site(), "main", [{ label: "Home", url: "/" }])
        expect(await read()).toEqual([{ label: "Home", url: "/" }])
        await updateMenu(site(), "main", { version: 1, items: [{ label: "Start", url: "/" }] })
        expect(await read()).toEqual([{ label: "Start", url: "/" }])
        await db.run`update cms_menus set version = 9 where tenant_id = ${tenant}`
        expect(await read()).toEqual([{ label: "Start", url: "/" }])
        await deleteMenu(site(), "main", { version: 9 })
        expect(await read()).toEqual([])
      })

      test("a menu write whose announce failed is announced by the sweep, a delete too, and only once", async () => {
        const read = cached((event) => useMenu(event, "main"))
        expect(await read()).toEqual([])
        const kept = async () => (await db.sql`select tenant_id from cms_menu_writes`).length
        const refusing = {
          ...site(),
          announce: async () => {
            throw new Error("the queue is down")
          },
        }
        expect(await createMenu(refusing, "main", [{ label: "Home", url: "/" }])).toEqual({ name: "main", version: 1 })
        expect([await read(), await kept()]).toEqual([[], 1])
        await sweepDue(db)
        expect([await read(), await kept()]).toEqual([[{ label: "Home", url: "/" }], 0])
        await deleteMenu(refusing, "main", { version: 1 })
        expect([await read(), await kept()]).toEqual([[{ label: "Home", url: "/" }], 1])
        await sweepDue(db)
        expect([await read(), await kept()]).toEqual([[], 0])
      })

      test("an announce leaves the row of a later menu write", async () => {
        const written: MenuAnnouncement[] = []
        const queued = {
          ...site(),
          announce: async (announcement: MenuAnnouncement) => void written.push(announcement),
        }
        await createMenu(queued, "main", [])
        await updateMenu(queued, "main", { version: 1, items: [] })
        await announceMenus(db, written[0]!)
        expect(await db.sql`select write_id from cms_menu_writes`).toMatchObject([{ write_id: written[1]!.menus }])
        await announceMenus(db, written[1]!)
        expect(await db.sql`select write_id from cms_menu_writes`).toEqual([])
      })

      test("an item whose entry visitors cannot read goes, or stays as a heading of the children they can", async () => {
        await live("a")
        await createEntry(writer(), "posts", { id: "draft", path: "/draft", data: {} })
        await createMenu(site(), "main", [
          { label: "Draft", entry: "posts/draft" },
          { label: "Group", entry: "posts/draft", children: [{ label: "A", entry: "posts/a" }] },
        ])
        const event = createEvent(new Request("http://base.test/"))
        expect(await useMenu(event, "main")).toEqual([
          { label: "Group", children: [{ label: "A", entry: "posts/a", url: "/a" }] },
        ])
      })

      test("a write of a menu or a redirect leaves one audit row, a refused one none", async () => {
        const by = { ...site(), user: "ada" }
        await createMenu(by, "main", [])
        await failure(createMenu(by, "main", []))
        await updateMenu(by, "main", { version: 1, items: [] })
        await failure(updateMenu(by, "main", { version: 1, items: [] }))
        await failure(deleteMenu(by, "main", { version: 1 }))
        await deleteMenu(by, "main", { version: 2 })
        await saveRedirect(by, { from: "/a", to: "/b" })
        await failure(saveRedirect(by, { from: "/b", to: "/a" }))
        await deleteRedirect(by, "/a")
        await failure(deleteRedirect(by, "/a"))
        const written = await db.sql<{
          action: string
          user_id: string
          detail: unknown
        }>`select action, user_id, detail from cms_audit where tenant_id = ${tenant}`
        const told = written.map(({ action, user_id, detail }) => {
          const { change } = (typeof detail === "string" ? JSON.parse(detail) : detail) as { change: string }
          return `${user_id} ${action} ${change}`
        })
        expect(told.sort()).toEqual([
          "ada menu create",
          "ada menu delete",
          "ada menu update",
          "ada redirect delete",
          "ada redirect save",
        ])
      })

      test("a menu write at an old version, a taken name and a menu that is gone are refused", async () => {
        await createMenu(site(), "main", [])
        expect(await failure(createMenu(site(), "main", []))).toEqual({
          status: 409,
          message: 'the menu "main" exists already',
        })
        await updateMenu(site(), "main", { version: 1, items: [] })
        expect(await failure(updateMenu(site(), "main", { version: 1, items: [] }))).toEqual({
          status: 409,
          message: "This menu changed since you opened it (version 1, now 2). Reload to see the changes.",
        })
        expect(await failure(deleteMenu(site(), "x", { version: 1 }))).toEqual({
          status: 404,
          message: 'no menu "x" on this site',
        })
        expect(await listMenus(db, tenant)).toEqual([{ name: "main", version: 2, items: [] }])
        expect(await listMenus(db, "other")).toEqual([])
      })
    })

    describe("collections of the site", () => {
      const app = ["posts", "header"]
      const editor = () => ({ db, tenant, user: "ada", app })
      const page = {
        type: "page" as const,
        singleton: false,
        schema: { type: "object", properties: {} },
        read: "everyone" as const,
      }

      test("a create of an entry racing the delete of its collection is counted by it or refused, and leaves no row without one", async () => {
        for (let round = 0; round < 20; round++) {
          await db.exec("delete from cms_entries")
          await db.exec("delete from cms_revisions")
          await db.exec("delete from cms_collections")
          const { version } = await createCollection(editor(), "events", page)
          const create = () => failure(createEntry({ ...writer(), app }, "events", { id: "fair", data: {} }))
          const remove = () => failure(deleteCollection(editor(), "events", version))
          const [made, gone] =
            round % 2 ? await Promise.all([create(), remove()]) : (await Promise.all([remove(), create()])).toReversed()
          const left = await db.sql`select id from cms_entries where collection = 'events'`
          const kept = await db.sql`select entry_id from cms_revisions where collection = 'events'`
          if (gone === undefined) {
            expect(made).toEqual({ status: 404, message: 'no collection "events" on this site' })
            expect([left, kept]).toEqual([[], []])
          } else {
            expect(made).toBeUndefined()
            expect(gone).toEqual({
              status: 409,
              message: 'the collection "events" holds 1 entry; delete every entry for good first',
            })
            expect(left).toHaveLength(1)
          }
        }
      })

      test("a collection becoming a singleton and a create of an entry beside main never both win", async () => {
        for (let round = 0; round < 20; round++) {
          await db.exec("delete from cms_entries")
          await db.exec("delete from cms_revisions")
          await db.exec("delete from cms_collections")
          const { version } = await createCollection(editor(), "events", page)
          const current = { name: "events", version, ...page }
          const create = () => failure(createEntry({ ...writer(), app }, "events", { id: "fair", data: {} }))
          const close = () => failure(updateCollection(editor(), current, version, { ...page, singleton: true }))
          const [made, closed] =
            round % 2 ? await Promise.all([create(), close()]) : (await Promise.all([close(), create()])).toReversed()
          const outcome = [made?.message, closed?.message]
          if (closed === undefined)
            expect(outcome).toEqual(["events is a singleton; its one entry is events/main", undefined])
          else
            expect(outcome).toEqual([
              undefined,
              "events holds 1 entry beside events/main; a singleton holds events/main alone",
            ])
        }
      })

      test("a singleton set after an entry was let in is refused by the write itself", async () => {
        const { version } = await createCollection(editor(), "events", page)
        const current = { name: "events", version, ...page }
        const late: Database = {
          ...db,
          batch: async (runs) => {
            await createEntry({ ...writer(), app }, "events", { id: "fair", data: {} })
            return db.batch(runs)
          },
        }
        expect(
          await failure(updateCollection({ ...editor(), db: late }, current, version, { ...page, singleton: true })),
        ).toEqual({
          status: 409,
          message: "events holds 1 entry beside events/main; a singleton holds events/main alone",
        })
        const early: Database = {
          ...db,
          batch: async (runs) => {
            await db.exec("update cms_collections set singleton = 1")
            return db.batch(runs)
          },
        }
        expect(await failure(createEntry({ ...writer(), db: early, app }, "events", { id: "more", data: {} }))).toEqual(
          {
            status: 409,
            message: "events is a singleton; its one entry is events/main",
          },
        )
        expect(await createEntry({ ...writer(), db: early, app }, "events", { data: {}, id: "main" })).toMatchObject({
          id: "main",
        })
      })

      test("a collection an earlier CMS stored with a rich text field of type object can be saved", async () => {
        const schema = (type: string) => ({ type: "object", properties: { text: { type, "x-hamur-cms": "markdown" } } })
        await createCollection(editor(), "events", { ...page, schema: schema("object") })
        const [events] = await listCollections(db, tenant)
        expect(events!.schema).toEqual(schema("array"))
        const input = collectionInput({ schema: { ...events!.schema, title: "Events" } }, "version", events)
        expect(await updateCollection(editor(), events!, 1, input)).toEqual({ name: "events", version: 2 })
      })

      test("a collection made again goes on from the last version, so an editor of the old one is refused", async () => {
        expect(await createCollection(editor(), "events", page)).toEqual({ name: "events", version: 1 })
        const old = { name: "events", version: 1, ...page }
        await deleteCollection(editor(), "events", 1)
        expect(await createCollection(editor(), "events", page)).toEqual({ name: "events", version: 2 })
        const changed = {
          status: 409,
          message: "This collection changed since you opened it (version 1, now 2). Reload to see the changes.",
        }
        expect(await failure(updateCollection(editor(), old, 1, page))).toEqual(changed)
        expect(await failure(deleteCollection(editor(), "events", 1))).toEqual(changed)
        expect(await updateCollection(editor(), { ...old, version: 2 }, 2, page)).toMatchObject({ version: 3 })
        expect(await createCollection({ ...editor(), tenant: "other" }, "events", page)).toMatchObject({ version: 1 })
        expect(await createCollection(editor(), "shows", page)).toMatchObject({ version: 1 })
      })

      test("of two saves at one version in the same millisecond the audit names the one that won", async () => {
        const now = new Date()
        await createCollection({ ...editor(), now }, "events", page)
        const current = { name: "events", version: 1, ...page }
        const save = (user: string) => failure(updateCollection({ ...editor(), user, now }, current, 1, page))
        expect(await save("ada")).toBeUndefined()
        expect((await save("bob"))?.status).toBe(409)
        const audit = await db.sql<{
          user_id: string
          action: string
          version: number | string
        }>`select user_id, action, version from cms_audit where collection = 'events' order by version`
        expect(audit.map(({ user_id, action, version }) => [user_id, action, Number(version)])).toEqual([
          ["ada", "create", 1],
          ["ada", "update", 2],
        ])
      })

      describe("who may read one", () => {
        const down = () => Promise.reject(new Error("the cache is down"))
        const breakCache = () =>
          mountStorage("cache", { ...memoryDriver(), getItem: down, setItem: down, getKeys: down, removeItem: down })
        const kept = () => db.sql<{ what: string; body: string }>`select what, body from cms_retries`
        const due = () => db.run`update cms_retries set next_at = ${new Date(0)}, created_at = ${new Date(0)}`
        const close = async (version = 1) =>
          updateCollection(editor(), { name: "events", version, ...page }, version, { ...page, read: "signedIn" })
        beforeEach(async () => {
          await db.exec("delete from cms_retries")
          await createCollection(editor(), "events", page)
        })
        afterEach(() => setCdnPurge(undefined))

        test("a change drops what was cached of the collection, of the settings and of the menus, and leaves no row", async () => {
          const reads = [collectionTag(tenant, "events"), settingsTag(tenant), menusTag(tenant)].map((tag) => {
            let runs = 0
            return cached(async (event) => {
              await cacheTag(event, tag)
              return ++runs
            }, `/${tag}`)
          })
          const all = () => Promise.all(reads.map((read) => read()))
          expect([await all(), await all()]).toEqual([
            [1, 1, 1],
            [1, 1, 1],
          ])
          expect(await close()).toEqual({ name: "events", version: 2 })
          expect([await all(), await kept()]).toEqual([[2, 2, 2], []])
          expect((await listCollections(db, tenant))[0]).toMatchObject({ read: "signedIn", version: 2 })
        })

        test("one that could not be announced stands, and cms:due announces it however long it takes", async () => {
          mountStorage("data", memoryDriver())
          breakCache()
          expect(await close()).toEqual({ name: "events", version: 2 })
          expect(await kept()).toEqual([{ what: "collection", body: JSON.stringify({ collection: "events" }) }])
          await due()
          await runDue(db, { error: () => {} })
          expect(await kept()).toHaveLength(1)
          mountStorage("cache", memoryDriver())
          await runDue(db)
          expect(await kept()).toHaveLength(1)
          await due()
          await runDue(db)
          expect(await kept()).toEqual([])
        })

        test("one whose copies the CDN did not purge stands too, and cms:due purges them until that worked", async () => {
          mountStorage("data", memoryDriver())
          let isDown = true
          setCdnPurge(async (_tags, _mode, fail) => {
            if (isDown) fail(new Error("Vercel answered 500"))
          })
          expect(await close()).toEqual({ name: "events", version: 2 })
          expect(await kept()).toHaveLength(1)
          await due()
          const lines: string[] = []
          await runDue(db, { error: (...said: unknown[]) => void lines.push(String(said.at(-1))) })
          expect(lines).toContain(
            `cms: who may read the collection events of ${tenant} changed and could not be announced; tried again in 2 minutes`,
          )
          expect(await kept()).toHaveLength(1)
          isDown = false
          await due()
          await runDue(db)
          expect(await kept()).toEqual([])
        })

        test("one the other instances were not told of stands too, and cms:due tells them until that worked", async () => {
          mountStorage("data", memoryDriver())
          mountStorage("cache", memoryDriver())
          let isDown = true
          setCacheBroadcast(async () => !isDown)
          try {
            expect(await close()).toEqual({ name: "events", version: 2 })
            expect(await kept()).toHaveLength(1)
            isDown = false
            await due()
            await runDue(db)
            expect(await kept()).toEqual([])
          } finally {
            setCacheBroadcast(undefined)
          }
        })

        test("a save that keeps the readers, or that loses, leaves no row and tells the audit no reader", async () => {
          const current = { name: "events", version: 1, ...page }
          await updateCollection(editor(), current, 1, { ...page, type: "data" })
          expect((await failure(close(1)))?.status).toBe(409)
          const audit = async () =>
            (await db.sql<{ detail: unknown }>`select detail from cms_audit order by version`).map(
              ({ detail }) => detail,
            )
          expect([await kept(), await audit()]).toEqual([[], [null, null]])
          await close(2)
          expect(readJson(db.dialect, (await audit())[2])).toEqual({ read: "signedIn" })
        })

        test("a value this version does not know is kept by a save that names none, and is closed", async () => {
          await db.run`update cms_collections set read_by = 'members'`
          const [events] = await listCollections(db, tenant)
          expect([events!.read as string, isOpen(events!)]).toEqual(["members", false])
          await updateCollection(editor(), events!, 1, collectionInput({ singleton: true }, "version", events))
          expect((await listCollections(db, tenant))[0]!.read as string).toBe("members")
        })

        test("the answer says so when the CDN keeps copies that nothing can purge", async () => {
          setCdnPurge(
            async () => false,
            () => "no-credentials",
          )
          expect(await close()).toEqual({ name: "events", version: 2, notice: NO_PURGE })
          expect(await kept()).toEqual([])
          const now = { name: "events", version: 2, ...page, read: "signedIn" as const }
          expect(await updateCollection(editor(), now, 2, now)).toEqual({ name: "events", version: 3 })
        })
      })

      test("an entry deleted for good between the check of a write and the write lets neither the write nor its audit row through", async () => {
        const { version } = await createCollection(editor(), "events", page)
        await createEntry({ ...writer(), app }, "events", { id: "fair", data: {} })
        const audit = () => db.sql`select action from cms_audit where collection = 'events' and entry_id is null`
        const before = await audit()
        const racing: Database = {
          ...db,
          batch: (async (runs: Parameters<Database["batch"]>[0]) => {
            const checked = await db.batch(runs.slice(0, 2))
            await db.run`delete from cms_entries where collection = 'events'`
            return [...checked, ...(await db.batch(runs.slice(2)))]
          }) as Database["batch"],
        }
        const current = { name: "events", version, ...page }
        const again = {
          status: 409,
          message: 'the last entry that kept the collection "events" from changing is gone now; try again',
        }
        expect(await failure(deleteCollection({ ...editor(), db: racing }, "events", version))).toEqual(again)
        await createEntry({ ...writer(), app }, "events", { id: "fair", data: {} })
        expect(
          await failure(updateCollection({ ...editor(), db: racing }, current, version, { ...page, singleton: true })),
        ).toEqual(again)
        expect(await audit()).toEqual(before)
        expect(await deleteCollection(editor(), "events", version)).toEqual({ name: "events" })
        expect(await audit()).toHaveLength(before.length + 1)
      })

      test("an entry of a site's collection is made with a path and a taken one refused; one of a collection that is gone is 404", async () => {
        await createCollection(editor(), "events", page)
        const create = (id: string, collection = "events", path: string | null = "/fair") =>
          failure(
            createEntry({ ...writer(), app }, collection, { id, path, data: { title: "Ünal" }, body: ["root", {}] }),
          )
        expect(await create("fair")).toBeUndefined()
        expect(await create("fair")).toEqual({ status: 409, message: "events/fair exists already" })
        expect(await create("other")).toEqual({ status: 409, message: "/fair is the path of another entry" })
        expect(await create("x", "gone", null)).toEqual({ status: 404, message: 'no collection "gone" on this site' })
        expect(await create("app", "posts")).toBeUndefined()
      })

      test("a delete drops what a menu of it was cached in, and stands when the caches cannot be told", async () => {
        await createCollection(editor(), "events", page)
        await createMenu(site(), "main", [{ label: "Home", url: "/" }])
        const menu = cached((event) => useMenu(event, "main"))
        await menu()
        await db.run`delete from cms_menus`
        expect(await menu()).toHaveLength(1)
        await deleteCollection(editor(), "events", 1)
        expect(await menu()).toEqual([])
        await createCollection(editor(), "events", page)
        const down = () => Promise.reject(new Error("the cache is down"))
        mountStorage("cache", { ...memoryDriver(), getItem: down, setItem: down, getKeys: down, removeItem: down })
        expect(await deleteCollection(editor(), "events", 2)).toEqual({ name: "events" })
        expect(await db.sql`select name from cms_collections`).toEqual([])
      })
    })

    describe("settings and singletons", () => {
      test("useTenant gives the site's row, tagged with the settings tag, and undefined without one", async () => {
        const read = cached(useTenant)
        expect(await useTenant(createEvent(new Request("http://base.test/")))).toBeUndefined()
        await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at)
          values (${tenant}, 'base', 'Base', 'pro', 'active', '{"theme":"dark"}', ${new Date()})`
        const row = { id: tenant, plan: "pro", status: "active", settings: { theme: "dark" } }
        expect(await read()).toEqual(row)
        await db.run`update cms_tenants set plan = 'free' where id = ${tenant}`
        expect(await read()).toEqual(row)
        await revalidateSettings()
        expect(await read()).toEqual({ ...row, plan: "free" })
        const feeds = [{ path: "/feed.xml", collections: ["posts"] }]
        await save({ feeds })
        const settings = { theme: "dark", feeds }
        expect(await read()).toEqual({ ...row, plan: "free", settings })
        await db.run`update cms_tenants set plan = 'team' where id = ${tenant}`
        const webhook = { id: "w", url: "https://hooks.example.com/", secret: "sealed", events: ["deleted" as const] }
        const webhooks = [webhook]
        await save({ webhooks })
        expect(await read()).toEqual({ ...row, plan: "team", settings })
      })

      test("useTenant leaves out a theme cms.themes does not list, and gives the stored one to an app that lists none", async () => {
        await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at)
          values (${tenant}, 'base', 'Base', 'pro', 'active', '{"theme":"dark"}', ${new Date()})`
        const themeWith = async (themes: string[]) =>
          (await createTenantReader({ database: () => db, themes })(createEvent(new Request("http://base.test/"))))!
            .settings
        expect(await themeWith([])).toEqual({ theme: "dark" })
        expect(await themeWith(["dark"])).toEqual({ theme: "dark" })
        expect(await themeWith(["paper"])).toEqual({})
        await db.run`update cms_tenants set settings = '{"theme":""}' where id = ${tenant}`
        expect(await themeWith([])).toEqual({})
      })

      test("a singleton holds one entry, main, and its writes drop what read it or the settings", async () => {
        await db.run`insert into cms_collections (tenant_id, name, ${db.dialect === "mysql" ? mysqlSchema : plainSchema}, type, singleton, created_at, updated_at)
          values (${tenant}, 'header', '{}', 'data', 1, ${new Date()}, ${new Date()})`
        expect(await failure(createEntry(writer(), "header", { id: "other", data: {} }))).toEqual({
          status: 409,
          message: "header is a singleton; its one entry is header/main",
        })
        expect(await createEntry(writer(), "header", { data: { title: "One" } })).toEqual({ id: "main", version: 1 })
        expect(await failure(createEntry(writer(), "header", { data: {} }))).toEqual({
          status: 409,
          message: "header/main exists already",
        })
        await publishEntry(writer(), "header", "main", { version: 1 })
        const title = cached(async (event) =>
          ((await queryStore(store, "header", { limit: 1 }, event)) as Array<{ title: string }>).map((e) => e.title),
        )
        expect(await title()).toEqual(["One"])
        await updateEntry({ ...writer(), announce: async () => {} }, "header", "main", {
          version: 2,
          data: { title: "Two" },
        })
        expect(await title()).toEqual(["One"])
        await revalidateSettings()
        expect(await title()).toEqual(["Two"])
        let reads = 0
        const other = cached(async (event) => {
          await useTenant(event)
          return ++reads
        }, "/settings")
        expect([await other(), await other()]).toEqual([1, 1])
        await updateEntry(writer(), "header", "main", { version: 3, data: { title: "Three" } })
        expect(await title()).toEqual(["Three"])
        expect(await other()).toBe(2)
      })
    })
  })
}

const plainSchema = createSqlFragment(() => ({ text: '"schema"', values: [] }))
const mysqlSchema = createSqlFragment(() => ({ text: "`schema`", values: [] }))
const revalidateSettings = () => revalidateTag(settingsTag("base"), { mode: "expire" })

test("a menu item is checked, with the place of the wrong one in the message", () => {
  const item = (more: Record<string, unknown>) => () => menuItems([{ label: "A", children: [{ label: "B", ...more }] }])
  expect(item({ url: "/b" })()).toEqual([{ label: "A", children: [{ label: "B", url: "/b" }] }])
  expect(item({ url: "javascript:alert(1)" })).toThrow(
    'items[0].children[0].url must be a path that starts with "/", or an http, https, mailto or tel URL (got "javascript:alert(1)")',
  )
  expect(item({ entry: "posts" })).toThrow('items[0].children[0].entry must be "<collection>/<id>" (got "posts")')
  expect(item({ entry: "posts/a", url: "/b" })).toThrow(
    "items[0].children[0] sets entry and url; an item has one of them",
  )
  expect(item({ href: "/b" })).toThrow("items[0].children[0].href is not a field of a menu item")
  expect(item({ label: " " })).toThrow("items[0].children[0].label must be a string that is not empty")
  expect(item({ label: "😀".repeat(200) })()).toHaveLength(1)
  expect(item({ label: "😀".repeat(201) })).toThrow(
    "items[0].children[0].label must be at most 200 characters (got 201)",
  )
  expect(() => menuItems({})).toThrow("items must be an array of menu items (got {})")
})

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
suite(
  "d1 (fake env.DB over bun:sqlite)",
  "sqlite",
  () => openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
  { exec: true },
)
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_structure")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_structure")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
/** `mysql2/promise` on the structural `MysqlPool`. */
const mysql2 = (url: string) => () => {
  const pool = fakeMysqlPool(url)
  const on = (to: Pick<typeof pool, "query" | "execute">) => async (text: string, params: unknown[]) => {
    const [result] = params.length ? await to.execute(text, params) : await to.query(text)
    return Array.isArray(result) ? { rows: result } : { rows: [], changes: result.affectedRows }
  }
  return {
    query: on(pool),
    async reserve() {
      const connection = await pool.getConnection()
      return { query: on(connection), release: () => connection.release() }
    },
    end: () => pool.end(),
  }
}
suite(
  "client (mysql, found rows counted as mysql2 counts them)",
  "mysql",
  async () => {
    const url = await mysqlDatabase()
    return openClient({ name: "default", dialect: "mysql", client: async () => ({ default: mysql2(url) }) })
  },
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
