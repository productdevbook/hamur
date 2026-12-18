import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { configureAppKey } from "../../../../hamur/src/server/crypto/app-key.ts"
import { createEvent, eventInternals } from "../../../../hamur/src/server/event.ts"
import type { SiteConfig } from "../../../../hamur/src/shared/site.ts"
import openBunSql from "../../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../../db/src/connectors/bun-sqlite.ts"
import type { Connector } from "../../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../../db/src/runtime/database.ts"
import { migrate } from "../../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../../db/src/types.ts"
import type { ContentEntry } from "@hamur/content"
import type { HamurEvent, StandardSchemaV1 } from "hamur/server"
import { createServerI18n, localePathOf } from "../../../../i18n/src/server/context.ts"
import { MIGRATIONS_DIR } from "../../build/migrations.ts"
import { previewOf, readPreviewLink } from "../preview.ts"
import { jsonSchema } from "../json-schema.ts"
import { bindJson, statement } from "../publish.ts"
import { createRequestStep } from "../request.ts"
import { settingsOf } from "../tenants.ts"
import { SETTINGS_CHANGED } from "./settings.ts"
import {
  ADMIN_ONLY,
  answerAdminApi,
  COLLECTIONS_ADMIN_ONLY,
  EDITORS_ONLY,
  NO_PREVIEW,
  SETTINGS_ADMIN_ONLY,
  WEBHOOKS_NEED,
} from "./api.ts"
import { PAGE_SIZE } from "./entries.ts"
import { ADMIN_POLICY, withAdminPolicy } from "./policy.ts"
import { adminShell, answerAdminPage } from "./shell.ts"
import type { AdminConfig, AdminDeps } from "./types.ts"
import { refuseWrite } from "./write.ts"
import { ownDatabase } from "../../../../../tests/utils/own-database.ts"

let db: Database
const SITE = "https://a.test"
const CHANGED = (from: number, now: number) =>
  `This entry changed since you opened it (version ${from}, now ${now}). Reload to see the changes.`

const admin: AdminConfig = {
  path: "/admin",
  baseURL: "/",
  trailingSlash: "ignore",
  assets: { script: "/_hamur/cms/admin/main.abc123.js", styles: ["/_hamur/cms/admin/main.def456.css"] },
  collections: [
    { name: "posts", type: "page", schema: { type: "object", properties: { title: { type: "string" } } } },
    { name: "authors", type: "data", schema: { type: "object", properties: { name: { type: "string" } } } },
  ],
}

/** A title that must be a string, as a schema library's would be. */
const titled: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof (value as { title?: unknown }).title === "string"
        ? { value }
        : { issues: [{ message: "Expected a string", path: [{ key: "title" }] }] },
  },
}

const silent = { dev: false, warn: () => {} }
beforeAll(() => configureAppKey(btoa("k".repeat(32)), silent))
afterAll(() => configureAppKey(undefined, silent))

let sessionReads = 0
const deps: AdminDeps = {
  admin,
  schemas: { posts: titled },
  appCollections: ["posts", "authors", "pages"],
  db: () => db,
  user: async (event) => {
    sessionReads++
    return event.request.headers.get("x-user") ?? undefined
  },
  tenant: (event) => event.request.headers.get("x-tenant") ?? "a",
  login: "/login",
  announce: async () => {},
}

/** A request to the admin of `a.test` from its own pages, as `user`. */
function request(path: string, init: RequestInit & { user?: string; json?: unknown } = {}): HamurEvent {
  const { user, json, ...rest } = init
  const headers = new Headers(rest.headers)
  if (user !== undefined) headers.set("x-user", user)
  if (json !== undefined) {
    headers.set("content-type", "application/json")
    if (!headers.has("sec-fetch-site")) headers.set("sec-fetch-site", "same-origin")
  }
  return createEvent(
    new Request(`${SITE}${path}`, { ...rest, headers, ...(json === undefined ? {} : { body: JSON.stringify(json) }) }),
  )
}

const api = (path: string, init: Parameters<typeof request>[1] = {}) =>
  answerAdminApi(request(`/admin/api/${path}`, { user: "ada", ...init }), deps)

const DAY = 86_400_000
const at = (days: number) => new Date(Date.UTC(2026, 0, 1) + days * DAY)

