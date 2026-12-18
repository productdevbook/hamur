import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createAppHandler } from "../../../hamur/src/runtime/handler.ts"
import type { RequestStore } from "../../../hamur/src/server/context.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../hamur/src/server/storage/index.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate } from "../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import type { ContentEntry } from "@hamur/content"
import { useEvent } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { createEntryStore } from "./entries.ts"
import { previewLink } from "./preview.ts"
import { createEntry, publishEntry, type Writer } from "./publish.ts"
import { createPreviewHook } from "./request.ts"

const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
const SIGNATURE = "A".repeat(43)

const FILES = [
  { collection: "docs", id: "intro", path: "/docs/intro", title: "Intro file" },
  { collection: "docs", id: "setup", path: "/docs/setup", title: "Setup file" },
] as unknown as ContentEntry[]

async function migrationsOf(dialect: Dialect) {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

function suite(name: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    let db: Database
    let reads = 0
    const before = process.env.HAMUR_KEY
    const drop = async () => {
      const tables = (await migrationsOf(dialect)).flatMap(({ sql }) =>
        [...sql.matchAll(/^create table (\w+)/gm)].map((m) => m[1]!),
      )
      for (const table of [...tables, "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }
    const writer = (tenant = "base"): Writer => ({ db, tenant, user: "ada", announce: async () => {} })
    const draft = (collection: string, id: string, path: string | null, title: string, tenant?: string) =>
      createEntry(writer(tenant), collection, { id, path, data: { title } })

    beforeAll(async () => {
      process.env.HAMUR_KEY = KEY
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      await migrate(db, await migrationsOf(dialect))
    })
    afterAll(async () => {
      if (before === undefined) delete process.env.HAMUR_KEY
      else process.env.HAMUR_KEY = before
      await unmountStorage("cache")
      if (dialect !== "sqlite") await drop()
      await db.close()
    })
    beforeEach(async () => {
      await unmountStorage("cache")
      mountStorage("cache", memoryDriver())
      reads = 0
      for (const table of ["cms_entries", "cms_revisions", "cms_audit"]) await db.exec(`delete from ${table}`)
    })

    /** An app without tenants below `/site/`, whose every page lists the titles of posts and of the mixed docs it reads. */
    function serve() {
      const entries = createEntryStore({ database: () => db })
      const titles = (found: unknown) => (found as Array<{ title: string }>).map(({ title }) => title).join(",")
      const handler = createAppHandler({
        routes: [{ name: "page", path: "/**:path", children: [], component: async () => ({ default: "page" }) }],
        adapter: {
          render: async () => {
            const event = useEvent()
            const posts = titles(await entries.query("posts", { order: [["id", "ASC"]] }, event))
            return { body: `<p>${posts}</p><i>${titles(await entries.merge!("docs", FILES, event))}</i>` }
          },
        },
        rootId: "r",
        baseURL: "/site/",
        runtime: { name: "bun" },
        asyncContext: () => new AsyncLocalStorage<RequestStore>(),
        server: { logLevel: "silent" },
      } as unknown as Parameters<typeof createAppHandler>[0])
      const database = () => {
        reads++
        return db
      }
      handler.hooks.hook("request", createPreviewHook({ database, baseURL: "/site/", adminPath: "/admin" }))
      return (path: string) =>
        handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
    }

    test("the hook opens a link below app.baseURL for the base site: the draft shows, private, no-store, and not without it", async () => {
      await draft("posts", "hello", "/café", "Draft")
      await draft("posts", "other", "/other", "Other draft")
      const get = serve()
      const link = await previewLink("/site/café", { tenant: "base", collection: "posts", id: "hello" })
      const preview = await get(link)
      expect(await preview.text()).toContain("<p>Draft</p>")
      expect(preview.headers.get("cache-control")).toBe("private, no-store")
      const visitor = await get("/site/caf%C3%A9")
      expect(await visitor.text()).toContain("<p></p>")
      expect(visitor.headers.get("cache-control")).not.toBe("private, no-store")
    })

    test("a path in the admin, a path outside app.baseURL and another tenant's entry open nothing", async () => {
      await draft("posts", "inside", "/admin/x", "Admin draft")
      await draft("posts", "hello", "/hello", "Draft")
      await draft("posts", "theirs", "/theirs", "Their draft", "b")
      const get = serve()
      const base = { tenant: "base", collection: "posts" }
      const admin = await get(await previewLink("/site/admin/x", { ...base, id: "inside" }))
      expect(await admin.text()).not.toContain("Admin draft")
      await get(await previewLink("/hello", { ...base, id: "hello" }))
      expect(reads).toBe(0)
      const theirs = await get(await previewLink("/site/theirs", { tenant: "b", collection: "posts", id: "theirs" }))
      expect(await theirs.text()).not.toContain("Their draft")
      expect(reads).toBe(1)
    })

    test("two entries at one path, of two collections, are each opened by their own link", async () => {
      await draft("posts", "same", "/same", "The post")
      await draft("docs", "same", "/same", "The doc")
      const get = serve()
      const at = (collection: string) => previewLink("/site/same", { tenant: "base", collection, id: "same" })
      expect(await (await get(await at("posts"))).text()).toContain("<p>The post</p><i>Intro file,Setup file</i>")
      expect(await (await get(await at("docs"))).text()).toContain("<p></p><i>Intro file,Setup file,The doc</i>")
    })

    test("a mixed collection reads the draft of the opened file entry, its other rows as a visitor", async () => {
      await draft("docs", "intro", "/docs/intro", "Intro draft")
      await draft("docs", "setup", "/docs/setup", "Setup draft")
      await draft("docs", "faq", "/docs/faq", "Published row")
      await publishEntry(writer(), "docs", "faq", { version: 1 })
      const get = serve()
      const link = await previewLink("/site/docs/intro", { tenant: "base", collection: "docs", id: "intro" })
      expect(await (await get("/site/docs/intro")).text()).toContain("<i>Intro file,Setup file,Published row</i>")
      expect(await (await get(link)).text()).toContain("<i>Intro draft,Setup file,Published row</i>")
      expect(await (await get("/site/docs/intro")).text()).toContain("<i>Intro file,Setup file,Published row</i>")
    })

    test("a link that is malformed or expired reaches no database, and a NUL in the path is no error", async () => {
      await draft("posts", "hello", "/hello", "Draft")
      const get = serve()
      const later = Math.floor(Date.now() / 1000) + 60
      for (const query of [
        "signature=x&expires=1",
        `signature=${SIGNATURE}&expires=1`,
        `signature=x&expires=${later}`,
        `signature=${SIGNATURE}&signature=${SIGNATURE}&expires=${later}`,
        `signature=${SIGNATURE}&expires=soon`,
      ])
        for (const path of ["/site/hello", "/site/%00"])
          expect([path, query, (await get(`${path}?${query}`)).status]).toEqual([path, query, 200])
      expect((await get(`/site/%00?signature=${SIGNATURE}&expires=${later}`)).status).toBe(200)
      expect(reads).toBe(0)
      expect((await get(`/site/hello?signature=${SIGNATURE}&expires=${later}`)).status).toBe(200)
      expect(reads).toBe(1)
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
suite(
  "bun-sql (postgres)",
  "postgres",
  () => openBunSql({ name: "default", dialect: "postgres", url: postgres }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
suite(
  "bun-sql (mysql)",
  "mysql",
  () => openBunSql({ name: "default", dialect: "mysql", url: mysql }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)
