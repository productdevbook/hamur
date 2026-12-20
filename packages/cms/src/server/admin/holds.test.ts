import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, setSystemTime, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import openBunSqlite from "../../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../../db/src/runtime/database.ts"
import { setAuthz } from "../../../../hamur/src/server/authz/define.ts"
import { configureAppKey, createAppKey } from "../../../../hamur/src/server/crypto/app-key.ts"
import { createEvent } from "../../../../hamur/src/server/event.ts"
import { PresenceTopics, presenceUnread, setPresenceSource } from "../../../../hamur/src/server/presence.ts"
import { addPublisher } from "../../../../hamur/src/server/websocket.ts"
import type { MdRoot } from "hamur/markdown"
import { CrdtDocument } from "hamur/markdown/internal"
import { sha256Hex } from "hamur/server/internal"
import { documentFrom } from "../../shared-body.ts"
import { useCmsPolicies } from "../../../../../tests/utils/cms-policies.ts"
import { MIGRATIONS_DIR } from "../../build/migrations.ts"
import { answerAdminApi } from "./api.ts"
import { HOLD_LIFE, isAlone, NO_CHANNEL, PRESENCE_LIFE, TYPING_TABS, type EntryPresence } from "./holds.ts"
import type { AdminDeps } from "./types.ts"