async function insert(id: string, fields: Record<string, string | Date | null> = {}, tenant = "a") {
  const row = {
    collection: "posts",
    status: "draft",
    locale: "",
    author: "ada",
    title: id,
    updated_at: at(0),
    published_at: null,
    created_at: at(0),
    trashed_at: null,
    ...fields,
  }
  const values = [tenant, id, row.collection, row.locale, `/${id}`, row.status]
  const dates = [row.author, row.published_at, row.trashed_at, row.created_at, row.updated_at]
  await db.run`${statement((bind, dialect) => {
    const head = values.map(bind).join(", ")
    const data = bind(JSON.stringify({ title: row.title }))
    const json =
      dialect === "postgres"
        ? `CAST(CAST(${data} AS text) AS jsonb)`
        : dialect === "mysql"
          ? `CAST(${data} AS JSON)`
          : data
    return `insert into cms_entries (tenant_id, id, collection, locale, path, status, data, author, published_at, trashed_at, created_at, updated_at)
      values (${head}, ${json}, ${dates.map(bind).join(", ")})`
  })}`
}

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
    const drop = async () => {
      const tables = (await migrationsOf(dialect)).flatMap(({ sql }) =>
        [...sql.matchAll(/^create table (\w+)/gm)].map((m) => m[1]!),
      )
      for (const table of [...tables, "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      await migrate(db, await migrationsOf(dialect))
      const now = new Date()
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${now}), ('a', 'bob', 'editor', ${now}), ('a', 'cy', 'author', ${now}), ('a', 'dee', 'contributor', ${now}), ('b', 'grace', 'admin', ${now})`
    })

    afterAll(async () => {
      if (dialect !== "sqlite") await drop()
      await db.close()
    })

    beforeEach(async () => {
      sessionReads = 0
      await db.run`delete from cms_entries`
      await db.run`delete from cms_revisions`
      await db.run`delete from cms_audit`
      await db.run`delete from cms_tenants`
      await db.run`delete from cms_collections`
    })

    describe("the collections made in the admin", () => {
      const schema = {
        type: "object",
        properties: { title: { type: "string", maxLength: 5 }, at: { type: "string", format: "date" } },
        required: ["title"],
      }
      const json = async (response: Response) => [response.status, await response.json()]
      const create = (body: Record<string, unknown>, user = "ada") =>
        api("collections", { method: "POST", json: body, user })
      const events = { name: "events", type: "page", schema }

      test("an admin makes one, its entries are checked by its stored schema, and it is listed beside the app's", async () => {
        expect(await json(await create(events))).toEqual([201, { name: "events", version: 1 }])
        const { items } = (await (await api("collections")).json()) as { items: Array<Record<string, unknown>> }
        expect(items.map(({ name, app, version, singleton }) => [name, app, version, singleton])).toEqual([
          ["posts", true, null, false],
          ["authors", true, null, false],
          ["events", false, 1, false],
        ])
        expect(items[2]!.schema).toEqual({ $schema: "https://json-schema.org/draft/2020-12/schema", ...schema })
        expect(await json(await api("c/events", { method: "POST", json: { data: { title: "Too long" } } }))).toEqual([
          422,
          expect.objectContaining({ issues: [{ message: "Must be at most 5 characters", path: ["title"] }] }),
        ])
        const made = await api("c/events", { method: "POST", json: { id: "fair", data: { title: "Fair" } } })
        expect(made.status).toBe(201)
        expect((await api("c/events/fair/publish", { method: "POST", json: { version: 1 } })).status).toBe(200)
        expect(await json(await api("c/events"))).toMatchObject([200, { items: [{ id: "fair", status: "published" }] }])
        const page = await (await answerAdminPage(request("/admin/c/events", { user: "ada" }), deps)).text()
        expect(page).toContain('"name":"events"')
        const audit = await db.sql<{
          user_id: string
        }>`select user_id from cms_audit where collection = 'events' and entry_id is null`
        expect(audit).toEqual([{ user_id: "ada" }])
      })

      test("a name of the app or one taken is 409, a bad name or type 400, a schema of an unchecked keyword 422", async () => {
        expect(await json(await create({ ...events, name: "posts" }))).toEqual([
          409,
          { message: "posts is a collection of the app; choose another name" },
        ])
        expect(await json(await create({ ...events, name: "pages" }))).toEqual([
          409,
          { message: "pages is a collection of the app; choose another name" },
        ])
        expect((await create(events)).status).toBe(201)
        expect(await json(await create(events))).toEqual([409, { message: 'the collection "events" exists already' }])
        expect((await create({ ...events, name: "a/b" })).status).toBe(400)
        expect((await create({ ...events, name: "other", type: "x" })).status).toBe(400)
        expect((await create({ ...events, name: "other", more: 1 })).status).toBe(400)
        const pattern = { type: "object", properties: { title: { type: "string", pattern: "(a+)+" } } }
        expect(await json(await create({ ...events, name: "other", schema: pattern }))).toEqual([
          422,
          { message: 'schema.properties.title has "pattern", a keyword the CMS does not check' },
        ])
        expect(await db.sql`select name from cms_collections`).toHaveLength(1)
      })

      test("a change carries the version opened, the app's are not changed, and only an admin writes", async () => {
        await create(events)
        const patch = async (name: string, body: Record<string, unknown>, user = "ada") =>
          json(await api(`collections/${name}`, { method: "PATCH", json: body, user }))
        expect(await patch("events", { version: 1, type: "data" })).toEqual([200, { name: "events", version: 2 }])
        expect(await patch("events", { version: 1, type: "page" })).toEqual([
          409,
          {
            message: "This collection changed since you opened it (version 1, now 2). Reload to see the changes.",
          },
        ])
        expect(await patch("posts", { version: 1 })).toEqual([
          403,
          { message: "posts is a collection of the app; content.config.ts defines it" },
        ])
        expect(await patch("nope", { version: 1 })).toEqual([404, { message: 'no collection "nope" on this site' }])
        expect(await patch("events", { version: 2 }, "bob")).toEqual([403, { message: COLLECTIONS_ADMIN_ONLY }])
        expect(await json(await create({ ...events, name: "other" }, "bob"))).toEqual([
          403,
          { message: COLLECTIONS_ADMIN_ONLY },
        ])
      })

      test("its name never changes; its label is the title of its schema", async () => {
        await create(events)
        const patch = async (body: Record<string, unknown>) =>
          json(await api("collections/events", { method: "PATCH", json: body }))
        expect(await patch({ version: 1, name: "shows", type: "data" })).toEqual([
          400,
          { message: 'the name of the collection "events" never changes; it cannot become "shows"' },
        ])
        expect(await patch({ version: 1, name: "events", schema: { ...schema, title: "Shows" } })).toEqual([
          200,
          { name: "events", version: 2 },
        ])
        const { items } = (await (await api("collections")).json()) as { items: Array<Record<string, unknown>> }
        expect(items[2]).toMatchObject({ name: "events", type: "page", schema: { title: "Shows" } })
      })

      test("a delete is refused while it holds an entry, the trash included, and then removes it alone", async () => {
        await create(events)
        const remove = async (name: string, body: Record<string, unknown>, user = "ada", tenant = "a") =>
          json(
            await api(`collections/${name}`, { method: "DELETE", json: body, user, headers: { "x-tenant": tenant } }),
          )
        const holds = (entries: string) => [
          409,
          { message: `the collection "events" holds ${entries}; delete every entry for good first` },
        ]
        await insert("one", { collection: "events", trashed_at: at(1) })
        expect(await remove("events", { version: 1 })).toEqual(holds("1 entry (1 in the trash)"))
        await insert("two", { collection: "events", status: "archived" })
        await insert("three", { collection: "events" })
        expect(await remove("events", { version: 1 })).toEqual(holds("3 entries (1 in the trash)"))
        await db.run`delete from cms_entries where id <> 'three'`
        expect(await remove("events", { version: 1 })).toEqual(holds("1 entry"))
        expect(await db.sql`select action from cms_audit where action = 'delete'`).toHaveLength(0)
        await db.run`delete from cms_entries`
        expect(await remove("events", { version: 1 }, "bob")).toEqual([403, { message: COLLECTIONS_ADMIN_ONLY }])
        expect(await remove("posts", { version: 1 })).toEqual([
          403,
          { message: "posts is a collection of the app; content.config.ts defines it" },
        ])
        expect(await remove("events", {})).toMatchObject([400, {}])
        expect(await remove("events", { version: 4 })).toEqual([
          409,
          { message: "This collection changed since you opened it (version 4, now 1). Reload to see the changes." },
        ])
        await api("collections", { method: "POST", json: events, user: "grace", headers: { "x-tenant": "b" } })
        await insert("theirs", { collection: "events" }, "b")
        expect(await remove("events", { version: 1 })).toEqual([200, { name: "events" }])
        expect(await remove("events", { version: 1 })).toEqual([
          404,
          { message: 'no collection "events" on this site' },
        ])
        expect((await api("c/events")).status).toBe(404)
        expect(await db.sql`select tenant_id from cms_collections`).toEqual([{ tenant_id: "b" }])
        const audit = await db.sql<{
          user_id: string
          version: number | string
        }>`select user_id, version from cms_audit where action = 'delete' and collection = 'events'`
        expect(audit.map(({ user_id, version }) => [user_id, Number(version)])).toEqual([["ada", 1]])
        const menu = await api("menus", {
          method: "POST",
          json: { name: "main", items: [{ label: "One", entry: "events/one" }] },
        })
        expect(await json(menu)).toEqual([400, { message: 'entry "events/one": no collection "events" on this site' }])
      })

      test("another site neither sees, changes nor writes to it", async () => {
        await create(events)
        const theirs = (path: string, init: Parameters<typeof request>[1] = {}) =>
          api(path, { ...init, user: "grace", headers: { "x-tenant": "b" } })
        const { items } = (await (await theirs("collections")).json()) as { items: Array<{ name: string }> }
        expect(items.map(({ name }) => name)).toEqual(["posts", "authors"])
        const none = [404, { message: 'no collection "events" on this site' }]
        expect(await json(await theirs("c/events"))).toEqual(none)
        expect(await json(await theirs("c/events", { method: "POST", json: { data: { title: "X" } } }))).toEqual(none)
        expect(await json(await theirs("collections/events", { method: "PATCH", json: { version: 1 } }))).toEqual(none)
        expect((await theirs("collections", { method: "POST", json: events })).status).toBe(201)
      })

      test("a singleton holds main alone: made so it refuses another id, and a collection of other entries is not made one", async () => {
        expect((await create({ ...events, name: "header", type: "data", singleton: true })).status).toBe(201)
        expect((await api("c/header", { method: "POST", json: { id: "x", data: { title: "X" } } })).status).toBe(409)
        expect((await api("c/header", { method: "POST", json: { id: "main", data: { title: "X" } } })).status).toBe(201)
        await create(events)
        await api("c/events", { method: "POST", json: { id: "fair", data: { title: "Fair" } } })
        const change = await api("collections/events", { method: "PATCH", json: { version: 1, singleton: true } })
        expect(await json(change)).toEqual([
          409,
          { message: "events holds the entry events/fair; a singleton holds events/main alone" },
        ])
      })

      test("a site's leftover singleton of a name the app took limits no entry of the app's collection", async () => {
        await db.run`${statement(
          (bind, dialect) =>
            `insert into cms_collections (tenant_id, name, type, singleton, ${dialect === "mysql" ? "`schema`" : '"schema"'}, version, created_at, updated_at) values ('a', 'posts', 'page', 1, ${bindJson(bind, dialect, schema)}, 1, ${bind(at(0))}, ${bind(at(0))})`,
        )}`
        const made = await api("c/posts", { method: "POST", json: { data: { title: "One" } } })
        expect([made.status, ((await made.json()) as { id: string }).id === "main"]).toEqual([201, false])
        expect((await api("c/posts", { method: "POST", json: { id: "two", data: { title: "Two" } } })).status).toBe(201)
      })

      test("a save without data checks the data the entry keeps against the schema of now", async () => {
        await create({ ...events, schema: { ...schema, required: [] } })
        expect((await api("c/events", { method: "POST", json: { id: "fair", data: {} } })).status).toBe(201)
        expect((await api("collections/events", { method: "PATCH", json: { version: 1, schema } })).status).toBe(200)
        const save = async (body: unknown) => json(await api("c/events/fair", { method: "PATCH", json: body }))
        expect(await save({ version: 1, path: "/fair" })).toEqual([
          422,
          { message: "events/fair: title: Required", issues: [{ message: "Required", path: ["title"] }] },
        ])
        expect((await save({ version: 1, path: "/fair", data: { title: "Fair" } }))[0]).toBe(200)
        expect((await save({ version: 2, path: "/the-fair" }))[0]).toBe(200)
        expect((await save({ version: 9, path: "/the-fair" }))[0]).toBe(409)
      })

      test("a feed may list a page collection made in the admin, not a data one or one the site does not have", async () => {
        await db.run`insert into cms_tenants (id, slug, name, status, settings, created_at) values ('a', 'a', 'A', 'active', '{}', ${new Date()})`
        await create(events)
        await create({ ...events, name: "facts", type: "data" })
        const save = async (collection: string) =>
          (await api("settings", { method: "PATCH", json: { feeds: [{ path: "/f.xml", collections: [collection] }] } }))
            .status
        expect([await save("events"), await save("facts"), await save("gone")]).toEqual([200, 422, 422])
      })
    })

    describe("a collection of files and rows", () => {
      const json = async (response: Response) => [response.status, await response.json()]
      const files = [
        { collection: "posts", id: "intro", path: "/intro", title: "Intro", description: "Old", body: ["root", {}] },
        { collection: "posts", id: "next", path: "/next", title: "Next", body: ["root", {}] },
      ] as unknown as ContentEntry[]
      const mixed: AdminDeps = { ...deps, mixed: { collections: ["posts"], files: async () => files, maxRows: 50 } }
      const send = (path: string, init: Parameters<typeof request>[1] = {}) =>
        answerAdminApi(request(`/admin/api/${path}`, { user: "ada", ...init }), mixed)
      const ids = async (path: string) => {
        const { items } = (await (await send(path)).json()) as {
          items: Array<{ id: string; state: { state: string }; version: number }>
        }
        return items.map(({ id, state, version }) => [id, state.state, version])
      }

      test("a file entry is listed and opens before any save; a save of its whole form with one field changed stores that field alone", async () => {
        await insert("mine", { updated_at: at(1) })
        expect(await ids("c/posts")).toEqual([
          ["mine", "admin", 1],
          ["intro", "file", 0],
          ["next", "file", 0],
        ])
        expect(await json(await send("c/posts/intro"))).toMatchObject([
          200,
          { version: 0, state: { state: "file" }, entry: { data: { title: "Intro", description: "Old" } } },
        ])
        const saved = await send("c/posts/intro", {
          method: "PATCH",
          json: { version: 0, data: { title: "Intro", description: "New" } },
        })
        expect(saved.status).toBe(200)
        const row = (await db.first<{ data: unknown }>`select data from cms_entries where id = 'intro'`)!
        const { $fileHash: _, ...data } = typeof row.data === "string" ? JSON.parse(row.data) : row.data
        expect(data).toEqual({ description: "New" })
        expect(await json(await send("c/posts/intro"))).toMatchObject([
          200,
          { version: 1, state: { state: "file, edited" }, entry: { data: { title: "Intro", description: "New" } } },
        ])
        expect((await ids("c/posts")).map(([id, state]) => [id, state])).toEqual([
          ["intro", "file, edited"],
          ["mine", "admin"],
          ["next", "file"],
        ])
      })

      test("a closed schema passes the page fields the file gives as they are, and refuses one sent otherwise", async () => {
        const schema = { type: "object", properties: { title: { type: "string" } }, additionalProperties: false }
        const closed: AdminDeps = {
          ...mixed,
          schemas: { posts: jsonSchema(schema) },
          admin: {
            ...mixed.admin,
            collections: [{ ...mixed.admin.collections[0]!, schema }],
          },
        }
        const save = async (method: string, path: string, body: unknown) =>
          (await answerAdminApi(request(`/admin/api/${path}`, { user: "ada", method, json: body }), closed)).status
        expect(await save("PATCH", "c/posts/intro", { version: 0, data: { title: "Hi", description: "Old" } })).toBe(
          200,
        )
        expect(await save("PATCH", "c/posts/intro", { version: 1, data: { title: "Hi", description: "New" } })).toBe(
          422,
        )
        expect(await save("PATCH", "c/posts/intro", { version: 1, data: { title: "Hi", seo: { title: "x" } } })).toBe(
          422,
        )
        expect(await save("POST", "c/posts", { id: "own", data: { title: "Hi", seo: {} } })).toBe(422)
      })

      test("a data entry keeps its own readingTime and navigationDirs in the form, a page's are the build's", async () => {
        const both = [
          { collection: "posts", id: "fact", title: "Fact", readingTime: 7, navigationDirs: ["a"] },
          { collection: "posts", id: "page", path: "/p", title: "Page", readingTime: 1, navigationDirs: [], toc: [] },
        ] as unknown as ContentEntry[]
        const own: AdminDeps = { ...mixed, mixed: { collections: ["posts"], files: async () => both, maxRows: 5 } }
        const call = async (id: string, init = {}) =>
          json(await answerAdminApi(request(`/admin/api/c/posts/${id}`, { user: "ada", ...init }), own))
        const data = async (id: string) => ((await call(id))[1] as { entry: { data: unknown } }).entry.data
        expect(await data("fact")).toEqual({ title: "Fact", readingTime: 7, navigationDirs: ["a"] })
        expect(await data("page")).toEqual({ title: "Page" })
        const saved = { title: "Fact", readingTime: 9 }
        expect((await call("fact", { method: "PATCH", json: { version: 0, data: saved } }))[0]).toBe(200)
        expect(await data("fact")).toEqual(saved)
      })

      test("an emptied field of a file entry stays empty when it opens again, and the form saves as it opened", async () => {
        const save = (version: number, data: Record<string, unknown>) =>
          send("c/posts/intro", { method: "PATCH", json: { version, data } })
        const data = async () =>
          ((await (await send("c/posts/intro")).json()) as { entry: { data: Record<string, unknown> } }).entry.data
        expect((await save(0, { title: "Intro" })).status).toBe(200)
        expect(await data()).toEqual({ title: "Intro" })
        expect((await save(1, await data())).status).toBe(200)
        expect(await data()).toEqual({ title: "Intro" })
        expect((await save(2, { title: "Intro", description: "Back" })).status).toBe(200)
        expect(await data()).toEqual({ title: "Intro", description: "Back" })
      })

      test("the filters read the merged entry, and a hidden file entry is neither listed nor opened", async () => {
        expect(await ids("c/posts?text=INTRO")).toEqual([["intro", "file", 0]])
        expect(await ids("c/posts?status=draft")).toEqual([])
        expect(await ids("c/posts?author=ada")).toEqual([])
        await insert("intro")
        await db.run`update cms_entries set hidden = 1 where id = 'intro'`
        expect(await ids("c/posts")).toEqual([["next", "file", 0]])
        expect(await json(await send("c/posts/intro"))).toEqual([
          404,
          { message: 'no entry "intro" in collection "posts" on this site' },
        ])
      })
    })

    describe("the settings", () => {
      const site = (id: string) =>
        db.run`${statement(
          (bind, dialect) =>
            `insert into cms_tenants (id, slug, name, status, settings, created_at) values (${bind(id)}, ${bind(id)}, ${bind(id)}, 'active', ${bindJson(bind, dialect, { mailFrom: "a@a.test" })}, ${bind(new Date())})`,
        )}`
      const stored = async (id: string) =>
        settingsOf((await db.first<{ settings: unknown }>`select settings from cms_tenants where id = ${id}`)!.settings)
      const feeds = [{ path: "/feed.xml", collections: ["posts"], title: 'It\'s "new"', limit: 5 }]

      test("an admin saves the feeds, which keeps the other settings and another site's, and writes an audit row", async () => {
        await site("a")
        await site("b")
        expect(await (await api("settings")).json()).toEqual({ feeds: [] })
        for (let round = 0; round < 2; round++) {
          const saved = await api("settings", { method: "PATCH", json: { feeds } })
          expect([saved.status, await saved.json()]).toEqual([200, { feeds }])
        }
        expect(await (await api("settings", { user: "bob" })).json()).toEqual({ feeds })
        expect(await stored("a")).toEqual({ mailFrom: "a@a.test", feeds })
        expect(await stored("b")).toEqual({ mailFrom: "a@a.test" })
        const audit = await db.sql<{
          tenant_id: string
          user_id: string
          action: string
        }>`select tenant_id, user_id, action from cms_audit`
        expect(audit.map(({ tenant_id, user_id, action }) => [tenant_id, user_id, action])).toEqual([
          ["a", "ada", "settings"],
          ["a", "ada", "settings"],
        ])
      })

      test("a list checkFeeds refuses is its 422, another key 400, another role 403 and a site without a row 404; none writes", async () => {
        await site("a")
        const patch = async (json: unknown, user = "ada") => {
          const response = await api("settings", { method: "PATCH", json, user })
          return [response.status, ((await response.json()) as { message: string }).message]
        }
        expect(await patch({ feeds: [{ ...feeds[0], limit: 0 }] })).toEqual([
          422,
          "settings.feeds[0].limit must be a whole number from 1 to 500 (got 0)",
        ])
        expect(await patch({ feeds: [{ path: "/f.xml", collections: ["authors"] }] })).toEqual([
          422,
          'settings.feeds[0].collections[0] "authors" is not a page collection the CMS stores on this site',
        ])
        expect((await patch({ feeds: [{ path: "/admin/f.xml", collections: ["posts"] }] }))[0]).toBe(422)
        expect(await patch({ feeds, plan: "pro" })).toEqual([400, 'settings has no key "plan" this API saves'])
        for (const user of ["bob", "cy", "dee"])
          expect(await patch({ feeds }, user)).toEqual([403, SETTINGS_ADMIN_ONLY])
        expect((await patch({ feeds }, "grace"))[0]).toBe(403)
        expect(await stored("a")).toEqual({ mailFrom: "a@a.test" })
        await db.run`delete from cms_tenants`
        expect(await patch({ feeds })).toEqual([404, 'site "a" has no row in cms_tenants to keep settings in'])
        expect(await db.sql`select id from cms_audit`).toHaveLength(0)
      })

      describe("webhooks", () => {
        const SECRET = `whsec_${btoa("s".repeat(32))}`
        const url = "https://hooks.example.com/t0ken"
        const webhook = { url, secret: SECRET, events: ["published"] }
        type Shown = { feeds: unknown[]; webhooks: Array<{ id: string; url: string; events: string[] }> }
        const send = async (init: Parameters<typeof request>[1] = {}, as: AdminDeps = { ...deps, webhooks: true }) => {
          const response = await answerAdminApi(request("/admin/api/settings", { user: "ada", ...init }), as)
          return [response.status, (await response.json()) as Shown] as const
        }
        const patch = (json: unknown, user = "ada") => send({ method: "PATCH", json, user })

        test("an admin saves them, and no answer holds a secret", async () => {
          await site("a")
          expect(await send()).toEqual([200, { feeds: [], webhooks: [] }])
          const [status, saved] = await patch({ webhooks: [webhook] })
          const { id } = saved.webhooks[0]!
          expect([status, saved]).toEqual([200, { feeds: [], webhooks: [{ id, url, events: ["published"] }] }])
          expect(await send()).toEqual([200, saved])
          const kept = (await stored("a")) as { mailFrom: string; webhooks: Array<typeof webhook & { id: string }> }
          expect(kept).toEqual({ mailFrom: "a@a.test", webhooks: [{ ...webhook, id, secret: expect.any(String) }] })
          expect(JSON.stringify(kept)).not.toContain(SECRET)
          const changed = { id, url, events: ["deleted"] }
          expect(await patch({ feeds, webhooks: [changed] })).toEqual([200, { feeds, webhooks: [changed] }])
          expect(await stored("a")).toEqual({
            mailFrom: "a@a.test",
            feeds,
            webhooks: [{ ...changed, secret: kept.webhooks[0]!.secret }],
          })
          expect(await db.sql`select id from cms_audit`).toHaveLength(2)
        })

        test("a save that another one overtook is a 409, so a replaced secret does not come back", async () => {
          await site("a")
          const [, { webhooks }] = await patch({ webhooks: [webhook] })
          const { id } = webhooks[0]!
          const first = await stored("a")
          let replaced: unknown
          const overtaken = new Proxy(db, {
            get: (target, key) =>
              key === "batch" && !replaced
                ? async (statements: never) => {
                    await patch({ webhooks: [{ ...webhook, id, secret: `whsec_${btoa("n".repeat(32))}` }] })
                    replaced = await stored("a")
                    return target.batch(statements)
                  }
                : Reflect.get(target, key),
          })
          const late = { feeds, webhooks: [{ id, url, events: ["published", "deleted"] }] }
          expect(await send({ method: "PATCH", json: late }, { ...deps, webhooks: true, db: () => overtaken })).toEqual(
            [409, { message: SETTINGS_CHANGED }] as never,
          )
          expect(replaced).not.toEqual(first)
          expect(await stored("a")).toEqual(replaced as never)
          expect(await db.sql`select id from cms_audit`).toHaveLength(2)
          expect((await patch(late))[0]).toBe(200)
        })

        test("a member who is not an admin neither reads nor writes them; a refused save writes nothing", async () => {
          await site("a")
          expect(await send({ user: "bob" })).toEqual([200, { feeds: [] }] as never)
          expect(await patch({ webhooks: [webhook] }, "bob")).toEqual([403, { message: SETTINGS_ADMIN_ONLY }] as never)
          expect(await patch({ feeds, webhooks: [{ ...webhook, url: "http://a.example.com/t0ken" }] })).toEqual([
            422,
            { message: "settings.webhooks[0].url cannot be used: http: is not https:" },
          ] as never)
          expect(await stored("a")).toEqual({ mailFrom: "a@a.test" })
        })

        test("the id of another site's webhook is refused", async () => {
          await site("a")
          await site("b")
          const [, { webhooks }] = await patch({ webhooks: [webhook] })
          const headers = { "x-tenant": "b" }
          const json = { webhooks: [{ ...webhook, id: webhooks[0]!.id }] }
          expect(await send({ method: "PATCH", json, user: "grace", headers })).toEqual([
            422,
            { message: "settings.webhooks[0].id is not a webhook of this site" },
          ] as never)
        })

        test("without @hamur/notifications they are not read, and a save is 409", async () => {
          await site("a")
          expect(await send({}, deps)).toEqual([200, { feeds: [] }] as never)
          expect(await send({ method: "PATCH", json: { webhooks: [] } }, deps)).toEqual([
            409,
            { message: WEBHOOKS_NEED },
          ] as never)
        })
      })

      test("a save follows the write rules: another origin is 403, a form 415", async () => {
        await site("a")
        const send = (headers: Record<string, string>) =>
          api("settings", { method: "PATCH", headers, body: JSON.stringify({ feeds }) })
        const json = { "content-type": "application/json" }
        expect((await send({ ...json, origin: "https://evil.test" })).status).toBe(403)
        expect((await send({ "content-type": "text/plain", origin: SITE })).status).toBe(415)
        expect(await stored("a")).toEqual({ mailFrom: "a@a.test" })
      })
    })

    describe("the write rules", () => {
      test("a JSON POST from another origin is 403, and so is one from another site's host or a sandboxed frame", async () => {
        const refused: Array<Record<string, string>> = [
          { origin: "https://evil.test" },
          { origin: "https://b.test" },
          { origin: "null" },
          { "sec-fetch-site": "cross-site", origin: "https://evil.test" },
          { "sec-fetch-site": "same-site", origin: "https://b.a.test" },
        ]
        for (const headers of refused) {
          const response = await api("c/posts", {
            method: "POST",
            headers: { "content-type": "application/json", ...headers },
            body: JSON.stringify({ data: {} }),
          })
          expect([headers, response.status, await response.json()]).toEqual([
            headers,
            403,
            { message: "Cross-origin request blocked" },
          ])
        }
        expect(sessionReads).toBe(0)
      })

      test("a write that is not application/json is 415 word for word, a form post and a body without a type among them", async () => {
        for (const [method, type] of [
          ["POST", "application/x-www-form-urlencoded"],
          ["POST", "multipart/form-data; boundary=x"],
          ["POST", "text/plain"],
          ["PATCH", null],
          ["DELETE", "application/vnd.api+json"],
        ] as const) {
          const headers: Record<string, string> = { origin: SITE }
          if (type) headers["content-type"] = type
          const response = await api("c/posts/a", { method, headers, body: "version=1" })
          expect([method, type, response.status, await response.text()]).toEqual([
            method,
            type,
            415,
            '{"message":"CMS writes take application/json"}',
          ])
        }
        expect(sessionReads).toBe(0)
      })

      test("a same-origin JSON write passes, by Sec-Fetch-Site or by the Origin header's host; a read is never refused", () => {
        const json = { "content-type": "application/json; charset=utf-8" }
        expect(
          refuseWrite(request("/admin/api/c/posts", { method: "POST", headers: { ...json, origin: SITE } })),
        ).toBeUndefined()
        expect(
          refuseWrite(
            request("/admin/api/c/posts", { method: "POST", headers: { ...json, "sec-fetch-site": "same-origin" } }),
          ),
        ).toBeUndefined()
        expect(refuseWrite(request("/admin/api/c/posts", { method: "POST", headers: json }))).toBeUndefined()
        expect(refuseWrite(request("/admin/api/c/posts", { headers: { origin: "https://evil.test" } }))).toBeUndefined()
      })

      test("under app.origin the Origin header must be the site's origin, scheme and port included", () => {
        const write = (origin: string) =>
          refuseWrite(
            createEvent(
              new Request("http://a.test/admin/api/c/posts", {
                method: "POST",
                headers: { "content-type": "application/json", origin },
              }),
              { origin: SITE },
            ),
          )?.status
        expect(write(SITE)).toBeUndefined()
        expect([write("http://a.test"), write("https://a.test:8443"), write("null")]).toEqual([403, 403, 403])
      })

      test("a change carries the version the editor opened", async () => {
        await insert("a")
        const response = await api("c/posts/a", { method: "PATCH", json: { data: { title: "B" } } })
        expect(response.status).toBe(400)
        expect(await response.json()).toEqual({
          message: "version must be the version of the entry you opened, an integer (got undefined)",
        })
        expect((await api("c/posts/a/publish", { method: "POST", json: { version: "1" } })).status).toBe(400)
        expect((await api("c/posts/a", { method: "DELETE", json: {} })).status).toBe(400)
      })
    })

    describe("who may use it", () => {
      test("without a session the API is 401; a user who is no member of the request's site is 403", async () => {
        expect((await answerAdminApi(request("/admin/api/dashboard"), deps)).status).toBe(401)
        const outsider = await api("dashboard", { user: "grace" })
        expect(outsider.status).toBe(403)
        expect(await outsider.json()).toEqual({ message: "You are not a member of this site." })
        const other = await answerAdminApi(
          request("/admin/api/dashboard", { user: "grace", headers: { "x-tenant": "b" } }),
          deps,
        )
        expect(other.status).toBe(200)
      })

      test("a page without a session redirects to the sign-in, which sends to the app's sign-in page and back", async () => {
        const page = await answerAdminPage(request("/admin/c/posts?status=draft"), deps)
        expect(page.status).toBe(302)
        expect(page.headers.get("location")).toBe("/admin/sign-in?redirect=%2Fadmin%2Fc%2Fposts%3Fstatus%3Ddraft")
        const signIn = await answerAdminPage(request("/admin/sign-in?redirect=%2Fadmin%2Fc%2Fposts"), deps)
        expect(signIn.headers.get("location")).toBe("/login?redirect=%2Fadmin%2Fc%2Fposts")
        const away = await answerAdminPage(request("/admin/sign-in?redirect=https%3A%2F%2Fevil.test%2F"), deps)
        expect(away.headers.get("location")).toBe("/login?redirect=%2Fadmin")
        const back = await answerAdminPage(
          request("/admin/sign-in?redirect=%2Fadmin%2Fc%2Fposts", { user: "ada" }),
          deps,
        )
        expect(back.headers.get("location")).toBe("/admin/c/posts")
      })

      test("below app.baseURL every location carries it", async () => {
        const based: AdminDeps = { ...deps, admin: { ...admin, baseURL: "/site/" } }
        const page = await answerAdminPage(request("/site/admin"), based)
        expect(page.headers.get("location")).toBe("/site/admin/sign-in?redirect=%2Fadmin")
        const signIn = await answerAdminPage(request("/site/admin/sign-in?redirect=%2Fadmin"), based)
        expect(signIn.headers.get("location")).toBe("/site/login?redirect=%2Fadmin")
      })

      test("a signed-in user who is no member sees 403 You are not a member of this site.", async () => {
        const page = await answerAdminPage(request("/admin", { user: "grace" }), deps)
        expect(page.status).toBe(403)
        expect(await page.text()).toBe("You are not a member of this site.")
        expect(page.headers.get("cache-control")).toBe("private, no-store")
      })

      test("a member gets the shell: the prebuilt script with the request's nonce, its styles and its state", async () => {
        const event = request("/admin/c/posts", { user: "ada" })
        event.context.nonce = "bm9uY2Utbm9uY2Utbm9uY2Utbm9uY2U="
        const page = await answerAdminPage(event, deps)
        expect(page.status).toBe(200)
        expect(page.headers.get("content-type")).toBe("text/html; charset=utf-8")
        expect(page.headers.get("cache-control")).toBe("private, no-store")
        const html = await page.text()
        expect(html).toContain(
          '<script type="module" src="/_hamur/cms/admin/main.abc123.js" nonce="bm9uY2Utbm9uY2Utbm9uY2Utbm9uY2U="></script>',
        )
        expect(html).toContain('<link rel="stylesheet" href="/_hamur/cms/admin/main.def456.css">')
        const state = JSON.parse(
          html.match(/<script type="application\/json" id="hamur-cms-admin">(.*?)<\/script>/s)![1]!,
        )
        expect(state).toEqual({ base: "/admin", user: "ada", role: "admin", collections: admin.collections })
      })

      test("the shell's state cannot close its script, and without admin-dist it has no script", () => {
        const html = adminShell(
          { ...admin, assets: { styles: [] } },
          { base: "/admin", user: "</script><script>alert(1)</script>", role: "admin", collections: [] },
        )
        expect(html).not.toContain("</script><script>alert(1)")
        expect(html).toContain("\\u003c/script>")
        expect(html).not.toContain('type="module"')
      })
    })

    describe("lists", () => {
      test("a list pages 50 entries, newest first, with a cursor to the next page", async () => {
        for (let i = 0; i < PAGE_SIZE + 5; i++)
          await insert(`p${String(i).padStart(2, "0")}`, { updated_at: at(i % 7) })
        const first = await api("c/posts")
        const page = (await first.json()) as { items: Array<{ id: string; updatedAt: string }>; nextCursor: string }
        expect(page.items).toHaveLength(PAGE_SIZE)
        expect(page.nextCursor).toMatch(/^[A-Za-z0-9_-]+$/)
        const order = page.items.map(({ updatedAt, id }) => `${updatedAt} ${id}`)
        expect(order).toEqual([...order].sort().reverse())
        const rest = (await (await api(`c/posts?cursor=${page.nextCursor}`)).json()) as typeof page
        expect(rest.items).toHaveLength(5)
        expect(rest.nextCursor).toBeNull()
        expect(new Set([...page.items, ...rest.items].map(({ id }) => id)).size).toBe(PAGE_SIZE + 5)
      })

      test("filters by status, the trash, author, locale and title, in any case, and sorts by published date", async () => {
        await insert("a", { status: "published", published_at: at(3), title: "Hello World" })
        await insert("b", { status: "published", published_at: at(5), author: "grace", title: "50% off" })
        await insert("c", { status: "draft", locale: "tr", title: "Merhaba", created_at: at(4) })
        await insert("d", { trashed_at: at(1) })
        await insert("e", {}, "b")
        const ids = async (query: string) =>
          ((await (await api(`c/posts${query}`)).json()) as { items: Array<{ id: string }> }).items.map(({ id }) => id)
        expect(await ids("?status=published")).toEqual(["b", "a"])
        expect(await ids("?status=trash")).toEqual(["d"])
        expect(await ids("?author=grace")).toEqual(["b"])
        expect(await ids("?locale=tr")).toEqual(["c"])
        expect(await ids("?text=WORLD")).toEqual(["a"])
        expect(await ids("?text=%25")).toEqual(["b"])
        expect(await ids("?sort=published")).toEqual(["b", "c", "a"])
        const refused = await api("c/posts?status=gone")
        expect(refused.status).toBe(400)
        expect(await refused.json()).toEqual({
          message: 'status must be one of draft, scheduled, published, archived or trash (got "gone")',
        })
        expect(await (await api("c/posts?cursor=nope!")).json()).toEqual({
          message: "cursor must be a cursor this API returned",
        })
      })

      test("a collection the site does not have is 404, and so is an entry it does not hold", async () => {
        expect(await (await api("c/pages")).json()).toEqual({ message: 'no collection "pages" on this site' })
        expect(await (await api("c/posts/zz")).json()).toEqual({
          message: 'no entry "zz" in collection "posts" on this site',
        })
      })

      test("the dashboard holds the entries edited last, those scheduled and those waiting for review, of this site only", async () => {
        await insert("a", { updated_at: at(1) })
        await insert("b", { status: "scheduled", published_at: at(9), updated_at: at(2) })
        await insert("c", { updated_at: at(3) })
        await db.run`update cms_entries set review = 'requested' where id = 'c'`
        await insert("x", { updated_at: at(4) }, "b")
        const board = (await (await api("dashboard")).json()) as Record<string, Array<{ id: string }>>
        expect(board.recent!.map(({ id }) => id)).toEqual(["c", "b", "a"])
        expect(board.scheduled!.map(({ id }) => id)).toEqual(["b"])
        expect(board.review!.map(({ id }) => id)).toEqual(["c"])
        expect(board.searchIndex).toEqual([])
        const problem = { collection: "posts", message: "over cms.search.maxBytes" }
        const searchIndex = async (tenant: string) => (tenant === "a" ? [problem] : [])
        const answer = await answerAdminApi(request("/admin/api/dashboard", { user: "ada" }), { ...deps, searchIndex })
        expect(((await answer.json()) as { searchIndex: unknown }).searchIndex).toEqual([problem])
      })
    })

    describe("writes", () => {
      test("create, open, save, publish and trash an entry; a save with the version opened before answers 409", async () => {
        const created = await api("c/posts", {
          method: "POST",
          json: { id: "hello", path: "/hello", data: { title: "Hi" } },
        })
        expect(created.status).toBe(201)
        expect(await created.json()).toEqual({ id: "hello", version: 1 })
        const opened = (await (await api("c/posts/hello")).json()) as { version: number; status: string }
        expect(opened).toMatchObject({ version: 1, status: "draft", entry: { data: { title: "Hi" }, path: "/hello" } })
        expect(
          await (await api("c/posts/hello", { method: "PATCH", json: { version: 1, data: { title: "Hey" } } })).json(),
        ).toEqual({
          version: 2,
        })
        const stale = await api("c/posts/hello", { method: "PATCH", json: { version: 1, data: { title: "Lost" } } })
        expect(stale.status).toBe(409)
        expect(await stale.json()).toEqual({ message: CHANGED(1, 2) })
        expect(await (await api("c/posts/hello/publish", { method: "POST", json: { version: 2 } })).json()).toEqual({
          version: 3,
          status: "published",
        })
        expect(await (await api("c/posts/hello/unpublish", { method: "POST", json: { version: 3 } })).json()).toEqual({
          version: 4,
          status: "draft",
        })
        const scheduled = await api("c/posts/hello/publish", {
          method: "POST",
          json: { version: 4, at: new Date(Date.now() + DAY).toISOString() },
        })
        expect(await scheduled.json()).toEqual({ version: 5, status: "scheduled" })
        expect(await (await api("c/posts/hello", { method: "DELETE", json: { version: 5 } })).json()).toEqual({
          version: 6,
        })
        expect(await (await api("c/posts/hello")).json()).toMatchObject({ trashed: true, version: 6 })
        const taken = await api("c/posts", { method: "POST", json: { id: "hello", data: { title: "Again" } } })
        expect([taken.status, await taken.json()]).toEqual([409, { message: "posts/hello exists already" }])
      })

      test("a bulk change is one write per entry, and the entry another write moved answers its own 409", async () => {
        await insert("a")
        await insert("b")
        await db.run`update cms_entries set version = 2 where id = 'b'`
        const answers = await Promise.all(
          ["a", "b"].map((id) => api(`c/posts/${id}/publish`, { method: "POST", json: { version: 1 } })),
        )
        expect(await Promise.all(answers.map(async (one) => [one.status, await one.json()]))).toEqual([
          [200, { version: 2, status: "published" }],
          [409, { message: CHANGED(1, 2) }],
        ])
      })

      test("a write never reaches another site's entry: it is not found there", async () => {
        await insert("theirs", {}, "b")
        const response = await api("c/posts/theirs", { method: "PATCH", json: { version: 1, data: { title: "Mine" } } })
        expect([response.status, await response.json()]).toEqual([404, { message: "posts/theirs does not exist" }])
        expect(await (await api("c/posts/theirs")).json()).toEqual({
          message: 'no entry "theirs" in collection "posts" on this site',
        })
      })
    })

    describe("Share preview", () => {
      const share = (path: string, init: Parameters<typeof request>[1] = {}) =>
        api(`${path}/preview`, { method: "POST", json: {}, ...init })
      const refusal = async (response: Response) => [response.status, await response.json()]

      test("any member gets a link of 24 hours to the entry's path, which opens that entry of that site", async () => {
        await insert("a b")
        for (const user of ["ada", "bob", "cy", "dee"]) {
          const response = await share("c/posts/a%20b", { user })
          expect([user, response.status, response.headers.get("cache-control")]).toEqual([
            user,
            200,
            "private, no-store",
          ])
          const { url } = (await response.json()) as { url: string }
          const link = new URL(url, SITE)
          expect(link.pathname).toBe("/a%20b")
          const left = Number(link.searchParams.get("expires")) - Date.now() / 1000
          expect(left > 86_390 && left <= 86_400).toBe(true)
          const visit = createEvent(new Request(link))
          const open = async (tenant: string) => {
            eventInternals(visit).tenant = { tenant } as SiteConfig
            await readPreviewLink(visit)
            return previewOf(visit)
          }
          expect(await open("b")).toBeUndefined()
          expect(await open("a")).toEqual({ tenant: "a", collection: "posts", id: "a b" })
        }
      })

      test("below app.baseURL the link is to the page's URL there", async () => {
        await insert("hello")
        const response = await answerAdminApi(
          request("/site/admin/api/c/posts/hello/preview", { method: "POST", user: "ada", json: {} }),
          { ...deps, admin: { ...admin, baseURL: "/site/" } },
        )
        expect(((await response.json()) as { url: string }).url).toStartWith(
          "/site/hello?cms-preview=posts%2Fhello&expires=",
        )
      })

      test("a path sent is the page the link opens, with its query; a link pasted there is signed anew", async () => {
        await api("c/authors", { method: "POST", json: { id: "ada/l", data: { name: "Ada" } } })
        const linkTo = async (path: string) => {
          const response = await share("c/authors/ada%2Fl", { json: { path } })
          expect([path, response.status]).toEqual([path, 200])
          return new URL(((await response.json()) as { url: string }).url, SITE)
        }
        const first = await linkTo("/blog/caf%C3%A9?page=2")
        expect(first.pathname).toBe("/blog/caf%C3%A9")
        expect([...first.searchParams.keys()]).toEqual(["page", "cms-preview", "expires", "signature"])
        expect(first.searchParams.get("cms-preview")).toBe("authors/ada/l")
        const again = await linkTo(`${first.pathname}${first.search.replace("ada%2Fl", "bob")}`)
        expect([...again.searchParams.keys()].sort()).toEqual(["cms-preview", "expires", "page", "signature"])
        for (const link of [first, again]) {
          const visit = createEvent(new Request(link))
          eventInternals(visit).tenant = { tenant: "a" } as SiteConfig
          await readPreviewLink(visit)
          expect(previewOf(visit)).toEqual({ tenant: "a", collection: "authors", id: "ada/l" })
        }
      })

      test("the page of an entry: its path below app.baseURL, its locale's when i18n lists it, on that locale's domain; null without a path", async () => {
        await insert("a b", { locale: "fr" })
        await insert("plain", { locale: "xx" })
        await insert("fr/full", { locale: "fr" })
        await insert("home", { locale: "en" })
        await api("c/authors", { method: "POST", json: { id: "x", data: { name: "X" } } })
        const at = async (path: string, more: Partial<AdminDeps>, method = "GET") => {
          const init = method === "GET" ? {} : { json: {} }
          const response = await answerAdminApi(request(`/site/admin/api/${path}`, { method, user: "ada", ...init }), {
            ...deps,
            admin: { ...admin, baseURL: "/site/" },
            ...more,
          })
          return (await response.json()) as { page: string | null; url: string }
        }
        const through =
          (more: Partial<Parameters<typeof createServerI18n>[0]>): AdminDeps["localePath"] =>
          (event, path, code) => {
            const server = createServerI18n({
              locales: ["en", "fr"].map((code) => ({ code, language: code, dir: "ltr" as const, name: code })),
              defaultLocale: "en",
              strategy: "prefix_except_default",
              cookie: false,
              copies: ["fr"],
              routes: { page: { en: "/**:path", fr: "/fr/**:path" } },
              baseURL: "/site/",
              ...more,
            })
            return code === "en" || code === "fr"
              ? Promise.resolve(localePathOf(server, event, path, code as "en"))
              : undefined
          }
        const prefixed = through({})
        const onDomain = through({
          copies: [],
          routes: { page: { en: "/**:path", fr: "/**:path" } },
          domains: { en: SITE, fr: "https://example.fr" },
        })
        expect((await at("c/posts/a%20b", {})).page).toBe("/site/a%20b")
        expect((await at("c/posts/a%20b", { localePath: prefixed })).page).toBe("/site/fr/a%20b")
        expect((await at("c/posts/fr%2Ffull", { localePath: prefixed })).page).toBe("/site/fr/full")
        expect((await at("c/posts/home", { localePath: prefixed })).page).toBe("/site/home")
        expect((await at("c/posts/plain", { localePath: prefixed })).page).toBe("/site/plain")
        expect((await at("c/posts/a%20b", { localePath: onDomain })).page).toBe("https://example.fr/site/a%20b")
        expect((await at("c/authors/x", { localePath: prefixed })).page).toBeNull()
        const shared = async (localePath: AdminDeps["localePath"]) =>
          (await at("c/posts/a%20b/preview", { localePath }, "POST")).url
        expect(await shared(prefixed)).toStartWith("/site/fr/a%20b?cms-preview=posts%2Fa+b&expires=")
        const other = new URL(await shared(onDomain))
        expect(other.href).toStartWith("https://example.fr/site/a%20b?cms-preview=")
        const visit = createEvent(new Request(other))
        eventInternals(visit).tenant = { tenant: "a" } as SiteConfig
        await readPreviewLink(visit)
        expect(previewOf(visit)?.id).toBe("a b")
      })

      test("a link, its own page or a path sent, has the slash app.trailingSlash asks for, so no redirect loses its signature", async () => {
        await insert("hello")
        await db.exec("update cms_entries set path = '/blog/hello'")
        const forms = async (trailingSlash: AdminConfig["trailingSlash"], baseURL: string) => {
          const as = { ...deps, admin: { ...admin, baseURL, trailingSlash } }
          const base = baseURL.slice(0, -1)
          const url = `${base}/admin/api/c/posts/hello`
          const linkOf = async (json: unknown) => {
            const response = await answerAdminApi(request(`${url}/preview`, { method: "POST", user: "ada", json }), as)
            return ((await response.json()) as { url: string }).url.split("?")[0]
          }
          const { page } = (await (await answerAdminApi(request(url, { user: "ada" }), as)).json()) as { page: string }
          const sent = ["/list?page=2", "/list/", "/", "/feed.xml"].map((path) => linkOf({ path: `${base}${path}` }))
          return [page, await linkOf({}), ...(await Promise.all(sent))]
        }
        for (const base of ["", "/site"]) {
          const at = (...paths: string[]) => paths.map((path) => `${base}${path}`)
          const slashed = at("/blog/hello/", "/blog/hello/", "/list/", "/list/", "/", "/feed.xml")
          expect(await forms("always", `${base}/`)).toEqual(slashed)
          const bare = at("/blog/hello", "/blog/hello", "/list", "/list", "/", "/feed.xml")
          expect(await forms("redirect", `${base}/`)).toEqual(bare)
          const kept = at("/blog/hello", "/blog/hello", "/list", "/list/", "/", "/feed.xml")
          expect(await forms("ignore", `${base}/`)).toEqual(kept)
          expect(await forms("strict", `${base}/`)).toEqual(kept)
        }
      })

      test("a path that is no page of this site is 400, word for word", async () => {
        await insert("hello")
        await insert("admin/x")
        for (const path of [
          "https://x.example/",
          "//x.example/",
          "/\\x.example/",
          "/.//x.example/",
          "x",
          "",
          "/a\nb",
          1,
          null,
        ])
          expect(await refusal(await share("c/posts/hello", { json: { path } }))).toEqual([
            400,
            {
              message: `path must be a path on this site, one "/" first and never "//" or a scheme (got ${JSON.stringify(path)})`,
            },
          ])
        for (const path of ["/admin/x", "/blog/../admin/x"])
          expect(await refusal(await share("c/posts/hello", { json: { path } }))).toEqual([
            400,
            { message: '"/admin/x" is in the admin, which opens no preview link' },
          ])
        expect(await refusal(await share("c/posts/admin%2Fx"))).toEqual([
          400,
          { message: '"/admin/x" is in the admin, which opens no preview link' },
        ])
        const outside = await answerAdminApi(
          request("/docs/admin/api/c/posts/hello/preview", { method: "POST", user: "ada", json: { path: "/x" } }),
          { ...deps, admin: { ...admin, baseURL: "/docs/" } },
        )
        expect(await refusal(outside)).toEqual([400, { message: '"/x" is not below "/docs", where this app answers' }])
      })

      test("another origin is 403, a body that is not JSON 415, no session 401, another site's member 403", async () => {
        await insert("hello")
        expect(await refusal(await share("c/posts/hello", { headers: { "sec-fetch-site": "cross-site" } }))).toEqual([
          403,
          { message: "Cross-origin request blocked" },
        ])
        const form = await api("c/posts/hello/preview", { method: "POST", headers: { origin: SITE }, body: "a=1" })
        expect(form.status).toBe(415)
        expect(sessionReads).toBe(0)
        const signedOut = request("/admin/api/c/posts/hello/preview", { method: "POST", json: {} })
        expect((await answerAdminApi(signedOut, deps)).status).toBe(401)
        expect(await refusal(await share("c/posts/hello", { user: "grace" }))).toEqual([
          403,
          { message: "You are not a member of this site." },
        ])
      })

      test("on the admin deployment of a static site, which renders no page, it is 409", async () => {
        await insert("hello")
        const refused = await answerAdminApi(
          request("/admin/api/c/posts/hello/preview", { method: "POST", user: "ada", json: {} }),
          { ...deps, admin: { ...admin, separate: true } },
        )
        expect([refused.status, await refused.json()]).toEqual([409, { message: NO_PREVIEW }])
      })

      test("another site's entry is 404, one in the trash 409, and one without a page of its own 400 until a path is sent", async () => {
        await insert("theirs", {}, "b")
        await insert("gone", { trashed_at: at(1) })
        await api("c/authors", { method: "POST", json: { id: "x", data: { name: "X" } } })
        expect(await refusal(await share("c/posts/theirs"))).toEqual([
          404,
          { message: 'no entry "theirs" in collection "posts" on this site' },
        ])
        expect(await refusal(await share("c/posts/gone"))).toEqual([
          409,
          { message: "posts/gone is in the trash; restore it first" },
        ])
        expect(await refusal(await share("c/authors/x"))).toEqual([
          400,
          { message: "authors/x has no page of its own; send the path of a page that shows it" },
        ])
        expect((await share("c/authors/x", { json: { path: "/team" } })).status).toBe(200)
      })

      test("an entry whose path starts with two slashes has no page of its own: no link and no page on the host the path names", async () => {
        await insert("outside")
        await insert("dots")
        await db.exec("update cms_entries set path = '//x.example/hello' where id = 'outside'")
        await db.exec("update cms_entries set path = '/.//x.example/hello' where id = 'dots'")
        const localePath: AdminDeps["localePath"] = async (_event, path) => path
        for (const [id, baseURL] of [
          ["outside", "/"],
          ["outside", "/site/"],
          ["dots", "/"],
        ] as const)
          for (const more of [{}, { localePath }]) {
            const as = { ...deps, admin: { ...admin, baseURL }, ...more }
            const url = `${baseURL}admin/api/c/posts/${id}`
            const read = await answerAdminApi(request(url, { user: "ada" }), as)
            expect([id, baseURL, ((await read.json()) as { page: unknown }).page]).toEqual([id, baseURL, null])
            const link = await answerAdminApi(request(`${url}/preview`, { method: "POST", user: "ada", json: {} }), as)
            expect([baseURL, ...(await refusal(link))]).toEqual([
              baseURL,
              400,
              { message: `posts/${id} has no page of its own; send the path of a page that shows it` },
            ])
          }
      })
    })

    describe("who may publish", () => {
      test.each(["bob", "cy", "dee"])(
        "%s, a member who is not an admin, creates and saves drafts; publishing, unpublishing, scheduling, trashing and saving a published entry are an admin's",
        async (user) => {
          const as = (path: string, init: Parameters<typeof request>[1] = {}) => api(path, { user, ...init })
          const refusal = async (response: Response) => [response.status, await response.json()]
          expect(
            await refusal(await as("c/posts", { method: "POST", json: { id: "d", data: { title: "D" } } })),
          ).toEqual([201, { id: "d", version: 1 }])
          expect(
            await refusal(await as("c/posts/d", { method: "PATCH", json: { version: 1, data: { title: "E" } } })),
          ).toEqual([200, { version: 2 }])
          const later = new Date(Date.now() + DAY).toISOString()
          for (const [path, method, json] of [
            ["c/posts/d/publish", "POST", { version: 2 }],
            ["c/posts/d/publish", "POST", { version: 2, at: later }],
            ["c/posts/d/unpublish", "POST", { version: 2 }],
            ["c/posts/d", "DELETE", { version: 2 }],
          ] as const)
            expect([path, method, ...(await refusal(await as(path, { method, json })))]).toEqual([
              path,
              method,
              403,
              { message: ADMIN_ONLY },
            ])
          expect(await refusal(await api("c/posts/d/publish", { method: "POST", json: { version: 2 } }))).toEqual([
            200,
            { version: 3, status: "published" },
          ])
          expect(
            await refusal(await as("c/posts/d", { method: "PATCH", json: { version: 3, data: { title: "F" } } })),
          ).toEqual([403, { message: "posts/d is published; only an admin of this site can save it" }])
          expect(await (await api("c/posts/d")).json()).toMatchObject({ version: 3, entry: { data: { title: "E" } } })
        },
      )
    })

    describe("the collection's schema", () => {
      test("a create or a save whose data the schema refuses is 422 with every issue, and writes nothing", async () => {
        const issue = {
          message: "posts/a: title: Expected a string",
          issues: [{ message: "Expected a string", path: ["title"] }],
        }
        const created = await api("c/posts", { method: "POST", json: { id: "a", data: { title: 42 } } })
        expect([created.status, await created.json()]).toEqual([422, issue])
        expect(created.headers.get("cache-control")).toBe("private, no-store")
        expect((await api("c/posts/a")).status).toBe(404)
        await insert("a")
        const saved = await api("c/posts/a", { method: "PATCH", json: { version: 1, data: { title: 42 } } })
        expect([saved.status, await saved.json()]).toEqual([422, issue])
        expect(await (await api("c/posts/a")).json()).toMatchObject({ version: 1, entry: { data: { title: "a" } } })
        expect((await api("c/posts/a", { method: "PATCH", json: { version: 1, path: "/b" } })).status).toBe(200)
      })

      test("a create without an id names the id it was given, and a collection without a schema takes any data", async () => {
        const created = await api("c/posts", { method: "POST", json: { data: {} } })
        const { message } = (await created.json()) as { message: string }
        expect(created.status).toBe(422)
        expect(message).toMatch(/^posts\/[0-9a-f-]{36}: title: Expected a string$/)
        const free = await api("c/authors", { method: "POST", json: { id: "x", data: { name: 42 } } })
        expect([free.status, await free.json()]).toEqual([201, { id: "x", version: 1 }])
      })
    })

    describe("menus and redirects", () => {
      const json = async (response: Response) => [response.status, await response.json()]

      test("a menu is made, saved at its version and deleted; an entry of a collection the site lacks is 400", async () => {
        const items = [{ label: "A", entry: "posts/a" }]
        expect(await json(await api("menus", { method: "POST", json: { name: "main nav", items } }))).toEqual([
          201,
          { name: "main nav", version: 1 },
        ])
        expect(await json(await api("menus"))).toEqual([200, { items: [{ name: "main nav", version: 1, items }] }])
        expect(await json(await api("menus/main%20nav", { method: "PATCH", json: { version: 1, items: [] } }))).toEqual(
          [200, { name: "main nav", version: 2 }],
        )
        expect(
          await json(
            await api("menus", { method: "POST", json: { name: "x", items: [{ label: "A", entry: "gone/a" }] } }),
          ),
        ).toEqual([400, { message: 'entry "gone/a": no collection "gone" on this site' }])
        expect((await api("menus/main%20nav", { method: "DELETE", json: { version: 1 } })).status).toBe(409)
        expect((await api("menus/main%20nav", { method: "DELETE", json: { version: 2 } })).status).toBe(200)
      })

      test("a redirect from a live entry's path is the 409 word for word; another is listed and deleted", async () => {
        await insert("a", { status: "published", published_at: at(0) })
        const hidden = await api("redirects", { method: "POST", json: { from: "/a", to: "/b" } })
        expect([hidden.status, await hidden.text()]).toEqual([
          409,
          '{"message":"/a is the path of posts/a; a redirect cannot hide it"}',
        ])
        expect((await api("redirects", { method: "POST", json: { from: "/old", to: "/a" } })).status).toBe(201)
        expect(await (await api("redirects")).json()).toMatchObject({
          items: [{ from: "/old", to: "/a", status: 301, source: "manual", entry: null, heldBy: null }],
          nextCursor: null,
        })
        const file = { collection: "docs", id: "intro", path: "/intro" } as unknown as ContentEntry
        const mixed = { ...deps, mixed: { collections: ["docs"], files: async () => [file], maxRows: 5 } }
        const held = await answerAdminApi(
          request("/admin/api/redirects", { user: "ada", method: "POST", json: { from: "/intro", to: "/b" } }),
          mixed,
        )
        expect(await json(held)).toEqual([
          409,
          { message: "/intro is the path of docs/intro; a redirect cannot hide it" },
        ])
        expect((await api("redirects", { method: "DELETE", json: { from: "/old" } })).status).toBe(200)
        expect((await api("redirects", { method: "DELETE", json: { from: "/old" } })).status).toBe(404)
      })

      test("a file entry a save moves is redirected from the file's path once its edit is published", async () => {
        const file = { collection: "posts", id: "intro", path: "/intro", title: "Intro" } as unknown as ContentEntry
        const mixed: AdminDeps = {
          ...deps,
          tenant: () => "base",
          mixed: { collections: ["posts"], files: async () => [file], maxRows: 5 },
        }
        const send = (path: string, method: string, body: unknown) =>
          answerAdminApi(request(`/admin/api/${path}`, { user: "ada", method, json: body }), mixed)
        const step = createRequestStep({ database: () => db, baseURL: "/", adminPath: "/admin", files: mixed.mixed! })
        const visit = async () => (await step(createEvent(new Request(`${SITE}/intro`))))?.headers.get("location")
        await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('base', 'ada', 'admin', ${new Date()})`
        expect(await json(await send("c/posts", "POST", { id: "intro", data: { title: "Mine" } }))).toEqual([
          409,
          { message: "posts/intro exists already" },
        ])
        expect(await json(await send("c/posts/intro", "PATCH", { version: 0, path: "/start/" }))).toEqual([
          200,
          { version: 1, state: { state: "file, edited" } },
        ])
        expect(await visit()).toBeUndefined()
        expect((await send("c/posts/intro/publish", "POST", { version: 1 })).status).toBe(200)
        expect(await visit()).toBe("/start")
      })

      test("an editor edits both, an author and a contributor neither", async () => {
        for (const path of ["menus", "redirects"]) {
          expect((await api(path, { user: "bob" })).status).toBe(200)
          for (const user of ["cy", "dee"])
            expect(await json(await api(path, { user }))).toEqual([403, { message: EDITORS_ONLY }])
        }
      })
    })
  })
}

