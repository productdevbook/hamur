import { afterAll, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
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
import { configureAppKey } from "../../../hamur/src/server/crypto/app-key.ts"
import { setAuthz } from "../../../hamur/src/server/authz/define.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage, useStorage } from "../../../hamur/src/server/storage/index.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { HONEYPOT } from "../form.ts"
import { saveSettings, storedSettings } from "./admin/settings.ts"
import type { AdminDeps } from "./admin/types.ts"
import {
  collectionInput,
  createCollection,
  deleteCollection,
  listCollections,
  updateCollection,
  type CollectionWriter,
} from "./collections.ts"
import { tellRoom } from "./form-mail.ts"
import { FORM_MAX } from "./form-room.ts"
import { checkFormsTo, refuseFormsTo } from "./forms-to.ts"
import { createFormsApi } from "./forms-api.ts"
import {
  deleteSubmissions,
  listSubmissions,
  markSubmission,
  purgeSubmissions,
  readRoom,
  SUBMISSIONS_PAGE,
} from "./submissions.ts"

const SITE = "https://a.test"
const NOW = new Date("2026-12-18T12:00:05.000Z")
const DAY = 86_400_000

const SCHEMA = {
  type: "object",
  title: "Contact",
  "x-hamur-cms": "form",
  properties: {
    name: { type: "string", title: "Name", maxLength: 20 },
    email: { type: "string", title: "Email" },
    message: { type: "string", "x-hamur-cms": "textarea", title: "Message" },
    seats: { type: "integer", minimum: 1 },
    topics: { type: "array", items: { enum: ["sales", "help"] } },
    news: { type: "boolean" },
  },
  required: ["message"],
}

let db: Database
const USERS = [
  { id: "ada", email: "Owner@a.test", emailVerified: true },
  { id: "bob", email: "bob@a.test", emailVerified: false },
  { id: "cy", email: "cy@a.test", emailVerified: true },
  { id: "eve", email: "eve@b.test", emailVerified: true },
]
let mails: Array<Parameters<NonNullable<AdminDeps["mail"]>>[0]> = []
let later: Array<() => Promise<void>> = []

const deps = {
  appCollections: ["posts"],
  db: () => db,
  tenant: (event) => event.request.headers.get("x-tenant") ?? "a",
  site: () => ({ origin: SITE, name: "Site A" }),
  users: (ids) => USERS.filter(({ id }) => ids.includes(id)),
  mail: async (message) => void mails.push(message),
} as Partial<AdminDeps> as AdminDeps

const writer = (tenant = "a"): CollectionWriter => ({ db, tenant, user: "ada", app: ["posts"] })
const addForm = async (name = "contact", tenant = "a", schema: object = SCHEMA) =>
  createCollection(writer(tenant), name, collectionInput({ type: "data", schema }, "name"))

interface Post {
  json?: unknown
  form?: Record<string, string | string[] | Blob>
  headers?: Record<string, string>
  address?: string
  path?: string
  method?: string
}

/** A post of a page of the site itself, from `address`. */
async function send(
  name: string,
  { json, form, headers, address = "203.0.113.1", path = "", method = "POST" }: Post = {},
  given: AdminDeps = deps,
): Promise<Response> {
  const body = new FormData()
  for (const [field, value] of Object.entries(form ?? {}))
    for (const one of Array.isArray(value) ? value : [value]) body.append(field, one)
  const request = new Request(`${SITE}/api/_cms/forms/${name}${path}`, {
    method,
    headers: {
      "sec-fetch-site": "same-origin",
      ...(json === undefined ? {} : { "content-type": "application/json" }),
      ...(form ? { accept: "text/html", referer: `${SITE}/contact?from=menu` } : {}),
      ...headers,
    },
    ...(method === "GET" ? {} : { body: json === undefined ? body : JSON.stringify(json) }),
  })
  const api = createFormsApi({
    deps: given,
    baseURL: "/",
    later: (_, run) => void later.push(run),
    entries: async () => Response.json({ entry: name }),
  })
  const response = await api(createEvent(request, { address, params: { form: name } }))
  for (const run of later.splice(0)) await run()
  return response
}
const answered = async (response: Promise<Response>) => {
  const { status } = await response
  return [status, await (await response).json()]
}
const stored = async (form = "contact", tenant = "a") =>
  (await listSubmissions({ db, tenant }, form)).items.map(({ data, status }) => ({ data, status }))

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
  await configureAppKey(btoa("k".repeat(32)), silent)
  await useCmsPolicies({
    database: () => db,
    user: async () => undefined,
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
    const drop = async () => {
      const tables = (await migrationsOf(dialect)).flatMap(({ sql }) =>
        [...sql.matchAll(/^create table (\w+)/gm)].map((m) => m[1]!),
      )
      for (const table of [...tables, "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }
    beforeAll(async () => {
      for (const mount of ["cache", "ratelimit"]) mountStorage(mount, memoryDriver())
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      const migrations = await migrationsOf(dialect)
      if (exec) for (const file of migrations) await db.exec(file.sql)
      else await migrate(db, migrations)
    })
    afterAll(async () => {
      setSystemTime()
      if (dialect !== "sqlite") await drop()
      await db.close()
      for (const mount of ["cache", "ratelimit"]) await unmountStorage(mount)
    })
    beforeEach(async () => {
      setSystemTime(NOW)
      mails = []
      await useStorage("ratelimit").clear()
      for (const table of [
        "cms_tenants",
        "cms_entries",
        "cms_audit",
        "cms_collections",
        "cms_submissions",
        "cms_usage",
        "cms_memberships",
      ])
        await db.exec(`delete from ${table}`)
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${NOW}), ('a', 'bob', 'admin', ${NOW}), ('a', 'cy', 'author', ${NOW}), ('b', 'eve', 'admin', ${NOW})`
      await addForm()
    })

    test("a JSON post and the post of a browser without a script are stored, with the texts of a form read as its fields hold them", async () => {
      expect(await answered(send("contact", { json: { name: "Ada", message: "Hi", seats: 2, news: true } }))).toEqual([
        201,
        { form: "contact" },
      ])
      const posted = await send("contact", {
        form: { name: " ", message: "One\r\nTwo", seats: "3", topics: ["sales", "help"], [HONEYPOT]: "" },
      })
      expect([posted.status, posted.headers.get("location")]).toEqual([
        303,
        "/api/_cms/forms/contact?sent=1&back=%2Fcontact%3Ffrom%3Dmenu",
      ])
      const rows = await stored()
      expect(rows).toHaveLength(2)
      expect(rows).toContainEqual({ status: "new", data: { name: "Ada", message: "Hi", seats: 2, news: true } })
      expect(rows).toContainEqual({
        status: "new",
        data: { message: "One\nTwo", seats: 3, topics: ["sales", "help"], news: false },
      })
      const thanks = await send("contact", { method: "GET", path: "?sent=1&back=%2Fcontact%3Ffrom%3Dmenu" })
      expect([thanks.status, thanks.headers.get("cache-control")]).toEqual([200, "private, no-store"])
      expect(await thanks.text()).toContain('<a href="/contact?from=menu">Back to the page</a>')
    })

    test("the 6th post of an address in a minute is refused, and those of another address and another minute are not", async () => {
      for (let at = 0; at < 5; at++)
        expect((await send("contact", { json: { message: `Number ${at}` } })).status).toBe(201)
      expect(await answered(send("contact", { json: { message: "Number 5" } }))).toEqual([
        429,
        { message: "Too Many Requests" },
      ])
      expect(await stored()).toHaveLength(5)
      expect((await send("contact", { json: { message: "Number 5" }, address: "203.0.113.2" })).status).toBe(201)
      setSystemTime(new Date(NOW.getTime() + 60_000))
      expect((await send("contact", { json: { message: "Number 6" } })).status).toBe(201)
    })

    test("a sender posts 50 a day, and the addresses of one IPv6 network are one sender", async () => {
      const post = (at: number, address: string) => {
        setSystemTime(new Date(NOW.getTime() + at * 60_000))
        return send("contact", { json: { message: `Number ${at}` }, address })
      }
      for (let at = 0; at < 5; at++)
        expect((await send("contact", { json: { message: `${at}` }, address: `2001:db8:1:2::${at + 1}` })).status).toBe(
          201,
        )
      expect((await send("contact", { json: { message: "5" }, address: "2001:db8:1:2:a:b:c:d" })).status).toBe(429)
      expect((await send("contact", { json: { message: "5" }, address: "2001:db8:1:3::1" })).status).toBe(201)
      for (let at = 1; at <= 45; at++) expect((await post(at, `2001:db8:1:2::${at}`)).status).toBe(201)
      expect((await post(46, "2001:db8:1:2::1")).status).toBe(429)
      expect((await post(46, "203.0.113.1")).status).toBe(201)
      setSystemTime(new Date(NOW.getTime() + DAY))
      expect((await send("contact", { json: { message: "Next" }, address: "2001:db8:1:2::1" })).status).toBe(201)
    })

    test("a filled honeypot, another origin, another type, a large body and an unknown form store nothing", async () => {
      const refused = async (post: Post, form = "contact") => {
        await useStorage("ratelimit").clear()
        return answered(send(form, post))
      }
      const message = "Hi"
      expect(await refused({ json: { message, [HONEYPOT]: "x" } })).toEqual([
        400,
        { message: "The message was not taken" },
      ])
      const trapped = await send("contact", { form: { message, [HONEYPOT]: "x" } })
      expect(trapped.status).toBe(400)
      for (const headers of [{ "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }])
        expect(await refused({ json: { message }, headers })).toEqual([
          403,
          { message: "Cross-origin request blocked" },
        ])
      expect(await refused({ json: { message }, headers: { "content-type": "text/plain" } })).toEqual([
        415,
        { message: "A form takes application/json or multipart/form-data" },
      ])
      expect((await refused({ json: { message: "x".repeat(70_000) } }))[0]).toBe(413)
      expect(await refused({ json: [message] })).toEqual([400, { message: "The body must be a JSON object" }])
      expect(await refused({ json: { message } }, "gone")).toEqual([404, { message: "This form is not here any more" }])
      expect(await stored()).toEqual([])
      expect(mails).toEqual([])
    })

    test("fields the form does not take are each an issue, and a blank one of a page opened before a change is none", async () => {
      expect(
        await answered(
          send("contact", {
            json: { name: "x".repeat(21), seats: "2", topics: ["other"], news: "yes", role: "admin", old: "" },
          }),
        ),
      ).toEqual([
        422,
        {
          message: "The message does not pass the form",
          issues: [
            { message: "Unknown field", path: ["role"] },
            { message: "Required", path: ["message"] },
            { message: "Must be at most 20 characters", path: ["name"] },
            { message: "Expected a whole number", path: ["seats"] },
            { message: 'Expected one of "sales", "help"', path: ["topics", "0"] },
            { message: "Expected a boolean", path: ["news"] },
          ],
        },
      ])
      expect(await stored()).toEqual([])
    })

    test("a refused post without a script shows the form again with what was written, as text", async () => {
      const response = await send("contact", {
        form: { name: '"><script>alert(1)</script>', message: "", seats: "0", topics: "help", file: new Blob(["x"]) },
      })
      const html = await response.text()
      expect([response.status, response.headers.get("content-type")]).toEqual([422, "text/html; charset=utf-8"])
      expect(html).not.toContain("<script>")
      expect(html).toContain('value="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"')
      expect(html).toContain('<strong role="alert">Must be at least 1</strong>')
      expect(html).toContain('<strong role="alert">Required</strong>')
      expect(html).toContain('<input type="checkbox" name="topics" value="help" checked>')
      expect(html).toContain('action="/api/_cms/forms/contact?back=%2Fcontact%3Ffrom%3Dmenu"')
      expect(html).toContain("This form changed since you opened it")
      expect(await stored()).toEqual([])
    })

    test("the way back is a path of the site alone", async () => {
      for (const back of ["//evil.test", "/\\evil.test", "https://evil.test/", "javascript:alert(1)", "/a\nb"]) {
        const page = await send("contact", { method: "GET", path: `?sent=1&back=${encodeURIComponent(back)}` })
        expect(await page.text()).not.toContain("<a ")
      }
      const posted = await send("contact", { form: { message: "Hi" }, headers: { referer: "https://evil.test/x" } })
      expect(posted.headers.get("location")).toBe("/api/_cms/forms/contact?sent=1")
    })

    test("a message sent twice is stored and mailed once, at the same moment and over the end of a minute too", async () => {
      await mailTo("owner@a.test")
      setSystemTime(new Date("2026-12-18T12:00:59.500Z"))
      const post = { json: { message: "Once" } }
      expect((await Promise.all([send("contact", post), send("contact", post)])).map(({ status }) => status)).toEqual([
        201, 201,
      ])
      setSystemTime(new Date("2026-12-18T12:01:00.500Z"))
      expect((await send("contact", post)).status).toBe(201)
      expect(await stored()).toHaveLength(1)
      expect(mails).toHaveLength(1)
      expect((await send("contact", { ...post, address: "203.0.113.2" })).status).toBe(201)
      setSystemTime(new Date("2026-12-18T12:03:00.000Z"))
      expect((await send("contact", post)).status).toBe(201)
      expect(await stored()).toHaveLength(3)
    })

    const mailTo = async (formsTo: string) => {
      if (!(await db.first`select id from cms_tenants where id = 'a'`))
        await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values ('a', 'a', 'A', 'free', 'active', '{}', ${NOW})`
      await saveSettings(db, "a", "ada", { formsTo: checkFormsTo(formsTo) }, await storedSettings(db, "a"))
    }

    test("a message is mailed to the address of the settings alone, with what the visitor wrote as text in its body", async () => {
      const json = { email: "visitor@b.test", name: "Ada\nBcc: x@b.test", message: "<a href='https://b.test'>Hi</a>" }
      expect((await send("contact", { json })).status).toBe(201)
      expect(mails).toEqual([])
      await mailTo("owner@a.test")
      expect((await send("contact", { json: { ...json, message: `${json.message}!` } })).status).toBe(201)
      expect(mails).toHaveLength(1)
      const [{ html, ...mail }] = mails as [(typeof mails)[0]]
      expect(mail).toEqual({ to: { address: "owner@a.test" }, subject: "Contact: new message on Site A" })
      expect(html).toContain("visitor@b.test")
      expect(html).not.toContain("<a ")
      expect(html).toContain("&lt;a href=")
      const failing = { ...deps, mail: () => Promise.reject(new Error("no server")) }
      expect((await send("contact", { json: { message: "Kept" } }, failing)).status).toBe(201)
      expect(await stored()).toHaveLength(3)
    })

    test("a site has its own forms and messages, and a suspended one takes none", async () => {
      await addForm("contact", "b")
      expect((await send("contact", { json: { message: "To b" }, headers: { "x-tenant": "b" } })).status).toBe(201)
      expect([await stored(), await stored("contact", "b")]).toEqual([
        [],
        [{ status: "new", data: { message: "To b" } }],
      ])
      const [{ id }] = (await listSubmissions({ db, tenant: "b" }, "contact")).items as unknown as [{ id: string }]
      const a = { db, tenant: "a" }
      await expect(markSubmission(a, "contact", id, "spam")).rejects.toMatchObject({ status: 404 })
      await expect(deleteSubmissions(a, "ada", "contact", { id })).rejects.toMatchObject({ status: 404 })
      await deleteSubmissions(a, "ada", "contact", {})
      expect(await stored("contact", "b")).toHaveLength(1)

      await addForm("contact", "z")
      await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values ('z', 'z', 'Z', 'free', 'suspended', '{}', ${NOW})`
      const tenancy = { baseDomain: "sites.test" } as AdminDeps["tenancy"]
      const post = { json: { message: "Hi" }, headers: { "x-tenant": "z" } }
      expect(await answered(send("contact", post, { ...deps, tenancy } as AdminDeps))).toEqual([
        503,
        { message: "This site is suspended." },
      ])
      expect(await stored("contact", "z")).toEqual([])
    })

    test("a form with messages is not deleted, and one that is full takes no more until some are", async () => {
      expect((await send("contact", { json: { message: "Hi" } })).status).toBe(201)
      await expect(deleteCollection(writer(), "contact", 1)).rejects.toMatchObject({
        status: 409,
        message: 'the form "contact" holds 1 message; delete every message first',
      })
      await mailTo("owner@a.test")
      let held = 1
      const fillTo = async (count: number) => {
        const rows = Array.from(
          { length: count - held },
          (_, index) => `('a', 'x${held + index}', 'contact', '{}', '2026-01-01 00:00:00')`,
        )
        for (let from = 0; from < rows.length; from += 1000)
          await db.exec(
            `insert into cms_submissions (tenant_id, id, form, data, created_at) values ${rows.slice(from, from + 1000).join(", ")}`,
          )
        held = count
      }
      let sender = 0
      const post = async () => {
        const { status } = await send("contact", {
          json: { message: `Message ${sender}` },
          address: `203.0.113.${(sender += 1)}`,
        })
        if (status === 201) held++
        return status
      }
      const told = () => mails.map(({ subject }) => subject).filter((subject) => !subject.includes("new message"))
      await fillTo(FORM_MAX * 0.8 - 2)
      expect([await post(), told()]).toEqual([201, []])
      const nearly = "Contact: 80 % full on Site A"
      expect([await post(), told()]).toEqual([201, [nearly]])
      expect([await post(), told()]).toEqual([201, [nearly]])
      await fillTo(FORM_MAX - 1)
      const full = [nearly, "Contact: full on Site A"]
      expect([await post(), told()]).toEqual([201, full])
      const refused = mails.length
      for (let at = 0; at < 3; at++) expect(await post()).toBe(503)
      expect(mails).toHaveLength(refused)
      expect(await answered(send("contact", { json: { message: "More" } }))).toEqual([
        503,
        { message: "This form takes no messages at the moment" },
      ])
      expect(await readRoom({ db, tenant: "a" }, "contact")).toEqual({
        form: { count: FORM_MAX, max: FORM_MAX },
        site: { count: FORM_MAX, max: 50_000 },
      })
      const { items } = await listSubmissions({ db, tenant: "a" }, "contact")
      expect(items).toHaveLength(SUBMISSIONS_PAGE)
      expect(await deleteSubmissions({ db, tenant: "a" }, "ada", "contact", {})).toEqual({ deleted: FORM_MAX })
      const audit = await db.sql<{
        user_id: string
        collection: string
      }>`select user_id, collection from cms_audit where action = 'submission:delete'`
      expect(audit).toEqual([{ user_id: "ada", collection: "contact" }])
      expect([await post(), told()]).toEqual([201, full])
      const marks = await db.sql<{ value: number | string }>`select value from cms_usage where tenant_id = 'a'`
      expect(marks.map(({ value }) => Number(value))).toEqual([0])
      await deleteSubmissions({ db, tenant: "a" }, "ada", "contact", {})
      expect(await deleteCollection(writer(), "contact", 1)).toEqual({ name: "contact" })
    })

    test("the messages are listed 50 at a time, the newest first, of one status when asked", async () => {
      const site = { db, tenant: "a" }
      for (let index = 0; index < SUBMISSIONS_PAGE + 2; index++)
        await db.run`insert into cms_submissions (tenant_id, id, form, data, created_at) values ('a', ${`m${String(index).padStart(2, "0")}`}, 'contact', '{"message":"Hi"}', ${new Date(NOW.getTime() + Math.floor(index / 2) * 1000)})`
      const first = await listSubmissions(site, "contact")
      expect(first.items).toHaveLength(SUBMISSIONS_PAGE)
      expect(first.items[0]).toEqual({
        id: "m51",
        at: "2026-12-18T12:00:30.000Z",
        status: "new",
        data: { message: "Hi" },
      })
      const second = await listSubmissions(site, "contact", { cursor: first.nextCursor! })
      expect([second.items.map(({ id }) => id), second.nextCursor]).toEqual([["m01", "m00"], null])
      expect(await markSubmission(site, "contact", "m07", "spam")).toEqual({ id: "m07", status: "spam" })
      expect(await markSubmission(site, "contact", "m07", "spam")).toEqual({ id: "m07", status: "spam" })
      expect((await listSubmissions(site, "contact", { status: "spam" })).items.map(({ id }) => id)).toEqual(["m07"])
      expect(await deleteSubmissions(site, "ada", "contact", { status: "spam" })).toEqual({ deleted: 1 })
      await expect(deleteSubmissions(site, "ada", "contact", { id: "m07" })).rejects.toMatchObject({ status: 404 })
    })

    test("a message goes after a year, and one marked as spam after 30 days", async () => {
      for (const [id, days, status] of [
        ["old", 365, "done"],
        ["kept", 364, "new"],
        ["spam", 30, "spam"],
        ["fresh", 29, "spam"],
      ] as const)
        await db.run`insert into cms_submissions (tenant_id, id, form, data, created_at, status) values ('a', ${id}, 'contact', '{}', ${new Date(NOW.getTime() - days * DAY)}, ${status})`
      const errors: unknown[] = []
      await purgeSubmissions({ db, now: NOW, log: { error: (error) => void errors.push(error) } })
      expect((await listSubmissions({ db, tenant: "a" }, "contact")).items.map(({ id }) => id)).toEqual([
        "fresh",
        "kept",
      ])
      expect(errors).toEqual([])
    })

    test("the purge removes more than one statement takes, and a run that is stopped leaves the rest to the next", async () => {
      const rows = Array.from(
        { length: 200 },
        (_, index) => `('${index % 2 ? "a" : "b"}', 'x${index}', 'contact', '{}', '2025-01-01 00:00:00')`,
      )
      await db.exec(`insert into cms_submissions (tenant_id, id, form, data, created_at) values ${rows.join(", ")}`)
      const left = async () =>
        Number(
          (await db.first<{ left_over: number | string }>`select count(*) as left_over from cms_submissions`)!
            .left_over,
        )
      const run = { db, now: NOW, log: { error: (error: unknown) => expect(error).toBeUndefined() } }
      let reads = 0
      const signal = {
        get aborted() {
          return reads++ > 0
        },
      } as AbortSignal
      await purgeSubmissions({ ...run, signal })
      expect(await left()).toBe(110)
      await purgeSubmissions(run)
      expect(await left()).toBe(0)
    })

    test("with tenants the mail goes to the verified email of a member who may read the messages alone, when it is saved and when it is sent", async () => {
      const event = (tenant: string) => createEvent(new Request(SITE, { headers: { "x-tenant": tenant } }))
      await refuseFormsTo(event("a"), deps, "owner@a.test")
      for (const address of ["bob@a.test", "cy@a.test", "eve@b.test", "victim@c.test"])
        await expect(refuseFormsTo(event("a"), deps, address)).rejects.toMatchObject({
          status: 422,
          message: `settings.formsTo must be the verified email of a member of this site who may read the messages of its forms (got "${address}")`,
        })
      await refuseFormsTo(event("base"), deps, "victim@c.test")
      const tenancy = { baseDomain: "sites.test" } as AdminDeps["tenancy"]
      await expect(
        refuseFormsTo(event("base"), { ...deps, tenancy } as AdminDeps, "victim@c.test"),
      ).rejects.toMatchObject({ status: 422 })

      await mailTo("owner@a.test")
      expect((await send("contact", { json: { message: "One" } })).status).toBe(201)
      expect(mails).toHaveLength(1)
      await db.run`update cms_memberships set role = 'author' where user_id = 'ada'`
      expect((await send("contact", { json: { message: "Two" } })).status).toBe(201)
      await db.run`delete from cms_memberships where user_id = 'ada'`
      expect((await send("contact", { json: { message: "Three" } })).status).toBe(201)
      expect(mails).toHaveLength(1)
      expect(await stored()).toHaveLength(3)
    })

    test("a mark whose mail failed is told with the next message", async () => {
      await mailTo("owner@a.test")
      const [form] = await listCollections(db, "a", ["posts"])
      const event = createEvent(new Request(SITE, { headers: { "x-tenant": "a" } }))
      const room = { form: { count: FORM_MAX * 0.8, max: FORM_MAX }, site: { count: FORM_MAX * 0.8, max: 50_000 } }
      const told = { form: 0, site: 0 }
      const markOf = async () =>
        Number((await db.first<{ value: number | string }>`select value from cms_usage`)!.value)
      const failing = { ...deps, mail: () => Promise.reject(new Error("no server")) }
      await tellRoom(event, failing, form!, room, told)
      expect(await markOf()).toBe(0)
      await tellRoom(event, deps, form!, room, told)
      await tellRoom(event, deps, form!, room, told)
      expect(await markOf()).toBe(80)
      expect(mails.map(({ subject }) => subject)).toEqual(["Contact: 80 % full on Site A"])
    })

    test("a message is checked again by a form saved while it was sent", async () => {
      const [form] = await listCollections(db, "a", ["posts"])
      const short = { ...SCHEMA, required: [], properties: { message: { type: "string", maxLength: 1 } } }
      let isSaved = false
      const batch: typeof db.batch = async (queries) => {
        if (!isSaved) {
          isSaved = true
          await updateCollection(writer(), form!, form!.version, collectionInput({ schema: short }, "version", form))
        }
        return db.batch(queries)
      }
      const racing = new Proxy(db, {
        get(target, key) {
          const value: unknown = key === "batch" ? batch : Reflect.get(target, key)
          return typeof value === "function" ? value.bind(target) : value
        },
      })
      const given = { ...deps, db: () => racing }
      expect((await send("contact", { json: { message: "Hi" } }, given)).status).toBe(422)
      expect(await stored()).toEqual([])
      expect((await send("contact", { json: { message: "H" } }, given)).status).toBe(201)
      expect(await stored()).toHaveLength(1)
    })

    test("a collection named forms is made, and its entries are read where the forms post to", async () => {
      await createCollection(
        writer(),
        "forms",
        collectionInput({ type: "data", schema: { type: "object", properties: {} } }, "name"),
      )
      for (const path of ["", "?drafts=1"])
        expect(await answered(send("contact", { method: "GET", path }))).toEqual([200, { entry: "contact" }])
      const thanks = await send("contact", { method: "GET", path: "?sent=1" })
      expect(await thanks.text()).toContain("Thank you")
    })

    test("a form keeps the order of its fields", async () => {
      const [contact] = await listCollections(db, "a")
      expect(Object.keys(contact!.schema.properties as object)).toEqual(Object.keys(SCHEMA.properties))
      expect(contact!.schema).toEqual({ $schema: expect.any(String), ...SCHEMA })
    })

    test("a form stays one and takes the fields a visitor can fill", async () => {
      const refused = (properties: object) => addForm("other", "a", { ...SCHEMA, required: [], properties })
      for (const field of [
        { type: "string", format: "date-time" },
        { type: "string", "x-hamur-cms": "media" },
        { type: "array", "x-hamur-cms": "markdown" },
        { type: "object", properties: {} },
        { enum: [1] },
        { enum: ["a", " "] },
      ])
        await expect(refused({ field })).rejects.toMatchObject({ status: 422 })
      await expect(refused({})).rejects.toMatchObject({ status: 422, message: "a form needs a field" })
      await expect(refused({ [HONEYPOT]: { type: "string" } })).rejects.toMatchObject({ status: 422 })

      const [contact] = await listCollections(db, "a")
      const plain = { type: "object", properties: SCHEMA.properties }
      expect(() => collectionInput({ schema: plain }, "version", contact)).toThrow(
        "contact is a form and cannot become a collection of entries; make a new one",
      )
      expect(() => collectionInput({ read: "signedIn" }, "version", contact)).toThrow(
        "a form holds no entries to read; leave out read",
      )
      const changed = collectionInput(
        { schema: { ...SCHEMA, properties: { text: { type: "string" } }, required: ["text"] } },
        "version",
        contact,
      )
      await updateCollection(writer(), contact!, 1, changed)
      expect((await send("contact", { json: { message: "Old" } })).status).toBe(422)
      expect((await send("contact", { json: { text: "New", message: "" } })).status).toBe(201)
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
const postgresDatabase = ownDatabase(postgres, "hamur_cms_forms")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_forms")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
