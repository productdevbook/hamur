import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import openBunSqlite from "../../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../../db/src/runtime/database.ts"
import { setAuthz } from "../../../../hamur/src/server/authz/define.ts"
import { createEvent } from "../../../../hamur/src/server/event.ts"
import { useCmsPolicies } from "../../../../../tests/utils/cms-policies.ts"
import { MIGRATIONS_DIR } from "../../build/migrations.ts"
import { answerAdminApi } from "./api.ts"
import { PRESENCE_LIFE } from "./holds.ts"
import type { AdminDeps } from "./types.ts"

const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
)
const schema = { type: "object", properties: { title: { type: "string" }, summary: { type: "string" } } }
const NAMES: Record<string, string> = { ada: "Ada", bob: "Bob", cy: "Cy", grace: "Grace" }
const deps: AdminDeps = {
  admin: {
    path: "/admin",
    baseURL: "/",
    trailingSlash: "ignore",
    assets: { script: "/main.js", styles: [] },
    collections: [{ name: "posts", type: "page", schema }],
  },
  schemas: {},
  appCollections: ["posts"],
  db: () => db,
  user: async (event) => event.request.headers.get("x-user") ?? undefined,
  users: (ids) => ids.flatMap((id) => (NAMES[id] ? [{ id, name: NAMES[id], email: `${id}@example.com` }] : [])),
  tenant: (event) => event.request.headers.get("x-tenant") ?? "a",
  site: () => ({ name: "Site A" }),
  login: "/login",
  announce: async () => {},
}

interface Sent {
  user: string
  tenant?: string
  signal?: AbortSignal
}

const send = (method: string, path: string, json: unknown, { user, tenant = "a", signal }: Sent) =>
  answerAdminApi(
    createEvent(
      new Request(`https://a.test/admin/api/${path}`, {
        method,
        headers: {
          "content-type": "application/json",
          "sec-fetch-site": "same-origin",
          "x-user": user,
          "x-tenant": tenant,
        },
        body: JSON.stringify(json),
        ...(signal ? { signal } : {}),
      }),
    ),
    deps,
  )

const tabs: Array<() => void> = []
/** The editor of `user` open on `posts/hello`, the caret in `field`; `shows` reads on until an event is `expected`. */
async function tab(user: string, field?: string, { tenant, id = "hello" }: { tenant?: string; id?: string } = {}) {
  const left = new AbortController()
  tabs.push(() => left.abort())
  const response = await send("POST", `c/posts/${id}/presence`, field === undefined ? {} : { field }, {
    user,
    signal: left.signal,
    ...(tenant === undefined ? {} : { tenant }),
  })
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toStartWith("text/event-stream")
  expect(response.headers.get("cache-control")).toBe("private, no-store")
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let text = ""
  const next = async (): Promise<string | undefined> => {
    for (;;) {
      const end = text.indexOf("\n\n")
      if (end >= 0) {
        const event = text.slice(0, end)
        text = text.slice(end + 2)
        if (!event.startsWith(":")) return event
        continue
      }
      const { done, value } = await reader.read()
      if (done) return undefined
      text += decoder.decode(value)
    }
  }
  return {
    leave: () => left.abort(),
    async shows(expected: unknown) {
      for (let last: unknown; ;) {
        const event = await next()
        if (event === undefined || event.startsWith("event: "))
          throw new Error(`the stream ended; it showed ${JSON.stringify(last)} last`)
        last = JSON.parse(event.slice("data: ".length))
        if (Bun.deepEquals(last, expected)) return
      }
    },
    async ends() {
      while ((await next()) !== undefined);
    },
  }
}

const save = async (user: string, change: object, version = 1) => {
  const response = await send("PATCH", "c/posts/hello", { version, ...change }, { user })
  return [response.status, await response.json()]
}
const HELD = [409, { message: '"title" is being edited by Ada' }]

const insert = (id: string, { author = "ada", tenant = "a", status = "draft" } = {}) =>
  db.run`insert into cms_entries (tenant_id, id, collection, locale, path, status, data, author, created_at, updated_at)
    values (${tenant}, ${id}, 'posts', '', ${`/${id}`}, ${status}, ${JSON.stringify({ title: "Hello", summary: "Short" })}, ${author}, ${new Date()}, ${new Date()})`

