import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createError, type HamurEvent } from "hamur/server"
import { defineListener, setAppEvents } from "../../../../hamur/src/server/app-events.ts"
import { createEvent } from "../../../../hamur/src/server/event.ts"
import { memoryDriver } from "../../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../../hamur/src/server/storage/index.ts"
import { setAuthz } from "../../../../hamur/src/server/authz/define.ts"
import openBunSql from "../../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../../db/src/runtime/database.ts"
import { migrate } from "../../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../../db/src/types.ts"
import { useCmsPolicies } from "../../../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../../../tests/utils/own-database.ts"
import { MIGRATIONS_DIR } from "../../build/migrations.ts"
import cmsEvents from "../../events.ts"
import type { CmsUser } from "../../types.ts"
import { settingsOf } from "../tenants.ts"
import { NOT_A_MEMBER } from "./access.ts"
import { answerAdminApi } from "./api.ts"
import { LAST_ADMIN, MEMBER_PAGE } from "./members.ts"
import { PLATFORM_ONLY, TENANT_PAGE } from "./platform.ts"
import { answerAdminPage, type ShellState } from "./shell.ts"
import type { AdminDeps } from "./types.ts"

let db: Database
let asked: string[][] = []

const told: unknown[] = []
setAppEvents({
  events: [async () => ({ default: cmsEvents })],
  listeners: [
    {
      name: "cms-usage",
      on: "cms.usage",
      queue: false,
      load: async () => ({ default: defineListener({ on: "cms.usage", run: (payload) => void told.push(payload) }) }),
    },
  ],
})

const USERS: CmsUser[] = [
  { id: "ada", name: "Ada", email: "ada@example.com", emailVerified: true },
  { id: "bob", email: "bob@example.com" },
  { id: "grace", name: "Grace", email: "grace@example.com", platform: false },
  { id: "pia", name: "Pia", email: "pia@example.com", platform: true },
]

const deps: AdminDeps = {
  admin: { path: "/admin", baseURL: "/", trailingSlash: "ignore", assets: { styles: [] }, collections: [] },
  schemas: {},
  appCollections: [],
  db: () => db,
  user: async (event) => event.request.headers.get("x-user") ?? undefined,
  tenant: (event) => event.request.headers.get("x-tenant") ?? "a",
  site: () => ({ name: "Example" }),
  login: "/login",
  users: async (ids) => {
    asked.push([...ids])
    return USERS
  },
  tenancy: {
    baseDomain: "sites.example.com",
    signup: true,
    plan: "free",
    plans: { free: "rows", pro: "rows", own: "database" },
    isolation: "rows",
    graceDays: 30,
  },
  siteOf: async (_event, id) => (id === "base" ? { name: "Example", url: "https://example.com" } : undefined),
  handoff: async (_event, tenant) => {
    const row = await db.first`select id from cms_tenants where id = ${tenant} and status in ('active', 'suspended')`
    if (!row || tenant === "base") throw createError({ status: 404 })
    return `https://${tenant}.sites.example.com/admin/handoff?token=t`
  },
}

interface Init {
  user?: string
  tenant?: string
  method?: string
  json?: unknown
  using?: AdminDeps
}

function eventOf(path: string, { user = "ada", tenant = "a", method = "GET", json = {} }: Init): HamurEvent {
  const headers = new Headers({ "x-tenant": tenant, "x-user": user, "sec-fetch-site": "same-origin" })
  if (method !== "GET") headers.set("content-type", "application/json")
  return createEvent(
    new Request(`https://example.com${path}`, {
      method,
      headers,
      ...(method === "GET" ? {} : { body: JSON.stringify(json) }),
    }),
  )
}

async function call(path: string, init: Init = {}): Promise<[number, any]> {
  const response = await answerAdminApi(eventOf(`/admin/api/${path}`, init), init.using ?? deps)
  return [response.status, await response.json()]
}

const page = (path: string, init: Init = {}) => answerAdminPage(eventOf(path, init), init.using ?? deps)
const stateOf = async (response: Response) =>
  JSON.parse(/id="hamur-cms-admin">(.*?)<\/script>/s.exec(await response.text())![1]!) as ShellState

