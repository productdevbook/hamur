import { createMenu } from "../menus.ts"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { configureAppKey } from "../../../../hamur/src/server/crypto/app-key.ts"
import { flushSignedCookies } from "../../../../hamur/src/server/cookie.ts"
import { DRAFT_COOKIE, readDraftMode } from "../../../../hamur/src/server/draft.ts"
import { createLogger } from "../../../../hamur/src/log/index.ts"
import { createEvent, eventInternals, setServerLogger, useLogger } from "../../../../hamur/src/server/event.ts"
import type { SiteConfig } from "../../../../hamur/src/shared/site.ts"
import openBunSql from "../../../../db/src/connectors/bun-sql.ts"
import openD1 from "../../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../../db/src/connectors/d1-fake.ts"
import openBunSqlite from "../../../../db/src/connectors/bun-sqlite.ts"
import type { Connector } from "../../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../../db/src/runtime/database.ts"
import { migrate } from "../../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../../db/src/types.ts"
import type { ContentEntry } from "@hamur/content"
import { can, type HamurEvent, type StandardSchemaV1 } from "hamur/server"
import { createServerI18n, localePathOf } from "../../../../i18n/src/server/context.ts"
import { MIGRATIONS_DIR } from "../../build/migrations.ts"
import type { SiteLocales } from "../locales.ts"
import { previewOf, readPreviewLink } from "../preview.ts"
import { jsonSchema } from "../json-schema.ts"
import { bindJson, statement } from "../publish.ts"
import { createRequestStep } from "../request.ts"
import { settingsOf } from "../tenants.ts"
import { SITE_ACTIONS, allows, type CmsAction, type CmsTarget } from "./access.ts"
import { answerAdminApi, NO_PREVIEW, WEBHOOKS_NEED } from "./api.ts"
import { PAGE_SIZE } from "./entries.ts"
import type { AdminInvite } from "./invites.ts"
import { readMarkdown } from "./markdown.ts"
import { ADMIN_POLICY, withAdminPolicy } from "./policy.ts"
import { REVIEWERS } from "./review.ts"
import { adminShell, answerAdminPage, type AdminState } from "./shell.ts"
import type { AdminConfig, AdminDeps } from "./types.ts"
import { refuseWrite } from "./write.ts"
import { useCmsPolicies } from "../../../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../../../tests/utils/own-database.ts"
import { defineEntities, setAuthz } from "../../../../hamur/src/server/authz/define.ts"
import type { MixedFiles } from "../mixed-files.ts"
import type { ReviewNotice } from "../review-notice.ts"
import { POLICIES_DIR } from "../../build/admin.ts"
import type { CmsUser } from "../../types.ts"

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
  site: (event) => ({ origin: new URL(event.request.url).origin, name: "Site A" }),
  login: "/login",
  announce: async () => {},
}

let appFiles: MixedFiles = { collections: [], files: async () => [] }
/** The shipped policies, with `files` of the app's `server/policies/` over them. */
const policies = (files?: Record<string, string>, own?: Parameters<typeof useCmsPolicies>[2]) =>
  useCmsPolicies(
    {
      database: () => db,
      user: async (event) => event.request.headers.get("x-user") ?? undefined,
      tenant: deps.tenant,
      files: {
        get collections() {
          return appFiles.collections
        },
        files: (name) => appFiles.files(name),
      },
    },
    files,
    own,
  )
beforeAll(() => policies())
afterAll(() => setAuthz(undefined))

const FORBIDDEN = { message: "Forbidden" }

