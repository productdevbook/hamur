import { afterAll, beforeAll, beforeEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { HamurEvent } from "hamur/server"
import { useCmsPolicies } from "../../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate } from "../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import { setAuthz } from "../../../hamur/src/server/authz/define.ts"
import { cachedHandler } from "../../../hamur/src/server/cache.ts"
import { configureAppKey } from "../../../hamur/src/server/crypto/app-key.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { createFileAccess, setFileAccess } from "../../../hamur/src/server/file-access.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage, useStorage } from "../../../hamur/src/server/storage/index.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import type { CmsComment, CmsCommentList } from "../comments.ts"
import { HONEYPOT } from "../form.ts"
import { saveSettings, storedSettings } from "./admin/settings.ts"
import type { AdminDeps } from "./admin/types.ts"
import { createCommentReader, type CommentsQuery } from "./comment-reader.ts"
import type { CommentSettings } from "./comment-settings.ts"
import { createCommentsApi, type ReadableEntry } from "./comments-api.ts"
import {
  COMMENTS_PAGE,
  deleteComments,
  ENTRY_ROOM,
  listComments,
  markComment,
  purgeComments,
  SENDER_ROOM,
  SITE_ROOM,
  type CommentStatus,
} from "./comments.ts"
import { checkFormsTo } from "./forms-to.ts"
import { deleteEntry } from "./publish.ts"
import { createTenantReader } from "./tenants.ts"

const ORIGIN = "https://a.test"
const NOW = new Date("2026-12-18T12:00:05.000Z")
const DAY = 86_400_000
const MOUNTS = ["cache", "comment-answers", "ratelimit"]
const TAKEN: CommentSettings = { collections: ["posts"], guests: true }

let db: Database
const USERS = [
  { id: "ada", name: "Ada", email: "owner@a.test", emailVerified: true },
  { id: "cy", name: " Cy\u202e ", email: "cy@a.test", emailVerified: true },
  { id: "nan", email: "nan@a.test", emailVerified: true },
]
let mails: Array<Parameters<NonNullable<AdminDeps["mail"]>>[0]> = []
let later: Array<() => Promise<void>> = []
/** What a visitor may read, by `<collection>/<id>`. */
let entries: Map<string, ReadableEntry> = new Map()

const deps = {
  db: () => db,
  user: async (event) => event.request.headers.get("x-user") ?? undefined,
  tenant: (event) => event.request.headers.get("x-tenant") ?? "base",
  site: () => ({ origin: ORIGIN, name: "Site A" }),
  users: (ids) => USERS.filter(({ id }) => ids.includes(id)),
  mail: async (message) => void mails.push(message),
  login: "/login",
} as Partial<AdminDeps> as AdminDeps

const readable = async (_: HamurEvent, { collection, id }: { collection: string; id: string }) =>
  entries.get(`${collection}/${id}`)

interface Post {
  json?: unknown
  form?: Record<string, string>
  user?: string
  headers?: Record<string, string>
  address?: string
  method?: string
}

/** A post to `path` below the comments' route, from a page of the site itself. */
async function send(
  path: string,
  { json, form, user, headers, address = "203.0.113.1", method = "POST" }: Post = {},
  given: AdminDeps = deps,
): Promise<Response> {
  const body = new FormData()
  for (const [field, value] of Object.entries(form ?? {})) body.append(field, value)
  const request = new Request(`${ORIGIN}/api/_cms/comments/${path}`, {
    method,
    headers: {
      "sec-fetch-site": "same-origin",
      ...(json === undefined ? {} : { "content-type": "application/json" }),
      ...(form ? { accept: "text/html", referer: `${ORIGIN}/hello?from=menu` } : {}),
      ...(user === undefined ? {} : { "x-user": user }),
      ...headers,
    },
    ...(method === "GET" ? {} : { body: json === undefined ? body : JSON.stringify(json) }),
  })
  const api = createCommentsApi({
    deps: given,
    baseURL: "/",
    later: (_, run) => void later.push(run),
    entries: async () => Response.json({ entry: path }),
    entry: readable,
  })
  const response = await api(createEvent(request, { address, params: { collection: path.split("?")[0]! } }))
  for (const run of later.splice(0)) await run()
  return response
}
const HELLO = "posts?entry=hello"
const answered = async (response: Promise<Response>) => {
  const { status } = await response
  return [status, await (await response).json()]
}

let reader: ReturnType<typeof createCommentReader>
const read = (query?: CommentsQuery, id = "hello") =>
  reader(createEvent(new Request(`${ORIGIN}/${id}`)), { collection: "posts", id }, query)
const texts = ({ items }: CmsCommentList) =>
  items.map(({ name, deleted, replies = [] }) => [deleted ? null : name, ...replies.map((reply) => reply.name)])