const give = (id: string, role: string, init: Init = {}) =>
  call(`members/${id}`, { method: "PATCH", json: { role }, ...init })
const remove = (id: string, init: Init = {}) => call(`members/${id}`, { method: "DELETE", ...init })

const FORBIDDEN: [number, unknown] = [403, { message: "Forbidden" }]
const LAST: [number, unknown] = [409, { message: LAST_ADMIN }]
const noMember = (id: string): [number, unknown] => [404, { message: `no member "${id}" on this site` }]
const noSite = (id: string): [number, unknown] => [404, { message: `no site "${id}" that you may open` }]

/** The policies the CMS ships, with `files` of the app's over them. */
const policies = (files?: Record<string, string>) =>
  useCmsPolicies(
    { database: () => db, user: deps.user, tenant: deps.tenant, files: { collections: [], files: async () => [] } },
    files,
  )

async function migrationsOf(dialect: Dialect) {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

const NOW = new Date("2026-12-18T10:00:00.000Z")

const member = (tenant: string, user: string, role: string) =>
  db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values (${tenant}, ${user}, ${role}, ${NOW})`

/** A site with its primary domain and, not verified, `<id>.com`. */
async function site(id: string, status = "active", plan = "free") {
  await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (${id}, ${id}, ${`Site ${id}`}, ${plan}, ${status}, '{}', ${NOW})`
  await db.run`insert into cms_domains (host, tenant_id, verify_token, verified_at, is_primary) values (${`${id}.sites.example.com`}, ${id}, ${`claim-of-${id}`}, ${NOW}, 1)`
  await db.run`insert into cms_domains (host, tenant_id, verify_token, is_primary) values (${`${id}.com`}, ${id}, ${`claim-of-${id}`}, 0)`
}

const roles = async (tenant = "a") =>
  Object.fromEntries(
    (
      await db.sql<{ user_id: string; role: string }>`
        select user_id, role from cms_memberships where tenant_id = ${tenant} order by user_id`
    ).map(({ user_id, role }) => [user_id, role]),
  )