/** A policy file of the docs, as an app takes it over. */
const sample = (name: string) =>
  Bun.file(join(import.meta.dir, "../../../../../apps/web/samples/cms/server/policies", name)).text()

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
      appFiles = { collections: [], files: async () => [] }
      await db.run`delete from cms_invites`
      await db.run`delete from cms_entries`
      await db.run`delete from cms_revisions`
      await db.run`delete from cms_audit`
      await db.run`delete from cms_tenants`
      await db.run`delete from cms_usage`
      await db.run`delete from cms_collections`
    })

    test("the messages of a form are for admins and editors, and a form has no entries", async () => {
      await db.run`delete from cms_submissions`
      const schema = { type: "object", "x-hamur-cms": "form", properties: { message: { type: "string" } } }
      const made = { name: "contact", type: "data", schema }
      expect((await api("collections", { method: "POST", json: made })).status).toBe(201)
      for (const [id, tenant] of [
        ["m1", "a"],
        ["m2", "a"],
        ["m3", "b"],
      ] as const)
        await db.run`insert into cms_submissions (tenant_id, id, form, data, created_at) values (${tenant}, ${id}, 'contact', '{"message":"Hi"}', ${at(0)})`
      const ask = async (user: string, path: string, init: Parameters<typeof request>[1] = {}) => {
        const response = await api(path, { user, ...init })
        return [response.status, await response.json()]
      }
      for (const user of ["cy", "dee"])
        for (const init of [{}, { method: "DELETE", json: { status: "all" } }])
          expect(await ask(user, "forms/contact", init)).toEqual([403, FORBIDDEN])
      expect(await ask("bob", "forms/contact")).toMatchObject([
        200,
        {
          items: [{ id: "m2" }, { id: "m1" }],
          room: { form: { count: 2, max: 10_000 }, site: { count: 2, max: 50_000 } },
        },
      ])
      expect(await ask("bob", "forms/contact/m1", { method: "PATCH", json: { status: "done" } })).toEqual([
        200,
        { id: "m1", status: "done" },
      ])
      expect(await ask("bob", "forms/contact?status=done")).toMatchObject([200, { items: [{ id: "m1" }] }])
      expect(await ask("bob", "forms/contact/m1", { method: "PATCH", json: { status: "read" } })).toEqual([
        400,
        { message: 'status must be "new", "done" or "spam" (got "read")' },
      ])
      expect((await ask("bob", "forms/contact/m3", { method: "DELETE", json: {} }))[0]).toBe(404)
      expect((await ask("bob", "forms/contact", { method: "DELETE", json: {} }))[0]).toBe(400)
      expect((await ask("bob", "forms/posts"))[0]).toBe(404)
      expect(await ask("bob", "forms/contact/m1", { method: "DELETE", json: {} })).toEqual([200, { deleted: 1 }])
      expect(await ask("bob", "forms/contact", { method: "DELETE", json: { status: "all" } })).toEqual([
        200,
        { deleted: 1 },
      ])
      const left = await db.sql<{ id: string }>`select id from cms_submissions`
      expect(left.map(({ id }) => id)).toEqual(["m3"])
      expect(await ask("ada", "c/contact", { method: "POST", json: { data: { message: "Hi" } } })).toEqual([
        409,
        { message: "contact is a form; its messages are no entries" },
      ])
    })

    test("the comments of a site are for admins and editors, and an admin says which collections take them", async () => {
      await db.run`delete from cms_comments`
      for (const [id, tenant, name] of [
        ["c1", "a", "Eve"],
        ["c2", "a", "Bo"],
        ["c3", "b", "Eve"],
      ] as const)
        await db.run`insert into cms_comments (tenant_id, id, collection, entry_id, author_name, body, created_at) values (${tenant}, ${id}, 'posts', 'hello', ${name}, '["root",{},["p",{},"Hi"]]', ${at(0)})`
      const ask = async (user: string, path: string, init: Parameters<typeof request>[1] = {}) => {
        const response = await api(path, { user, ...init })
        return [response.status, await response.json()]
      }
      for (const user of ["cy", "dee"])
        for (const [path, init] of [
          ["comments", {}],
          ["comments/c1", { method: "PATCH", json: { status: "approved" } }],
          ["comments", { method: "DELETE", json: { status: "all" } }],
        ] as const)
          expect(await ask(user, path, init)).toEqual([403, FORBIDDEN])
      expect(await ask("bob", "comments")).toMatchObject([
        200,
        {
          items: [{ id: "c2", text: "Hi", status: "pending" }, { id: "c1" }],
          room: { approved: { count: 0 }, pending: { count: 2 } },
        },
      ])
      expect(await ask("bob", "comments/c1", { method: "PATCH", json: { status: "approved" } })).toEqual([
        200,
        { id: "c1", status: "approved" },
      ])
      expect(await ask("bob", "comments?status=approved&name=Eve")).toMatchObject([200, { items: [{ id: "c1" }] }])
      expect(await ask("bob", "comments/c1", { method: "PATCH", json: { status: "done" } })).toEqual([
        400,
        { message: 'status must be "pending", "approved" or "spam" (got "done")' },
      ])
      expect((await ask("bob", "comments/c3", { method: "DELETE", json: {} }))[0]).toBe(404)
      expect(await ask("bob", "comments/c2", { method: "DELETE", json: {} })).toMatchObject([
        200,
        { deleted: 1, room: { approved: { count: 1 }, pending: { count: 0 } } },
      ])
      expect((await ask("bob", "comments", { method: "DELETE", json: { name: "Eve" } }))[0]).toBe(400)
      expect((await ask("bob", "comments", { method: "DELETE", json: { status: "all", name: "" } }))[0]).toBe(400)
      expect((await ask("bob", "comments", { method: "DELETE", json: { status: "all", user: "" } }))[0]).toBe(400)
      expect(await ask("bob", "comments?user=eve")).toMatchObject([200, { items: [] }])
      expect(await ask("bob", "comments", { method: "DELETE", json: { status: "all", user: "eve" } })).toEqual([
        200,
        { deleted: 0 },
      ])
      expect(await ask("bob", "comments", { method: "DELETE", json: { status: "all", name: "Eve" } })).toEqual([
        200,
        { deleted: 1 },
      ])
      const left = await db.sql<{ id: string }>`select id from cms_comments order by id`
      expect(left.map(({ id }) => id)).toEqual(["c3"])

      await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values ('a', 'a', 'A', 'free', 'active', '{}', ${at(0)})`
      const comments = { collections: ["posts"], guests: true }
      const save = (user: string, value: unknown) =>
        ask(user, "settings", { method: "PATCH", json: { version: 0, comments: value } })
      expect((await save("cy", comments))[0]).toBe(403)
      expect((await save("ada", { collections: ["gone"], guests: true }))[0]).toBe(422)
      expect(await save("ada", comments)).toMatchObject([200, { version: 1, comments }])
      expect(await ask("ada", "settings")).toMatchObject([200, { comments }])
    })

    test("the address of the forms' mail is saved by an admin of an app with mail, and shown to no one else", async () => {
      await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values ('a', 'a', 'A', 'free', 'active', '{}', ${at(0)})`
      const save = async (
        formsTo: unknown,
        version: number,
        given: Partial<AdminDeps> = {
          mail: async () => {},
          users: () => [{ id: "ada", email: "owner@a.test", emailVerified: true }],
        },
      ) => {
        const event = request("/admin/api/settings", { method: "PATCH", user: "ada", json: { version, formsTo } })
        const response = await answerAdminApi(event, { ...deps, ...given })
        return [response.status, await response.json()]
      }
      expect(await save("owner@a.test", 0, {})).toEqual([
        409,
        { message: "settings.formsTo needs @hamur/mail in the app" },
      ])
      expect((await save("a@a.test, b@b.test", 0))[0]).toBe(422)
      expect(await save("other@a.test", 0)).toEqual([
        422,
        {
          message:
            'settings.formsTo must be the verified email of a member of this site who may read the messages of its forms (got "other@a.test")',
        },
      ])
      expect(await save("owner@a.test", 0)).toMatchObject([200, { version: 1, formsTo: "owner@a.test" }])
      const read = async (user: string) => (await api("settings", { user })).json()
      expect(await read("ada")).toMatchObject({ formsTo: "owner@a.test" })
      expect(await read("cy")).not.toHaveProperty("formsTo")
      expect(await save(null, 1)).toMatchObject([200, { version: 2 }])
      expect(await read("ada")).not.toHaveProperty("formsTo")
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
        expect(await json(await create({ ...events, name: "media" }))).toEqual([
          409,
          { message: "media is the address of the media library; choose another name" },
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

      test("a change carries the version opened, the app's are not changed, and only a member who may change collections writes", async () => {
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
        expect(await patch("events", { version: 2 }, "cy")).toEqual([403, FORBIDDEN])
        expect(await json(await create({ ...events, name: "other" }, "cy"))).toEqual([403, FORBIDDEN])
      })

      test("its entries ask the actions of any entry, with the collection as the context of a create, and its definition Cms::collections", async () => {
        await create({ ...events, schema: { type: "object" } })
        await insert("theirs", { collection: "events", author: "zoe" })
        const write = async (user: string, method: string, path: string, body: unknown) =>
          (await api(path, { user, method, json: body })).status
        expect(await write("dee", "POST", "c/events", { id: "mine", data: {} })).toBe(201)
        expect(await write("dee", "PATCH", "c/events/mine", { version: 1, data: { title: "M" } })).toBe(200)
        expect(await write("dee", "POST", "c/events/mine/publish", { version: 2 })).toBe(403)
        for (const user of ["cy", "dee"]) {
          expect(await write(user, "PATCH", "c/events/theirs", { version: 1, data: {} })).toBe(403)
          expect(await write(user, "DELETE", "c/events/theirs", { version: 1 })).toBe(403)
          expect((await api("collections", { user })).status).toBe(200)
        }
        expect(await write("bob", "PATCH", "collections/events", { version: 1, type: "data" })).toBe(200)
        try {
          await policies({
            "events.cedar": `@id("events") forbid (principal, action == Cms::Action::"create", resource) when { context.collection == "events" };
@id("shape") forbid (principal, action in [Cms::Action::"collections", Cms::Action::"read"], resource) when { principal.role == "editor" };`,
          })
          expect(await write("ada", "POST", "c/events", { id: "more", data: {} })).toBe(403)
          expect(await write("ada", "POST", "c/authors", { id: "more", data: {} })).toBe(201)
          expect(await write("bob", "PATCH", "collections/events", { version: 2, type: "page" })).toBe(403)
          expect((await api("collections", { user: "bob" })).status).toBe(403)
        } finally {
          await policies()
        }
      })

      test("its entries have the editor's checks: the shape of a rich text field, the body and each block, for every role", async () => {
        const rich = { type: "object", properties: { text: { type: "array", "x-hamur-cms": "markdown" } } }
        await create({ ...events, schema: rich })
        const props: StandardSchemaV1 = {
          "~standard": {
            version: 1,
            vendor: "test",
            validate: (value) =>
              (value as { type?: unknown }).type === "tip" ? { value } : { issues: [{ message: 'Expected "tip"' }] },
          },
        }
        const blocks = { list: [{ name: "callout", schema: {}, props: ["type"] }], schemas: { callout: props } }
        const write = async (method: string, path: string, body: unknown, user = "ada") =>
          json(
            await answerAdminApi(request(`/admin/api/c/events${path}`, { user, method, json: body }), {
              ...deps,
              blocks,
            }),
          )
        const root = (...nodes: unknown[]) => ["root", {}, ...nodes]
        const bad = root(["callout", { type: "note" }])
        const good = root(["callout", { type: "tip" }, "x"])
        for (const [fields, message] of [
          [{ data: { text: bad } }, 'block "Callout" at text.children[0]: Expected "tip"'],
          [{ data: {}, body: bad }, 'block "Callout" at body.children[0]: Expected "tip"'],
          [{ data: { more: [["callout", { type: "note" }]] } }, 'block "Callout" at more[0]: Expected "tip"'],
          [{ data: { text: root(["Script", {}]) } }, expect.stringContaining("is not a Markdown element")],
        ] as const)
          expect(await write("POST", "", { id: "fair", ...fields }, "dee")).toEqual([
            422,
            { message, issues: [expect.anything()] },
          ])
        expect(await write("POST", "", { id: "fair", data: { text: good }, body: good }, "dee")).toEqual([
          201,
          { id: "fair", version: 1 },
        ])
        for (const fields of [{ body: bad }, { data: { text: bad } }])
          expect((await write("PATCH", "/fair", { version: 1, ...fields }, "dee"))[0]).toBe(422)
        expect((await write("PATCH", "/fair", { version: 1, body: bad }, "cy"))[0]).toBe(403)
        expect((await write("PATCH", "/fair", { version: 1, body: root("y") }, "dee"))[0]).toBe(200)
      })

      test("the source of a document is read for a member who may save the entry, and for no one where nothing parses it", async () => {
        const blocks = [{ name: "wild", schema: {}, props: null }]
        const own: AdminDeps = {
          ...deps,
          markdown: (markdown, stored) => readMarkdown(markdown, { syntax: {}, blocks, stored }),
        }
        const read = async (body: unknown, init: Parameters<typeof request>[1] = {}, using = own) =>
          json(
            await answerAdminApi(
              request("/admin/api/markdown", { method: "POST", user: "ada", json: body, ...init }),
              using,
            ),
          )
        await api("c/posts", { method: "POST", json: { id: "a", data: { title: "A" } } })
        const source = { collection: "posts", id: "a", markdown: "Hi *there*" }
        const nodes = [200, { body: ["root", {}, ["p", {}, "Hi ", ["em", {}, "there"]]] }]
        expect(await read(source)).toEqual(nodes)
        expect(await read({ ...source, id: undefined }, { user: "dee" })).toEqual(nodes)
        expect(await read(source, { user: "dee" })).toEqual([403, FORBIDDEN])
        expect(await read(source, { user: "grace" })).toEqual([403, { message: "You are not a member of this site." }])
        expect((await read(source, { user: "grace", headers: { "x-tenant": "b" } }))[0]).toBe(404)
        expect((await read(source, { headers: { "sec-fetch-site": "cross-site" } }))[0]).toBe(403)
        expect((await read(source, { method: "PATCH" }))[0]).toBe(404)
        expect(await read({ ...source, collection: "nope" })).toEqual([
          404,
          { message: 'no collection "nope" on this site' },
        ])
        expect((await read({ ...source, markdown: 1 }))[0]).toBe(400)
        expect((await read({ ...source, markdown: "::wild" }))[0]).toBe(422)
        await db.run`${statement((bind, dialect) => `update cms_entries set body = ${bindJson(bind, dialect, ["root", {}, ["wild", {}]])} where id = 'a'`)}`
        expect(await read({ ...source, markdown: "::wild" })).toEqual([200, { body: ["root", {}, ["wild", {}]] }])
        expect(await read(source, {}, deps)).toEqual([404, { message: "Not Found" }])
        const shell = async (using: AdminDeps) =>
          (await answerAdminPage(request("/admin", { user: "ada" }), using)).text()
        expect(await shell(own)).toContain('"markdown":true')
        expect(await shell(deps)).not.toContain('"markdown":true')
      })

      test("who may read it is a field of its own, listed, checked and written to the audit log", async () => {
        expect(await json(await create({ ...events, read: "policy" }))).toEqual([201, { name: "events", version: 1 }])
        const patch = async (body: Record<string, unknown>, user = "ada") =>
          json(await api("collections/events", { method: "PATCH", json: body, user }))
        const reads = async () => {
          const { items } = (await (await api("collections")).json()) as {
            items: Array<{ name: string; read: string }>
          }
          return items.map(({ name, read }) => [name, read])
        }
        const app = [
          ["posts", "everyone"],
          ["authors", "everyone"],
        ]
        expect(await reads()).toEqual([...app, ["events", "policy"]])
        for (const read of ["members", null, true, ["signedIn"]])
          expect(await patch({ version: 1, read })).toEqual([
            400,
            { message: `read must be "everyone", "signedIn" or "policy" (got ${JSON.stringify(read)})` },
          ])
        expect(await patch({ version: 1, read: "everyone" }, "cy")).toEqual([403, FORBIDDEN])
        expect(await patch({ version: 1, singleton: true })).toEqual([200, { name: "events", version: 2 }])
        expect(await reads()).toEqual([...app, ["events", "policy"]])
        expect(await patch({ version: 2, read: "signedIn" })).toEqual([200, { name: "events", version: 3 }])
        expect(await reads()).toEqual([...app, ["events", "signedIn"]])
        const details = await db.sql<{
          detail: unknown
        }>`select detail from cms_audit where collection = 'events' order by version`
        expect(
          details.map(({ detail }) => (typeof detail === "string" ? (JSON.parse(detail) as unknown) : detail)),
        ).toEqual([{ read: "policy" }, null, { read: "signedIn" }])
      })

      test("the admin of a static site closes none: its files are for everyone", async () => {
        const separate = { ...deps, admin: { ...admin, separate: true as const } }
        const send = async (path: string, method: string, body: Record<string, unknown>) =>
          json(await answerAdminApi(request(`/admin/api/${path}`, { user: "ada", method, json: body }), separate))
        const refused = [
          422,
          { message: 'read must be "everyone": this site is built as files that everyone can read' },
        ]
        expect(await send("collections", "POST", { ...events, read: "signedIn" })).toEqual(refused)
        expect((await send("collections", "POST", { ...events, read: "everyone" }))[0]).toBe(201)
        expect(await send("collections/events", "PATCH", { version: 1, read: "policy" })).toEqual(refused)
        expect((await send("collections/events", "PATCH", { version: 1, schema }))[0]).toBe(200)
      })

      test("a feed and a menu, which everyone reads, take no closed one", async () => {
        await create({ ...events, read: "signedIn" })
        await db.run`${statement(
          (bind, dialect) =>
            `insert into cms_tenants (id, slug, name, status, settings, created_at) values ('a', 'a', 'a', 'active', ${bindJson(bind, dialect, {})}, ${bind(new Date())})`,
        )}`
        const feeds = [{ path: "/events.xml", collections: ["events"] }]
        const settings = async () => json(await api("settings", { method: "PATCH", json: { version: 0, feeds } }))
        const menu = async () =>
          json(
            await api("menus", {
              method: "POST",
              json: { name: "read", items: [{ label: "One", entry: "events/one" }] },
            }),
          )
        expect(await settings()).toEqual([
          422,
          { message: 'settings.feeds[0].collections[0] "events" is not open to everyone, and a feed is' },
        ])
        expect(await menu()).toEqual([
          422,
          {
            message:
              'entry "events/one": the collection "events" is not open to everyone, and a menu is; use the url of the page',
          },
        ])
        await api("collections/events", { method: "PATCH", json: { version: 1, read: "everyone" } })
        expect((await settings())[0]).toBe(200)
        expect((await menu())[0]).toBe(201)
        await db.run`delete from cms_menus where name = 'read'`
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
        for (const version of [1, 4]) expect(await remove("events", { version }, "cy")).toEqual([403, FORBIDDEN])
        expect(await remove("nope", { version: 1 }, "cy")).toEqual([403, FORBIDDEN])
        expect(await remove("events", { version: 1 }, "bob")).toEqual(holds("3 entries (1 in the trash)"))
        await db.run`delete from cms_entries where id <> 'three'`
        expect(await remove("events", { version: 1 })).toEqual(holds("1 entry"))
        expect(await db.sql`select action from cms_audit where action = 'delete'`).toHaveLength(0)
        await db.run`delete from cms_entries`
        expect(await remove("events", { version: 1 }, "cy")).toEqual([403, FORBIDDEN])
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
          { message: "events holds 1 entry beside events/main; a singleton holds events/main alone" },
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
          (
            await api("settings", {
              method: "PATCH",
              json: { version, feeds: [{ path: "/f.xml", collections: [collection] }] },
            })
          ).status
        let version = 0
        expect(await save("events")).toBe(200)
        version = 1
        expect([await save("facts"), await save("gone")]).toEqual([422, 422])
      })
    })

    describe("a collection of files and rows", () => {
      const json = async (response: Response) => [response.status, await response.json()]
      const files = [
        { collection: "posts", id: "intro", path: "/intro", title: "Intro", description: "Old", body: ["root", {}] },
        { collection: "posts", id: "next", path: "/next", title: "Next", body: ["root", {}] },
      ] as unknown as ContentEntry[]
      const mixed: AdminDeps = { ...deps, mixed: { collections: ["posts"], files: async () => files, maxRows: 50 } }
      beforeEach(() => void (appFiles = { collections: ["posts"], files: async () => files }))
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
        appFiles = { collections: ["posts"], files: async () => both }
        const own: AdminDeps = { ...mixed, mixed: { ...appFiles, maxRows: 5 } }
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
      const changed = (from: number, now: number) =>
        `These settings changed since you opened them (version ${from}, now ${now}). Reload to see the changes.`

      test("an admin saves the feeds, which keeps the other settings and another site's, and writes an audit row", async () => {
        await site("a")
        await site("b")
        expect(await (await api("settings")).json()).toEqual({ version: 0, feeds: [] })
        for (const version of [0, 1]) {
          const saved = await api("settings", { method: "PATCH", json: { version, feeds } })
          expect([saved.status, await saved.json()]).toEqual([200, { version: version + 1, feeds }])
        }
        expect(await (await api("settings", { user: "bob" })).json()).toEqual({ version: 2, feeds })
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

      test("the time zone is saved alone and kept by a save of the feeds; one no zone has is the 422, word for word", async () => {
        await site("a")
        const patch = async (json: object) => {
          const response = await api("settings", { method: "PATCH", json })
          return [response.status, await response.json()]
        }
        const timeZone = "Europe/Istanbul"
        expect(await patch({ version: 0, feeds })).toEqual([200, { version: 1, feeds }])
        expect(await patch({ version: 1, timeZone })).toEqual([200, { version: 2, feeds, timeZone }])
        expect(await patch({ version: 2, feeds: [] })).toEqual([200, { version: 3, feeds: [], timeZone }])
        for (const wrong of ["+03:00", "Mars/Base", "", null])
          expect(await patch({ version: 3, timeZone: wrong })).toEqual([
            422,
            {
              message: `settings.timeZone must be the IANA name of a time zone, such as "Europe/Istanbul" (got ${JSON.stringify(wrong)})`,
            },
          ])
        expect(await stored("a")).toEqual({ mailFrom: "a@a.test", feeds: [], timeZone })
        const page = await (await answerAdminPage(request("/admin", { user: "dee" }), deps)).text()
        expect(page).toContain('"timeZone":"Europe/Istanbul"')
      })

      test("a site chooses a theme of the app and which extensions are on; another name is the 422, word for word", async () => {
        await site("a")
        const page = { path: "stock", title: "Stock", can: "Cms::settings" as const }
        const shop = { name: "shop", fields: [], pages: [page], panels: [{ title: "Shop", can: "Cms::read" as const }] }
        const seo = { name: "seo", fields: [], pages: [], panels: [] }
        admin.themes = ["paper", "ink"]
        admin.extensions = { script: "/_hamur/cms/extensions/x.js", list: [shop, seo] }
        const patch = async (json: object) => {
          const response = await api("settings", { method: "PATCH", json })
          return [response.status, await response.json()]
        }
        const open = async (path: string, user: string): Promise<unknown[]> => {
          const answer = await answerAdminPage(request(path, { user }), deps)
          const text = await answer.text()
          const state = /id="hamur-cms-admin">(.*?)<\/script>/s.exec(text)?.[1]
          return [answer.status, state === undefined ? text : (JSON.parse(state) as AdminState).extensions]
        }
        try {
          expect(await (await api("settings")).json()).toEqual({
            version: 0,
            feeds: [],
            themes: ["paper", "ink"],
            extensions: ["shop", "seo"],
            installed: ["shop", "seo"],
          })
          const { script } = admin.extensions
          expect(await open("/admin/stock", "ada")).toEqual([200, { script, list: [shop, seo] }])
          expect(await open("/admin/stock", "dee")).toEqual([403, "You are not allowed to open Stock"])
          expect(await open("/admin", "dee")).toEqual([200, { script, list: [{ ...shop, pages: [] }, seo] }])
          expect(await patch({ version: 0, theme: "dark" })).toEqual([
            422,
            { message: 'settings.theme must be one of "paper", "ink" (got "dark")' },
          ])
          expect(await patch({ version: 0, extensions: ["shop", "x"] })).toEqual([
            422,
            { message: 'settings.extensions must list extensions of the app: shop, seo (got "x")' },
          ])
          expect(await patch({ version: 0, theme: "ink", extensions: ["seo"] })).toMatchObject([
            200,
            { version: 1, theme: "ink", extensions: ["seo"] },
          ])
          expect(await stored("a")).toEqual({ mailFrom: "a@a.test", theme: "ink", extensions: ["seo"] })
          expect(await open("/admin/stock", "dee")).toEqual([200, { script, list: [seo] }])
          expect(await patch({ version: 1, extensions: [] })).toMatchObject([200, { extensions: [] }])
          expect(await open("/admin", "ada")).toEqual([200, undefined])
          expect(
            (await (await api("settings", { method: "PATCH", json: { version: 2, theme: null } })).json()).theme,
          ).toBe(undefined)
        } finally {
          delete admin.themes
          delete admin.extensions
        }
      })

      test("a save of another theme asks for the rebuild of the static site and posts it; one of the same theme does not", async () => {
        await site("a")
        admin.themes = ["paper", "ink"]
        const steps: string[] = []
        const rebuild = { ask: async () => void steps.push("ask"), post: async () => void steps.push("post") }
        const save = async (json: object) =>
          (
            await answerAdminApi(request("/admin/api/settings", { method: "PATCH", user: "ada", json }), {
              ...deps,
              rebuild,
            })
          ).status
        try {
          expect(await save({ version: 0, timeZone: "UTC", theme: null })).toBe(200)
          expect(steps).toEqual([])
          expect(await save({ version: 1, theme: "ink" })).toBe(200)
          expect(steps).toEqual(["ask", "post"])
          expect(await save({ version: 2, theme: "ink" })).toBe(200)
          expect(steps).toEqual(["ask", "post"])
          expect(await save({ version: 3, theme: null })).toBe(200)
          expect(steps).toHaveLength(4)
        } finally {
          delete admin.themes
        }
      })

      test("a list checkFeeds refuses is its 422, another key 400, another role 403 and a site without a row 404; none writes", async () => {
        await site("a")
        const patch = async (json: object, user = "ada") => {
          const response = await api("settings", { method: "PATCH", json: { version: 0, ...json }, user })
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
        for (const version of [undefined, null, "0", 0.5, -1])
          expect(await patch({ feeds, version })).toEqual([
            400,
            `version must be the version of the settings you opened, an integer (got ${JSON.stringify(version)})`,
          ])
        expect(await patch({ feeds: "x", version: 3 })).toEqual([409, changed(3, 0)])
        for (const user of ["bob", "cy", "dee"]) expect(await patch({ feeds }, user)).toEqual([403, "Forbidden"])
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
        type Shown = {
          version: number
          feeds: unknown[]
          webhooks: Array<{ id: string; url: string; events: string[] }>
        }
        const send = async (init: Parameters<typeof request>[1] = {}, as: AdminDeps = { ...deps, webhooks: true }) => {
          const response = await answerAdminApi(request("/admin/api/settings", { user: "ada", ...init }), as)
          return [response.status, (await response.json()) as Shown] as const
        }
        const patch = (version: number, json: object, user = "ada") =>
          send({ method: "PATCH", json: { version, ...json }, user })

        test("an admin saves them, and no answer holds a secret", async () => {
          await site("a")
          expect(await send()).toEqual([200, { version: 0, feeds: [], webhooks: [] }])
          const [status, saved] = await patch(0, { webhooks: [webhook] })
          const { id } = saved.webhooks[0]!
          expect([status, saved]).toEqual([
            200,
            { version: 1, feeds: [], webhooks: [{ id, url, events: ["published"] }] },
          ])
          expect(await send()).toEqual([200, saved])
          const kept = (await stored("a")) as { mailFrom: string; webhooks: Array<typeof webhook & { id: string }> }
          expect(kept).toEqual({ mailFrom: "a@a.test", webhooks: [{ ...webhook, id, secret: expect.any(String) }] })
          expect(JSON.stringify(kept)).not.toContain(SECRET)
          const moved = { id, url, events: ["deleted"] }
          expect(await patch(1, { feeds, webhooks: [moved] })).toEqual([200, { version: 2, feeds, webhooks: [moved] }])
          expect(await stored("a")).toEqual({
            mailFrom: "a@a.test",
            feeds,
            webhooks: [{ ...moved, secret: kept.webhooks[0]!.secret }],
          })
          expect(await db.sql`select id from cms_audit`).toHaveLength(2)
        })

        test("of two saves of one version the later is a 409 that writes nothing, so a replaced secret does not come back", async () => {
          await site("a")
          const [, { webhooks }] = await patch(0, { webhooks: [webhook] })
          const { id } = webhooks[0]!
          let replaced: unknown
          const overtaken = new Proxy(db, {
            get: (target, key) =>
              key === "batch" && !replaced
                ? async (statements: never) => {
                    const secret = `whsec_${btoa("n".repeat(32))}`
                    expect((await patch(1, { webhooks: [{ ...webhook, id, secret }] }))[0]).toBe(200)
                    replaced = await stored("a")
                    return target.batch(statements)
                  }
                : Reflect.get(target, key),
          })
          const late = { version: 1, feeds, webhooks: [{ id, url, events: ["published", "deleted"] }] }
          expect(await send({ method: "PATCH", json: late }, { ...deps, webhooks: true, db: () => overtaken })).toEqual(
            [409, { message: changed(1, 2) }] as never,
          )
          expect(await stored("a")).toEqual(replaced as never)
          expect(await db.sql`select id from cms_audit`).toHaveLength(2)
          expect((await patch(2, { webhooks: [] }))[0]).toBe(200)
          expect(await patch(2, { webhooks: late.webhooks })).toEqual([409, { message: changed(2, 3) }] as never)
        })

        test("a save answers what it wrote, also when a later one has changed it by then", async () => {
          await site("a")
          let later: unknown
          const followed = new Proxy(db, {
            get: (target, key) =>
              key === "batch"
                ? async (statements: never) => {
                    const written = await target.batch(statements)
                    later = await patch(1, { feeds: [], webhooks: [] })
                    return written
                  }
                : Reflect.get(target, key),
          })
          const [status, saved] = await send(
            { method: "PATCH", json: { version: 0, feeds, webhooks: [webhook] } },
            { ...deps, webhooks: true, db: () => followed },
          )
          expect([status, saved]).toEqual([
            200,
            { version: 1, feeds, webhooks: [{ id: expect.any(String), url, events: ["published"] }] },
          ])
          expect(later).toEqual([200, { version: 2, feeds: [], webhooks: [] }])
        })

        test("a member who is not an admin neither reads nor writes them; a refused save writes nothing", async () => {
          await site("a")
          expect(await send({ user: "bob" })).toEqual([200, { version: 0, feeds: [] }] as never)
          expect(await patch(0, { webhooks: [webhook] }, "bob")).toEqual([403, FORBIDDEN] as never)
          expect(await patch(0, { feeds, webhooks: [{ ...webhook, url: "http://a.example.com/t0ken" }] })).toEqual([
            422,
            { message: "settings.webhooks[0].url cannot be used: http: is not https:" },
          ] as never)
          expect(await stored("a")).toEqual({ mailFrom: "a@a.test" })
        })

        test("the id of another site's webhook is refused", async () => {
          await site("a")
          await site("b")
          const [, { webhooks }] = await patch(0, { webhooks: [webhook] })
          const headers = { "x-tenant": "b" }
          const json = { version: 0, webhooks: [{ ...webhook, id: webhooks[0]!.id }] }
          expect(await send({ method: "PATCH", json, user: "grace", headers })).toEqual([
            422,
            { message: "settings.webhooks[0].id is not a webhook of this site" },
          ] as never)
        })

        test("without @hamur/notifications they are not read, and a save is 409", async () => {
          await site("a")
          expect(await send({}, deps)).toEqual([200, { version: 0, feeds: [] }] as never)
          expect(await send({ method: "PATCH", json: { version: 0, webhooks: [] } }, deps)).toEqual([
            409,
            { message: WEBHOOKS_NEED },
          ] as never)
        })
      })

      test("a save follows the write rules: another origin is 403, a form 415", async () => {
        await site("a")
        const send = (headers: Record<string, string>) =>
          api("settings", { method: "PATCH", headers, body: JSON.stringify({ version: 0, feeds }) })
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
        const page = await answerAdminPage(event, {
          ...deps,
          blocks: { list: [{ name: "callout", schema: {}, props: [] }], schemas: {} },
        })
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
        expect(state).toEqual({
          base: "/admin",
          user: "ada",
          can: [...SITE_ACTIONS],
          collections: admin.collections,
          files: ["pages"],
          noInvites: expect.stringContaining("set cms.users in hamur.config.ts"),
          blocks: [{ name: "callout", schema: {}, props: [] }],
        })
      })

      test("the shell's state cannot close its script, and without admin-dist it has no script", () => {
        const html = adminShell(
          { ...admin, assets: { styles: [] } },
          { base: "/admin", user: "</script><script>alert(1)</script>", can: [], collections: [], blocks: [] },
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
        await insert("f", { title: "Émile and the fifty-first byte of a title nobody would type by hand" })
        const searched = (text: string) => ids(`?text=${encodeURIComponent(text)}`)
        expect(await searched("Émile")).toEqual(["f"])
        expect(await searched("Émile AND the fifty-first byte of a title nobody would type")).toEqual(["f"])
        expect(await searched("_")).toEqual([])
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

    describe("Live preview", () => {
      const ask = async (init: Parameters<typeof request>[1], more: Partial<AdminDeps> = {}) => {
        const event = request("/admin/api/preview", { user: "ada", ...init })
        await readDraftMode(event, { buildId: "b1", dev: false, path: "/" })
        const response = await answerAdminApi(event, { ...deps, ...more })
        await flushSignedCookies(event)
        const cookie = event.response.headers.getSetCookie().find((one) => one.startsWith(`${DRAFT_COOKIE}=`))
        return { status: response.status, json: await response.json(), cookie }
      }
      const open = (json: object, more?: Partial<AdminDeps>, user = "ada") => ask({ method: "POST", json, user }, more)

      test("turns draft mode on and answers the entry's page, or the one a path names; closing it turns draft mode off", async () => {
        await insert("a b")
        const own = await open({ collection: "posts", id: "a b" })
        expect([own.status, own.json]).toEqual([200, { url: "/a%20b" }])
        expect(own.cookie).toMatch(/=[^;]+;.*HttpOnly/i)
        expect((await open({ collection: "posts", id: "a b", path: "/list?page=2" })).json).toEqual({
          url: "/list?page=2",
        })
        const closed = await ask({ method: "DELETE", json: {} })
        expect([closed.status, closed.json]).toEqual([200, {}])
        expect(closed.cookie).toMatch(/^[^=]+=;/)
      })

      test("a refusal sets no cookie: no such entry, the trash, a page that is none of this address, a body that names no entry", async () => {
        await insert("hello")
        await insert("gone", { trashed_at: at(1) })
        await insert("theirs", {}, "b")
        const elsewhere: Partial<AdminDeps> = {
          locales: {
            list: [{ code: "fr" }],
            defaultLocale: "fr",
            localePath: async () => "https://example.fr/hello",
          },
        }
        await insert("bonjour", { locale: "fr" })
        const refused = async (answer: ReturnType<typeof open>) => {
          const { status, json, cookie } = await answer
          return [status, (json as { message: string }).message, cookie]
        }
        expect(await refused(open({ collection: "posts", id: "theirs" }))).toEqual([
          404,
          'no entry "theirs" in collection "posts" on this site',
          undefined,
        ])
        expect((await refused(open({ collection: "posts", id: "gone" })))[0]).toBe(409)
        expect(await refused(open({ collection: "posts", id: "bonjour" }, elsewhere))).toEqual([
          409,
          'posts/bonjour is shown at https://example.fr, and the live preview opens pages of this address only; use "Share preview"',
          undefined,
        ])
        expect((await refused(open({ collection: "posts", id: "hello", path: "https://x.example/" })))[0]).toBe(400)
        expect(await refused(open({ collection: "posts" }))).toEqual([
          400,
          "id must be a string (got undefined)",
          undefined,
        ])
        expect(await refused(open({ id: "hello" }))).toEqual([
          400,
          "collection must be a string (got undefined)",
          undefined,
        ])
        expect((await refused(open({ collection: "posts", id: "hello" }, {}, "grace")))[0]).toBe(403)
        const separate = { admin: { ...admin, separate: true } }
        expect(await refused(open({ collection: "posts", id: "hello" }, separate))).toEqual([
          409,
          NO_PREVIEW,
          undefined,
        ])
        expect((await ask({ method: "GET" })).status).toBe(404)
      })

      test("a member whom a policy keeps from the draft gets no draft mode", async () => {
        await insert("theirs")
        await policies({
          "closed.cedar": `@id("closed") forbid (principal, action == Cms::Action::"readDrafts", resource is Cms::Entry) when { resource.status == "draft" };`,
        })
        try {
          const { status, json, cookie } = await open({ collection: "posts", id: "theirs" })
          expect([status, json, cookie]).toEqual([403, FORBIDDEN, undefined])
        } finally {
          await policies()
        }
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
        const through = (more: Partial<Parameters<typeof createServerI18n>[0]>): SiteLocales => {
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
          return {
            list: [{ code: "en" }, { code: "fr" }],
            defaultLocale: "en",
            localePath: async (event, path, code) => localePathOf(server, event, path, code as "en"),
          }
        }
        const prefixed = through({})
        const onDomain = through({
          copies: [],
          routes: { page: { en: "/**:path", fr: "/**:path" } },
          domains: { en: SITE, fr: "https://example.fr" },
        })
        expect((await at("c/posts/a%20b", {})).page).toBe("/site/a%20b")
        expect((await at("c/posts/a%20b", { locales: prefixed })).page).toBe("/site/fr/a%20b")
        expect((await at("c/posts/fr%2Ffull", { locales: prefixed })).page).toBe("/site/fr/full")
        expect((await at("c/posts/home", { locales: prefixed })).page).toBe("/site/home")
        expect((await at("c/posts/plain", { locales: prefixed })).page).toBeNull()
        expect((await at("c/posts/a%20b", { locales: onDomain })).page).toBe("https://example.fr/site/a%20b")
        expect((await at("c/authors/x", { locales: prefixed })).page).toBeNull()
        const shared = async (locales: SiteLocales) => (await at("c/posts/a%20b/preview", { locales }, "POST")).url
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
        await db.exec("update cms_entries set locale = 'en'")
        const locales: SiteLocales = {
          list: [{ code: "en" }],
          defaultLocale: "en",
          localePath: async (_event, path) => path,
        }
        for (const [id, baseURL] of [
          ["outside", "/"],
          ["outside", "/site/"],
          ["dots", "/"],
        ] as const)
          for (const more of [{}, { locales }]) {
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
      const as =
        (user: string) =>
        async (path: string, method: string, json: unknown): Promise<[number, unknown]> => {
          const response = await api(path, { user, method, json })
          return [response.status, await response.json()]
        }

      test("an editor publishes, saves and unpublishes another member's entry, and no admin has to", async () => {
        await insert("d", { author: "cy" })
        const bob = as("bob")
        expect(await bob("c/posts/d/publish", "POST", { version: 1 })).toEqual([
          200,
          { version: 2, status: "published" },
        ])
        expect(await bob("c/posts/d", "PATCH", { version: 2, data: { title: "E" } })).toEqual([200, { version: 3 }])
        expect(await bob("c/posts/d/unpublish", "POST", { version: 3 })).toEqual([200, { version: 4, status: "draft" }])
        expect(await bob("c/posts/d", "DELETE", { version: 4 })).toEqual([200, { version: 5 }])
      })

      test("an author publishes and saves the author's own entry, and another's is the policy's 403, which writes nothing", async () => {
        const cy = as("cy")
        expect(await cy("c/posts", "POST", { id: "own", data: { title: "D" } })).toEqual([
          201,
          { id: "own", version: 1 },
        ])
        expect(await cy("c/posts/own/publish", "POST", { version: 1 })).toEqual([
          200,
          { version: 2, status: "published" },
        ])
        expect(await cy("c/posts/own", "PATCH", { version: 2, data: { title: "E" } })).toEqual([200, { version: 3 }])
        await insert("live", { status: "published", published_at: at(0) })
        expect(await cy("c/posts/live", "PATCH", { version: 1, data: { title: "F" } })).toEqual([403, FORBIDDEN])
        expect(await (await api("c/posts/live")).json()).toMatchObject({ version: 1 })
      })

      test("a contributor saves and trashes the contributor's own draft; a publish, a schedule and a save once it is published are 403", async () => {
        const dee = as("dee")
        expect((await dee("c/posts", "POST", { id: "d", data: { title: "D" } }))[0]).toBe(201)
        expect(await dee("c/posts/d", "PATCH", { version: 1, data: { title: "E" } })).toEqual([200, { version: 2 }])
        const later = new Date(Date.now() + DAY).toISOString()
        expect(await dee("c/posts/d/publish", "POST", { version: 2 })).toEqual([403, FORBIDDEN])
        expect(await dee("c/posts/d/publish", "POST", { version: 2, at: later })).toEqual([403, FORBIDDEN])
        expect((await as("bob")("c/posts/d/publish", "POST", { version: 2 }))[0]).toBe(200)
        expect(await dee("c/posts/d", "PATCH", { version: 3, data: { title: "F" } })).toEqual([403, FORBIDDEN])
        expect(await dee("c/posts/d", "DELETE", { version: 3 })).toEqual([403, FORBIDDEN])
      })

      test("a file entry no one edited has no author: an editor saves over it, an author does not", async () => {
        const file = { collection: "posts", id: "intro", path: "/intro", title: "Intro" } as unknown as ContentEntry
        appFiles = { collections: ["posts"], files: async () => [file] }
        const mixed: AdminDeps = { ...deps, mixed: { ...appFiles, maxRows: 5 } }
        const save = async (user: string) =>
          (
            await answerAdminApi(
              request("/admin/api/c/posts/intro", {
                user,
                method: "PATCH",
                json: { version: 0, data: { title: "E" } },
              }),
              mixed,
            )
          ).status
        expect(await save("cy")).toBe(403)
        expect(await save("bob")).toBe(200)
      })
    })

    describe("a review", () => {
      const USERS: CmsUser[] = [
        { id: "ada", name: "Ada", email: "ada@a.test" },
        { id: "bob", name: "Bob", email: "bob@a.test" },
        { id: "dee", email: "dee@a.test" },
      ]
      let told: Array<[string[], ReviewNotice]> = []
      const reviewing: AdminDeps = {
        ...deps,
        users: async (ids) => USERS.filter(({ id }) => ids.includes(id)),
        tellReview: async (to, notice) => void told.push([to.map(({ email, id }) => email ?? id), notice]),
      }
      const send = async (user: string, path: string, json?: unknown, method = json ? "POST" : "GET") => {
        const init = { user, method, ...(json ? { json } : {}) }
        const response = await answerAdminApi(request(`/admin/api/${path}`, init), reviewing)
        return [response.status, await response.json()] as [number, Record<string, unknown>]
      }
      const draft = () => send("dee", "c/posts", { id: "d", path: "/d", data: { title: "The <draft>" } })
      const ask = (version: number) => send("dee", "c/posts/d/review", { version, review: "requested" })
      const role = (user: string, name: string) =>
        db.run`update cms_memberships set role = ${name} where tenant_id = 'a' and user_id = ${user}`
      beforeEach(() => {
        told = []
      })

      test("a contributor asks, an editor sends it back with a note and approves what was asked last; each is told once", async () => {
        await draft()
        expect((await send("dee", "c/posts/d"))[1]).toMatchObject({
          review: null,
          may: { publish: false, schedule: false },
        })
        expect(await ask(1)).toEqual([200, { version: 2, review: "requested" }])
        const notice = {
          site: "a",
          siteName: "Site A",
          collection: "posts",
          id: "d",
          title: "The <draft>",
          url: "https://a.test/admin/c/posts/d",
        }
        expect(told).toEqual([
          [["ada@a.test", "bob@a.test"], { ...notice, kind: "requested", version: 2, by: { id: "dee" } }],
        ])
        expect((await send("bob", "c/posts/d"))[1]).toMatchObject({
          review: { state: "requested", by: { id: "dee" } },
          may: { publish: true, schedule: true },
        })
        told = []
        expect(await send("bob", "c/posts/d/review", { version: 2, review: "changes", note: " Shorter " })).toEqual([
          200,
          { version: 3, review: "changes" },
        ])
        const by = { id: "bob", name: "Bob" }
        expect(told).toEqual([[["dee@a.test"], { ...notice, kind: "changes", version: 3, by, note: "Shorter" }]])
        expect((await send("dee", "c/posts/d"))[1]).toMatchObject({
          review: { state: "changes", by, note: "Shorter" },
        })
        expect((await ask(3))[0]).toBe(200)
        expect((await send("dee", "c/posts/d", { version: 4, data: { title: "E" } }, "PATCH"))[0]).toBe(200)
        told = []
        expect(await send("bob", "c/posts/d/publish", { version: 4 })).toEqual([409, { message: CHANGED(4, 5) }])
        expect(told).toEqual([])
        expect(await send("bob", "c/posts/d/publish", { version: 5 })).toEqual([
          200,
          { version: 6, status: "published" },
        ])
        expect(told).toEqual([[["dee@a.test"], { ...notice, kind: "approved", version: 6, by, title: "E" }]])
        expect((await send("bob", "c/posts/d"))[1]).toMatchObject({ review: null })
        expect((await send("bob", "c/posts/d/unpublish", { version: 6 }))[0]).toBe(200)
        expect((await send("bob", "c/posts/d/publish", { version: 7 }))[0]).toBe(200)
        expect(told).toHaveLength(1)
      })

      test("what was approved for later is what is published: who may not schedule an entry does not save it meanwhile", async () => {
        await db.run`${statement(
          (bind, dialect) =>
            `insert into cms_tenants (id, slug, name, status, settings, created_at) values ('a', 'a', 'a', 'active', ${bindJson(bind, dialect, { timeZone: "Europe/Istanbul" })}, ${bind(new Date())})`,
        )}`
        try {
          await policies({ "posts.cedar": await sample("posts.cedar") })
          expect((await send("cy", "c/posts", { id: "p", data: { title: "P" } }))[0]).toBe(201)
          expect((await send("cy", "c/posts/p/review", { version: 1, review: "requested" }))[0]).toBe(200)
          const at = "2999-01-01T09:30:00.000Z"
          expect(await send("bob", "c/posts/p/publish", { version: 2, at })).toEqual([
            200,
            { version: 3, status: "scheduled" },
          ])
          expect(told.at(-1)).toMatchObject([
            ["cy"],
            { kind: "approved", publishAt: "2999-01-01 12:30 Europe/Istanbul" },
          ])
          expect(await send("cy", "c/posts/p", { version: 3, data: { title: "Q" } }, "PATCH")).toEqual([403, FORBIDDEN])
          expect(await send("cy", "c/posts/p/revisions", { version: 3, revision: 1 })).toEqual([403, FORBIDDEN])
          expect((await send("bob", "c/posts/p", { version: 3, data: { title: "R" } }, "PATCH"))[0]).toBe(200)
        } finally {
          await policies()
        }
      })

      test("an answer is told to the one whose ask it answers, not to one who asked after it", async () => {
        await draft()
        expect((await ask(1))[0]).toBe(200)
        told = []
        let hasAsked = false
        const overtaken: AdminDeps = {
          ...reviewing,
          announce: async () => {
            if (hasAsked) return
            hasAsked = true
            expect((await send("ada", "c/posts/d/review", { version: 3, review: "requested" }))[0]).toBe(200)
          },
        }
        const json = { version: 2, review: "changes", note: "No" }
        const { status } = await answerAdminApi(
          request("/admin/api/c/posts/d/review", { user: "bob", method: "POST", json }),
          overtaken,
        )
        expect(status).toBe(200)
        expect(told.map(([to, { kind, version }]) => [to, kind, version])).toEqual([
          [["bob@a.test"], "requested", 4],
          [["dee@a.test"], "changes", 3],
        ])
      })

      test("an ask reaches who may publish the entry past a whole page of members who may not", async () => {
        const ids = Array.from({ length: REVIEWERS }, (_, index) => `admin-${index}`)
        try {
          for (const id of ids)
            await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', ${id}, 'admin', ${new Date()})`
          await policies({
            "posts.cedar": `forbid (principal is Cms::User, action == Cms::Action::"publish", resource) when { principal.role == "admin" };`,
          })
          await draft()
          expect((await ask(1))[0]).toBe(200)
          expect(told.map(([to]) => to)).toEqual([["bob@a.test"]])
        } finally {
          await policies()
          await db.run`delete from cms_memberships where tenant_id = 'a' and user_id like 'admin-%'`
        }
      })

      test("a reviewer who lost the role approves nothing and is told nothing, and neither is an asker who left", async () => {
        await draft()
        try {
          await role("bob", "contributor")
          expect((await ask(1))[0]).toBe(200)
          expect(told.map(([to]) => to)).toEqual([["ada@a.test"]])
          expect(await send("bob", "c/posts/d/publish", { version: 2 })).toEqual([403, FORBIDDEN])
          expect(await send("bob", "c/posts/d/review", { version: 2, review: "changes", note: "No" })).toEqual([
            403,
            FORBIDDEN,
          ])
          await db.run`delete from cms_memberships where tenant_id = 'a' and user_id = 'dee'`
          expect((await send("ada", "c/posts/d/publish", { version: 2 }))[0]).toBe(200)
          expect(told).toHaveLength(1)
        } finally {
          await role("bob", "editor")
          await db.run`delete from cms_memberships where tenant_id = 'a' and user_id = 'dee'`
          await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'dee', 'contributor', ${new Date()})`
        }
      })

      test("a write that is stored answers as stored when the files or the notification fail after it", async () => {
        const lines: string[] = []
        const previous = useLogger()
        setServerLogger(createLogger({ sink: { write: ({ msg }) => void lines.push(msg) } }))
        let isDown = false
        const broken: AdminDeps = {
          ...reviewing,
          mixed: {
            collections: ["posts"],
            files: async () => {
              if (isDown) throw new Error("the files cannot be read")
              return []
            },
            maxRows: 50,
          },
          announce: async () => void (isDown = true),
        }
        const post = async (path: string, json: unknown, given: AdminDeps) => {
          isDown = false
          const { status } = await answerAdminApi(
            request(`/admin/api/c/posts/d/${path}`, { user: "bob", method: "POST", json }),
            given,
          )
          return status
        }
        const down: AdminDeps = { ...reviewing, tellReview: () => Promise.reject(new Error("the mail is down")) }
        try {
          await draft()
          expect((await ask(1))[0]).toBe(200)
          told = []
          expect(await post("review", { version: 2, review: "changes", note: "No" }, broken)).toBe(200)
          expect((await ask(3))[0]).toBe(200)
          told = []
          expect(await post("publish", { version: 4 }, down)).toBe(200)
          expect(await post("unpublish", { version: 5 }, reviewing)).toBe(200)
          expect((await ask(6))[0]).toBe(200)
          told = []
          expect(await post("publish", { version: 7 }, broken)).toBe(200)
        } finally {
          setServerLogger(previous)
        }
        expect(told).toEqual([])
        expect(lines.filter((line) => line.startsWith("cms: the review"))).toEqual(
          Array(3).fill("cms: the review of posts/d of a was written but nobody was told"),
        )
      })

      test("a review needs a state it knows and a note, word for word", async () => {
        await draft()
        expect(await send("bob", "c/posts/d/review", { version: 1, review: "approved" })).toEqual([
          400,
          { message: 'review must be "requested" or "changes" (got "approved")' },
        ])
        for (const note of [undefined, "  ", "x".repeat(2001), "a\0b", 5])
          expect(await send("bob", "c/posts/d/review", { version: 1, review: "changes", note })).toEqual([
            400,
            { message: "note must be a text of 1 to 2000 characters that says what to change" },
          ])
        expect(await send("bob", "c/posts/d/review", { version: 1, review: "changes", note: "No" })).toEqual([
          409,
          { message: "posts/d does not wait for a review" },
        ])
      })
    })

    describe("the dates of an entry", () => {
      const move = async (json: unknown, id = "e") => {
        const response = await api(`c/posts/${id}/schedule`, { method: "POST", json })
        return [response.status, await response.json()]
      }

      test("a schedule without a date, a date without its offset and an end before the publish time are 400", async () => {
        await insert("e")
        const [at, until] = ["2999-01-02T00:00:00.000Z", "2999-01-01T00:00:00.000Z"]
        const publish = await api("c/posts/e/publish", { method: "POST", json: { version: 1, at, until } })
        expect([publish.status, await publish.json()]).toEqual([
          400,
          { message: `until must be later than at, ${at} (got ${until})` },
        ])
        expect((await api("c/posts/e/publish", { method: "POST", json: { version: 1, at } })).status).toBe(200)
        expect(await move({ version: 2 })).toEqual([400, { message: "at or until must be sent: the date to move" }])
        for (const local of ["2999-01-02T09:00", "2999-01-02 09:00", "2999-01-02 09:00:00.000", "Jan 2 2999 09:00"])
          expect(await move({ version: 2, at: local })).toEqual([
            400,
            { message: `at must end in its offset, such as "2026-03-29T09:00:00Z" (got "${local}")` },
          ])
        for (const [key, day] of [
          ["at", "2999-02-30T09:00:00Z"],
          ["until", "2999-04-31"],
        ] as const)
          expect(await move({ version: 2, [key]: day })).toEqual([
            400,
            { message: `${key} must be an ISO date (got "${day}")` },
          ])
        expect(await move({ version: 2, at: "2999-01-03T00:00:00+03:00" })).toEqual([
          200,
          { version: 3, status: "scheduled" },
        ])
        expect(await (await api("c/posts/e")).json()).toMatchObject({ publishedAt: "2999-01-02T21:00:00.000Z" })
        const { items } = (await (await api("c/posts")).json()) as { items: unknown[] }
        expect(items).toMatchObject([{ publishedAt: "2999-01-02T21:00:00.000Z", unpublishAt: null }])
      })

      test("an end on a live entry asks Cms::unpublish too, and a new one on an ended entry Cms::publish", async () => {
        const until = "2999-01-01T00:00:00.000Z"
        const ended = () => db.run`update cms_entries set unpublish_at = ${at(1)} where id = 'ended'`
        const as = async (id: string, json: unknown) =>
          (await api(`c/posts/${id}/schedule`, { user: "bob", method: "POST", json })).status
        const without = (action: string) =>
          policies({
            "own.cedar": `@id("own") forbid (principal, action == Cms::Action::"${action}", resource) when { principal.role == "editor" };`,
          })
        await insert("live", { status: "published", published_at: at(0) })
        await insert("due", { status: "scheduled", published_at: at(0) })
        await insert("ended", { status: "published", published_at: at(0) })
        await insert("later", { status: "scheduled", published_at: new Date("2998-01-01T00:00:00Z") })
        await ended()
        try {
          await without("unpublish")
          expect(await as("live", { version: 1, until })).toBe(403)
          expect(await as("due", { version: 1, until })).toBe(403)
          expect(await as("live", { version: 1, until: null })).toBe(200)
          expect(await as("later", { version: 1, until })).toBe(200)
          await without("publish")
          expect(await as("ended", { version: 1, until: null })).toBe(403)
          expect(await as("ended", { version: 1, until })).toBe(403)
          expect(await as("live", { version: 2, until })).toBe(200)
        } finally {
          await policies()
        }
        expect(await as("ended", { version: 1, until })).toBe(200)
      })

      test("the end of a published entry moves, and one in the trash, another site's or changed meanwhile does not", async () => {
        await insert("e", { status: "published", published_at: at(0) })
        await insert("gone", { status: "published", published_at: at(0), trashed_at: at(1) })
        await insert("theirs", { status: "published", published_at: at(0) }, "b")
        const until = "2999-01-01T00:00:00.000Z"
        expect(await move({ version: 1, until })).toEqual([200, { version: 2, status: "published" }])
        expect(await move({ version: 1, until })).toEqual([409, { message: CHANGED(1, 2) }])
        expect(await move({ version: 2, until: null })).toEqual([200, { version: 3, status: "published" }])
        expect((await move({ version: 1, until }, "gone"))[0]).toBe(409)
        expect(await move({ version: 1, until }, "theirs")).toEqual([404, { message: "posts/theirs does not exist" }])
        const { items } = (await (await api("audit?action=reschedule")).json()) as {
          items: Array<{ entry: string; version: number; detail: unknown }>
        }
        expect(
          items.toSorted((a, b) => a.version - b.version).map(({ entry, version, detail }) => [entry, version, detail]),
        ).toEqual([
          ["posts/e", 2, { until }],
          ["posts/e", 3, { until: null }],
        ])
      })
    })

    describe("a write is decided on the state it changes", () => {
      const open = (user: string, path: string, method: string, json: unknown, meanwhile: () => Promise<unknown>) => {
        const body = new ReadableStream<Uint8Array>(
          {
            async pull(controller) {
              await meanwhile()
              controller.enqueue(new TextEncoder().encode(JSON.stringify(json)))
              controller.close()
            },
          },
          { highWaterMark: 0 },
        )
        const headers = { "content-type": "application/json" }
        return api(path, { user, method, headers, body, duplex: "half" } as Parameters<typeof request>[1])
      }
      const refusal = async (response: Response) => [response.status, await response.json()]
      const publish = () => api("c/posts/d/publish", { user: "bob", method: "POST", json: { version: 1 } })

      test.each([
        ["PATCH", "c/posts/d", { version: 2, data: { title: "E" } }],
        ["DELETE", "c/posts/d", { version: 2 }],
      ])("a %s whose body comes after the draft was published is the policy's 403", async (method, path, json) => {
        await insert("d", { author: "dee" })
        expect(await refusal(await open("dee", path, method, json, publish))).toEqual([403, FORBIDDEN])
        expect(await (await api("c/posts/d")).json()).toMatchObject({
          version: 2,
          trashed: false,
          entry: { data: { title: "d" } },
        })
      })

      test("a version the entry does not have yet is the 409, even when a write reaches it before the save does", async () => {
        await insert("d", { author: "dee" })
        const schemas = {
          posts: {
            "~standard": {
              ...titled["~standard"],
              validate: async (value: unknown) => {
                await publish()
                return { value }
              },
            },
          } as StandardSchemaV1,
        }
        const saved = await answerAdminApi(
          request("/admin/api/c/posts/d", {
            user: "dee",
            method: "PATCH",
            json: { version: 2, data: { title: "E" } },
          }),
          { ...deps, schemas },
        )
        expect(await refusal(saved)).toEqual([409, { message: CHANGED(2, 1) }])
        expect(await (await api("c/posts/d")).json()).toMatchObject({ entry: { data: { title: "d" } } })
      })

      test("an entry that changes while it is checked is not answered: what the policy saw is not what was read", async () => {
        const meanwhile = (change: () => Promise<unknown>): Database =>
          new Proxy(db, {
            get(target, key) {
              const value = Reflect.get(target, key) as unknown
              if (key !== "first") return typeof value === "function" ? value.bind(target) : value
              return async (strings: TemplateStringsArray, ...values: never[]) => {
                const row = await target.first(strings, ...values)
                if (strings.join("").includes("data, body, version")) await change()
                return row
              }
            },
          })
        const ask = (path: string, init: Parameters<typeof request>[1], change: () => Promise<unknown>) =>
          answerAdminApi(request(`/admin/api/${path}`, { user: "dee", ...init }), {
            ...deps,
            db: () => meanwhile(change),
          })
        const open = async () =>
          void (await db.run`update cms_entries set status = 'published', version = 2 where tenant_id = 'a' and id = 'theirs'`)
        await policies({
          "closed.cedar": `@id("closed") forbid (principal, action == Cms::Action::"readDrafts", resource is Cms::Entry) when { resource.status == "draft" };`,
        })
        for (const [path, init] of [
          ["c/posts/theirs", {}],
          ["c/posts/theirs/preview", { method: "POST", json: { path: "/hello" } }],
        ] as const) {
          await insert("theirs")
          expect(await refusal(await ask(path, init, async () => {}))).toEqual([403, FORBIDDEN])
          expect(await refusal(await ask(path, init, open))).toEqual([409, { message: CHANGED(1, 2) }])
          await db.run`delete from cms_entries where tenant_id = 'a' and id = 'theirs'`
        }
        await policies()
      })

      test("a member whose role is taken while the body is on its way may no longer write", async () => {
        const demote = async () =>
          void (await db.run`update cms_memberships set role = 'author' where tenant_id = 'a' and user_id = 'bob'`)
        try {
          const menu = { name: "late", items: [] }
          expect(await refusal(await open("bob", "menus", "POST", menu, demote))).toEqual([403, FORBIDDEN])
        } finally {
          await db.run`update cms_memberships set role = 'editor' where tenant_id = 'a' and user_id = 'bob'`
        }
      })
    })

    describe("the trash, the revisions and the audit log", () => {
      const own: AdminDeps = { ...deps, users: async () => [{ id: "ada", name: "Ada", email: "ada@a.test" }] }
      const send = (path: string, init: Parameters<typeof request>[1] = {}, given = own) =>
        answerAdminApi(request(`/admin/api/${path}`, { user: "ada", ...init }), given)
      const asked = async (path: string, init?: Parameters<typeof send>[1], given?: AdminDeps) => {
        const response = await send(path, init, given)
        return [response.status, await response.json()] as [number, Record<string, unknown>]
      }
      const items = async <T = Record<string, unknown>>(path: string, init?: Parameters<typeof send>[1]) =>
        (await asked(path, init))[1].items as T[]
      const post = (json: unknown, user = "ada") => ({ method: "POST", json, user })
      const body = (...texts: string[]) => ["root", {}, ...texts.map((text) => ["p", {}, text])]
      const clear = async () => {
        for (const table of ["cms_menus", "cms_redirects", "cms_media"]) await db.exec(`delete from ${table}`)
      }
      beforeEach(clear)
      afterAll(clear)

      test("the trash lists the entries of every collection of the site alone, with what each role may do there", async () => {
        await insert("gone", { trashed_at: at(2), author: "dee" })
        await insert("old", { collection: "authors", trashed_at: at(1) })
        await insert("kept")
        await insert("theirs", { trashed_at: at(3) }, "b")
        const seen = async (user: string) =>
          (
            await items<{ collection: string; id: string; may: { restore: boolean; delete: boolean } }>("trash", {
              user,
            })
          ).map(({ collection, id, may }) => [`${collection}/${id}`, may.restore, may.delete])
        for (const user of ["ada", "bob"])
          expect(await seen(user)).toEqual([
            ["posts/gone", true, true],
            ["authors/old", true, true],
          ])
        expect(await seen("cy")).toEqual([
          ["posts/gone", false, false],
          ["authors/old", false, false],
        ])
        expect(await seen("dee")).toEqual([
          ["posts/gone", true, false],
          ["authors/old", false, false],
        ])
        expect(await asked("c/posts/gone/restore", post({ version: 1 }, "cy"))).toEqual([403, FORBIDDEN])
        expect(await asked("c/posts/gone/restore", post({ version: 4 }))).toEqual([409, { message: CHANGED(4, 1) }])
        expect((await asked("c/posts/gone/restore", post({ version: 1 }, "dee")))[0]).toBe(200)
        expect(await asked("c/authors/old/delete", post({ version: 1 }, "cy"))).toEqual([403, FORBIDDEN])
        expect(await asked("c/authors/old/delete", post({ version: 1 }, "bob"))).toEqual([200, { id: "old" }])
        expect(await seen("ada")).toEqual([])
        expect(await items("trash", { user: "grace", headers: { "x-tenant": "b" } })).toMatchObject([{ id: "theirs" }])
      })

      test("a long trash is read by cursor, each entry once", async () => {
        const names = Array.from({ length: PAGE_SIZE + 1 }, (_, index) => `e${String(index).padStart(2, "0")}`)
        for (const name of names) await insert(name, { trashed_at: at(1) })
        const [, first] = await asked("trash")
        const [, second] = await asked(`trash?cursor=${encodeURIComponent(String(first.nextCursor))}`)
        const ids = [first, second].map((page) => (page.items as Array<{ id: string }>).map(({ id }) => id))
        expect(ids).toEqual([names.slice(0, PAGE_SIZE), names.slice(PAGE_SIZE)])
        expect(second.nextCursor).toBeNull()
        expect(await asked("trash?cursor=x")).toEqual([400, { message: "cursor must be a cursor this API returned" }])
      })

      test("two revisions are told apart by field and block, and a restore of one is a new version", async () => {
        const made = { id: "a", path: "/a", data: { title: "One" }, body: body("Hello") }
        expect((await asked("c/posts", post(made)))[0]).toBe(201)
        const change = { version: 1, data: { title: "Two" }, body: body("Hello there", "More") }
        expect((await asked("c/posts/a", { method: "PATCH", json: change, user: "bob" }))[0]).toBe(200)
        expect(await items("c/posts/a/revisions")).toMatchObject([
          { version: 2, action: "update", status: "draft", author: { id: "bob" } },
          { version: 1, action: "create", status: "draft", author: { id: "ada", name: "Ada" } },
        ])
        expect(JSON.stringify(await items("c/posts/a/revisions"))).not.toContain("ada@a.test")
        expect(await asked("c/posts/a/differences?from=1")).toEqual([
          200,
          {
            from: 1,
            to: 2,
            items: [
              { label: "title", change: "changed", before: "One", after: "Two" },
              { label: "Body › 1. Paragraph", change: "changed", before: "Hello", after: "Hello there" },
              { label: "Body › 2. Paragraph", change: "added", after: "More" },
            ],
          },
        ])
        expect(await asked("c/posts/a/revisions", post({ version: 2, revision: 1 }, "cy"))).toEqual([403, FORBIDDEN])
        expect((await asked("c/posts/a/revisions", post({ version: 2, revision: 1 })))[1]).toMatchObject({ version: 3 })
        expect((await asked("c/posts/a"))[1]).toMatchObject({
          version: 3,
          entry: { data: { title: "One" }, body: body("Hello") },
        })
        expect((await items("c/posts/a/revisions"))[0]).toMatchObject({ version: 3, action: "update", revision: 1 })
        expect((await asked("c/posts/a/differences?from=1&to=3"))[1].items).toEqual([])
      })

      test("a restore of a revision is refused when the entry changed, the version is none or the schema no longer takes it", async () => {
        await asked("c/posts", post({ id: "a", path: "/a", data: { title: "Long" } }))
        await asked("c/posts/a", { method: "PATCH", json: { version: 1, data: { title: "Hi" } } })
        expect(await asked("c/posts/a/revisions", post({ version: 1, revision: 1 }))).toEqual([
          409,
          { message: CHANGED(1, 2) },
        ])
        expect(await asked("c/posts/a/revisions", post({ version: 2, revision: 9 }))).toEqual([
          404,
          { message: "posts/a has no revision 9" },
        ])
        expect((await asked("c/posts/a/revisions", post({ version: 2 })))[0]).toBe(400)
        const short = jsonSchema({ type: "object", properties: { title: { type: "string", maxLength: 2 } } })
        const strict: AdminDeps = { ...own, schemas: { posts: short } }
        const [status, refused] = await asked("c/posts/a/revisions", post({ version: 2, revision: 1 }), strict)
        expect([status, refused.issues]).toEqual([422, [{ message: "Must be at most 2 characters", path: ["title"] }]])
        for (const path of ["c/posts/a/revisions", "c/posts/a/differences?from=1", "c/gone/a/revisions"])
          expect((await asked(path, { user: "grace", headers: { "x-tenant": "b" } }))[0]).toBe(404)
      })

      test("an entry made again under the id of a deleted one does not show the revisions of that one", async () => {
        await asked("c/posts", post({ id: "a", path: "/a", data: { title: "Secret" } }))
        await asked("c/posts/a", { method: "DELETE", json: { version: 1 } })
        expect((await asked("c/posts/a/delete", post({ version: 2 })))[0]).toBe(200)
        await Bun.sleep(5)
        expect((await asked("c/posts", post({ id: "a", path: "/a", data: { title: "New" } })))[0]).toBe(201)
        expect(await items("c/posts/a/revisions")).toMatchObject([{ action: "create" }])
        expect((await asked("c/posts/a/differences?from=1"))[0]).toBe(404)
      })

      test("a file of a revision is named as the library has it now, in the trash or gone", async () => {
        const cover = crypto.randomUUID()
        const properties = {
          title: { type: "string" },
          cover: { type: "string", title: "Cover", "x-hamur-cms": "media" },
        }
        const [posts] = admin.collections
        const given: AdminDeps = {
          ...own,
          admin: { ...admin, collections: [{ ...posts!, schema: { type: "object", properties } }] },
        }
        const shown = async () => (await asked("c/posts/a/differences?from=1", {}, given))[1].items
        const was = (before: string) => [{ label: "Cover", change: "removed", before }]
        await asked("c/posts", post({ id: "a", path: "/a", data: { title: "One", cover } }), given)
        await asked("c/posts/a", { method: "PATCH", json: { version: 1, data: { title: "One" } } }, given)
        expect(await shown()).toEqual(was("a file that is no longer in the library"))
        await db.run`${statement((bind, dialect) => `insert into cms_media (tenant_id, id, ${dialect === "mysql" ? "`key`" : '"key"'}, name, type, status, created_at) values ('a', ${bind(cover)}, 'a/m', 'm.png', 'image/png', 'ready', ${bind(new Date())})`)}`
        expect(await shown()).toEqual(was("m.png"))
        await db.run`update cms_media set trashed_at = ${at(1)} where id = ${cover}`
        expect(await shown()).toEqual(was("m.png (in the trash)"))
        await db.run`delete from cms_media`
        expect((await asked("c/posts/a/revisions", post({ version: 2, revision: 1 }), given))[0]).toBe(200)
        expect((await asked("c/posts/a", {}, given))[1]).toMatchObject({ entry: { data: { cover } } })
      })

      test("an edited file entry shows its difference with the file, and drops the edit for who may trash it", async () => {
        const file = { collection: "posts", id: "intro", path: "/intro", title: "Intro" } as unknown as ContentEntry
        appFiles = { collections: ["posts"], files: async () => [file] }
        const mixed: AdminDeps = { ...own, mixed: { ...appFiles, maxRows: 5 } }
        const drop = (version: number, user = "bob") => ({ method: "DELETE", json: { version }, user })
        const save = (version: number) =>
          asked("c/posts/intro", { method: "PATCH", json: { version, data: { title: "Hi" } } }, mixed)
        expect((await save(0))[0]).toBe(200)
        expect((await asked("c/posts/intro/differences?from=file", {}, mixed))[1].items).toEqual([
          { label: "title", change: "changed", before: "Intro", after: "Hi" },
        ])
        expect(await asked("c/posts/intro/edit", drop(1, "cy"), mixed)).toEqual([403, FORBIDDEN])
        expect(await asked("c/posts/intro/edit", drop(1), mixed)).toEqual([200, { id: "intro" }])
        expect((await asked("c/posts/intro", {}, mixed))[1]).toMatchObject({
          version: 0,
          state: { state: "file" },
          entry: { data: { title: "Intro" } },
        })
        expect(await asked("c/posts/intro/edit", drop(0), mixed)).toEqual([
          409,
          { message: "posts/intro has no edit to drop" },
        ])
        expect((await save(0))[0]).toBe(200)
        const listed = (await asked("c/posts/intro/revisions", {}, mixed))[1].items as Array<{ edit?: true }>
        expect(listed.map(({ edit }) => edit)).toEqual([undefined, true, undefined])
        await asked("c/posts", post({ id: "own", path: "/own", data: { title: "Own" } }), mixed)
        expect(await asked("c/posts/own/differences?from=file", {}, mixed)).toEqual([
          409,
          { message: "posts/own is not from a file" },
        ])
        expect(await asked("c/posts/own/edit", drop(1), mixed)).toEqual([
          409,
          { message: "posts/own is not from a file, so it has no edit to drop" },
        ])
      })

      test("a restore of a version a file entry had no path in takes the path away again", async () => {
        const file = { collection: "authors", id: "ada", name: "Ada" } as unknown as ContentEntry
        appFiles = { collections: ["authors"], files: async () => [file] }
        const mixed: AdminDeps = { ...own, mixed: { ...appFiles, maxRows: 5 } }
        const save = (json: unknown) => asked("c/authors/ada", { method: "PATCH", json }, mixed)
        expect((await save({ version: 0, data: { name: "Ada L." } }))[0]).toBe(200)
        expect((await save({ version: 1, path: "/ada" }))[0]).toBe(200)
        const restored = await asked("c/authors/ada/revisions", post({ version: 2, revision: 1 }), mixed)
        expect(restored).toMatchObject([200, { version: 3 }])
        expect((await asked("c/authors/ada", {}, mixed))[1]).toMatchObject({
          entry: { path: null, data: { name: "Ada L." } },
        })
        expect((await asked("c/authors/ada/differences?from=1", {}, mixed))[1].items).toEqual([])
      })

      test("the log holds every write of the site, menus and redirects too, for an admin of it alone", async () => {
        await asked("menus", post({ name: "main", items: [] }))
        await asked("menus/main", { method: "PATCH", json: { version: 1, items: [] } })
        await asked("menus/main", { method: "DELETE", json: { version: 2 } })
        await asked("redirects", post({ from: "/x", to: "/y" }))
        await asked("redirects", { method: "DELETE", json: { from: "/x" } })
        await asked("c/posts", post({ id: "a", path: "/a", data: { title: "A" } }, "bob"))
        const there = { headers: { "x-tenant": "b" }, user: "grace" }
        await asked("c/posts", { ...post({ id: "theirs", path: "/a", data: { title: "B" } }), ...there })

        const menus = await items<{ version: number; detail: { name: string; change: string }; user: unknown }>(
          "audit?action=menu",
        )
        expect(menus.map(({ version, detail }) => `${detail.change} ${detail.name} ${version}`).sort()).toEqual([
          "create main 1",
          "delete main 2",
          "update main 2",
        ])
        expect(menus[0]!.user).toEqual({ id: "ada", name: "Ada", email: "ada@a.test" })
        const redirects = await items<{ detail: { from: string; change: string } }>("audit?action=redirect")
        expect(redirects.map(({ detail }) => `${detail.change} ${detail.from}`).sort()).toEqual([
          "delete /x",
          "save /x",
        ])
        expect(await items("audit")).toHaveLength(6)
        for (const filter of ["user=bob", "entry=posts%2Fa"])
          expect(await items(`audit?${filter}`)).toMatchObject([
            { action: "create", entry: "posts/a", version: 1, user: { id: "bob" }, collection: null, media: null },
          ])
        expect(await items("audit", there)).toMatchObject([{ entry: "posts/theirs", user: { id: "grace" } }])
        expect((await asked("audit?entry=posts"))[0]).toBe(400)
        for (const user of ["bob", "cy", "dee"]) expect(await asked("audit", { user })).toEqual([403, FORBIDDEN])
      })

      test("the log names no entry the reader may not open, and the member a change of a role was about", async () => {
        await asked("c/posts", post({ id: "a", path: "/a", data: { title: "A" } }, "bob"))
        await policies({
          "closed.cedar": `@id("closed") forbid (principal, action == Cms::Action::"readDrafts", resource is Cms::Entry) when { resource.id == "a" };`,
        })
        try {
          expect(await items("audit")).toMatchObject([{ entry: "another entry" }])
          expect(await asked("audit?entry=posts%2Fa")).toEqual([403, FORBIDDEN])
        } finally {
          await policies()
        }
        await db.run`delete from cms_audit`
        await db.run`${statement((bind, dialect) => `insert into cms_audit (tenant_id, id, at, user_id, action, detail) values ('a', 'r', ${bind(at(0))}, 'ada', 'role', ${bindJson(bind, dialect, { user: "bob", role: "admin" })})`)}`
        expect(await items("audit")).toMatchObject([
          { action: "role", member: { id: "bob" }, detail: { role: "admin" }, entry: null },
        ])
      })

      test("a long log is read by cursor, each row once, also where many have one time", async () => {
        const ids = Array.from({ length: 51 }, (_, index) => `r${String(index).padStart(2, "0")}`)
        for (const id of ids)
          await db.run`insert into cms_audit (tenant_id, id, at, action) values ('a', ${id}, ${at(0)}, 'settings')`
        const [, first] = await asked("audit")
        const [, second] = await asked(`audit?cursor=${encodeURIComponent(String(first.nextCursor))}`)
        const read = [first, second].flatMap((page) => (page.items as Array<{ id: string }>).map(({ id }) => id))
        expect(read).toEqual(ids.toReversed())
        expect(second.nextCursor).toBeNull()
      })
    })

    describe("a forbid of Cms::readDrafts on an entry", () => {
      type Page = { items: Array<{ id: string }>; nextCursor: string | null }
      const list = async (path: string, user: string) => (await (await api(path, { user })).json()) as Page
      const ids = (rows: Array<{ id: string }>) => rows.map(({ id }) => id)
      const withRule = async (when: string, run: () => Promise<void>) => {
        const rule = `@id("closed") forbid (principal is Cms::User, action == Cms::Action::"readDrafts", resource is Cms::Entry)
when { principal.role == "contributor" && ${when} };`
        try {
          await policies({ "closed.cedar": rule })
          await run()
        } finally {
          await policies()
        }
      }

      test("on its collection leaves the list and the dashboard without the collection's entries", async () => {
        await insert("pay", { collection: "authors", status: "scheduled", published_at: at(400) })
        await insert("news")
        await withRule('resource.collection == "authors"', async () => {
          expect((await api("c/authors/pay", { user: "dee" })).status).toBe(403)
          expect(ids((await list("c/authors", "dee")).items)).toEqual([])
          const seen = async (user: string) => {
            const { recent, scheduled } = (await (await api("dashboard", { user })).json()) as Record<
              string,
              Array<{ id: string }>
            >
            return [ids(recent!).sort(), ids(scheduled!)]
          }
          expect(await seen("dee")).toEqual([["news"], []])
          expect(await seen("cy")).toEqual([["news", "pay"], ["pay"]])
          expect(ids((await list("c/authors", "cy")).items)).toEqual(["pay"])
        })
      })

      test.each([
        ["its id", 'resource.id == "p1"'],
        ["its entity", 'resource == Cms::Entry::"posts/p1"'],
        ["a list of collections", '["authors", "posts"].contains(resource.collection) && resource.id == "p1"'],
      ])("on %s leaves that entry out of a full page", async (_name, when) => {
        for (let index = 0; index < PAGE_SIZE + 2; index++) await insert(`p${index}`, { updated_at: at(index) })
        await withRule(when, async () => {
          const first = await list("c/posts", "dee")
          const second = await list(`c/posts?cursor=${first.nextCursor}`, "dee")
          expect([first.items.length, ids(second.items)]).toEqual([PAGE_SIZE, ["p0"]])
          expect((await api("c/posts/p1", { user: "dee" })).status).toBe(403)
        })
      })
    })

    describe("a forbid of Cms::readDrafts on admin collections and on files under rows", () => {
      type Page = { items: Array<{ id: string }>; nextCursor: string | null }
      const ids = ({ items }: Page) => items.map(({ id }) => id)
      const withRule = async (when: string, run: () => Promise<void>) => {
        const rule = `@id("closed") forbid (principal is Cms::User, action == Cms::Action::"readDrafts", resource is Cms::Entry)
when { principal.role == "contributor" && ${when} };`
        try {
          await policies({ "closed.cedar": rule })
          await run()
        } finally {
          await policies()
        }
      }

      test("leaves the list and the dashboard without an entry of a collection made in the admin", async () => {
        const schema = { type: "object" }
        expect(
          (await api("collections", { method: "POST", json: { name: "events", type: "page", schema } })).status,
        ).toBe(201)
        await insert("open", { collection: "events" })
        await insert("secret", { collection: "events", updated_at: at(1) })
        const list = async (user: string) => ids((await (await api("c/events", { user })).json()) as Page)
        const recent = async (user: string) => {
          const board = (await (await api("dashboard", { user })).json()) as { recent: Page["items"] }
          return board.recent.map(({ id }) => id)
        }
        await withRule('resource.collection == "events" && resource.id == "secret"', async () => {
          expect([await list("dee"), await recent("dee")]).toEqual([["open"], ["open"]])
          expect([await list("cy"), await recent("cy")]).toEqual([
            ["secret", "open"],
            ["secret", "open"],
          ])
          expect((await api("c/events/secret", { user: "dee" })).status).toBe(403)
        })
      })

      test("no refusal of a collection, a path or a redirect names the entry", async () => {
        const schema = { type: "object" }
        const made = await api("collections", { method: "POST", json: { name: "events", type: "page", schema } })
        expect(made.status).toBe(201)
        const live = { collection: "events", status: "published", published_at: at(0) }
        await insert("secret", live)
        await insert("other", { collection: "events" })
        const rule = `@id("closed") forbid (principal is Cms::User, action == Cms::Action::"readDrafts", resource is Cms::Entry)
when { principal.role == "editor" && resource.id == "secret" };`
        const ask = async (method: string, path: string, body: unknown) => {
          const response = await api(path, { user: "bob", method, json: body })
          return [response.status, ((await response.json()) as { message: string }).message]
        }
        try {
          await policies({ "closed.cedar": rule })
          expect((await api("c/events/secret", { user: "bob" })).status).toBe(403)
          expect(await ask("PATCH", "collections/events", { version: 1, singleton: true })).toEqual([
            409,
            "events holds 2 entries beside events/main; a singleton holds events/main alone",
          ])
          const taken = [409, "/secret is the path of another entry"]
          expect(await ask("POST", "c/events", { id: "new", path: "/secret", data: {} })).toEqual(taken)
          expect(await ask("PATCH", "c/events/other", { version: 1, path: "/secret" })).toEqual(taken)
          expect(await ask("POST", "redirects", { from: "/secret", to: "/x" })).toEqual([
            409,
            "/secret is the path of a live entry; a redirect cannot hide it",
          ])
        } finally {
          await policies()
        }
      })

      test("the list of redirects names no entry, the one a row follows or the one at its path, which the user may not open", async () => {
        const live = { status: "published", published_at: at(0) }
        for (const id of ["secret", "open"]) await insert(id, live)
        const file = { collection: "docs", id: "intro", path: "/intro" } as unknown as ContentEntry
        appFiles = { collections: ["docs"], files: async () => [file] }
        const mixed: AdminDeps = { ...deps, mixed: { ...appFiles, maxRows: 5 } }
        const row = (from: string, id?: string) =>
          db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, collection, entry_id, created_at) values ('a', ${from}, ${id === undefined ? "/x" : null}, 301, ${id === undefined ? "manual" : "slug"}, ${id === undefined ? null : "posts"}, ${id ?? null}, ${at(0)})`
        await row("/intro")
        await row("/old-open", "open")
        await row("/old-secret", "secret")
        await row("/open", "secret")
        await row("/secret", "open")
        const rule = `@id("closed") forbid (principal is Cms::User, action == Cms::Action::"readDrafts", resource is Cms::Entry)
when { principal.role == "editor" && ["secret", "intro"].contains(resource.id) };`
        const seen = async (user: string) => {
          const response = await answerAdminApi(request("/admin/api/redirects", { user }), mixed)
          const { items } = (await response.json()) as {
            items: Array<{ from: string; entry: string | null; heldBy: string | null }>
          }
          return items.map(({ from, entry, heldBy }) => [from, entry, heldBy])
        }
        try {
          await policies({ "closed.cedar": rule })
          expect(await seen("bob")).toEqual([
            ["/intro", null, "another entry"],
            ["/old-open", "posts/open", null],
            ["/old-secret", null, null],
            ["/open", null, "posts/open"],
            ["/secret", "posts/open", "another entry"],
          ])
          expect(await seen("ada")).toEqual([
            ["/intro", null, "docs/intro"],
            ["/old-open", "posts/open", null],
            ["/old-secret", "posts/secret", null],
            ["/open", "posts/secret", "posts/open"],
            ["/secret", "posts/open", "posts/secret"],
          ])
        } finally {
          await db.run`delete from cms_redirects`
          await policies()
        }
      })

      test("leaves out a row, with the file under it, and a file no row changed, over full pages", async () => {
        const count = PAGE_SIZE * 2 + 3
        const names = Array.from({ length: count }, (_, index) => `f${String(index).padStart(3, "0")}`)
        const files = names.map((id) => ({
          collection: "posts",
          id,
          path: `/${id}`,
          title: id,
        })) as unknown as ContentEntry[]
        appFiles = { collections: ["posts"], files: async () => files }
        const mixed: AdminDeps = { ...deps, mixed: { ...appFiles, maxRows: 50 } }
        const ask = (path: string, user: string) => answerAdminApi(request(`/admin/api/${path}`, { user }), mixed)
        const pages = async (user: string, query = "") => {
          const found: string[][] = []
          for (let cursor: string | null = ""; cursor !== null;) {
            const page = (await (await ask(`c/posts?cursor=${cursor}${query}`, user)).json()) as Page
            found.push(ids(page))
            cursor = page.nextCursor
          }
          return found
        }
        await insert("f000", { updated_at: at(1) })
        await insert("f001", { updated_at: at(2) })
        await insert("own", { updated_at: at(3) })
        await withRule('["f001", "f002", "own"].contains(resource.id)', async () => {
          const found = await pages("dee")
          expect(found.map((page) => page.length)).toEqual([PAGE_SIZE, PAGE_SIZE, 1])
          expect(found.flat()).toEqual(["f000", ...names.slice(3)])
          expect(await pages("dee", "&text=f002")).toEqual([[]])
          expect((await pages("cy")).flat()).toEqual(["own", "f001", "f000", ...names.slice(2)])
          for (const id of ["f001", "f002", "own"]) expect((await ask(`c/posts/${id}`, "dee")).status).toBe(403)
        })
        await withRule('resource.collection == "posts"', async () => expect(await pages("dee")).toEqual([[]]))
      })
    })

    describe("the roles", () => {
      const ROLES = { ada: "admin", bob: "editor", cy: "author", dee: "contributor" }
      const USERS = Object.keys(ROLES) as Array<keyof typeof ROLES>
      type Row = [name: string, allowed: string, ask: (user: string) => Promise<boolean>]
      const may =
        (action: CmsAction, target?: (user: string) => CmsTarget) =>
        (user: string): Promise<boolean> =>
          allows(request("/admin", { user }), "a", action, target?.(user))
      /** Whether the route lets `user` past its check; the entry `id` is reset first. */
      const route =
        (method: string, path: string, json?: unknown) =>
        async (user: string): Promise<boolean> => {
          const of = path.replace("<user>", user)
          const response = await api(of, { user, method, ...(json === undefined ? {} : { json }) })
          const answer = (await response.json()) as { message?: string }
          if (response.status === 403) expect(answer).toEqual(FORBIDDEN)
          else expect([of, response.status, response.status < 300]).toEqual([of, response.status, true])
          return response.status !== 403
        }
      const later = new Date(Date.now() + DAY).toISOString()
      const all = "ada bob cy dee"
      const rows: Row[] = [
        ["reads the dashboard", all, route("GET", "dashboard")],
        ["lists a collection", all, route("GET", "c/posts")],
        ["opens another's draft", all, route("GET", "c/posts/other-draft")],
        ["shares its preview", all, route("POST", "c/posts/other-draft/preview", {})],
        ["reads the settings", all, route("GET", "settings")],
        ["creates", all, route("POST", "c/authors", { data: {} })],
        ["saves an own draft", all, route("PATCH", "c/posts/<user>-draft", { version: 1 })],
        ["saves an own published entry", "ada bob cy", route("PATCH", "c/posts/<user>-live", { version: 1 })],
        ["saves another's draft", "ada bob", route("PATCH", "c/posts/other-draft", { version: 1 })],
        [
          "asks for the review of an own draft",
          all,
          route("POST", "c/posts/<user>-draft/review", { version: 1, review: "requested" }),
        ],
        [
          "asks for the review of another's",
          "ada bob",
          route("POST", "c/posts/other-draft/review", { version: 1, review: "requested" }),
        ],
        [
          "moves the end of an own published entry",
          "ada bob cy",
          route("POST", "c/posts/<user>-live/schedule", { version: 1, until: later }),
        ],
        [
          "moves the end of another's",
          "ada bob",
          route("POST", "c/posts/other-live/schedule", { version: 1, until: later }),
        ],
        ["publishes an own draft", "ada bob cy", route("POST", "c/posts/<user>-draft/publish", { version: 1 })],
        ["publishes another's draft", "ada bob", route("POST", "c/posts/other-draft/publish", { version: 1 })],
        [
          "schedules an own draft",
          "ada bob cy",
          route("POST", "c/posts/<user>-draft/publish", { version: 1, at: later }),
        ],
        ["schedules another's", "ada bob", route("POST", "c/posts/other-draft/publish", { version: 1, at: later })],
        ["unpublishes an own entry", "ada bob cy", route("POST", "c/posts/<user>-live/unpublish", { version: 1 })],
        ["unpublishes another's", "ada bob", route("POST", "c/posts/other-live/unpublish", { version: 1 })],
        ["trashes an own draft", all, route("DELETE", "c/posts/<user>-draft", { version: 1 })],
        ["trashes an own published entry", "ada bob cy", route("DELETE", "c/posts/<user>-live", { version: 1 })],
        ["trashes another's draft", "ada bob", route("DELETE", "c/posts/other-draft", { version: 1 })],
        ["restores an own draft", all, may("Cms::restore", (user) => ({ collection: "posts", id: `${user}-draft` }))],
        [
          "restores another's draft",
          "ada bob",
          may("Cms::restore", () => ({ collection: "posts", id: "other-draft" })),
        ],
        ["deletes for good", "ada bob", may("Cms::delete", (user) => ({ collection: "posts", id: `${user}-draft` }))],
        ["edits the menus", "ada bob", route("GET", "menus")],
        ["edits the redirects", "ada bob", route("GET", "redirects")],
        ["reads the collections", all, route("GET", "collections")],
        [
          "makes a collection",
          "ada bob",
          route("POST", "collections", { name: "made", type: "data", schema: { type: "object" } }),
        ],
        ["invites and reads the invites", "ada", route("GET", "invites")],
        ["saves the settings", "ada", route("PATCH", "settings", { version: 0, feeds: [] })],
        ["uploads", all, (user) => can(request("/admin", { user }), "Cms::media", { type: "Cms::Tenant", id: "a" })],
        [
          "edits a file",
          "ada bob cy",
          (user) => can(request("/admin", { user }), "Cms::media", { type: "Cms::Media", id: "m" }),
        ],
      ]

      beforeEach(async () => {
        await insert("other-draft", { author: "zoe" })
        await insert("other-live", { author: "zoe", status: "published", published_at: at(0) })
        for (const user of USERS) {
          await insert(`${user}-draft`, { author: user })
          await insert(`${user}-live`, { author: user, status: "published", published_at: at(0) })
        }
        await db.run`delete from cms_media`
        await db.run`${statement((bind, dialect) => `insert into cms_media (tenant_id, id, ${dialect === "mysql" ? "`key`" : '"key"'}, name, type, created_at) values ('a', 'm', 'a/m', 'm', 'image/png', ${bind(new Date())})`)}`
        await db.run`${statement((bind, dialect) => `insert into cms_tenants (id, slug, name, status, settings, created_at) values ('a', 'a', 'a', 'active', ${bindJson(bind, dialect, {})}, ${bind(new Date())})`)}`
      })

      for (const [name, allowed, ask] of rows)
        test.each(USERS)(`${name}: %s`, async (user) => {
          expect([ROLES[user], await ask(user)]).toEqual([ROLES[user], allowed.split(" ").includes(user)])
        })

      test("a member of another site, and a role asked on another site, may do nothing", async () => {
        for (const action of ["Cms::read", "Cms::create", "Cms::menus", "Cms::settings"] as const) {
          const target = action === "Cms::create" ? { collection: "posts" } : {}
          expect(await allows(request("/admin", { user: "grace" }), "a", action, target)).toBe(false)
          expect(await allows(request("/admin", { user: "ada" }), "b", action, target)).toBe(false)
        }
      })

      test("an app's own cms.cedar replaces the shipped one, and the answer follows it", async () => {
        const shipped = await Bun.file(join(POLICIES_DIR, "cms.cedar")).text()
        const publish = () => api("c/posts/dee-draft/publish", { user: "dee", method: "POST", json: { version: 1 } })
        expect((await publish()).status).toBe(403)
        try {
          await policies({
            "cms.cedar": `${shipped}
@id("posts-open")
permit (principal is Cms::User, action == Cms::Action::"publish", resource is Cms::Entry)
when { resource in principal.tenant && resource.collection == "posts" };
`,
          })
          expect((await publish()).status).toBe(200)
        } finally {
          await policies()
        }
      })

      test("the docs' policy joins the shipped ones: an author's post waits for an editor", async () => {
        const publish = (user: string) =>
          api("c/posts/cy-draft/publish", { user, method: "POST", json: { version: 1 } })
        try {
          await policies({ "posts.cedar": await sample("posts.cedar") })
          expect((await publish("cy")).status).toBe(403)
          expect((await publish("bob")).status).toBe(200)
          const save = (user: string, id: string) =>
            api(`c/posts/${id}`, { user, method: "PATCH", json: { version: 1, data: { title: "T" } } })
          expect((await save("cy", "cy-live")).status).toBe(403)
          expect((await save("bob", "cy-live")).status).toBe(200)
        } finally {
          await policies()
        }
      })

      test("the shell names the site-wide actions of its user", async () => {
        const can = async (user: string) => {
          const page = await (await answerAdminPage(request("/admin", { user }), deps)).text()
          return (JSON.parse(/id="hamur-cms-admin">(.*?)<\/script>/s.exec(page)![1]!) as { can: string[] }).can
        }
        expect(await can("ada")).toEqual([
          "Cms::media",
          "Cms::menus",
          "Cms::redirects",
          "Cms::collections",
          "Cms::users",
          "Cms::settings",
        ])
        expect(await can("bob")).toEqual(["Cms::media", "Cms::menus", "Cms::redirects", "Cms::collections"])
        expect(await can("dee")).toEqual(["Cms::media"])
      })
    })

    test("the shell holds the collections and their schemas for a member who may Cms::read alone", async () => {
      const schema = { type: "object", title: "Deals", properties: { amount: { type: "number" } } }
      await api("collections", { method: "POST", json: { name: "deals", type: "data", schema } })
      const shell = async (user: string) => {
        const response = await answerAdminPage(request("/admin", { user }), deps)
        const page = await response.text()
        const state = JSON.parse(/id="hamur-cms-admin">(.*?)<\/script>/s.exec(page)![1]!) as AdminState
        return { status: response.status, page, names: state.collections.map(({ name }) => name) }
      }
      try {
        await policies({
          "closed.cedar": `@id("closed") forbid (principal is Cms::User, action == Cms::Action::"read", resource) when { principal.role == "contributor" };`,
        })
        expect((await api("collections", { user: "dee" })).status).toBe(403)
        const closed = await shell("dee")
        expect([closed.status, closed.names]).toEqual([200, []])
        expect(closed.page).not.toContain("amount")
        expect((await shell("cy")).names).toEqual(["posts", "authors", "deals"])
      } finally {
        await policies()
      }
    })

    test("a member who may not Cms::read cannot tell a collection the site has from one it does not", async () => {
      await insert("a")
      const ask = async (user: string, method: string, path: string, body?: unknown) => {
        const response = await api(path, { user, method, ...(body === undefined ? {} : { json: body }) })
        return [response.status, await response.json()]
      }
      try {
        await policies({
          "closed.cedar": `@id("closed") forbid (principal is Cms::User, action == Cms::Action::"read", resource) when { principal.role == "contributor" };`,
        })
        for (const name of ["nope", "posts"]) {
          expect(await ask("dee", "GET", `c/${name}`)).toEqual([403, FORBIDDEN])
          expect(await ask("dee", "POST", `c/${name}`, { data: {} })).toEqual([403, FORBIDDEN])
          expect(await ask("dee", "GET", `c/${name}/a`)).toEqual([403, FORBIDDEN])
          expect(await ask("dee", "PATCH", `c/${name}/a`, { version: 1 })).toEqual([403, FORBIDDEN])
        }
        expect(await ask("cy", "GET", "c/nope")).toEqual([404, { message: 'no collection "nope" on this site' }])
        expect((await ask("cy", "GET", "c/posts"))[0]).toBe(200)
      } finally {
        await policies()
      }
    })

    describe("a collection only admins see", () => {
      const hr: AdminDeps = {
        ...deps,
        appCollections: [...deps.appCollections, "hr"],
        admin: { ...admin, collections: [...admin.collections, { name: "hr", type: "data", schema: {} }] },
      }
      const ask = (user: string, path: string, init: Parameters<typeof request>[1] = {}) =>
        answerAdminApi(request(`/admin/api/${path}`, { user, ...init }), hr)
      beforeAll(async () => policies({ "hr.cedar": await sample("hr.cedar") }))
      afterAll(() => policies())

      test("nobody else opens, shares, changes or adds one, and their lists leave it out, a live one too", async () => {
        await insert("pay", { collection: "hr", status: "scheduled", published_at: at(400) })
        await insert("live", { collection: "hr", status: "published", published_at: at(0), author: "cy" })
        const answers = async (user: string) => {
          const { items } = (await (await ask(user, "c/hr")).json()) as { items: Array<{ id: string }> }
          const { recent } = (await (await ask(user, "dashboard")).json()) as { recent: Array<{ id: string }> }
          return [
            items.map(({ id }) => id).sort(),
            recent.map(({ id }) => id).sort(),
            (await ask(user, "c/hr/pay")).status,
            (await ask(user, "c/hr/live/preview", { method: "POST", json: { path: "/x" } })).status,
            (await ask(user, "c/hr/live", { method: "PATCH", json: { version: 1 } })).status,
            (await ask(user, "c/hr", { method: "POST", json: { data: {} } })).status,
          ]
        }
        for (const user of ["bob", "cy", "dee"]) expect(await answers(user)).toEqual([[], [], 403, 403, 403, 403])
        expect(await answers("ada")).toEqual([["live", "pay"], ["live", "pay"], 200, 200, 200, 201])
      })
    })

    describe("an app with policies of its own", () => {
      test("its User, entities.ts and principal stand beside the CMS's, and each question acts as the user of its action", async () => {
        const sources = {
          User: (ids: readonly string[]) => ids.map((id) => ({ id, attrs: { plan: id === "ada" ? "pro" : "free" } })),
          Report: (ids: readonly string[]) => ids.map((id) => ({ id, attrs: { plan: "pro" } })),
        }
        const principal = (event: HamurEvent) => {
          const id = event.request.headers.get("x-user")
          return id === null ? null : { type: "User", id }
        }
        try {
          await policies(
            {
              "reports.cedarschema": `entity User { plan: String };
entity Report { plan: String };
action readReport appliesTo { principal: [User], resource: [Report] };`,
              "reports.cedar": `@id("reports") permit (principal is User, action == Action::"readReport", resource is Report)
when { principal.plan == resource.plan };
@id("no-publish") forbid (principal is Cms::User, action == Cms::Action::"publish", resource is Cms::Entry)
when { principal.role == "author" };`,
            },
            defineEntities({ principal, sources }),
          )
          await insert("d", { author: "cy" })
          const read = (user: string) => can(request("/", { user }), "readReport", { type: "Report", id: "r" })
          expect([await read("ada"), await read("cy")]).toEqual([true, false])
          const publish = (user: string) =>
            api("c/posts/d/publish", { user, method: "POST", json: { version: 1 } }).then(({ status }) => status)
          expect([await publish("cy"), await publish("bob")]).toEqual([403, 200])
          expect((await (await api("c/posts", { user: "dee" })).json()) as unknown).toMatchObject({
            items: [{ id: "d" }],
          })
        } finally {
          await policies()
        }
      })
    })

    describe("the invites", () => {
      type Sent = Parameters<NonNullable<AdminDeps["mail"]>>[0]
      const sent: Sent[] = []
      const NEW = "new@example.com"
      /** What `cms.users` gives; `new` is the one most invites are for. */
      const accounts: Record<string, Omit<CmsUser, "id">> = {
        new: { email: NEW, emailVerified: true },
        second: { email: NEW, emailVerified: true },
        shouting: { email: "NEW@Example.COM", emailVerified: true },
        late: { email: "late@example.com", emailVerified: true },
        kelvin: { email: "mi\u212Ae@example.com", emailVerified: true },
        mike: { email: "MIKE@example.com", emailVerified: true },
        hasty: { email: NEW, emailVerified: false },
        silent: { email: NEW },
        nameless: { emailVerified: true },
        bob: { email: "bob@example.com", emailVerified: true },
      }
      const mailing: AdminDeps = {
        ...deps,
        mail: async (message) => void sent.push(message),
        users: (ids) => ids.flatMap((id) => (accounts[id] ? [{ id, ...accounts[id] }] : [])),
      }
      const ask = (path: string, init: Parameters<typeof request>[1] = {}, as: AdminDeps = mailing) =>
        answerAdminApi(request(`/admin/api/${path}`, { user: "ada", ...init }), as)
      const invite = (json: unknown, as: AdminDeps = mailing, user = "ada") =>
        ask("invites", { user, method: "POST", json }, as)
      const listed = async (user = "ada") => {
        const { items } = (await (await ask("invites", { user })).json()) as { items: AdminInvite[] }
        return items.map(({ email, role }) => `${email} ${role}`)
      }
      const linkOf = ({ html }: Sent) => new URL(/href="([^"]+)"/.exec(html)![1]!)
      const tokenOf = (mail: Sent) => linkOf(mail).searchParams.get("token")!
      const visit = (url: URL, user?: string) =>
        answerAdminPage(request(`${url.pathname}${url.search}`, user === undefined ? {} : { user }), mailing)
      const accept = (token: unknown, user: string | undefined, headers: Record<string, string> = {}) => {
        const init = { method: "POST", json: { token }, headers }
        return answerAdminApi(
          request("/admin/api/invites/accept", user === undefined ? init : { ...init, user }),
          mailing,
        )
      }
      const roleOf = async (user: string) =>
        (await db.first<{ role: string }>`select role from cms_memberships where tenant_id = 'a' and user_id = ${user}`)
          ?.role
      const audited = async () => {
        const rows = await db.sql<{ user_id: string; action: string }>`select user_id, action from cms_audit`
        return rows.map(({ user_id, action }) => `${user_id} ${action}`).sort()
      }
      const CLOSED = "This invite is used, cancelled or expired. Ask for a new one."
      const OTHER = `This invite is for ${NEW}. Sign in with the account of that address, then open the link again.`
      const UNVERIFIED = `Confirm ${NEW} in your account first, then open this link again.`
      const NO_USERS =
        "An invite is for one verified email: set cms.users in hamur.config.ts to a file that gives each user's email and emailVerified"
      const NO_MAIL = "An invite is mailed: add mail() of @hamur/mail to use in hamur.config.ts"
      const answered = async (response: Response) => [response.status, await response.json()]
      /** The page and the accept of `token` as `user`, which both answer `status` and `message`, neither kept by a cache. */
      const refused = async (token: string, user: string, status: number, message: string) => {
        const page = await visit(new URL(`/admin/invite?token=${token}`, SITE), user)
        expect([page.status, page.headers.get("content-type"), page.headers.get("cache-control")]).toEqual([
          status,
          "text/plain; charset=utf-8",
          "private, no-store",
        ])
        expect(await page.text()).toBe(message)
        const posted = await accept(token, user)
        expect(posted.headers.get("cache-control")).toBe("private, no-store")
        expect(await answered(posted)).toEqual([status, { message }])
      }
      beforeEach(async () => {
        sent.length = 0
        await db.run`delete from cms_memberships where user_id in ('new', 'second', 'shouting', 'late', 'hasty', 'silent', 'nameless', 'kelvin', 'mike')`
      })

      test("an admin's invite mails a link of the site, stores only the SHA-256 of its token and is listed by it", async () => {
        const response = await invite({ email: NEW, role: "editor" })
        const body = (await response.json()) as AdminInvite
        const url = linkOf(sent[0]!)
        const token = tokenOf(sent[0]!)
        const id = new Bun.CryptoHasher("sha256").update(token).digest("hex")
        expect([response.status, body]).toEqual([
          201,
          { id, email: NEW, role: "editor", invitedBy: "ada", expiresAt: expect.any(String) },
        ])
        const days = (new Date(body.expiresAt).getTime() - Date.now()) / DAY
        expect(days > 6.99 && days <= 7).toBe(true)
        expect(sent[0]).toMatchObject({ to: { address: NEW }, subject: "You are invited to edit Site A" })
        expect(`${url.origin}${url.pathname}`).toBe(`${SITE}/admin/invite`)
        expect(token).toMatch(/^[\w-]{43}$/)
        expect(await db.sql`select token_hash from cms_invites`).toMatchObject([{ token_hash: id }])
        expect(await (await ask("invites")).json()).toEqual({ items: [body] })
      })

      test("the link sends a signed-out visitor to sign in and back, shows the invited user a page with a button and writes nothing", async () => {
        await invite({ email: NEW, role: "author" })
        const url = linkOf(sent[0]!)
        const out = await visit(url)
        expect([out.status, out.headers.get("location")]).toEqual([
          302,
          `/admin/sign-in?redirect=${encodeURIComponent(`${url.pathname}${url.search}`)}`,
        ])
        for (let opened = 0; opened < 2; opened++) {
          const page = await visit(url, "new")
          const text = await page.text()
          expect([page.status, page.headers.get("cache-control")]).toEqual([200, "private, no-store"])
          expect(text).toContain("<title>Join Site A as author</title>")
          expect(JSON.parse(/id="hamur-cms-admin">(.*?)<\/script>/s.exec(text)![1]!)).toEqual({
            base: "/admin",
            invite: { site: "Site A", role: "author" },
          })
        }
        expect(await roleOf("new")).toBeUndefined()
        expect(await audited()).toEqual(["ada invite"])
        expect(await listed()).toEqual([`${NEW} author`])
      })

      test("the invited user joins once with the role, whatever the case of the address", async () => {
        for (const user of ["new", "shouting"]) {
          await invite({ email: NEW, role: "author" })
          const token = tokenOf(sent.at(-1)!)
          expect(await answered(await accept(token, user))).toEqual([200, { role: "author" }])
          expect(await roleOf(user)).toBe("author")
          await refused(token, user, 400, CLOSED)
        }
        expect(await audited()).toEqual(["ada invite", "ada invite", "new join", "shouting join"])
        expect(await listed()).toEqual([])
      })

      test("another address, none and one that is not verified are refused word for word, and the invite stays", async () => {
        await invite({ email: NEW, role: "admin" })
        const token = tokenOf(sent[0]!)
        for (const user of ["late", "nameless", "unknown", "bob"]) await refused(token, user, 403, OTHER)
        for (const user of ["hasty", "silent"]) await refused(token, user, 403, UNVERIFIED)
        for (const user of ["late", "nameless", "unknown", "hasty", "silent"])
          expect(await roleOf(user)).toBeUndefined()
        expect(await roleOf("bob")).toBe("editor")
        expect(await audited()).toEqual(["ada invite"])
        expect((await accept(token, "new")).status).toBe(200)
      })

      test("two accounts of the address that accept at once: one joins, the other gets the 400", async () => {
        await invite({ email: NEW, role: "author" })
        const token = tokenOf(sent[0]!)
        const answers = await Promise.all(["new", "second"].map(async (user) => answered(await accept(token, user))))
        expect(answers.toSorted(([one], [two]) => Number(one) - Number(two))).toEqual([
          [200, { role: "author" }],
          [400, { message: CLOSED }],
        ])
        expect([await roleOf("new"), await roleOf("second")].filter(Boolean)).toEqual(["author"])
      })

      test("an accept asks for a session and follows the write rules", async () => {
        await invite({ email: NEW, role: "author" })
        const token = tokenOf(sent[0]!)
        expect(await answered(await accept(token, undefined))).toEqual([401, { message: "Unauthorized" }])
        expect((await accept(token, "new", { "sec-fetch-site": "cross-site" })).status).toBe(403)
        const form = { user: "new", method: "POST", headers: { origin: SITE }, body: `token=${token}` }
        expect((await ask("invites/accept", form)).status).toBe(415)
        expect(await roleOf("new")).toBeUndefined()
      })

      test("an expired, a cancelled and an unknown token and one of another site are the 400 word for word", async () => {
        await invite({ email: NEW, role: "author" })
        const token = tokenOf(sent[0]!)
        const elsewhere = { user: "new", headers: { "x-tenant": "b" } }
        const page = await answerAdminPage(request(`/admin/invite?token=${token}`, elsewhere), mailing)
        expect([page.status, await page.text()]).toEqual([400, CLOSED])
        for (const unknown of ["x", ""]) await refused(unknown, "new", 400, CLOSED)
        for (const value of [undefined, 1, [token]])
          expect(await answered(await accept(value, "new"))).toEqual([400, { message: CLOSED }])
        await db.run`update cms_invites set expires_at = ${new Date(Date.now() - 1000)}`
        await refused(token, "new", 400, CLOSED)
        expect(await listed()).toEqual([])
        await invite({ email: NEW, role: "author" })
        const { items } = (await (await ask("invites")).json()) as { items: AdminInvite[] }
        const cancelled = await ask(`invites/${items[0]!.id}`, { method: "DELETE", json: {} })
        expect(await answered(cancelled)).toEqual([200, { id: items[0]!.id }])
        await refused(tokenOf(sent[1]!), "new", 400, CLOSED)
        expect(await listed()).toEqual([])
        expect(await audited()).toEqual(["ada invite", "ada invite", "ada uninvite"])
        const again = await ask(`invites/${items[0]!.id}`, { method: "DELETE", json: {} })
        expect(await answered(again)).toEqual([404, { message: "This invite is used, cancelled or expired already" }])
        expect(await roleOf("new")).toBeUndefined()
      })

      test("a member who accepts keeps the role; a second invite of an address replaces the first", async () => {
        await invite({ email: "Bob@example.com", role: "contributor" })
        await invite({ email: "bob@example.com", role: "author" })
        await refused(tokenOf(sent[0]!), "bob", 400, CLOSED)
        expect(await listed()).toEqual(["bob@example.com author"])
        expect(await answered(await accept(tokenOf(sent[1]!), "bob"))).toEqual([200, { role: "editor" }])
        expect(await roleOf("bob")).toBe("editor")
      })

      test.each([
        ["the first mail ends last", 0],
        ["the second mail ends last", 1],
      ])(
        "two invites to one address at once: one is open and its caller alone gets the 201, %s",
        async (_name, slow) => {
          const both = Promise.withResolvers<void>()
          const other = Promise.withResolvers<void>()
          let mailed = 0
          const racing: AdminDeps = {
            ...mailing,
            mail: async (message) => {
              const turn = mailed++
              sent.push(message)
              if (mailed === 2) both.resolve()
              await both.promise
              if (turn === slow) await other.promise
            },
          }
          const answers = await Promise.all(
            ["author", "author"].map(async (role) => {
              const answer = await answered(await invite({ email: NEW, role }, racing))
              other.resolve()
              return answer
            }),
          )
          const won = answers.filter(([status]) => status === 201)
          expect(won).toHaveLength(1)
          expect(answers.filter(([status]) => status !== 201)).toEqual([
            [409, { message: `Another invite to ${NEW} was sent at the same moment; only the newest one is kept` }],
          ])
          expect(await (await ask("invites")).json()).toEqual({ items: [won[0]![1]] })
          expect(await audited()).toEqual(["ada invite"])
          const opened = await Promise.all(sent.map(async (mail) => (await visit(linkOf(mail), "new")).status))
          expect(opened.sort()).toEqual([200, 400])
          const link = sent.find(
            (mail) => new Bun.CryptoHasher("sha256").update(tokenOf(mail)).digest("hex") === won[0]![1].id,
          )!
          expect((await accept(tokenOf(link), "new")).status).toBe(200)
        },
      )

      test("an invite used while it is mailed, or replaced by one that is used since, is no 201", async () => {
        const gone = [409, { message: `The invite to ${NEW} was used, cancelled or replaced while it was mailed` }]
        const during = (run: (mail: Sent) => Promise<void>): AdminDeps => ({
          ...mailing,
          mail: async (message) => {
            sent.push(message)
            await run(message)
          },
        })
        const join = async (mail: Sent, user: string) => expect((await accept(tokenOf(mail), user)).status).toBe(200)
        expect(
          await answered(
            await invite(
              { email: NEW, role: "author" },
              during((mail) => join(mail, "new")),
            ),
          ),
        ).toEqual(gone)
        const replaced = during(async () => {
          expect((await invite({ email: NEW, role: "author" })).status).toBe(201)
          await join(sent.at(-1)!, "second")
        })
        expect(await answered(await invite({ email: NEW, role: "author" }, replaced))).toEqual(gone)
        expect(await listed()).toEqual([])
      })

      test("an invite replaces the one to the same address outside ASCII too, whose other letters keep their case", async () => {
        const answer = await answered(await invite({ email: "\u00C9mile@Example.com", role: "admin" }))
        expect(answer).toMatchObject([201, { email: "\u00C9mile@example.com" }])
        await invite({ email: "\u00C9MILE@example.COM", role: "author" })
        expect(await listed()).toEqual(["\u00C9mile@example.com author"])
        await invite({ email: "\u00E9mile@example.com", role: "editor" })
        expect((await listed()).sort()).toEqual(["\u00C9mile@example.com author", "\u00E9mile@example.com editor"])
        expect(await db.sql`select email from cms_invites where role = 'author'`).toEqual([
          { email: "\u00C9mile@example.com" },
        ])
      })

      test("a verified address that only Unicode folds to the invited one is another address", async () => {
        await invite({ email: "Mike@example.com", role: "author" })
        await refused(
          tokenOf(sent[0]!),
          "kelvin",
          403,
          "This invite is for mike@example.com. Sign in with the account of that address, then open the link again.",
        )
        expect(await answered(await accept(tokenOf(sent[0]!), "mike"))).toEqual([200, { role: "author" }])
      })

      test("an invite closes while its sender may not invite the role, and opens again when the right is back", async () => {
        await invite({ email: NEW, role: "author" })
        const token = tokenOf(sent[0]!)
        const setRole = (role: string) =>
          db.run`update cms_memberships set role = ${role} where tenant_id = 'a' and user_id = 'ada'`
        const keeper = "keeper"
        await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', ${keeper}, 'admin', ${new Date()})`
        try {
          const closed = async () => {
            await refused(token, "new", 400, CLOSED)
            expect(await listed(keeper)).toEqual([])
          }
          const open = async () => {
            expect((await visit(linkOf(sent[0]!), "new")).status).toBe(200)
            expect(await listed(keeper)).toEqual([`${NEW} author`])
          }
          await open()
          await setRole("author")
          await closed()
          await setRole("admin")
          await open()
          await db.run`delete from cms_memberships where tenant_id = 'a' and user_id = 'ada'`
          await closed()
          await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${new Date()})`
          await policies({
            "ada.cedar": `@id("not-ada") forbid (principal == Cms::User::"ada", action == Cms::Action::"users", resource)
when { context has role && context.role == "author" };`,
          })
          await closed()
          await policies()
          await open()
          expect(await answered(await accept(token, "new"))).toEqual([200, { role: "author" }])
        } finally {
          await policies()
          await db.run`delete from cms_memberships where user_id = ${keeper}`
          await setRole("admin")
        }
      })

      test("an editor the policies let invite authors invites one, is refused an admin, and neither lists, cancels nor replaces an admin's invite", async () => {
        try {
          await policies({ "invites.cedar": await sample("invites.cedar") })
          expect((await invite({ email: "boss@example.com", role: "admin" })).status).toBe(201)
          expect((await invite({ email: NEW, role: "author" }, mailing, "bob")).status).toBe(201)
          for (const role of ["editor", "admin"])
            expect(await answered(await invite({ email: NEW, role }, mailing, "bob"))).toEqual([403, FORBIDDEN])
          expect((await invite({ email: "boss@example.com", role: "author" }, mailing, "bob")).status).toBe(201)
          expect(await listed("bob")).toEqual(["boss@example.com author", `${NEW} author`])
          expect((await listed()).sort()).toEqual([
            "boss@example.com admin",
            "boss@example.com author",
            `${NEW} author`,
          ])
          const { items } = (await (await ask("invites")).json()) as { items: AdminInvite[] }
          const cancel = (role: string, user: string) =>
            ask(`invites/${items.find((item) => item.role === role)!.id}`, { user, method: "DELETE", json: {} })
          expect(await answered(await cancel("admin", "bob"))).toEqual([403, FORBIDDEN])
          expect((await cancel("author", "bob")).status).toBe(200)
          expect((await cancel("admin", "ada")).status).toBe(200)
          expect((await ask("invites", { user: "cy" })).status).toBe(403)
        } finally {
          await policies()
        }
      })

      test("the mail is sent in the call, not queued, since an invite stands only once it went out", async () => {
        const options: unknown[] = []
        const mail = async (_message: Sent, given?: { queue?: boolean }) => void options.push(given)
        expect((await invite({ email: "a@b.test", role: "author" }, { ...mailing, mail })).status).toBe(201)
        expect(options).toEqual([{ queue: false }])
        await db.run`delete from cms_invites`
        await db.run`delete from cms_audit`
      })

      test("a site whose address is known from the request's Host alone mails no link and says what to set", async () => {
        const unknown: AdminDeps = { ...mailing, site: () => ({ name: "Site A" }) }
        const message =
          "An invite mails a link to this site: set site.url in hamur.config.ts, since the Host of a request may be anyone's"
        expect(await answered(await invite({ email: "a@b.test", role: "author" }, unknown))).toEqual([501, { message }])
        const page = await (await answerAdminPage(request("/admin/users", { user: "ada" }), unknown)).text()
        expect(JSON.parse(/id="hamur-cms-admin">(.*?)<\/script>/s.exec(page)![1]!)).toMatchObject({
          noInvites: message,
        })
        expect(await db.sql`select email from cms_invites`).toHaveLength(0)
      })

      test("a bad address or role is 400, an app without cms.users or mail() 501, and a mail that fails 502; none leaves an invite", async () => {
        for (const email of ["", "a b@c.test", "Ada <ada@c.test>", "a@b.test,c@d.test", 1])
          expect((await answered(await invite({ email, role: "author" })))[0]).toBe(400)
        expect(await answered(await invite({ email: "a@b.test", role: "owner" }))).toEqual([
          400,
          { message: 'role must be "admin", "editor", "author" or "contributor" (got "owner")' },
        ])
        const { users: _users, ...mailOnly } = mailing
        const { mail: _mail, ...usersOnly } = mailing
        for (const [as, message] of [
          [deps, NO_USERS],
          [mailOnly, NO_USERS],
          [usersOnly, NO_MAIL],
        ] as const) {
          expect(await answered(await invite({ email: "a@b.test", role: "author" }, as))).toEqual([501, { message }])
          const page = await (await answerAdminPage(request("/admin/users", { user: "ada" }), as)).text()
          expect(JSON.parse(/id="hamur-cms-admin">(.*?)<\/script>/s.exec(page)![1]!)).toMatchObject({
            noInvites: message,
          })
        }
        const failing: AdminDeps = {
          ...mailing,
          mail: async () => {
            throw new Error("550 refused")
          },
        }
        expect(await answered(await invite({ email: "a@b.test", role: "author" }, failing))).toEqual([
          502,
          { message: "The invite could not be mailed; try again" },
        ])
        expect(await answered(await invite({ email: "a@b.test", role: "author" }, mailing, "bob"))).toEqual([
          403,
          FORBIDDEN,
        ])
        expect(sent).toHaveLength(0)
        expect(await db.sql`select email from cms_invites`).toHaveLength(0)
        expect(await db.sql`select id from cms_audit`).toHaveLength(0)
      })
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

      describe("an item for an entry the member may not read", () => {
        const items = [
          { label: "Home", url: "/" },
          { label: "Layoffs", entry: "authors/layoffs", children: [{ label: "Post", entry: "posts/a" }] },
          { label: "More", children: [{ label: "Pay & hours", entry: "authors/pay" }] },
        ]
        const key = process.env.HAMUR_KEY
        beforeAll(() => void (process.env.HAMUR_KEY = Buffer.alloc(32, 7).toString("base64")))
        afterAll(() => {
          if (key === undefined) delete process.env.HAMUR_KEY
          else process.env.HAMUR_KEY = key
        })
        beforeEach(async () => {
          for (const id of ["layoffs", "pay"]) await insert(id, { collection: "authors" })
          await insert("a")
          for (const name of ["main", "foot"])
            expect((await api("menus", { method: "POST", json: { name, items } })).status).toBe(201)
          await policies({
            "closed.cedar": `@id("closed") forbid (principal is Cms::User, action == Cms::Action::"readDrafts", resource is Cms::Entry)
when { principal.role == "editor" && resource.collection == "authors" };`,
          })
        })
        afterEach(async () => {
          await policies()
          await db.run`delete from cms_menus`
        })
        type Item = { label?: string; url?: string; entry?: string; hidden?: string; children?: Item[] }
        const menu = async (user: string, name = "main") => {
          const response = await api("menus", { user })
          const text = await response.text()
          const { items: found } = JSON.parse(text) as {
            items: Array<{ name: string; version: number; items: Item[] }>
          }
          return { text, ...found.find((one) => one.name === name)! }
        }
        const save = async (version: number, sent: unknown) =>
          json(await api("menus/main", { user: "bob", method: "PATCH", json: { version, items: sent } }))
        const refused = (at: string) => [
          400,
          { message: `${at}.hidden stands for no item of this menu; reload the menu` },
        ]

        test("stays in its place as a marker that names nothing, and a save that sends it back keeps it", async () => {
          expect((await menu("ada")).items).toEqual(items)
          const { text, items: shown } = await menu("bob")
          for (const secret of ["Layoffs", "layoffs", '"Pay"', "authors"]) expect(text).not.toContain(secret)
          const hidden = expect.any(String)
          expect(shown).toEqual([
            { label: "Home", url: "/" },
            { hidden, children: [{ label: "Post", entry: "posts/a" }] },
            { label: "More", children: [{ hidden }] },
          ] as never)
          const [home, layoffs, more] = shown
          expect(await save(1, [layoffs, { ...home, label: "Start" }, more])).toEqual([
            200,
            { name: "main", version: 2 },
          ])
          expect((await menu("ada")).items).toEqual([items[1], { label: "Start", url: "/" }, items[2]] as never)
          expect(await save(2, [layoffs])).toEqual([200, { name: "main", version: 3 }])
          expect((await menu("ada")).items).toEqual([items[1]] as never)
        })

        test("a marker made up, sent twice, of another menu or of an item that is gone is 400, and an old version 409", async () => {
          const [, layoffs, more] = (await menu("bob")).items
          const other = (await menu("bob", "foot")).items[1]
          expect(await save(1, [{ hidden: "authors/layoffs" }])).toEqual(refused("items[0]"))
          expect(await save(1, [{ hidden: 1 }])).toEqual(refused("items[0]"))
          expect(await save(1, [layoffs, layoffs])).toEqual(refused("items[1]"))
          expect(await save(1, [{ label: "X", children: [other] }])).toEqual(refused("items[0].children[0]"))
          expect(await save(1, [{ ...layoffs, label: "X" }])).toEqual([
            400,
            { message: "items[0].label is not a field of a hidden item" },
          ])
          expect(
            await json(await api("menus", { user: "bob", method: "POST", json: { name: "new", items: [layoffs] } })),
          ).toEqual(refused("items[0]"))
          expect(await save(1, [more])).toEqual([200, { name: "main", version: 2 }])
          expect(await save(2, [layoffs])).toEqual(refused("items[0]"))
          expect(await save(1, [more])).toEqual([
            409,
            { message: "This menu changed since you opened it (version 1, now 2). Reload to see the changes." },
          ])
          expect((await menu("ada")).items).toEqual([items[2]] as never)
        })

        test("a marker keeps one item, so of two alike each needs its own", async () => {
          const pay = { label: "Pay", entry: "authors/pay" }
          await createMenu({ db, tenant: "a", announce: async () => {} }, "twice", [pay, pay])
          const [one, two] = (await menu("bob", "twice")).items
          const send = async (version: number, sent: unknown) =>
            json(await api("menus/twice", { user: "bob", method: "PATCH", json: { version, items: sent } }))
          expect(await send(1, [one, one])).toEqual(refused("items[1]"))
          expect(await send(1, [two, one])).toEqual([200, { name: "twice", version: 2 }])
          expect(await send(2, [one])).toEqual([200, { name: "twice", version: 3 }])
          expect((await menu("ada", "twice")).items).toEqual([pay])
        })

        test("a marker is as long for any label, and one stored before labels had a limit is kept", async () => {
          const long = { label: "L".repeat(800_000), entry: "authors/pay" }
          const short = { label: "S", entry: "authors/layoffs" }
          await createMenu({ db, tenant: "a", announce: async () => {} }, "long", [long, short])
          const { items: shown } = await menu("bob", "long")
          expect(shown[0]!.hidden!.length).toBe(shown[1]!.hidden!.length)
          expect(shown[0]!.hidden!.length).toBeLessThan(300)
          const send = async (user: string, sent: unknown) =>
            json(await api("menus/long", { user, method: "PATCH", json: { version: 1, items: sent } }))
          expect(await send("ada", [{ ...long, label: "L".repeat(201) }])).toEqual([
            422,
            { message: "items[0].label must be at most 200 characters (got 201)" },
          ])
          expect(await send("bob", [shown[0]])).toEqual([200, { name: "long", version: 2 }])
          expect((await menu("ada", "long")).items).toEqual([long])
        })
      })

      test("a redirect from a live entry's path is the 409 word for word; another is listed and deleted", async () => {
        await insert("a", { status: "published", published_at: at(0) })
        const hidden = await api("redirects", { method: "POST", json: { from: "/a", to: "/b" } })
        expect([hidden.status, await hidden.text()]).toEqual([
          409,
          '{"message":"/a is the path of a live entry; a redirect cannot hide it"}',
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
          { message: "/intro is the path of a live entry; a redirect cannot hide it" },
        ])
        expect((await api("redirects", { method: "DELETE", json: { from: "/old" } })).status).toBe(200)
        expect((await api("redirects", { method: "DELETE", json: { from: "/old" } })).status).toBe(404)
      })

      test("a file entry a save moves is redirected from the file's path once its edit is published", async () => {
        const file = { collection: "posts", id: "intro", path: "/intro", title: "Intro" } as unknown as ContentEntry
        appFiles = { collections: ["posts"], files: async () => [file] }
        const mixed: AdminDeps = {
          ...deps,
          mixed: { collections: ["posts"], files: async () => [file], maxRows: 5 },
        }
        const send = (path: string, method: string, body: unknown) =>
          answerAdminApi(
            request(`/admin/api/${path}`, { user: "ada", method, json: body, headers: { "x-tenant": "base" } }),
            mixed,
          )
        const step = createRequestStep({
          database: () => db,
          baseURL: "/",
          adminPath: "/admin",
          files: mixed.mixed!,
          mayRead: async () => true,
        })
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
          for (const user of ["cy", "dee"]) expect(await json(await api(path, { user }))).toEqual([403, FORBIDDEN])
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

describe("on D1, which takes 100 values in one statement", () => {
  let most = 0
  beforeAll(async () => {
    const binding = fakeD1()
    const limited = {
      ...binding,
      prepare: (text: string) => {
        const prepared = binding.prepare(text)
        const bind = prepared.bind.bind(prepared)
        prepared.bind = (...values) => {
          most = Math.max(most, values.length)
          if (values.length > 100) throw new Error("D1_ERROR: too many SQL variables")
          return bind(...values)
        }
        return prepared
      },
    }
    db = createDatabase("d1", "sqlite", () =>
      openD1({ name: "d1", dialect: "sqlite", binding: "DB" }, async () => ({ DB: limited })),
    )
    for (const { sql } of await migrationsOf("sqlite")) await db.exec(sql)
    await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${new Date()})`
  })
  afterAll(() => db.close())

  test("the list is searched by a text longer than a LIKE pattern may be", async () => {
    const title = "A title of well over fifty bytes, which a search may hold whole"
    await insert("wordy", { title, updated_at: at(1) })
    const path = `/admin/api/c/posts?text=${encodeURIComponent(title.toUpperCase())}`
    const response = await answerAdminApi(request(path, { user: "ada" }), deps)
    const { items } = (await response.json()) as { items: Array<{ id: string }> }
    expect(items.map(({ id }) => id)).toEqual(["wordy"])
    await db.run`delete from cms_entries where id = 'wordy'`
  })

  test("the dashboard of 250 collections holds the newest of all, in order", async () => {
    const names = Array.from({ length: 250 }, (_, index) => `c${index}`)
    for (let index = 0; index < 250; index += 10)
      await insert(`e${index}`, { collection: names[index]!, updated_at: at((index * 7) % 250) })
    for (const [index, day] of [
      [3, 402],
      [120, 401],
      [249, 400],
    ] as const)
      await insert(`s${index}`, { collection: names[index]!, status: "scheduled", published_at: at(day) })
    await insert("elsewhere", { collection: "gone", updated_at: at(900) })
    const many = { ...admin, collections: names.map((name) => ({ name, type: "data" as const, schema: {} })) }
    const response = await answerAdminApi(request("/admin/api/dashboard", { user: "ada" }), { ...deps, admin: many })
    const board = (await response.json()) as Record<string, Array<{ id: string }>>
    expect(response.status).toBe(200)
    const newest = Array.from({ length: 25 }, (_, index) => index * 10).sort(
      (a, b) => ((b * 7) % 250) - ((a * 7) % 250),
    )
    expect(board.recent!.map(({ id }) => id)).toEqual(newest.slice(0, 10).map((index) => `e${index}`))
    expect(board.scheduled!.map(({ id }) => id)).toEqual(["s249", "s120", "s3"])
    expect(most).toBe(100)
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
