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
import { appGrant } from "@hamur/content/db"
import { signURL, useEvent } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { previewOfPost } from "../../../../apps/web/samples/cms/preview-link.ts"
import { createEntryStore } from "./entries.ts"
import { previewLink } from "./preview.ts"
import { createEntry, publishEntry, type Writer } from "./publish.ts"
import { createPreviewHook } from "./request.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"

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
      for (const table of ["cms_entries", "cms_revisions", "cms_audit"]) await db.exec(`delete from ${table}`)
    })

    /** An app without tenants below `/site/`, whose every page lists the titles of posts and of the mixed docs it reads. */
    function serve(trailingSlash?: "always" | "redirect") {
      const entries = createEntryStore({ database: () => db })
      const titles = (found: unknown) => (found as Array<{ title: string }>).map(({ title }) => title).join(",")
      const handler = createAppHandler({
        routes: [{ name: "page", path: "/**:path", children: [], component: async () => ({ default: "page" }) }],
        adapter: {
          render: async () => {
            const event = useEvent()
            const posts = titles(await entries.query(appGrant("posts"), { order: [["id", "ASC"]] }, event))
            return { body: `<p>${posts}</p><i>${titles(await entries.merge(appGrant("docs"), FILES, event))}</i>` }
          },
        },
        rootId: "r",
        baseURL: "/site/",
        ...(trailingSlash ? { trailingSlash } : {}),
        runtime: { name: "bun" },
        asyncContext: () => new AsyncLocalStorage<RequestStore>(),
        server: { logLevel: "silent" },
      } as unknown as Parameters<typeof createAppHandler>[0])
      handler.hooks.hook("request", createPreviewHook({ baseURL: "/site/", adminPath: "/admin" }))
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
      const outside = await get(await previewLink("/hello", { ...base, id: "hello" }))
      expect(await outside.text()).not.toContain("Draft")
      const theirs = await get(await previewLink("/site/theirs", { tenant: "b", collection: "posts", id: "theirs" }))
      expect(await theirs.text()).not.toContain("Their draft")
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

    test("the link of the documented sample opens its entry, at a path with a query of its own or a fragment too", async () => {
      await draft("posts", "2026/hello", null, "Sample draft")
      const get = serve()
      for (const path of ["/site/list", "/site/list?page=2&q=a+b", "/site/list?page=2#top", "/site/café"]) {
        const link = await previewOfPost("base", "2026/hello", path)
        expect([path, await (await get(link)).text()]).toEqual([path, expect.stringContaining("<p>Sample draft</p>")])
        expect(new URL(link, "http://localhost").searchParams.get("page")).toBe(path.includes("page") ? "2" : null)
      }
    })

    test("a link opens its entry at any page that reads it, one whose id holds a slash and one without a path too", async () => {
      await draft("posts", "2026/hello", null, "Pathless draft")
      await draft("posts", "other", "/other", "Other draft")
      const get = serve()
      const entry = { tenant: "base", collection: "posts", id: "2026/hello" }
      const link = await previewLink("/site/team?page=2&q=a%20b", entry)
      const query = new URL(link, "http://localhost").searchParams
      expect([query.get("page"), query.get("q"), query.get("cms-preview")]).toEqual(["2", "a b", "posts/2026/hello"])
      expect(await (await get(link)).text()).toContain("<p>Pathless draft</p>")
      expect(await (await get("/site/team?page=2&q=a%20b")).text()).toContain("<p></p>")
    })

    test("a link in the form of app.trailingSlash opens its entry with no redirect", async () => {
      await draft("posts", "hello", "/hello", "Draft")
      for (const [trailingSlash, path] of [
        ["always", "/site/hello/"],
        ["redirect", "/site/hello"],
      ] as const) {
        const link = await previewLink(path, { tenant: "base", collection: "posts", id: "hello" })
        const response = await serve(trailingSlash)(link)
        expect([path, response.status, await response.text()]).toEqual([
          path,
          200,
          expect.stringContaining("<p>Draft</p>"),
        ])
      }
    })

    test("a trashed or hidden entry stays out with its own link", async () => {
      await draft("posts", "hello", "/hello", "Draft")
      const get = serve()
      const link = await previewLink("/site/hello", { tenant: "base", collection: "posts", id: "hello" })
      await db.exec("update cms_entries set trashed_at = updated_at")
      expect(await (await get(link)).text()).toContain("<p></p>")
      await db.exec("update cms_entries set trashed_at = null, hidden = 1")
      expect(await (await get(link)).text()).toContain("<p></p>")
      await db.exec("update cms_entries set hidden = 0")
      expect(await (await get(link)).text()).toContain("<p>Draft</p>")
    })

    test("a link that is malformed, expired or not the signed one reads as a visitor's request, with no error", async () => {
      await draft("posts", "hello", "/hello", "Draft")
      await draft("posts", "other", "/other", "Other draft")
      const get = serve()
      const later = Math.floor(Date.now() / 1000) + 60
      const signed = `signature=${SIGNATURE}&expires=${later}`
      const link = await previewLink("/site/hello", { tenant: "base", collection: "posts", id: "hello" })
      const value = "cms-preview=posts%2Fhello"
      const bare = (name: string, purpose: string) =>
        signURL(`/site/hello${name}`, { ttl: 60, purpose: `cms-preview:base:${purpose}` })
      for (const path of [
        `/site/hello?${value}`,
        `/site/hello?${value}&signature=x&expires=1`,
        `/site/hello?${value}&signature=${SIGNATURE}&expires=1`,
        `/site/hello?${value}&signature=x&expires=${later}`,
        `/site/hello?${value}&signature=${SIGNATURE}&expires=soon`,
        `/site/hello?${value}&${signed}`,
        `/site/hello?${value}&${signed}&signature=${SIGNATURE}`,
        `/site/%00?${value}&${signed}`,
        link.replace(value, "cms-preview=posts%2Fother"),
        link.replace("/site/hello", "/site/other"),
        link.replace(`${value}&`, ""),
        `${link}&${value}`,
        await bare("", "posts/hello"),
        await bare(`?${value}&${value}`, "posts/hello"),
        await bare("?cms-preview=hello", "hello"),
        await bare("?cms-preview=%2Fhello", "/hello"),
        await bare("?cms-preview=posts%2F", "posts/"),
      ]) {
        const response = await get(path)
        expect([path, response.status]).toEqual([path, 200])
        expect([path, await response.text()]).toEqual([path, expect.stringContaining("<p></p>")])
        expect(response.headers.get("cache-control")).not.toBe("private, no-store")
      }
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_preview")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_preview")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)