describe("the admin's policy", () => {
  const event = (path: string) => createEvent(new Request(`${SITE}${path}`))
  test("joins the policy an answer below admin.path already carries as a policy of its own, and leaves other paths alone", () => {
    for (const path of ["/admin", "/admin/c/posts", "/admin/api/dashboard"]) {
      const response = new Response("", { headers: { "content-security-policy": "default-src 'self'" } })
      withAdminPolicy(admin, event(path), response)
      expect([path, response.headers.get("content-security-policy")]).toEqual([
        path,
        `default-src 'self', ${ADMIN_POLICY}`,
      ])
    }
    const bare = new Response("")
    withAdminPolicy(admin, event("/admin/c"), bare)
    expect(bare.headers.get("content-security-policy")).toBe("frame-ancestors 'none'")
    for (const path of ["/", "/administrator", "/blog/admin"]) {
      const other = new Response("")
      withAdminPolicy(admin, event(path), other)
      expect([path, other.headers.has("content-security-policy")]).toEqual([path, false])
    }
  })

  test("below app.baseURL it reads the path under it", () => {
    const response = new Response("")
    withAdminPolicy({ path: "/admin", baseURL: "/site/" }, event("/site/admin/c/posts"), response)
    expect(response.headers.get("content-security-policy")).toBe(ADMIN_POLICY)
  })
})

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_admin")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_admin")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)