const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
)
const schema = {
  type: "object",
  properties: { title: { type: "string" }, summary: { type: "string" }, featured: { type: "boolean" } },
}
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
/** The editor of `user` open on `posts/hello`, which edits `field`; `shows` reads on until an event is `expected`. */
async function tab(
  user: string,
  field: string | string[] = [],
  { tenant, id = "hello", name }: { tenant?: string; id?: string; name?: string } = {},
) {
  const fields = [field].flat()
  const left = new AbortController()
  tabs.push(() => left.abort())
  const sent = { ...(fields.length ? { fields } : {}), ...(name === undefined ? {} : { tab: name }) }
  const response = await send("POST", `c/posts/${id}/presence`, sent, {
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
    /** What the first event alone says. */
    async begins() {
      const { version, shares } = JSON.parse((await next())!.slice("data: ".length)) as EntryPresence
      return { version, shares }
    },
    async shows(expected: Pick<EntryPresence, "others" | "holds">) {
      for (let last: unknown; ;) {
        const event = await next()
        if (event === undefined || event.startsWith("event: "))
          throw new Error(`the stream ended; it showed ${JSON.stringify(last)} last`)
        const { others, holds } = JSON.parse(event.slice("data: ".length)) as EntryPresence
        // The list is in the order of the random ids its members have.
        last = { others: others.toSorted((a, b) => (a.name < b.name ? -1 : 1)), holds }
        if (Bun.deepEquals(last, expected)) return
      }
    },
    /** The next message of another tab. */
    async hears() {
      for (;;) {
        const event = await next()
        if (event === undefined) throw new Error("the stream ended")
        const lines = event.split("\n")
        if (lines.includes("event: typing"))
          return JSON.parse(lines.find((line) => line.startsWith("data: "))!.slice("data: ".length))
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
  for (const table of ["cms_entries", "cms_revisions", "cms_audit", "cms_memberships", "cms_typing"])
    await db.exec(`delete from ${table}`)
  const now = new Date()
  await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${now}), ('a', 'bob', 'editor', ${now}), ('a', 'cy', 'author', ${now}), ('b', 'grace', 'admin', ${now})`
  await insert("hello")
})
afterEach(() => {
  for (const leave of tabs.splice(0)) leave()
  setSystemTime()
})

test("two sessions in one entry see each other and the field each holds; a save of a held field is refused until its holder moves on", async () => {
  const ada = await tab("ada", "title")
  await ada.shows({ others: [], holds: ["title"] })
  const bob = await tab("bob")
  await bob.shows({ others: [{ name: "Ada", fields: ["title"] }], holds: [] })
  await ada.shows({ others: [{ name: "Bob", fields: [] }], holds: ["title"] })

  expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual(HELD)
  expect(await save("bob", { data: { summary: "Short" } })).toEqual(HELD)

  const moved = await tab("ada", "summary")
  ada.leave()
  await moved.shows({ others: [{ name: "Bob", fields: [] }], holds: ["summary"] })
  await bob.shows({ others: [{ name: "Ada", fields: ["summary"] }], holds: [] })
  expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual([200, { version: 2 }])
})

test("a save of other fields passes, and so does one of the holder; the body and the path are held by their names, whether a save sends the body or what was typed in it", async () => {
  await tab("ada", "title")
  expect(await save("bob", { data: { title: "Hello", summary: "Long" } })).toEqual([200, { version: 2 }])
  expect(await save("ada", { data: { title: "Hers", summary: "Long" } }, 2)).toEqual([200, { version: 3 }])
  await tab("ada", ["body", "path"])
  const held = [409, { message: '"body" is being edited by Ada' }]
  expect(await save("bob", { body: ["root", {}, ["p", {}, "Mine"]] }, 3)).toEqual(held)
  expect(await save("bob", { typing: { form: 1, doc: "any", changes: [{}] } }, 3)).toEqual(held)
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
  await bob.shows({ others: [{ name: "Ada", fields: ["title"] }], holds: [] })
  const again = await tab("ada", "title")
  await again.shows({ others: [{ name: "Bob", fields: [] }], holds: ["title"] })
  ada.leave()
  expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual(HELD)
  again.leave()
  await bob.shows({ others: [], holds: [] })
  const bobAgain = await tab("bob", "title")
  await bobAgain.shows({ others: [], holds: ["title"] })
})

test("a member who may not save the entry sees who is there and holds nothing; the name is the server's, never the client's", async () => {
  const cy = await tab("cy", "title")
  await cy.shows({ others: [], holds: [] })
  const ada = await tab("ada")
  await ada.shows({ others: [{ name: "Cy", fields: [] }], holds: [] })
  const named = await send(
    "POST",
    "c/posts/hello/presence",
    { fields: ["title"], user: "ada", name: "Ada" },
    { user: "cy" },
  )
  await ada.shows({ others: [{ name: "Cy", fields: [] }], holds: [] })
  await named.body!.cancel()
  expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual([200, { version: 2 }])
})

test("a name that is no field of the entry is not held, and fields that are no list are refused", async () => {
  const ada = await tab("ada", "nothing")
  await ada.shows({ others: [], holds: [] })
  const response = await send("POST", "c/posts/hello/presence", { fields: "title" }, { user: "ada" })
  expect([response.status, await response.json()]).toEqual([
    400,
    { message: 'fields must be an array of strings (got "title")' },
  ])
})

test("another site's entry of the same id is another list, and its members cannot listen on this one", async () => {
  await insert("hello", { tenant: "b", author: "grace" })
  await tab("ada", "title")
  const grace = await tab("grace", "title", { tenant: "b" })
  await grace.shows({ others: [], holds: ["title"] })
  const status = async (sent: Sent, id = "hello") => (await send("POST", `c/posts/${id}/presence`, {}, sent)).status
  expect(await status({ user: "grace" })).toBe(403)
  expect(await status({ user: "nobody" })).toBe(403)
  expect(await status({ user: "ada" }, "missing")).toBe(404)
})

test("an entry in the trash is not listened to, and one trashed while it is open asks again at the next stream", async () => {
  await tab("ada", "title")
  expect((await send("DELETE", "c/posts/hello", { version: 1 }, { user: "bob" })).status).toBe(200)
  const response = await send("POST", "c/posts/hello/presence", { fields: ["title"] }, { user: "ada" })
  expect([response.status, await response.json()]).toEqual([
    409,
    { message: "posts/hello is in the trash; restore it first" },
  ])
})

test("an id too long for a topic is held as any other", async () => {
  const id = "é".repeat(60)
  await insert(id)
  const ada = await tab("ada", "title", { id: encodeURIComponent(id) })
  await ada.shows({ others: [], holds: ["title"] })
  const bob = await tab("bob", undefined, { id: encodeURIComponent(id) })
  await bob.shows({ others: [{ name: "Ada", fields: ["title"] }], holds: [] })
})

test("a tab holds each field it names, and only those nobody else holds", async () => {
  await tab("ada", "title")
  const bob = await tab("bob", ["title", "summary", "path"])
  await bob.shows({ others: [{ name: "Ada", fields: ["title"] }], holds: ["summary", "path"] })
  expect(await save("ada", { data: { title: "Hello", summary: "Long" } })).toEqual([
    409,
    { message: '"summary" is being edited by Bob' },
  ])
})

test("a save that sends nothing for a held field the entry does not have is of the fields it changes", async () => {
  await tab("ada", "featured")
  expect(await save("bob", { data: { title: "Mine", summary: "Short", featured: false } })).toEqual([
    200,
    { version: 2 },
  ])
  expect(await save("bob", { data: { title: "Mine", summary: "Short", featured: true } }, 2)).toEqual([
    409,
    { message: '"featured" is being edited by Ada' },
  ])
})

test("a hold without a save of its holder ends after 15 minutes, however often it is renewed, and the next member takes the field", async () => {
  const opened = Date.now()
  let ada = await tab("ada", "title")
  setSystemTime(new Date(opened + HOLD_LIFE - 1000))
  const renewed = await tab("ada", "title")
  await renewed.shows({ others: [], holds: ["title"] })
  ada.leave()
  ada = renewed
  setSystemTime(new Date(opened + HOLD_LIFE + 1000))
  const late = await tab("ada", "title")
  await late.shows({ others: [], holds: [] })
  ada.leave()
  const bob = await tab("bob", "title")
  await bob.shows({ others: [{ name: "Ada", fields: [] }], holds: ["title"] })
  expect(await save("ada", { data: { title: "Hers", summary: "Short" } })).toEqual([
    409,
    { message: '"title" is being edited by Bob' },
  ])
})

test("a save of its holder keeps the field for another 15 minutes", async () => {
  const opened = Date.now()
  const ada = await tab("ada", "title")
  setSystemTime(new Date(opened + HOLD_LIFE - 120_000))
  expect(await save("ada", { data: { title: "Hers", summary: "Short" } })).toEqual([200, { version: 2 }])
  setSystemTime(new Date(opened + HOLD_LIFE - 10_000))
  const renewed = await tab("ada", "title")
  ada.leave()
  await renewed.shows({ others: [], holds: ["title"] })
  setSystemTime(new Date(opened + HOLD_LIFE + 60_000))
  expect(await save("bob", { data: { title: "Mine", summary: "Short" } }, 2)).toEqual(HELD)
})

test("a list that cannot be read now is a 503, and no save waits for it; the first event has the members of every instance", async () => {
  const ada = { id: "other", data: { user: "ada", name: "Ada", claims: [["title", Date.now()]] } }
  try {
    setPresenceSource(
      () => () => {},
      async () => {
        throw presenceUnread()
      },
    )
    const refused = await send("POST", "c/posts/hello/presence", {}, { user: "ada" })
    expect([refused.status, await refused.json()]).toEqual([
      503,
      { message: "The presence list cannot be read now; try again" },
    ])
    expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual([200, { version: 2 }])

    let own: { id: string } | undefined
    setPresenceSource(
      (_topic, member, push) => {
        own = member
        push([member])
        return () => {}
      },
      async () => [ada, ...(own ? [own] : [])],
    )
    const bob = await tab("bob")
    await bob.shows({ others: [{ name: "Ada", fields: ["title"] }], holds: [] })
  } finally {
    const topics = new PresenceTopics()
    setPresenceSource(
      (topic, member, push) => topics.join(topic, member, push),
      (topic) => topics.members(topic),
    )
  }
})

const says = async (user: string, tab: unknown, message: unknown, { tenant = "a", id = "hello" } = {}) => {
  const sent = typeof message === "object" ? { form: 1, ...message } : message
  const response = await send("POST", `c/posts/${id}/typing`, { tab, message: sent }, { user, tenant })
  return response.status === 204 ? 204 : [response.status, (await response.json()).message]
}

test("a message of one tab reaches the others of the entry with the name of who sent it, as the server knows it", async () => {
  const ada = await tab("ada", "summary", { name: "tab-of-ada" })
  const bob = await tab("bob", [], { name: "tab-of-bob" })
  const again = await tab("ada", [], { name: "another-of-ada" })
  await again.shows({ others: [{ name: "Bob", fields: [] }], holds: [] })
  await ada.shows({ others: [{ name: "Bob", fields: [] }], holds: ["summary"] })
  await bob.shows({ others: [{ name: "Ada", fields: ["summary"] }], holds: [] })
  expect(await says("ada", "tab-of-ada", { from: "bob", name: "Bob", ops: [1] })).toBe(204)
  const heard = await bob.hears()
  expect(heard).toEqual({
    from: expect.stringMatching(/^[0-9a-f]{16}\.tab-of-ada$/),
    name: "Ada",
    message: { form: 1, from: "bob", name: "Bob", ops: [1] },
  })
  expect(await again.hears()).toEqual(heard)
  expect(await says("bob", "tab-of-ada", { n: 2 })).toBe(204)
  const other = await ada.hears()
  expect(other).toMatchObject({ name: "Bob", message: { n: 2 } })
  expect(other.from).not.toBe(heard.from)
})

test("only a member who may save the entry sends or hears what is typed in it", async () => {
  const ada = await tab("ada", "summary", { name: "tab-of-ada" })
  await ada.shows({ others: [], holds: ["summary"] })
  const cy = await tab("cy", [], { name: "tab-of-cy" })
  await cy.shows({ others: [{ name: "Ada", fields: ["summary"] }], holds: [] })
  expect(await says("cy", "tab-of-cy", {})).toEqual([403, expect.any(String)])
  expect(await says("grace", "tab-of-grace", {})).toEqual([403, expect.any(String)])
  expect(await says("ada", "tab-of-ada", { n: 1 })).toBe(204)
  expect(await says("bob", "tab-of-bob", { n: 2 })).toBe(204)
  expect(await ada.hears()).toMatchObject({ message: { n: 2 } })
  await db.run`update cms_memberships set role = 'author' where user_id = 'bob'`
  expect(await says("bob", "tab-of-bob", { n: 3 })).toEqual([403, expect.any(String)])
  const left = await tab("bob")
  await cy.shows({
    others: [
      { name: "Ada", fields: ["summary"] },
      { name: "Bob", fields: [] },
    ],
    holds: [],
  })
  left.leave()
})

test("what is typed in an entry of another site, of another id or without a stream for it is not heard", async () => {
  await insert("hello", { tenant: "b", author: "grace" })
  await insert("other")
  const ada = await tab("ada", "summary", { name: "tab-of-ada" })
  await ada.shows({ others: [], holds: ["summary"] })
  expect(await says("grace", "tab-of-grace", { n: 1 }, { tenant: "b" })).toBe(204)
  expect(await says("bob", "tab-of-bob", { n: 2 }, { id: "other" })).toBe(204)
  expect(await says("bob", "tab-of-bob", { n: 3 })).toBe(204)
  expect(await ada.hears()).toMatchObject({ message: { n: 3 } })
  expect(await says("ada", "tab-of-ada", {}, { id: "missing" })).toEqual([404, expect.any(String)])
})

test("a tab without a name of its own and a message that is no object are refused", async () => {
  const name = 'tab must be 8 to 64 letters, digits, "_" and "-"'
  expect(await says("ada", "a.b", {})).toEqual([400, `${name} (got "a.b")`])
  expect(await says("ada", undefined, {})).toEqual([400, `${name} (got undefined)`])
  expect(await says("ada", "tab-of-ada", "x")).toEqual([400, 'message must be a JSON object (got "x")'])
  const response = await send("POST", "c/posts/hello/presence", { tab: 1 }, { user: "ada" })
  expect([response.status, await response.json()]).toEqual([400, { message: `${name} (got 1)` }])
})

test("an entry in the trash takes no message, and where nothing carries it the answer says so", async () => {
  expect((await send("DELETE", "c/posts/hello", { version: 1 }, { user: "bob" })).status).toBe(200)
  expect(await says("ada", "tab-of-ada", {})).toEqual([409, "posts/hello is in the trash; restore it first"])
  await insert("second")
  const remove = addPublisher(() => {
    throw new Error("the object is away")
  })
  try {
    const failed = says("ada", "tab-of-ada", {}, { id: "second" })
    expect(await failed.catch((thrown: Error) => thrown.message)).toBe("the object is away")
    setPresenceSource(
      () => () => {},
      async () => undefined,
    )
    expect(await says("ada", "tab-of-ada", {}, { id: "second" })).toEqual([501, NO_CHANNEL])
  } finally {
    remove()
    const topics = new PresenceTopics()
    setPresenceSource(
      (topic, member, push) => topics.join(topic, member, push),
      (topic) => topics.members(topic),
    )
  }
})

const partOf = async (user: string) => (await sha256Hex(user)).slice(0, 16)

test("a message whose changes are of another member, another tab or the server is refused", async () => {
  const [ada, bob] = await Promise.all(["ada", "bob"].map(partOf))
  const own = { s: `${ada}.tab-of-ada.0`, l: 1, p: 0, k: "cut", r: [] }
  expect(await says("ada", "tab-of-ada", { changes: [own, { ...own, s: `${ada}.tab-of-ada.12` }] })).toBe(204)
  for (const s of [`${bob}.tab-of-ada.0`, `${ada}.tab-of-bob.0`, `${ada}.tab-of-ada.x`, `${ada}.tab-of-ada`, "v2", "0"])
    expect(await says("ada", "tab-of-ada", { changes: [own, { ...own, s }] })).toEqual([
      400,
      "message.changes hold changes of another tab",
    ])
  for (const changes of [{}, [null], [1]])
    expect(await says("ada", "tab-of-ada", { changes })).toEqual([400, "message.changes hold changes of another tab"])
})

test("changes of who left are passed on with the seal they came with, and left out of the message when they are other ones", async () => {
  configureAppKey(createAppKey(), { dev: false, warn: () => {} })
  try {
    const ada = await tab("ada", "summary", { name: "tab-of-ada" })
    const bob = await tab("bob", [], { name: "tab-of-bob" })
    await ada.shows({ others: [{ name: "Bob", fields: [] }], holds: ["summary"] })
    await bob.shows({ others: [{ name: "Ada", fields: ["summary"] }], holds: [] })
    const own = { s: `${await partOf("ada")}.tab-of-ada.0`, l: 1, p: 0, k: "cut", r: [] }
    expect(await says("ada", "tab-of-ada", { doc: "one", changes: [own] })).toBe(204)
    const { from, message, seal } = await bob.hears()
    expect(seal).toMatch(/^[0-9a-f]{64}$/)
    const sealed = { from, changes: message.changes, seal }
    const other = { ...own, k: "undo", of: [] }
    const relayed = [
      sealed,
      { ...sealed, changes: [other] },
      { ...sealed, from: `${await partOf("bob")}.tab-of-ada` },
      { from, changes: [own] },
      null,
    ]
    expect(await says("bob", "tab-of-bob", { doc: "one", relayed })).toBe(204)
    expect((await ada.hears()).message).toEqual({ form: 1, doc: "one", relayed: [sealed] })
    expect(await says("bob", "tab-of-bob", { doc: "another", relayed })).toBe(204)
    expect((await ada.hears()).message).toEqual({ form: 1, doc: "another" })
  } finally {
    configureAppKey(undefined, { dev: false, warn: () => {} })
  }
})

test("a message of another form or with too many changes is refused, and reaches nobody", async () => {
  expect(await says("ada", "tab-of-ada", { form: 2 })).toEqual([
    409,
    "message.form must be 1 (got 2). Copy what is not saved and reload the page",
  ])
  const own = { s: `${await partOf("ada")}.tab-of-ada.0`, l: 1, p: 0 }
  const message = "message holds too many changes: at most 2000000 steps and 50000 blocks"
  for (const change of [
    { ...own, k: "cut", r: [["0", 1, 9_999_999]] },
    { ...own, k: "add", at: ["", 1], u: Array.from({ length: 50_001 }, () => ({ start: {} })) },
  ])
    expect(await says("ada", "tab-of-ada", { changes: [change] })).toEqual([413, message])
})

test("where no list says who has an entry open, one without a new version for a day is open nowhere", async () => {
  const entry = { tenant: "a", collection: "posts", id: "hello" }
  const alone = () => isAlone(deps, entry, "ada", "tab-of-ada")
  try {
    setPresenceSource(
      () => () => {},
      async () => undefined,
    )
    expect(await save("bob", { data: { title: "Mine", summary: "Short" } })).toEqual([200, { version: 2 }])
    expect(await alone()).toBe(false)
    setSystemTime(new Date(Date.now() + 25 * 60 * 60_000))
    expect(await alone()).toBe(true)
  } finally {
    const topics = new PresenceTopics()
    setPresenceSource(
      (topic, member, push) => topics.join(topic, member, push),
      (topic) => topics.members(topic),
    )
  }
  await (await tab("bob")).begins()
  expect(await alone()).toBe(false)
})

test("the first event says the version and whether the tab types with the others: 12 at a time, a renewed one among them, no reader", async () => {
  expect(await (await tab("ada")).begins()).toEqual({ version: 1, shares: false })
  expect(await (await tab("cy", [], { name: "tab-of-cy" })).begins()).toEqual({ version: 1, shares: false })
  for (let index = 0; index < TYPING_TABS; index++)
    expect(await (await tab("ada", [], { name: `tab-number-${index}` })).begins()).toEqual({ version: 1, shares: true })
  expect(await (await tab("bob", [], { name: "tab-of-bob" })).begins()).toEqual({ version: 1, shares: false })
  expect(await (await tab("ada", [], { name: "tab-number-3" })).begins()).toEqual({ version: 1, shares: true })
})

const asks = async (method: string, path: string, json: unknown, user: string) => {
  const response = await send(method, `c/posts/hello${path}`, json, { user })
  return [response.status, await response.json()] as [number, any]
}

test("the document of an entry is one for all who may save it; a save sends changes in place of the body", async () => {
  const stored = ["root", {}, ["p", {}, "Hello"]]
  expect(await save("ada", { body: stored })).toEqual([200, { version: 2 }])
  const [, first] = await asks("POST", "/document", { tab: "tab-of-ada" }, "ada")
  expect(first).toEqual({
    form: 1,
    doc: expect.stringMatching(/^[0-9a-f-]{36}$/),
    site: `${await partOf("ada")}.tab-of-ada.0`,
    version: 2,
    changes: [{ version: 2, changes: stored }],
  })
  const [, second] = await asks("POST", "/document", { tab: "tab-of-bob" }, "bob")
  expect(second).toEqual({ ...first, site: `${await partOf("bob")}.tab-of-bob.0` })

  const type = (site: string, text: string) => {
    const document = new CrdtDocument(site)
    document.apply(documentFrom(stored as MdRoot))
    return document.edit((draft) => draft.type(draft.blocks()[0]!.id, 5, [{ text, marks: {} }])).ops
  }
  const changes = [...type(second.site, "!"), ...type(first.site, "?")]
  expect(await save("ada", { typing: { doc: first.doc, changes }, body: stored }, 2)).toEqual([
    400,
    { message: "Send body or typing, not both" },
  ])
  expect(await save("ada", { typing: { doc: first.doc } }, 2)).toEqual([
    400,
    { message: "typing must have doc, a string, and changes, an array" },
  ])
  expect(await save("ada", { typing: { form: 2, doc: first.doc, changes } }, 2)).toEqual([
    409,
    { message: "typing.form must be 1 (got 2). Copy what is not saved and reload the page" },
  ])
  expect(await save("ada", { typing: { form: 1, doc: first.doc, changes } }, 2)).toEqual([200, { version: 3 }])
  const [, { entry }] = await asks("GET", "", undefined, "ada")
  expect(entry.body[2][2]).toHaveLength("Hello!?".length)

  const rest = await asks("POST", "/document", { tab: "tab-of-ada", doc: first.doc, after: 2 }, "ada")
  expect(rest[1]).toMatchObject({ site: `${await partOf("ada")}.tab-of-ada.1`, version: 3, changes: [{ version: 3 }] })
  expect(
    (await asks("POST", "/document", { tab: "tab-of-ada", doc: "other", after: 2 }, "ada"))[1].changes,
  ).toHaveLength(2)
  const [, { items }] = await asks("GET", "/revisions", undefined, "ada")
  expect(items[0]).toMatchObject({ version: 3, author: { id: "ada", name: "Ada" }, with: [{ id: "bob", name: "Bob" }] })
  expect(items[1]).not.toHaveProperty("with")
})

test("the document is refused as a save is", async () => {
  expect((await asks("POST", "/document", { tab: "tab-of-cy" }, "cy"))[0]).toBe(403)
  expect(await asks("POST", "/document", { tab: "a.b" }, "ada")).toEqual([
    400,
    { message: 'tab must be 8 to 64 letters, digits, "_" and "-" (got "a.b")' },
  ])
  expect((await send("DELETE", "c/posts/hello", { version: 1 }, { user: "bob" })).status).toBe(200)
  expect(await asks("POST", "/document", { tab: "tab-of-ada" }, "ada")).toEqual([
    409,
    { message: "posts/hello is in the trash; restore it first" },
  ])
})