const audit = async () =>
  (
    await db.sql<{ tenant_id: string; user_id: string | null; action: string; detail: unknown }>`
      select tenant_id, user_id, action, detail from cms_audit order by tenant_id`
  ).map(({ tenant_id, user_id, action, detail }) => [tenant_id, user_id, action, settingsOf(detail)])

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
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      const files = await migrationsOf(dialect)
      if (exec) for (const file of files) await db.exec(file.sql)
      else await migrate(db, files)
      await policies()
      mountStorage("cache", memoryDriver())
    })
    afterAll(async () => {
      setAuthz(undefined)
      await unmountStorage("cache")
      if (dialect !== "sqlite") await drop()
      await db.close()
    })
    beforeEach(async () => {
      asked = []
      for (const table of ["tenants", "domains", "memberships", "invites", "usage", "audit"])
        await db.exec(`delete from cms_${table}`)
      await site("a")
      await site("b")
      for (const [user, role] of [
        ["ada", "admin"],
        ["bob", "editor"],
        ["cy", "author"],
      ] as const)
        await member("a", user, role)
      await member("b", "grace", "admin")
    })

    describe("the members", () => {
      test("an admin lists those of the site alone, with the name and email cms.users gives, and ids without it", async () => {
        const joinedAt = NOW.toISOString()
        expect(await call("members")).toEqual([
          200,
          {
            items: [
              { id: "ada", name: "Ada", email: "ada@example.com", role: "admin", joinedAt },
              { id: "bob", email: "bob@example.com", role: "editor", joinedAt },
              { id: "cy", role: "author", joinedAt },
            ],
            nextCursor: null,
            roles: ["admin", "editor", "author", "contributor"],
          },
        ])
        expect(asked).toEqual([["ada", "bob", "cy"]])
        const { users: _, ...using } = deps
        expect((await call("members", { using }))[1].items).toEqual([
          { id: "ada", role: "admin", joinedAt },
          { id: "bob", role: "editor", joinedAt },
          { id: "cy", role: "author", joinedAt },
        ])
      })

      test("a list pages 50 members", async () => {
        for (let at = 0; at < MEMBER_PAGE; at++) await member("a", `m${String(at).padStart(2, "0")}`, "contributor")
        const [, first] = await call("members")
        const [, second] = await call(`members?cursor=${first.nextCursor}`)
        expect([first.items.length, second.items.length, second.nextCursor]).toEqual([MEMBER_PAGE, 3, null])
        expect(new Set([...first.items, ...second.items].map(({ id }) => id)).size).toBe(MEMBER_PAGE + 3)
      })

      test("an admin gives another role and removes a member, each with its audit row", async () => {
        expect(await give("cy", "editor")).toEqual([200, { id: "cy", role: "editor" }])
        expect(await give("cy", "editor")).toEqual([200, { id: "cy", role: "editor" }])
        expect(await audit()).toEqual([["a", "ada", "role", { user: "cy", from: "author", to: "editor" }]])
        await db.run`delete from cms_audit`
        expect(await remove("cy")).toEqual([200, { id: "cy" }])
        expect(await audit()).toEqual([["a", "ada", "remove", { user: "cy", role: "editor" }]])
        expect(await roles()).toEqual({ ada: "admin", bob: "editor" })
        expect(await call("dashboard", { user: "cy" })).toEqual([403, { message: NOT_A_MEMBER }])
      })

      test("the last admin is neither removed nor given another role; one of two is", async () => {
        expect(await give("ada", "editor")).toEqual(LAST)
        expect(await remove("ada")).toEqual(LAST)
        expect(await audit()).toEqual([])
        expect((await give("bob", "admin"))[0]).toBe(200)
        expect((await remove("ada"))[0]).toBe(200)
        expect(await remove("bob", { user: "bob" })).toEqual(LAST)
        expect(await roles()).toEqual({ bob: "admin", cy: "author" })
      })

      test("a removal deletes the invites to the member's address, whatever their role, and a refused one none", async () => {
        const using: AdminDeps = {
          ...deps,
          users: () => [
            { id: "cy", email: "Cy@Example.com", emailVerified: true },
            { id: "ada", email: "ada@example.com", emailVerified: true },
          ],
        }
        const invite = async (tenant: string, email: string, role: string, by: string) => {
          const token = `${tenant}-${email}-${role}`
          const hash = new Bun.CryptoHasher("sha256").update(token).digest("hex")
          await db.run`insert into cms_invites (tenant_id, token_hash, email, role, invited_by, expires_at) values (${tenant}, ${hash}, ${email}, ${role}, ${by}, ${new Date(Date.now() + 3_600_000)})`
          return token
        }
        const token = await invite("a", "cy@example.com", "admin", "ada")
        await invite("a", "cy@example.com", "author", "ada")
        await invite("a", "ada@example.com", "editor", "ada")
        await invite("a", "new@example.com", "editor", "ada")
        await invite("b", "cy@example.com", "editor", "grace")
        const open = async (init: Init = {}) =>
          (await call("invites", init))[1].items.map(({ email }: { email: string }) => email)
        expect(await open()).toEqual(["ada@example.com", "cy@example.com", "cy@example.com", "new@example.com"])

        expect(await remove("ada", { using })).toEqual(LAST)
        expect(await open()).toHaveLength(4)
        expect(await remove("cy", { using })).toEqual([200, { id: "cy" }])
        expect(await open()).toEqual(["ada@example.com", "new@example.com"])
        expect(await open({ user: "grace", tenant: "b" })).toEqual(["cy@example.com"])
        expect(await call("invites/accept", { method: "POST", user: "cy", json: { token }, using })).toEqual([
          400,
          { message: "This invite is used, cancelled or expired. Ask for a new one." },
        ])
        expect(await roles()).toEqual({ ada: "admin", bob: "editor" })
        expect(await audit()).toEqual([["a", "ada", "remove", { user: "cy", role: "author" }]])
      })

      test("an accept past the users of the plan is 403 and keeps its invite; a member's is not, and a removal makes room", async () => {
        const newcomers = ["n0", "n1", "n2", "n3", "n4"]
        const full: [number, unknown] = [
          403,
          { message: "This site's plan allows 4 users. Delete some or change the plan." },
        ]
        const mailed: unknown[] = []
        const using: AdminDeps = {
          ...deps,
          limits: { free: { users: 4 } },
          site: () => ({ name: "Example", origin: "https://a.test" }),
          mail: async (message) => void mailed.push(message),
          users: (ids) => ids.map((id) => ({ id, email: `${id}@example.com`, emailVerified: true })),
        }
        for (const id of [...newcomers, "cy"])
          await db.run`insert into cms_invites (tenant_id, token_hash, email, role, invited_by, expires_at) values ('a', ${new Bun.CryptoHasher("sha256").update(id).digest("hex")}, ${`${id}@example.com`}, 'author', 'ada', ${new Date(Date.now() + 3_600_000)})`
        await db.run`insert into cms_usage (tenant_id, metric, value) values ('a', 'users', 3)`
        const accept = (id: string) => call("invites/accept", { method: "POST", user: id, json: { token: id }, using })
        const counted = async () => {
          const row = await db.first<{
            value: number | string
          }>`select value from cms_usage where tenant_id = 'a' and metric = 'users'`
          expect(Number(row!.value)).toBe(Object.keys(await roles()).length)
          return Number(row!.value)
        }
        told.length = 0

        const answers = await Promise.all(newcomers.map(accept))
        expect(answers.filter(([status]) => status === 200)).toHaveLength(1)
        expect(answers.filter(([status]) => status !== 200)).toEqual([full, full, full, full])
        expect(await counted()).toBe(4)
        expect(told).toEqual([{ tenant: "a", metric: "users", value: 4, limit: 4 }])
        const [joined] = newcomers.filter((_, index) => answers[index]![0] === 200)
        const [waiting] = newcomers.filter((id) => id !== joined)

        expect(await accept("cy")).toEqual([200, { role: "author" }])
        expect(await accept(waiting!)).toEqual(full)
        const invite = () =>
          call("invites", { method: "POST", json: { email: "late@example.com", role: "author" }, using })
        expect([await invite(), mailed]).toEqual([full, []])
        expect((await remove(joined!, { using }))[0]).toBe(200)
        expect(await counted()).toBe(3)
        expect(await accept(waiting!)).toEqual([200, { role: "author" }])
        expect(await counted()).toBe(4)
      })

      test("of two admins who take the role of each other at once one stays", async () => {
        for (let round = 0; round < 5; round++) {
          await db.run`update cms_memberships set role = 'admin' where tenant_id = 'a' and user_id in ('ada', 'bob')`
          const answers = await Promise.all([give("bob", "author"), give("ada", "author", { user: "bob" })])
          expect(answers.filter(([status]) => status === 200)).toHaveLength(1)
          expect(Object.values(await roles()).filter((role) => role === "admin")).toHaveLength(1)
        }
      })

      test("a user of another site and one who does not exist are the same 404, and another site's member stays", async () => {
        for (const id of ["grace", "nobody"]) {
          expect(await give(id, "author")).toEqual(noMember(id))
          expect(await remove(id)).toEqual(noMember(id))
        }
        expect(await roles("b")).toEqual({ grace: "admin" })
        expect(await audit()).toEqual([])
      })

      test("another role than the four is a 400, and a user without Cms::users may nothing", async () => {
        expect(await give("cy", "owner")).toEqual([
          400,
          { message: 'role must be "admin", "editor", "author" or "contributor" (got "owner")' },
        ])
        for (const user of ["bob", "cy"]) {
          expect(await call("members", { user })).toEqual(FORBIDDEN)
          expect(await give("cy", "contributor", { user })).toEqual(FORBIDDEN)
          expect(await remove("cy", { user })).toEqual(FORBIDDEN)
        }
        expect(await call("members", { user: "grace" })).toEqual([403, { message: NOT_A_MEMBER }])
      })

      test("a member whom a policy lets invite authors only can neither make nor remove an admin", async () => {
        const file = join(import.meta.dir, "../../../../../apps/web/samples/cms/server/policies/invites.cedar")
        await policies({ "invites.cedar": await Bun.file(file).text() })
        try {
          await member("a", "eve", "admin")
          const user = "bob"
          expect((await call("members", { user }))[1].roles).toEqual(["author", "contributor"])
          for (const [id, role] of [
            ["cy", "admin"],
            ["cy", "editor"],
            ["eve", "author"],
            ["bob", "admin"],
          ] as const)
            expect([id, role, await give(id, role, { user })]).toEqual([id, role, FORBIDDEN])
          expect(await remove("eve", { user })).toEqual(FORBIDDEN)
          expect((await give("cy", "contributor", { user }))[0]).toBe(200)
          expect((await remove("cy", { user }))[0]).toBe(200)
          expect(await roles()).toEqual({ ada: "admin", bob: "editor", eve: "admin" })
        } finally {
          await policies()
        }
      })
    })

    describe("the sites of a user", () => {
      const tenant = "base"
      const open = (id: string, init: Init = {}) => call(`sites/${id}/handoff`, { tenant, method: "POST", ...init })

      test("the base host lists each with the role there, for a member of the base site or not, without one that has no address", async () => {
        await member("b", "ada", "author")
        await member("base", "ada", "contributor")
        await site("gone", "deleting")
        await member("gone", "ada", "admin")
        const items = [
          { id: "a", name: "Site a", host: "a.sites.example.com", role: "admin" },
          { id: "b", name: "Site b", host: "b.sites.example.com", role: "author" },
          { id: "base", name: "Example", host: "example.com", role: "contributor" },
        ]
        expect(await call("sites", { tenant })).toEqual([200, { items }])
        expect(await call("sites", { tenant, user: "grace" })).toEqual([
          200,
          { items: [{ ...items[1], role: "admin" }] },
        ])
        expect(await stateOf(await page("/admin/sites", { tenant, user: "nobody" }))).toEqual({
          base: "/admin",
          sites: true,
        })
      })

      test("a user opens a site of the user alone; one of another and one that does not exist are the same 404", async () => {
        expect(await open("a")).toEqual([200, { url: "https://a.sites.example.com/admin/handoff?token=t" }])
        for (const id of ["b", "nowhere"]) expect(await open(id)).toEqual(noSite(id))
        await member("b", "ada", "author")
        expect((await open("b"))[0]).toBe(200)
        await db.run`update cms_tenants set status = 'deleting' where id = 'b'`
        expect(await open("b")).toEqual(noSite("b"))
        await member("base", "ada", "admin")
        expect(await open("base")).toEqual(noSite("base"))
      })

      test("on a site's host neither the list, the links, the platform nor the signup is there, for a member of both sites and for the platform role", async () => {
        for (const user of ["ada", "pia"]) await member("b", user, "admin")
        await member("a", "pia", "admin")
        for (const user of ["ada", "pia"]) {
          const none: [number, unknown] = [404, { message: "Not Found" }]
          expect(await call("sites", { user })).toEqual(none)
          expect(await open("b", { user, tenant: "a" })).toEqual(none)
          expect(await call("platform", { user })).toEqual(none)
          expect(await call("signup", { user, method: "POST", json: { name: "New", slug: "new" } })).toEqual(none)
          const missing = await stateOf(await page("/admin/none", { user }))
          for (const path of ["sites", "platform", "signup"])
            expect([path, await stateOf(await page(`/admin/${path}`, { user }))]).toEqual([path, missing])
          expect(JSON.stringify(missing)).not.toContain("b.sites.example.com")
        }
        expect(await call("sites", { user: "nobody" })).toEqual([403, { message: NOT_A_MEMBER }])
      })

      test("the account menu links the list at the base site's url, and nowhere while it has none", async () => {
        await member("base", "ada", "admin")
        const link = async (init: Init) => {
          const state = await stateOf(await page("/admin", init))
          return "allSites" in state ? state.allSites : undefined
        }
        expect(await link({})).toBe("https://example.com/admin/sites")
        expect(await link({ tenant })).toBe("/admin/sites")
        const using: AdminDeps = { ...deps, siteOf: async () => ({ name: "Example" }) }
        expect(await link({ using })).toBeUndefined()
        expect(await link({ tenant, using })).toBe("/admin/sites")
      })

      test("without cms.tenancy there is no handoff, so no link and no list", async () => {
        await member("base", "ada", "admin")
        const { tenancy: _, ...using } = deps
        expect((await call("sites", { tenant, using }))[0]).toBe(404)
        expect(await stateOf(await page("/admin", { using }))).not.toHaveProperty("allSites")
        expect(await stateOf(await page("/admin/sites", { tenant, using }))).not.toHaveProperty("sites")
      })
    })

    describe("the platform page", () => {
      const pia = { user: "pia", tenant: "base" }
      const change = (id: string, json: unknown, init: Init = {}) =>
        call(`platform/${id}`, { ...pia, method: "PATCH", json, ...init })

      test("lists the sites with plan, status, usage and domains, and nothing they hold", async () => {
        await db.run`insert into cms_usage (tenant_id, metric, value) values ('a', 'entries', 3), ('a', 'users', 2)`
        await site("base")
        const of = (id: string) => ({
          id,
          name: `Site ${id}`,
          plan: "free",
          status: "active",
          createdAt: NOW.toISOString(),
          domains: [
            { host: `${id}.sites.example.com`, verified: true, primary: true },
            { host: `${id}.com`, verified: false, primary: false },
          ],
          usage: {},
        })
        expect(await call("platform", pia)).toEqual([
          200,
          {
            items: [{ ...of("a"), usage: { entries: { value: 3 }, users: { value: 2 } } }, of("b")],
            nextCursor: null,
            plans: ["free", "pro"],
            databasePlans: ["own"],
          },
        ])
        const using: AdminDeps = { ...deps, limits: { free: { entries: 500 }, pro: { users: 5 } } }
        const [, { items }] = await call("platform", { ...pia, using })
        expect(items.map(({ usage }: { usage: unknown }) => usage)).toEqual([
          { entries: { value: 3, limit: 500 }, users: { value: 2 } },
          { entries: { value: 0, limit: 500 } },
        ])
        expect((await call("settings", { using }))[1].usage).toEqual(items[0].usage)
      })

      test("a site on a plan the config no longer has shows the one whose limits hold it", async () => {
        await site("old", "active", "gone")
        const [, { items }] = await call("platform", {
          ...pia,
          using: { ...deps, limits: { free: { users: 4 }, pro: {} } },
        })
        expect(items.map(({ id, heldTo }: { id: string; heldTo?: string }) => [id, heldTo])).toEqual([
          ["a", undefined],
          ["b", undefined],
          ["old", "free"],
        ])
        expect(items[2]).toMatchObject({ plan: "gone", usage: { users: { value: 0, limit: 4 } } })
        expect(await change("old", { plan: "free" })).toMatchObject([200, { plan: "free" }])
        expect((await call("platform", pia))[1].items[2]).not.toHaveProperty("heldTo")
      })

      test("a change of the plan tells what the site uses past 80 or 100 % of the new one, and nothing it was past before", async () => {
        const using: AdminDeps = {
          ...deps,
          limits: { free: { entries: 10, users: 10 }, pro: { entries: 100, users: 5 } },
        }
        await db.run`insert into cms_usage (tenant_id, metric, value) values ('a', 'entries', 85), ('a', 'users', 4)`
        told.length = 0
        expect((await change("a", { plan: "pro" }, { using }))[1].usage).toEqual({
          entries: { value: 85, limit: 100 },
          users: { value: 4, limit: 5 },
        })
        expect(told).toEqual([{ tenant: "a", metric: "users", value: 4, limit: 5 }])
        expect((await change("a", { status: "suspended" }, { using }))[1]).not.toHaveProperty("usage")
        expect(told).toHaveLength(1)
        await change("a", { plan: "free", status: "active" }, { using })
        expect(told.slice(1)).toEqual([{ tenant: "a", metric: "entries", value: 85, limit: 10 }])
      })

      test("a list pages 50 sites", async () => {
        for (let at = 0; at < TENANT_PAGE; at++) await site(`t${String(at).padStart(2, "0")}`)
        const [, first] = await call("platform", pia)
        const [, second] = await call(`platform?cursor=${first.nextCursor}`, pia)
        expect([first.items.length, second.items.length, second.nextCursor]).toEqual([TENANT_PAGE, 2, null])
      })

      test("anyone else is 403 on the base host, a member of the base site too, and it is on no other host", async () => {
        await member("base", "ada", "admin")
        const none: [number, unknown] = [403, { message: PLATFORM_ONLY }]
        for (const user of ["ada", "grace", "nobody"]) {
          expect(await call("platform", { ...pia, user })).toEqual(none)
          expect(await change("a", { status: "suspended" }, { user })).toEqual(none)
          const refused = await page("/admin/platform", { ...pia, user })
          expect([refused.status, await refused.text()]).toEqual([403, PLATFORM_ONLY])
        }
        const { users: _, ...using } = deps
        expect(await call("platform", { ...pia, using })).toEqual(none)
        expect(await stateOf(await page("/admin/platform", pia))).toEqual({ base: "/admin", platform: true })
        await member("a", "pia", "admin")
        expect((await call("platform", { user: "pia" }))[0]).toBe(404)
        expect((await change("b", { status: "suspended" }, { tenant: "a" }))[0]).toBe(404)
        expect(await stateOf(await page("/admin/platform", { user: "pia" }))).not.toHaveProperty("platform")
        expect(await db.sql`select id from cms_tenants where status <> 'active'`).toEqual([])
      })

      test("the role is no right on a site: without a membership its admin is 403 and no link opens it", async () => {
        for (const tenant of ["a", "base"])
          expect(await call("dashboard", { user: "pia", tenant })).toEqual([403, { message: NOT_A_MEMBER }])
        for (const id of ["b", "nowhere"])
          expect(await call(`sites/${id}/handoff`, { ...pia, method: "POST" })).toEqual(noSite(id))
        await member("base", "pia", "admin")
        expect(await stateOf(await page("/admin", pia))).toHaveProperty("platformRole", true)
        await member("base", "ada", "admin")
        expect(await stateOf(await page("/admin", { tenant: "base" }))).not.toHaveProperty("platformRole")
      })

      test("changes plan and status; the audit row of the site names nobody, the base site's names the user", async () => {
        expect(await change("a", { plan: "pro", status: "suspended" })).toEqual([
          200,
          { id: "a", plan: "pro", status: "suspended" },
        ])
        const states = { from: { plan: "free", status: "active" }, to: { plan: "pro", status: "suspended" } }
        expect(await audit()).toEqual([
          ["a", null, "platform", states],
          ["base", "pia", "platform", { site: "a", ...states }],
        ])
        expect(await change("a", { plan: "pro" })).toEqual([200, { id: "a", plan: "pro", status: "suspended" }])
        expect(await audit()).toHaveLength(2)
        expect((await change("a", { status: "active" }))[1]).toEqual({ id: "a", plan: "pro", status: "active" })
        expect(await db.sql`select id, plan, status from cms_tenants order by id`).toEqual([
          { id: "a", plan: "pro", status: "active" },
          { id: "b", plan: "free", status: "active" },
        ])
      })

      test("a change it cannot make is refused word for word and writes nothing", async () => {
        await site("p", "provisioning")
        await site("base")
        for (const [id, json, status, message] of [
          ["a", {}, 400, "Send the plan, the status or both"],
          ["a", { name: "x" }, 400, 'a site has no key "name" this API changes'],
          ["a", { plan: "toString" }, 400, 'plan must be a plan of cms.plans: "free", "pro", "own" (got "toString")'],
          ["a", { status: "deleting" }, 400, 'status must be "active" or "suspended" (got "deleting")'],
          [
            "a",
            { plan: "own" },
            409,
            'Site "a" shares the database of the app, and plan "own" has the isolation "database"; a site keeps the isolation it was made with, so give it one of these plans: free, pro',
          ],
          ["p", { status: "active" }, 409, 'Site "p" is provisioning; only an active or a suspended one is changed'],
          ["base", { status: "suspended" }, 404, 'no site "base"'],
          ["nowhere", { status: "suspended" }, 404, 'no site "nowhere"'],
        ] as const)
          expect([json, await change(id, json)]).toEqual([json, [status, { message }]])
        expect(await audit()).toEqual([])
        expect(await db.sql`select id from cms_tenants where plan <> 'free' or status = 'suspended'`).toEqual([])
      })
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
const postgresDatabase = ownDatabase(postgres, "hamur_cms_members")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_members")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
