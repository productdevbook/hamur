import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { cachedHandler, revalidateTag } from "../../../hamur/src/server/cache.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate, type Migration } from "../../../db/src/runtime/migrate.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import { createQuery, queryStore } from "../../../content/src/runtime/query.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import type { HamurEvent } from "hamur/server"
import { createSqlFragment } from "hamur/server/internal"
import { setAppEvents } from "../../../hamur/src/server/app-events.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import cmsEvents from "../events.ts"
import { settingsTag } from "./cache-tags.ts"
import { createEntryStore } from "./entries.ts"
import { createMenu, createMenuReader, deleteMenu, listMenus, menuItems, updateMenu } from "./menus.ts"
import {
  announceEntry,
  createEntry,
  publishEntry,
  restoreEntry,
  sweepDue,
  trashEntry,
  unpublishEntry,
  updateEntry,
  type Writer,
} from "./publish.ts"
import { deleteRedirect, listRedirects, REDIRECT_PAGE, saveRedirect } from "./redirects.ts"
import { createRequestStep } from "./request.ts"
import { createTenantReader } from "./tenants.ts"

setAppEvents({ events: [async () => ({ default: cmsEvents })], listeners: [] })

const store = createStore(
  {
    posts: { type: "page", expose: true, store: "db" },
    header: { type: "data", expose: true, store: "db" },
  },
  { cache: false },
)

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
      mountStorage("cache", memoryDriver())
    })

    afterAll(async () => {
      if (dialect !== "sqlite") await drop()
      await db.close()
    })

    beforeEach(async () => {
      mountStorage("structure-answers", memoryDriver())
      for (const table of [
        "cms_entries",
        "cms_revisions",
        "cms_audit",
        "cms_redirects",
        "cms_menus",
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
    const site = () => ({ db, tenant })
    const rows = async () => (await listRedirects(db, tenant)).items.map(({ from, to, source }) => [from, to, source])
    const answer = async (path: string) => {
      const step = createRequestStep({ database: () => db, baseURL: "/", adminPath: "/admin" })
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
      test("a slug change of a published entry writes its redirect with the save, answered 301 and no-store", async () => {
        await live("a")
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
        expect(await rows()).toEqual([["/a", "/b", "slug"]])
        expect(await answer("/a?x=1")).toEqual([301, "/b?x=1", "no-store"])
        expect(await answer("/b")).toBeUndefined()
      })

      test("a chain of slug changes is collapsed, and a change back leaves no loop", async () => {
        await live("a")
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
        await updateEntry(writer(), "posts", "a", { version: 3, path: "/c" })
        expect(await rows()).toEqual([
          ["/a", "/c", "slug"],
          ["/b", "/c", "slug"],
        ])
        await updateEntry(writer(), "posts", "a", { version: 4, path: "/a" })
        expect(await rows()).toEqual([
          ["/b", "/a", "slug"],
          ["/c", "/a", "slug"],
        ])
      })

      test("a save that loses, a save of the same path and a draft never published write no redirect", async () => {
        await live("a")
        expect(await failure(updateEntry(writer(), "posts", "a", { version: 1, path: "/b" }))).toMatchObject({
          status: 409,
        })
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/a" })
        await createEntry(writer(), "posts", { id: "d", path: "/d", data: {} })
        await updateEntry(writer(), "posts", "d", { version: 1, path: "/e" })
        expect(await rows()).toEqual([])
      })

      test("an entry unpublished, moved back and published again is on its path", async () => {
        await live("a")
        await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
        await unpublishEntry(writer(), "posts", "a", { version: 3 })
        await updateEntry(writer(), "posts", "a", { version: 4, path: "/a" })
        expect(await rows()).toEqual([["/b", "/a", "slug"]])
        await publishEntry(writer(), "posts", "a", { version: 5 })
        expect(await rows()).toEqual([["/b", "/a", "slug"]])
      })

      test("an entry that goes live by a publish, the sweep or a restore takes its path from a redirect; a draft does not", async () => {
        await saveRedirect(site(), { from: "/p", to: "/x" })
        await createEntry(writer(), "posts", { id: "p", path: "/p", data: {} })
        expect(await rows()).toEqual([["/p", "/x", "manual"]])
        await publishEntry(writer(), "posts", "p", { version: 1 })
        expect(await rows()).toEqual([])
        await trashEntry(writer(), "posts", "p", { version: 2 })
        await saveRedirect(site(), { from: "/p", to: "/x" })
        await restoreEntry(writer(), "posts", "p", { version: 3 })
        expect(await rows()).toEqual([])

        const at = new Date(Date.now() + 3_600_000)
        await createEntry(writer(), "posts", { id: "s", path: "/s", data: {} })
        await saveRedirect(site(), { from: "/s", to: "/x" })
        await publishEntry(writer(), "posts", "s", { version: 1, at })
        expect(await rows()).toEqual([["/s", "/x", "manual"]])
        await sweepDue(db, { now: new Date(at.getTime() + 1000), announce: async () => {} })
        expect(await rows()).toEqual([])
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
      test("a redirect from a live entry's path is the 409 word for word; a draft's path is free", async () => {
        await live("a")
        expect(await failure(saveRedirect(site(), { from: "/a", to: "/b" }))).toEqual({
          status: 409,
          message: "/a is the path of posts/a; a redirect cannot hide it",
        })
        await createEntry(writer(), "posts", { id: "d", path: "/d", data: {} })
        expect(await saveRedirect(site(), { from: "/d", to: "/b", status: 302 })).toEqual({
          from: "/d",
          to: "/b",
          status: 302,
        })
      })

      test("A to B and B to C become A to C and B to C, in either order of the writes", async () => {
        const both = [
          ["/a", "/c", "manual"],
          ["/b", "/c", "manual"],
        ]
        await saveRedirect(site(), { from: "/a", to: "/b" })
        await saveRedirect(site(), { from: "/b", to: "/c" })
        expect(await rows()).toEqual(both)
        await db.exec("delete from cms_redirects")
        await saveRedirect(site(), { from: "/b", to: "/c" })
        expect(await saveRedirect(site(), { from: "/a", to: "/b" })).toEqual({ from: "/a", to: "/c", status: 301 })
        expect(await rows()).toEqual(both)
      })

      test("a redirect that would loop is a 409, with a query on the way too, and a wrong one a 400", async () => {
        await saveRedirect(site(), { from: "/a", to: "/b" })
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

      test("the list is paged by from, and a delete removes one row of the site", async () => {
        for (let i = 0; i <= REDIRECT_PAGE; i++)
          await saveRedirect(site(), { from: `/r${String(i).padStart(3, "0")}`, to: "/x" })
        const first = await listRedirects(db, tenant)
        expect([first.items.length, first.nextCursor]).toEqual([REDIRECT_PAGE, "/r049"])
        const rest = await listRedirects(db, tenant, first.nextCursor!)
        expect([rest.items.map(({ from }) => from), rest.nextCursor]).toEqual([["/r050"], null])
        expect(await failure(deleteRedirect({ db, tenant: "other" }, "/r050"))).toMatchObject({ status: 404 })
        await deleteRedirect(site(), "/r050")
        expect((await listRedirects(db, tenant, "/r049")).items).toEqual([])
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
suite(
  "bun-sql (postgres)",
  "postgres",
  () => openBunSql({ name: "default", dialect: "postgres", url: postgres }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
suite(
  "bun-sql (mysql)",
  "mysql",
  () => openBunSql({ name: "default", dialect: "mysql", url: mysql }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
