import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createEvent } from "../../../../hamur/src/server/event.ts"
import openBunSql from "../../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../../db/src/connectors/bun-sqlite.ts"
import type { Connector } from "../../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../../db/src/runtime/database.ts"
import { migrate } from "../../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../../db/src/types.ts"
import type { HamurEvent } from "hamur/server"
import { MIGRATIONS_DIR } from "../../build/migrations.ts"
import { statement } from "../publish.ts"
import { answerAdminApi } from "./api.ts"
import { PAGE_SIZE } from "./entries.ts"
import { adminShell, answerAdminPage } from "./shell.ts"
import type { AdminConfig, AdminDeps } from "./types.ts"
import { refuseWrite } from "./write.ts"

let db: Database
const SITE = "https://a.test"
const CHANGED = (from: number, now: number) =>
  `This entry changed since you opened it (version ${from}, now ${now}). Reload to see the changes.`

const admin: AdminConfig = {
  path: "/admin",
  baseURL: "/",
  assets: { script: "/_hamur/cms/admin/main.abc123.js", styles: ["/_hamur/cms/admin/main.def456.css"] },
  collections: [
    { name: "posts", type: "page", schema: { type: "object", properties: { title: { type: "string" } } } },
    { name: "authors", type: "data", schema: { type: "object", properties: { name: { type: "string" } } } },
  ],
}

let sessionReads = 0
const deps: AdminDeps = {
  admin,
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
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'editor', ${now}), ('b', 'grace', 'admin', ${now})`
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
    })

    describe("the write rules", () => {
      test("a JSON POST from another origin is 403, and so is one from another site's host or a sandboxed frame", async () => {
        for (const headers of [
          { origin: "https://evil.test" },
          { origin: "https://b.test" },
          { origin: "null" },
          { "sec-fetch-site": "cross-site", origin: "https://evil.test" },
          { "sec-fetch-site": "same-site", origin: "https://b.a.test" },
        ]) {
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
        expect(state).toEqual({ base: "/admin", user: "ada", role: "editor", collections: admin.collections })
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
        const taken = await api("c/posts", { method: "POST", json: { id: "hello", data: {} } })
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