beforeAll(async () => {
  const dir = join(MIGRATIONS_DIR, "sqlite")
  for (const name of (await readdir(dir)).sort()) await db.exec(await Bun.file(join(dir, name)).text())
  await useCmsPolicies({
    database: () => db,
    user: deps.user,
    tenant: deps.tenant,
    files: { collections: [], files: async () => [] },
  })
})
afterAll(async () => {
  setAuthz(undefined)
  await db.close()
})
beforeEach(async () => {
  for (const table of ["cms_entries", "cms_revisions", "cms_audit", "cms_memberships"])
    await db.exec(`delete from ${table}`)
  const now = new Date()
  await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${now}), ('a', 'bob', 'editor', ${now}), ('a', 'cy', 'author', ${now}), ('b', 'grace', 'admin', ${now})`
  await insert("hello")
})
afterEach(() => {
  for (const leave of tabs.splice(0)) leave()
})

test("two sessions in one entry see each other and the field each holds; a save of a held field is refused until its holder moves on", async () => {
  const ada = await tab("ada", "title")
  await ada.shows({ others: [], holds: "title" })
  const bob = await tab("bob")
  await bob.shows({ others: [{ name: "Ada", fields: ["title"] }], holds: null })
  await ada.shows({ others: [{ name: "Bob", fields: [] }], holds: "title" })

  expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual(HELD)
  expect(await save("bob", { data: { summary: "Short" } })).toEqual(HELD)

  const moved = await tab("ada", "summary")
  ada.leave()
  await moved.shows({ others: [{ name: "Bob", fields: [] }], holds: "summary" })
  await bob.shows({ others: [{ name: "Ada", fields: ["summary"] }], holds: null })
  expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual([200, { version: 2 }])
})

test("a save of other fields passes, and so does one of the holder; the body and the path are held by their names", async () => {
  await tab("ada", "title")
  expect(await save("bob", { data: { title: "Hello", summary: "Long" } })).toEqual([200, { version: 2 }])
  expect(await save("ada", { data: { title: "Hers", summary: "Long" } }, 2)).toEqual([200, { version: 3 }])
  await tab("ada", "body")
  await tab("ada", "path")
  expect(await save("bob", { body: ["root", {}, ["p", {}, "Mine"]] }, 3)).toEqual([
    409,
    { message: '"body" is being edited by Ada' },
  ])
  expect(await save("bob", { path: "/mine" }, 3)).toEqual([409, { message: '"path" is being edited by Ada' }])
  expect(await save("bob", { path: "/hello/" }, 3)).toEqual([200, { version: 4 }])
})

test("another version is the refusal of a save before any hold", async () => {
  await tab("ada", "title")
  const [status, { message }] = (await save("bob", { data: { title: "Mine", summary: "Short" } }, 0)) as [
    number,
    { message: string },
  ]
  expect([status, message]).toEqual([
    409,
    "This entry changed since you opened it (version 0, now 1). Reload to see the changes.",
  ])
})

test("a revision that brings back a held field is refused", async () => {
  expect(await save("ada", { data: { title: "Second", summary: "Short" } })).toEqual([200, { version: 2 }])
  expect(await save("ada", { data: { title: "Third", summary: "Short" } }, 2)).toEqual([200, { version: 3 }])
  await tab("ada", "title")
  const response = await send("POST", "c/posts/hello/revisions", { version: 3, revision: 2 }, { user: "bob" })
  expect([response.status, await response.json()]).toEqual(HELD)
})

test("a holder who closed the laptop holds the field for 45 s (fake clock)", async () => {
  jest.useFakeTimers()
  try {
    const ada = await tab("ada", "title")
    jest.advanceTimersByTime(PRESENCE_LIFE - 1)
    expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual(HELD)
    jest.advanceTimersByTime(1)
    expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual([200, { version: 2 }])
    await ada.ends()
  } finally {
    jest.useRealTimers()
  }
})

test("a field has one holder: a later claim holds nothing while it stands, and a second tab of its user keeps it", async () => {
  const ada = await tab("ada", "title")
  const bob = await tab("bob", "title")
  await bob.shows({ others: [{ name: "Ada", fields: ["title"] }], holds: null })
  const again = await tab("ada", "title")
  await again.shows({ others: [{ name: "Bob", fields: [] }], holds: "title" })
  ada.leave()
  expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual(HELD)
  again.leave()
  await bob.shows({ others: [], holds: null })
  const bobAgain = await tab("bob", "title")
  await bobAgain.shows({ others: [], holds: "title" })
})

test("a member who may not save the entry sees who is there and holds nothing; the name is the server's, never the client's", async () => {
  const cy = await tab("cy", "title")
  await cy.shows({ others: [], holds: null })
  const ada = await tab("ada")
  await ada.shows({ others: [{ name: "Cy", fields: [] }], holds: null })
  const named = await send(
    "POST",
    "c/posts/hello/presence",
    { field: "title", user: "ada", name: "Ada" },
    { user: "cy" },
  )
  await ada.shows({ others: [{ name: "Cy", fields: [] }], holds: null })
  await named.body!.cancel()
  expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual([200, { version: 2 }])
})

test("a name that is no field of the entry is not held, and one that is no string is refused", async () => {
  const ada = await tab("ada", "nothing")
  await ada.shows({ others: [], holds: null })
  const response = await send("POST", "c/posts/hello/presence", { field: 1 }, { user: "ada" })
  expect([response.status, await response.json()]).toEqual([400, { message: "field must be a string (got 1)" }])
})

test("another site's entry of the same id is another list, and its members cannot listen on this one", async () => {
  await insert("hello", { tenant: "b", author: "grace" })
  await tab("ada", "title")
  const grace = await tab("grace", "title", { tenant: "b" })
  await grace.shows({ others: [], holds: "title" })
  const status = async (sent: Sent, id = "hello") => (await send("POST", `c/posts/${id}/presence`, {}, sent)).status
  expect(await status({ user: "grace" })).toBe(403)
  expect(await status({ user: "nobody" })).toBe(403)
  expect(await status({ user: "ada" }, "missing")).toBe(404)
})

test("an entry in the trash is not listened to, and one trashed while it is open asks again at the next stream", async () => {
  await tab("ada", "title")
  expect((await send("DELETE", "c/posts/hello", { version: 1 }, { user: "bob" })).status).toBe(200)
  const response = await send("POST", "c/posts/hello/presence", { field: "title" }, { user: "ada" })
  expect([response.status, await response.json()]).toEqual([
    409,
    { message: "posts/hello is in the trash; restore it first" },
  ])
})

test("an id too long for a topic is held as any other", async () => {
  const id = "é".repeat(60)
  await insert(id)
  const ada = await tab("ada", "title", { id: encodeURIComponent(id) })
  await ada.shows({ others: [], holds: "title" })
  const bob = await tab("bob", undefined, { id: encodeURIComponent(id) })
  await bob.shows({ others: [{ name: "Ada", fields: ["title"] }], holds: null })
})