const migrationsOf = async (dialect: Dialect) => {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

const silent = { dev: false, warn: () => {} }
beforeAll(async () => {
  setFileAccess(undefined)
  await configureAppKey(btoa("k".repeat(32)), silent)
  await useCmsPolicies({
    database: () => db,
    user: deps.user,
    tenant: deps.tenant,
    files: { collections: [], files: async () => [] },
  })
})
afterAll(async () => {
  setAuthz(undefined)
  await configureAppKey(undefined, silent)
})

function suite(
  name: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  { skip, exec }: { skip?: string; exec?: boolean } = {},
) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    const site = (tenant = "base") => ({ db, tenant })
    const drop = async () => {
      const tables = (await migrationsOf(dialect)).flatMap(({ sql }) =>
        [...sql.matchAll(/^create table (\w+)/gm)].map((m) => m[1]!),
      )
      for (const table of [...tables, "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }
    const setComments = async (comments: CommentSettings, tenant = "base", formsTo?: string) =>
      saveSettings(
        db,
        tenant,
        "ada",
        { comments, ...(formsTo === undefined ? {} : { formsTo: checkFormsTo(formsTo) }) },
        await storedSettings(db, tenant),
      )

    beforeAll(async () => {
      for (const mount of MOUNTS) mountStorage(mount, memoryDriver())
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      const migrations = await migrationsOf(dialect)
      if (exec) for (const file of migrations) await db.exec(file.sql)
      else await migrate(db, migrations)
      reader = createCommentReader({
        database: () => db,
        tenant: createTenantReader({ database: () => db }),
        entry: readable,
        baseURL: "/",
        login: "/login",
      })
    })
    afterAll(async () => {
      setSystemTime()
      if (dialect !== "sqlite") await drop()
      await db.close()
      for (const mount of MOUNTS) await unmountStorage(mount)
    })
    beforeEach(async () => {
      setSystemTime(NOW)
      mails = []
      entries = new Map([
        ["posts/hello", { closed: false }],
        ["posts/other", { closed: false }],
        ["posts/closed", { closed: true }],
        ["notes/hello", { closed: false }],
      ])
      for (const mount of MOUNTS) await useStorage(mount).clear()
      for (const table of [
        "cms_tenants",
        "cms_entries",
        "cms_audit",
        "cms_comments",
        "cms_comment_authors",
        "cms_usage",
        "cms_memberships",
      ])
        await db.exec(`delete from ${table}`)
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('base', 'ada', 'admin', ${NOW})`
      for (const id of ["base", "b"])
        await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (${id}, ${id}, ${id}, 'free', 'active', '{}', ${NOW})`
      await setComments(TAKEN)
    })

    interface Given {
      name?: string
      user?: string | null
      status?: CommentStatus
      parent?: string | null
      entry?: string
      tenant?: string
      at?: Date
    }
    const insert = async (id: string, given: Given = {}) => {
      const {
        name = id,
        user = null,
        status = "approved",
        parent = null,
        entry = "hello",
        tenant = "base",
        at = NOW,
      } = given
      await db.run`insert into cms_comments (tenant_id, id, collection, entry_id, parent_id, author_name, user_id, body, status, created_at) values (${tenant}, ${id}, 'posts', ${entry}, ${parent}, ${name}, ${user}, '["root",{},["p",{},"Hi"]]', ${status}, ${at})`
    }
    const idOf = async (name: string) => (await listComments(site(), { name })).items.map(({ id }) => id)[0]!
    const names = async (tenant = "base") => (await listComments(site(tenant))).items.map((item) => item.name).sort()

    test("the comment of a guest waits, and is on the cached page of its entry once it is approved, and off it once it is not", async () => {
      const page = cachedHandler(
        async (event) => JSON.stringify(await reader(event, { collection: "posts", id: "hello" })),
        {
          maxAge: 600,
          base: "comment-answers",
        },
      )
      const cached = async () =>
        JSON.parse(await (await runHandler(page, createEvent(new Request(`${ORIGIN}/hello`)))).text()) as CmsCommentList
      const empty = await cached()
      expect(empty).toMatchObject({ count: 0, items: [] })
      expect(empty.form!.action).toBe("/api/_cms/comments/posts?entry=hello")
      expect(empty.form!.fields.map((field) => field.name)).toEqual(["name", "text"])
      expect(empty.form).not.toHaveProperty("signIn")

      const text = "One *two*\n\n<img src=x> https://b.test/a."
      expect(await answered(send(HELLO, { json: { name: " Eve  B ", text } }))).toEqual([201, { status: "pending" }])
      expect((await read()).items).toEqual([])
      const { items } = await listComments(site())
      expect(items).toEqual([
        {
          id: expect.any(String),
          at: NOW.toISOString(),
          status: "pending",
          name: "Eve B",
          typed: true,
          collection: "posts",
          entry: "hello",
          reply: false,
          text,
        },
      ])
      const { id } = items[0]!
      expect(await cached()).toEqual(empty)
      expect(await markComment(site(), id, "approved")).toEqual({ id, status: "approved" })
      const comment: CmsComment = {
        id,
        name: "Eve B",
        at: NOW.toISOString(),
        body: [
          ["p", {}, "One ", ["em", {}, "two"]],
          ["p", {}, "<img src=x> ", ["a", { href: "https://b.test/a", rel: "nofollow ugc" }, "https://b.test/a"], "."],
        ],
        replies: [],
      }
      expect(await cached()).toEqual({ ...empty, count: 1, items: [comment] })
      await markComment(site(), id, "spam")
      expect(await cached()).toEqual(empty)
      await markComment(site(), id, "approved")
      expect((await cached()).count).toBe(1)
      await deleteComments(site(), "ada", { id })
      expect(await cached()).toEqual(empty)
    })

    test("who sends a comment is the account of the session and never what the body says", async () => {
      expect(
        await answered(send(HELLO, { user: "cy", json: { name: "Ada", text: "From Cy" }, headers: { "x-id": "ada" } })),
      ).toEqual([201, { status: "pending" }])
      const sent = await db.sql`select author_name, user_id from cms_comments`
      expect(sent).toEqual([{ author_name: "Cy", user_id: "cy" }])
      expect((await listComments(site(), { name: "Cy" })).items).toMatchObject([{ user: "cy", typed: false }])
      const issues = [{ message: "Unknown field", path: ["user"] }]
      expect(await answered(send(HELLO, { json: { name: "Eve", text: "Hi", user: "ada" } }))).toEqual([
        422,
        { message: "The comment was not taken", issues },
      ])
      expect(await answered(send(HELLO, { user: "nan", json: { text: "Hi" } }))).toEqual([
        422,
        {
          message: "The comment was not taken",
          issues: [{ message: "Write a name with a letter or a digit", path: ["name"] }],
        },
      ])
      expect((await send(HELLO, { user: "nan", json: { name: "Nan", text: "Hi" } })).status).toBe(201)
      expect((await listComments(site(), { name: "Nan" })).items).toMatchObject([{ user: "nan", typed: true }])
    })

    test("an account whose last word from a moderator is an approval is shown at once, as a member who may judge them is, and a guest never", async () => {
      const post = async (user: string | undefined, text: string, name?: string) => {
        await useStorage("ratelimit").clear()
        const json = { text, ...(name === undefined ? {} : { name }) }
        return (await answered(send(HELLO, { json, ...(user === undefined ? {} : { user }) })))[1].status
      }
      expect(await post("ada", "Mine")).toBe("approved")
      expect(await post("cy", "First")).toBe("pending")
      expect(await post("cy", "Second")).toBe("pending")
      const id = await idOf("Cy")
      await markComment(site(), id, "approved")
      expect(await post("cy", "Third")).toBe("approved")
      expect(await post(undefined, "I am Cy", "Cy")).toBe("pending")
      expect(await post("nan", "Nameless", "Nan")).toBe("pending")
      await markComment(site(), await idOf("Nan"), "approved")
      expect(await post("nan", "Any name", "Ada")).toBe("pending")
      await markComment(site(), id, "spam")
      expect(await post("cy", "Fourth")).toBe("pending")
      expect(mails).toEqual([])
    })

    test("an account once marked as spam waits until the next approval, whatever is deleted or purged", async () => {
      const post = async (text: string) => {
        await useStorage("ratelimit").clear()
        return (await answered(send(HELLO, { user: "cy", json: { text } })))[1].status
      }
      const judge = async (status: CommentStatus) =>
        markComment(site(), (await listComments(site(), { user: "cy" })).items[0]!.id, status)
      await post("First")
      await judge("approved")
      expect(await post("Second")).toBe("approved")
      await judge("spam")
      await deleteComments(site(), "ada", { status: "spam" })
      expect(await post("Third")).toBe("pending")
      await deleteComments(site(), "ada", { user: "cy" })
      expect(await names()).toEqual([])
      expect(await post("Fourth")).toBe("pending")
      await judge("approved")
      expect(await post("Fifth")).toBe("approved")
      await judge("spam")
      await judge("pending")
      expect(await post("Sixth")).toBe("pending")
      const authors = async () => db.sql`select user_id, name from cms_comment_authors`
      expect(await authors()).toEqual([{ user_id: "cy", name: null }])
      await judge("approved")
      expect(await authors()).toEqual([{ user_id: "cy", name: "Cy" }])
      await judge("pending")
      expect(await post("Seventh")).toBe("pending")
      await judge("approved")
      await deleteComments(site(), "ada", { user: "cy" })
      expect(await authors()).toEqual([])
    })

    test("an account that changed its name waits again, and what was approved keeps its name", async () => {
      const post = async (name: string, text: string) => {
        await useStorage("ratelimit").clear()
        const renamed = { ...deps, users: () => [{ id: "cy", name }] } as AdminDeps
        return (await answered(send(HELLO, { user: "cy", json: { text } }, renamed)))[1].status
      }
      await post("Cy", "First")
      await markComment(site(), await idOf("Cy"), "approved")
      expect(await post("Cy", "Second")).toBe("approved")
      expect(await post("Ada", "Third")).toBe("pending")
      expect(texts(await read())).toEqual([["Cy"], ["Cy"]])
      expect(await post("Cy\u200b", "Fourth")).toBe("approved")
      await markComment(site(), await idOf("Ada"), "approved")
      expect(await post("Ada", "Fifth")).toBe("approved")
      expect(await post("Cy", "Sixth")).toBe("pending")
    })

    test("a delete by account finds what it wrote under every name, and no one else's", async () => {
      await insert("a1", { name: "Cy", user: "cy" })
      await insert("a2", { name: "Cy L.", user: "cy", status: "spam" })
      await insert("a3", { name: "Cy" })
      await insert("a4", { name: "Cy", user: "ada" })
      expect((await listComments(site(), { user: "cy" })).items.map(({ id }) => id).sort()).toEqual(["a1", "a2"])
      expect(await deleteComments(site(), "ada", { user: "cy" })).toEqual({ deleted: 2 })
      expect((await listComments(site())).items.map(({ id }) => id).sort()).toEqual(["a3", "a4"])
      expect((await listComments(site(), { name: " C\u200by " })).items).toHaveLength(2)
    })

    test("a page shows the newest threads first with their answers, the oldest first, and the older ones by the cursor", async () => {
      const at = (seconds: number) => new Date(NOW.getTime() + seconds * 1000)
      await insert("t1", { at: at(1) })
      await insert("t2", { at: at(2) })
      await insert("t3", { at: at(2) })
      await insert("r2", { parent: "t1", at: at(9) })
      await insert("r1", { parent: "t1", at: at(8) })
      await insert("waiting", { parent: "t1", status: "pending" })
      await insert("hidden", { status: "spam" })
      await insert("under", { parent: "hidden" })
      await insert("elsewhere", { entry: "other" })
      await insert("theirs", { tenant: "b" })
      const first = await read({ limit: 2 })
      expect([first.count, texts(first)]).toEqual([5, [["t3"], ["t2"]]])
      const second = await read({ limit: 2, cursor: first.next! })
      expect([second.count, texts(second), second.next]).toEqual([5, [["t1", "r1", "r2"]], undefined])
      expect(texts(await read({ cursor: null }))).toEqual([["t3"], ["t2"], ["t1", "r1", "r2"]])
      await expect(read({ cursor: "x" })).rejects.toMatchObject({ status: 400 })
      for (const limit of [0, COMMENTS_PAGE + 1, 1.5])
        await expect(read({ limit })).rejects.toMatchObject({
          message: `useComments: limit must be an integer from 1 to 50 (got ${limit})`,
        })
    })

    test("an answer joins the thread it answers in, and one to a comment that is not shown is a 404", async () => {
      await insert("t1")
      await insert("waiting", { status: "pending" })
      await insert("elsewhere", { entry: "other" })
      const reply = (parent: string, text: string) => send(`${HELLO}&parent=${parent}`, { user: "ada", json: { text } })
      expect((await reply("t1", "One")).status).toBe(201)
      expect((await reply(await idOf("Ada"), "Two")).status).toBe(201)
      const parents = await db.sql`select distinct parent_id from cms_comments where user_id = 'ada'`
      expect(parents).toEqual([{ parent_id: "t1" }])
      expect(texts(await read())).toEqual([["t1", "Ada", "Ada"]])
      for (const parent of ["waiting", "elsewhere", "gone"]) {
        await useStorage("ratelimit").clear()
        expect(await answered(reply(parent, "No"))).toEqual([
          404,
          { message: "The comment you answer is not there any more" },
        ])
      }
    })

    test("a deleted comment with answers keeps its place without its name and text, and goes with the last of them", async () => {
      await insert("t1", { user: "cy" })
      await insert("r1", { parent: "t1" })
      await insert("r2", { parent: "t1" })
      expect(await deleteComments(site(), "ada", { id: "t1" })).toEqual({ deleted: 1 })
      const held = await db.sql`select author_name, user_id from cms_comments where id = 't1'`
      expect(held).toEqual([{ author_name: "", user_id: null }])
      const list = await read()
      expect([list.count, texts(list)]).toEqual([2, [[null, "r1", "r2"]]])
      expect(list.items[0]).toMatchObject({ id: "t1", name: "", body: [], deleted: true })
      expect(await names()).toEqual(["r1", "r2"])
      await expect(markComment(site(), "t1", "approved")).rejects.toMatchObject({ status: 404 })
      await expect(deleteComments(site(), "ada", { id: "t1" })).rejects.toMatchObject({
        status: 404,
        message: "This comment is not there any more",
      })
      expect((await send(`${HELLO}&parent=t1`, { json: { name: "Eve", text: "Late" } })).status).toBe(404)
      await deleteComments(site(), "ada", { id: "r1" })
      expect(texts(await read())).toEqual([[null, "r2"]])
      await deleteComments(site(), "ada", { id: "r2" })
      expect(await db.sql`select id from cms_comments`).toEqual([])
    })

    test("an entry no visitor reads, a collection without comments, a closed entry and another site take none and show none", async () => {
      const json = { name: "Eve", text: "Hi" }
      const refused = { message: "There is nothing here to comment on" }
      for (const path of ["posts?entry=draft", "notes?entry=hello", "posts", "posts?entry="])
        expect([path, ...(await answered(send(path, { json })))]).toEqual([path, 404, refused])
      expect(await answered(send(HELLO, { json, headers: { "x-tenant": "b" } }))).toEqual([404, refused])
      expect(await answered(send("posts?entry=closed", { json, address: "203.0.113.2" }))).toEqual([
        403,
        { message: "This page takes no comments any more" },
      ])
      expect(await db.sql`select id from cms_comments`).toEqual([])
      await insert("old", { entry: "closed" })
      await insert("hidden", { entry: "draft" })
      const closed = await read({}, "closed")
      expect([texts(closed), closed.form]).toEqual([[["old"]], undefined])
      expect(await read({}, "draft")).toEqual({ count: 0, items: [] })
      await setComments({ collections: [], guests: true })
      expect(await read({}, "closed")).toEqual({ count: 0, items: [] })
    })

    test("an entry that goes away while its comment is sent keeps none", async () => {
      const racing = {
        ...deps,
        users: async () => {
          entries.clear()
          return []
        },
      } as AdminDeps
      expect((await send(HELLO, { user: "nan", json: { name: "Nan", text: "Hi" } }, racing)).status).toBe(404)
      expect(await db.sql`select id from cms_comments`).toEqual([])
      expect(mails).toEqual([])
    })

    test("a site that takes none from guests asks them to sign in", async () => {
      await setComments({ collections: ["posts"], guests: false })
      expect((await read()).form!.signIn).toBe("/login")
      const json = { name: "Eve", text: "Hi" }
      expect(await answered(send(HELLO, { json }))).toEqual([401, { message: "Sign in to leave a comment" }])
      const page = await send(HELLO, { form: json })
      expect(page.status).toBe(401)
      expect(await page.text()).toContain('<a href="/login?redirect=%2Fhello%3Ffrom%3Dmenu">Sign in</a>')
      expect((await send(HELLO, { user: "cy", json: { text: "Hi" } })).status).toBe(201)
    })

    test("a browser without a script is led to a page of thanks, and sees what it wrote again when it is refused", async () => {
      const action = "/api/_cms/comments/posts?entry=hello"
      const back = "back=%2Fhello%3Ffrom%3Dmenu"
      const sent = await send(HELLO, { form: { name: "Eve", text: "One\r\nTwo", [HONEYPOT]: "" } })
      expect([sent.status, sent.headers.get("location")]).toEqual([303, `${action}&sent=1&${back}`])
      const own = await send(HELLO, { user: "ada", form: { text: "Mine" } })
      expect(own.headers.get("location")).toBe(`${action}&sent=shown&${back}`)
      const thanks = async (query: string) => (await send(`${HELLO}&${query}&${back}`, { method: "GET" })).text()
      expect(await thanks("sent=1")).toContain("Your comment is shown once it is approved.")
      expect(await thanks("sent=1")).toContain('<a href="/hello?from=menu">')
      expect(await thanks("sent=shown")).toContain("Your comment is on the page.")

      await insert("t1")
      const refused = await send(`${HELLO}&parent=t1`, { form: { name: "?", text: '"><script>alert(1)</script>' } })
      const html = await refused.text()
      expect([refused.status, refused.headers.get("content-type")]).toEqual([422, "text/html; charset=utf-8"])
      expect(html).not.toContain("<script>")
      expect(html).toContain("&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;</textarea>")
      expect(html).toContain('<strong role="alert">Write a name with a letter or a digit</strong>')
      expect(html).toContain(`action="${action}&amp;parent=t1&amp;${back}"`)
      expect((await send(HELLO, { method: "GET" })).headers.get("content-type")).toContain("application/json")
    })

    test("a filled honeypot, another origin, a text that is too long or empty and a sixth comment in a minute store nothing", async () => {
      const refused = async (post: Post) => {
        await useStorage("ratelimit").clear()
        return answered(send(HELLO, post))
      }
      const json = { name: "Eve", text: "Hi" }
      expect(await refused({ json: { ...json, [HONEYPOT]: "x" } })).toEqual([
        400,
        { message: "The comment was not taken" },
      ])
      expect(await refused({ json, headers: { "sec-fetch-site": "cross-site" } })).toEqual([
        403,
        { message: "Cross-origin request blocked" },
      ])
      const issue = async (text: string) => (await refused({ json: { ...json, text } }))[1].issues
      expect(await issue("x".repeat(4001))).toEqual([{ message: "Must be at most 4000 characters", path: ["text"] }])
      const scans: string[] = []
      const { indexOf } = String.prototype
      const spy = spyOn(String.prototype, "indexOf").mockImplementation(function (this: string, mark, from) {
        if (this.length > 4000 && mark === "*") scans.push(mark)
        return indexOf.call(this, mark, from)
      })
      try {
        expect(await issue("*a ".repeat(20_000))).toEqual([
          { message: "Must be at most 4000 characters", path: ["text"] },
        ])
      } finally {
        spy.mockRestore()
      }
      expect(scans).toEqual([])
      expect(await issue("\u200b \u202e")).toEqual([{ message: "Write a comment", path: ["text"] }])
      expect(await db.sql`select id from cms_comments`).toEqual([])
      await useStorage("ratelimit").clear()
      for (let at = 0; at < 5; at++)
        expect((await send(HELLO, { user: "ada", json: { text: `${at}` } })).status).toBe(201)
      expect((await send("posts?entry=other", { json })).status).toBe(429)
      expect((await send(HELLO, { json, address: "203.0.113.2" })).status).toBe(201)
    })

    test("a comment sent twice is answered as it is now, and two accounts with one name and text send two", async () => {
      const guest = { json: { name: "Eve", text: "Hi" } }
      expect(await answered(send(HELLO, guest))).toEqual([201, { status: "pending" }])
      await markComment(site(), await idOf("Eve"), "approved")
      expect(await answered(send(HELLO, guest))).toEqual([201, { status: "approved" }])
      const form = { name: "Eve", text: "Hi" }
      expect((await send(HELLO, { form })).headers.get("location")).toContain("sent=shown")
      await markComment(site(), await idOf("Eve"), "spam")
      expect(await answered(send(HELLO, guest))).toEqual([201, { status: "pending" }])
      await useStorage("ratelimit").clear()
      for (const user of ["one", "two"])
        expect((await send(HELLO, { user, json: { name: "Sam", text: "Hi" } })).status).toBe(201)
      expect(await names()).toEqual(["Eve", "Sam", "Sam"])
    })

    test("an entry whose page has an access rule takes and shows comments for who passes it alone", async () => {
      entries.set("posts/hello", { closed: false, paths: ["/members/hello"] })
      await insert("t1")
      setFileAccess(createFileAccess({ "/members/**": { basicAuth: { username: "admin", password: "secret" } } }, true))
      const authorization = `Basic ${btoa("admin:secret")}`
      const list = (headers: Record<string, string>) =>
        reader(createEvent(new Request(`${ORIGIN}/hello`, { headers })), { collection: "posts", id: "hello" })
      try {
        const json = { name: "Eve", text: "Hi" }
        expect((await send(HELLO, { json })).status).toBe(401)
        const refused = await send(HELLO, { form: json })
        expect(refused.status).toBe(401)
        expect(await refused.text()).not.toContain("Sign in")
        expect(await names()).toEqual(["t1"])
        expect(await list({})).toEqual({ count: 0, items: [] })
        expect((await send(HELLO, { json, headers: { authorization } })).status).toBe(201)
        expect(texts(await list({ authorization }))).toEqual([["t1"]])
      } finally {
        setFileAccess(undefined)
      }
    })

    /** The database, which runs `before` once ahead of the next call of `key`. */
    const once = (key: "run" | "batch", before: () => Promise<unknown>) => {
      let isDone = false
      return new Proxy(db, {
        get: (target, name) => {
          const value = Reflect.get(target, name)
          if (name !== key || isDone) return value
          return async (...args: unknown[]) => {
            isDone = true
            await before()
            return value.apply(target, args)
          }
        },
      })
    }

    test("an answer sent while what it answers is deleted goes with it", async () => {
      await insert("t1")
      const late = once("run", async () => {
        await db.run`delete from cms_comments where id = 't1'`
      })
      const racing = { ...deps, db: () => late } as AdminDeps
      expect((await send(`${HELLO}&parent=t1`, { json: { name: "Eve", text: "Hi" } }, racing)).status).toBe(404)
      expect(await db.sql`select id from cms_comments`).toEqual([])

      await insert("t2")
      const other = once("batch", () => insert("r2", { parent: "t2" }))
      expect(await deleteComments({ db: other, tenant: "base" }, "ada", { id: "t2" })).toEqual({ deleted: 1 })
      expect(await db.sql`select id from cms_comments`).toEqual([])
    })

    test("a delete that fails once its rows are gone drops the cached page all the same", async () => {
      await insert("t1")
      const page = cachedHandler(
        async (event) => JSON.stringify(await reader(event, { collection: "posts", id: "hello" })),
        { maxAge: 600, base: "comment-failing" },
      )
      const count = async () =>
        JSON.parse(await (await runHandler(page, createEvent(new Request(`${ORIGIN}/failing`)))).text()).count
      expect(await count()).toBe(1)
      const failing = once("batch", async () => {
        await db.run`delete from cms_comments where id = 't1'`
        throw new Error("The connection is closed")
      })
      await expect(deleteComments({ db: failing, tenant: "base" }, "ada", { id: "t1" })).rejects.toThrow(
        "The connection is closed",
      )
      expect(await count()).toBe(0)
    })

    test("a comment that waits is mailed as text to the address of the settings, and one sent twice is stored and mailed once", async () => {
      await setComments(TAKEN, "base", "owner@a.test")
      const json = { name: "Eve\nBcc: x@b.test", text: "[label](https://b.test/) <a href='x'>" }
      for (let at = 0; at < 2; at++) expect((await send(HELLO, { json })).status).toBe(201)
      expect(await names()).toEqual(["Eve Bcc: x@b.test"])
      expect(mails).toHaveLength(1)
      const [{ html, ...mail }] = mails as [(typeof mails)[0]]
      expect(mail).toEqual({ to: { address: "owner@a.test" }, subject: "Comment to approve on Site A" })
      expect(html).toContain("posts/hello")
      expect(html).toContain("[label](https://b.test/) &lt;a href=")
      expect(html).not.toContain("<a ")
      expect((await send(HELLO, { user: "ada", json: { text: "Mine" } })).status).toBe(201)
      expect(mails).toHaveLength(1)
      const failing = { ...deps, mail: () => Promise.reject(new Error("no server")) }
      expect((await send(HELLO, { json: { name: "Eve", text: "Kept" } }, failing)).status).toBe(201)
      expect(await names()).toHaveLength(3)
    })

    const fill = async (entry: string, count: number, status: CommentStatus) => {
      const rows = Array.from(
        { length: count },
        (_, index) =>
          `('base', '${status}${entry}${index}', 'posts', '${entry}', 'x', '[]', '${status}', '2026-01-01 00:00:00')`,
      )
      for (let from = 0; from < rows.length; from += 1000)
        await db.exec(
          `insert into cms_comments (tenant_id, id, collection, entry_id, author_name, body, status, created_at) values ${rows.slice(from, from + 1000).join(", ")}`,
        )
    }
    let sender = 0
    /** The status of a post from an address of its own. */
    const fresh = async (path = HELLO, user?: string) => {
      const json = { ...(user === undefined ? { name: "Eve" } : {}), text: `Hi ${(sender += 1)}` }
      return (await send(path, { json, address: `203.0.${sender >> 8}.${sender & 255}`, ...(user ? { user } : {}) }))
        .status
    }
    const told = () => mails.map(({ subject }) => subject).filter((subject) => !subject.startsWith("Comment to"))
    const OTHER = "posts?entry=other"

    test("an entry and a site show no more than they may hold, and the owner is told once before each is full", async () => {
      await setComments(TAKEN, "base", "owner@a.test")
      await fill("hello", ENTRY_ROOM.approved, "approved")
      const entry = "Comments on posts/hello: full on Site A"
      expect([await fresh(), await fresh(HELLO, "ada"), await fresh(OTHER), told()]).toEqual([503, 503, 201, [entry]])
      expect(await answered(send(HELLO, { json: { name: "Eve", text: "More" } }))).toEqual([
        503,
        { message: "No comments are taken here at the moment" },
      ])
      await fill("x", SITE_ROOM.approved * 0.8 - ENTRY_ROOM.approved, "approved")
      const nearly = [entry, "Comments: 80 % full on Site A"]
      expect([await fresh(OTHER), told()]).toEqual([201, nearly])
      expect([await fresh(OTHER), told()]).toEqual([201, nearly])
      await fill("y", SITE_ROOM.approved * 0.2, "approved")
      const full = [...nearly, "Comments: full on Site A"]
      expect([await fresh(OTHER, "ada"), told()]).toEqual([503, full])
      expect([await fresh(OTHER), told()]).toEqual([503, full])
      expect(mails.at(-1)!.html).toContain(`${SITE_ROOM.approved} of ${SITE_ROOM.approved} comments.`)
      expect(await deleteComments(site(), "ada", { status: "approved" })).toEqual({ deleted: 900, left: true })
    }, 60_000)

    test("the comments that wait take no place of those that are shown, and the owner is told of them apart", async () => {
      await setComments(TAKEN, "base", "owner@a.test")
      await fill("hello", ENTRY_ROOM.pending - 1, "pending")
      const entry = "Waiting comments on posts/hello: full on Site A"
      expect([await fresh(), told()]).toEqual([201, [entry]])
      expect(mails.at(-1)!.html).toContain(
        "No new waiting comment is taken until you approve or delete some in the admin.",
      )
      expect([await fresh(), await fresh(HELLO, "ada"), await fresh(OTHER)]).toEqual([503, 201, 201])
      await fill("x", SITE_ROOM.pending - ENTRY_ROOM.pending - 2, "pending")
      const full = [entry, "Waiting comments: full on Site A"]
      expect([await fresh(OTHER), told()]).toEqual([201, full])
      expect([await fresh(OTHER), await fresh(OTHER, "ada"), told()]).toEqual([503, 201, full])
      expect((await read()).count).toBe(1)
      const { items } = await listComments(site(), { status: "pending" })
      await markComment(site(), items[0]!.id, "spam")
      expect(await fresh(OTHER)).toBe(201)
    }, 60_000)

    test("one sender has a few comments waiting on an entry and on the site, and more once they are judged", async () => {
      const paths = [HELLO, OTHER, "posts?entry=e1", "posts?entry=e2"]
      for (const id of ["e1", "e2"]) entries.set(`posts/${id}`, { closed: false })
      const post = async (path: string, given: Post = {}) => {
        await useStorage("ratelimit").clear()
        const json = { ...(given.user === undefined ? { name: "Eve" } : {}), text: `Hi ${(sender += 1)}` }
        return answered(send(path, { json, ...given }))
      }
      const refused = [429, { message: "Your last comments still wait to be approved; write again after that" }]
      let sent = 0
      for (const path of paths)
        for (let at = 0; at < SENDER_ROOM.entry && sent < SENDER_ROOM.site; at++, sent++)
          expect((await post(path))[0]).toBe(201)
      expect(await post(HELLO)).toEqual(refused)
      expect(await post("posts?entry=e2")).toEqual(refused)
      expect((await post(HELLO, { address: "203.0.113.9" }))[0]).toBe(201)
      expect((await post(HELLO, { user: "cy" }))[0]).toBe(201)
      const senders = await db.sql<{ sender: string }>`select distinct sender from cms_comments`
      expect(senders).toHaveLength(3)
      for (const one of senders) expect(one.sender).toMatch(/^[0-9a-f]{64}$/)
      const { items } = await listComments(site(), { name: "Eve" })
      const own = items.filter(({ entry }) => entry === "other")
      for (const [index, status] of (["approved", "spam", "pending"] as const).entries())
        await markComment(site(), own[index]!.id, status)
      expect(await db.sql`select id from cms_comments where entry_id = 'other' and sender is not null`).toEqual([])
      expect((await post(OTHER))[0]).toBe(201)
    })

    test("a site judges its own comments alone, and a suspended one takes none", async () => {
      await setComments(TAKEN, "b")
      await insert("theirs", { tenant: "b", status: "pending" })
      await expect(markComment(site(), "theirs", "approved")).rejects.toMatchObject({ status: 404 })
      await expect(deleteComments(site(), "ada", { id: "theirs" })).rejects.toMatchObject({ status: 404 })
      expect(await deleteComments(site(), "ada", {})).toEqual({ deleted: 0 })
      expect([await names(), await names("b")]).toEqual([[], ["theirs"]])
      await db.run`update cms_tenants set status = 'suspended' where id = 'b'`
      const tenancy = { baseDomain: "sites.test" } as AdminDeps["tenancy"]
      const post = { json: { name: "Eve", text: "Hi" }, headers: { "x-tenant": "b" } }
      expect(await answered(send(HELLO, post, { ...deps, tenancy } as AdminDeps))).toEqual([
        503,
        { message: "This site is suspended." },
      ])
      expect(await names("b")).toEqual(["theirs"])
    })

    test("the comments are listed 50 at a time, of one status or one name, and all of a name are deleted with one row of the audit log", async () => {
      for (let index = 0; index < COMMENTS_PAGE + 2; index++)
        await insert(`c${String(index).padStart(2, "0")}`, {
          name: index % 2 ? "Eve" : "Bo",
          status: index < 2 ? "pending" : "approved",
          at: new Date(NOW.getTime() + Math.floor(index / 2) * 1000),
        })
      const first = await listComments(site())
      expect([first.items.length, first.items[0]!.id]).toEqual([COMMENTS_PAGE, "c51"])
      const second = await listComments(site(), { cursor: first.nextCursor! })
      expect([second.items.map(({ id }) => id), second.nextCursor]).toEqual([["c01", "c00"], null])
      const waiting = await listComments(site(), { status: "pending", name: "Eve" })
      expect(waiting.items.map(({ id }) => id)).toEqual(["c01"])
      expect((await listComments(site(), { name: "eve" })).items).toEqual([])
      expect(await deleteComments(site(), "ada", { name: "Eve" })).toEqual({ deleted: 26 })
      expect(new Set(await names())).toEqual(new Set(["Bo"]))
      expect(await deleteComments(site(), "ada", { id: "c00" })).toEqual({ deleted: 1 })
      const audit =
        await db.sql`select user_id, action, collection, entry_id from cms_audit where action = 'comment:delete' order by entry_id`
      expect(audit).toHaveLength(2)
      expect(audit).toContainEqual({ user_id: "ada", action: "comment:delete", collection: null, entry_id: null })
      expect(audit).toContainEqual({ user_id: "ada", action: "comment:delete", collection: "posts", entry_id: "hello" })
    })

    test("a comment nobody judged goes after a year and one marked as spam after 30 days, and an approved one stays", async () => {
      for (const [id, days, status] of [
        ["old", 365, "pending"],
        ["kept", 364, "pending"],
        ["spam", 30, "spam"],
        ["fresh", 29, "spam"],
        ["shown", 4000, "approved"],
      ] as const)
        await insert(id, { status, at: new Date(NOW.getTime() - days * DAY) })
      const errors: unknown[] = []
      await purgeComments({ db, now: NOW, log: { error: (error) => void errors.push(error) } })
      expect([await names(), errors]).toEqual([["fresh", "kept", "shown"], []])
    })

    test("the purge keeps the answers to a comment it removes, and drops a place once its last answer is purged", async () => {
      const old = new Date(NOW.getTime() - 400 * DAY)
      const purge = async () =>
        purgeComments({
          db,
          now: NOW,
          log: {
            error: (error) => {
              throw error
            },
          },
        })
      await insert("t1", { status: "spam", at: old, user: "cy" })
      await insert("r1", { parent: "t1" })
      await insert("t2", { at: old })
      await insert("r2", { parent: "t2", status: "pending", at: old })
      await insert("t3", { status: "spam", at: old })
      await insert("r3", { parent: "t3", status: "spam", at: old })
      await insert("t1", { status: "spam", at: old, tenant: "b" })
      await deleteComments(site(), "ada", { id: "t2" })
      expect(texts(await read())).toEqual([])
      await purge()
      expect(texts(await read())).toEqual([[null, "r1"]])
      expect(await db.sql`select tenant_id, id, status from cms_comments order by id`).toEqual([
        { tenant_id: "base", id: "r1", status: "approved" },
        { tenant_id: "base", id: "t1", status: "approved" },
      ])
      await deleteComments(site(), "ada", { id: "r1" })
      expect(await db.sql`select id from cms_comments`).toEqual([])
    })

    test("the comments of an entry go with it once it is deleted from the trash", async () => {
      await db.run`insert into cms_entries (tenant_id, id, collection, locale, path, status, data, version, announced_version, trashed_at, created_at, updated_at) values ('base', 'hello', 'posts', '', '/hello', 'draft', '{}', 3, 3, ${NOW}, ${NOW}, ${NOW})`
      await insert("mine")
      await insert("other", { entry: "other" })
      await insert("theirs", { tenant: "b" })
      const writer = { db, tenant: "base", user: "ada", app: ["posts"], announce: async () => {} }
      await expect(deleteEntry(writer, "posts", "hello", { version: 2 })).rejects.toMatchObject({ status: 409 })
      expect(await names()).toEqual(["mine", "other"])
      await deleteEntry(writer, "posts", "hello", { version: 3 })
      expect([await names(), await names("b")]).toEqual([["other"], ["theirs"]])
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
const postgresDatabase = ownDatabase(postgres, "hamur_cms_comments")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_comments")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
