import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { answerTags, cachedHandler, revalidateTag } from "../../../hamur/src/server/cache.ts"
import { createEvent, eventInternals } from "../../../hamur/src/server/event.ts"
import { defineEntities, setAuthz, type AuthzSet } from "../../../hamur/src/server/authz/define.ts"
import { parsePolicies } from "../../../hamur/src/authz/parse.ts"
import { parseSchema } from "../../../hamur/src/authz/schema.ts"
import { resolveSchema } from "../../../hamur/src/authz/validate.ts"
import type { SiteConfig } from "../../../hamur/src/shared/site.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import { createFileAccess, setFileAccess } from "../../../hamur/src/server/file-access.ts"
import { markPrerender } from "../../../hamur/src/shared/prerender.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import { answerQuery, createQuery, QueryError, queryStore } from "../../../content/src/runtime/query.ts"
import { accessFor } from "../../../content/src/server/access.ts"
import { answerRest } from "../../../content/src/server/rest.ts"
import { contentItem, contentList } from "../../../content/src/server/graphql.ts"
import type { Database } from "@hamur/db"
import type { HamurEvent } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { createEntryStore, type EntryRequest } from "./entries.ts"

const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
)
const d1 = createDatabase("d1", "sqlite", () =>
  openD1({ name: "d1", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
)
const DAY = 86_400_000
const at = (offset: number) => new Date(Date.now() + offset).toISOString()

const asked = new Map<HamurEvent, Omit<EntryRequest, "event" | "now">>()
const requestOf = (facts: Omit<EntryRequest, "event" | "now">): HamurEvent => {
  const event = createEvent(new Request(`http://${facts.tenant}.test/`))
  asked.set(event, facts)
  return event
}
const visitor = requestOf({ tenant: "a", drafts: false })
const editor = requestOf({ tenant: "a", drafts: true })
const outsider = requestOf({ tenant: "a", drafts: false })
const neighbour = requestOf({ tenant: "b", drafts: false })

const store = createStore({
  posts: { type: "page", expose: true, store: "db" },
  pages: { type: "page", expose: true, store: "db" },
})

async function insert(tenant: string, id: string, row: Record<string, unknown> = {}, target: Database = db) {
  const fields = {
    status: "published",
    published_at: at(-DAY),
    unpublish_at: null,
    hidden: 0,
    trashed_at: null,
    collection: "posts",
    ...row,
  }
  const data = JSON.stringify({ collection: fields.collection, id, path: `/${id}`, title: id })
  await target.run`insert into cms_entries (tenant_id, id, collection, path, status, data, body, published_at, unpublish_at, hidden, trashed_at, created_at, updated_at)
    values (${tenant}, ${id}, ${fields.collection as string}, ${`/${id}`}, ${fields.status as string}, ${data}, ${JSON.stringify(["root", {}])}, ${fields.published_at as string | null}, ${fields.unpublish_at as string | null}, ${fields.hidden as number}, ${fields.trashed_at as string | null}, ${at(-2 * DAY)}, ${at(-2 * DAY)})`
}

beforeAll(async () => {
  setFileAccess(undefined)
  const dir = join(MIGRATIONS_DIR, "sqlite")
  for (const file of (await readdir(dir)).sort()) {
    const text = await Bun.file(join(dir, file)).text()
    await db.exec(text)
    await d1.exec(text)
  }
  await insert("a", "draft", { status: "draft", published_at: null })
  await insert("a", "due", { published_at: at(DAY) })
  await insert("a", "gone", { unpublish_at: at(-DAY / 2) })
  await insert("a", "hidden", { hidden: 1 })
  await insert("a", "pub")
  await insert("a", "trashed", { trashed_at: at(-DAY / 2) })
  await insert("a", "note", { collection: "notes" })
  await insert("b", "theirs")
  await insert("a", "pub", {}, d1)
  setDbStore(byRequest)
})

const byRequest = createEntryStore({
  database: () => db,
  request: async (event) => ({ ...asked.get(event!)!, event, now: new Date() }),
})

afterAll(() => Promise.all([db.close(), d1.close()]))

const idsOf = (found: unknown) => (found as Array<{ id: string }>).map(({ id }) => id)

/** The ids each route answers for `event`: queryCollection on the server, the door, REST and GraphQL. */
async function routes(event: HamurEvent): Promise<string[][]> {
  return [
    idsOf(await createQuery((query) => queryStore(store, "posts", query, event)).all()),
    idsOf(await answerQuery(store, { collection: "posts", query: {} }, accessFor(event), event)),
    idsOf(await answerRest(store, "posts", {}, event)),
    idsOf(await contentList(store, "posts", {}, event)),
  ]
}

test("a draft, a row due tomorrow, one unpublished yesterday, a hidden and a trashed row are on no route", async () => {
  for (const ids of await routes(visitor)) expect(ids).toEqual(["pub"])
  expect(await contentItem(store, "posts", "path", "/due", visitor)).toBeNull()
  expect(await createQuery((query) => queryStore(store, "posts", query, visitor)).count()).toBe(1)
})

test("with draft mode and a member who reads drafts the unpublished rows are there, never a hidden or trashed one", async () => {
  for (const ids of await routes(editor)) expect(ids).toEqual(["draft", "due", "gone", "pub"])
})

test("with draft mode and no such member a request reads what a visitor reads", async () => {
  for (const ids of await routes(outsider)) expect(ids).toEqual(["pub"])
})

test("each request reads its own tenant's rows of its own collection", async () => {
  for (const ids of await routes(neighbour)) expect(ids).toEqual(["theirs"])
})

test('where status = "draft" is refused on every route with the same message', async () => {
  const message = 'queryCollection("posts"): "status" is not a field of the collection'
  const where = [{ join: "AND", field: "status", operator: "=", value: "draft" }]
  await expect(
    createQuery((query) => queryStore(store, "posts", query, visitor))
      .where("status", "=", "draft")
      .all(),
  ).rejects.toThrow(message)
  await expect(
    answerQuery(store, { collection: "posts", query: { where } }, accessFor(visitor), visitor),
  ).rejects.toThrow(message)
  for (const refused of [
    answerRest(store, "posts", { "where[status]": "draft" }, visitor),
    contentList(store, "posts", { where: [{ field: "status", value: "draft" }] }, visitor),
  ])
    expect(
      await refused.then(
        () => undefined,
        (error: { status: number; message: string }) => [error.status, error.message],
      ),
    ).toEqual([400, message])
  for (const query of [
    { order: [["published_at", "DESC"]] },
    { select: ["tenant_id"] },
    { where: [{ join: "AND", where: [{ join: "AND", field: "hidden.x", operator: "IS NULL" }] }] },
  ])
    await expect(queryStore(store, "posts", query, visitor)).rejects.toThrow("is not a field of the collection")
})

test("a page under an access rule the request does not pass is left out before skip, limit and count", async () => {
  for (const id of ["locked", "open", "zeta"]) await insert("a", id, { collection: "pages" })
  setFileAccess(createFileAccess({ "/locked": { basicAuth: { username: "admin", password: "secret" } } }))
  try {
    const order = [["path", "ASC"]]
    const ask = (query: Record<string, unknown>) =>
      answerQuery(store, { collection: "pages", query }, accessFor(visitor), visitor)
    expect(idsOf(await ask({ order, limit: 1 }))).toEqual(["open"])
    expect(idsOf(await ask({ order, skip: 1 }))).toEqual(["zeta"])
    expect(await ask({ order, skip: 1, select: ["title"] })).toEqual([{ id: "zeta", title: "zeta" }])
    expect(await ask({ count: true })).toBe(2)
    expect(await answerRest(store, "pages", { limit: "1", order: "path" }, visitor)).toMatchObject([{ id: "open" }])
  } finally {
    setFileAccess(undefined)
  }
  expect(await answerQuery(store, { collection: "pages", query: { count: true } }, accessFor(visitor), visitor)).toBe(3)
})

test("select picks the fields of the rows the gates let through", async () => {
  expect(
    await createQuery((query) => queryStore(store, "posts", query, visitor))
      .select("title")
      .all(),
  ).toEqual([{ id: "pub", title: "pub" }])
})

/** 100 conditions, the most a query takes, each on a field of its own with a value of its own. */
const widest = (join: "AND" | "OR") =>
  Array.from({ length: 100 }, (_, index) => ({ join, field: `f${index}`, operator: "=", value: `v${index}` }))

test("on bun-sqlite the widest query a collection takes runs", async () => {
  expect(idsOf(await queryStore(store, "posts", { where: widest("OR") }, visitor))).toEqual([])
  const fits = createQuery((query) => queryStore(store, "posts", query, visitor))
  for (let index = 0; index < 99; index++) fits.orWhere("title", "=", `t${index}`)
  expect(idsOf(await fits.orWhere("title", "=", "pub").all())).toEqual(["pub"])
})

test("on D1 a query over 100 bound values is refused on every route before it runs, and one under it runs", async () => {
  setDbStore(
    createEntryStore({
      database: () => d1,
      request: async (event) => ({ ...asked.get(event!)!, event, now: new Date() }),
      maxValues: 100,
    }),
  )
  try {
    const too =
      /^queryCollection\("posts"\): this query is too large for D1 \((\d+) bound values, at most 100\); use fewer conditions$/
    const refused = (await queryStore(store, "posts", { where: widest("OR") }, visitor).catch(
      (error) => error,
    )) as Error
    expect(refused).toBeInstanceOf(QueryError)
    expect(refused.message).toMatch(too)
    expect(Number(too.exec(refused.message)![1])).toBeGreaterThan(100)
    const door = await answerQuery(
      store,
      { collection: "posts", query: { where: widest("AND") } },
      accessFor(visitor),
      visitor,
    ).catch((error: Error) => error)
    expect(door).toBeInstanceOf(QueryError)
    expect((door as Error).message).toMatch(too)
    const where = Object.fromEntries(widest("AND").map(({ field, value }) => [`where[${field}]`, value]))
    const rest = await answerRest(store, "posts", where, visitor).catch(
      (error: { status: number; message: string }) => error,
    )
    expect((rest as { status: number }).status).toBe(400)
    expect((rest as { message: string }).message).toMatch(too)
    const fits = createQuery((query) => queryStore(store, "posts", query, visitor))
    for (let index = 0; index < 40; index++) fits.orWhere("title", "=", `t${index}`)
    expect(idsOf(await fits.orWhere("title", "=", "pub").all())).toEqual(["pub"])
  } finally {
    setDbStore(byRequest)
  }
})

const SCHEMA = resolveSchema([
  parseSchema(
    `entity User;
entity Tenant;
action "cms:readDrafts" appliesTo { principal: [User], resource: [Tenant] };`,
    "server/policies/cms.cedarschema",
  ),
]).schema

/** Policies that allow `User::"editor"` `cms:readDrafts` on every tenant, or, with `declared` false, a schema without the action. */
function policiesOf(declared: boolean) {
  const policies = declared
    ? parsePolicies(
        `@id("editor-drafts")
permit (principal == User::"editor", action == Action::"cms:readDrafts", resource is Tenant);`,
        "server/policies/cms.cedar",
      )
    : []
  const set: AuthzSet = {
    policies: policies.map((policy) => ({ id: "editor-drafts", source: "cms.cedar:1", policy })),
    index: declared ? { "cms:readDrafts|User|Tenant": [0] } : {},
    contexts: declared ? { "cms:readDrafts": { kind: "record" as const, attributes: new Map() } } : {},
    entityTypes: SCHEMA.entityTypes,
    actions: declared ? { "cms:readDrafts": { type: "Action", id: "cms:readDrafts", groups: [] } } : {},
  }
  const known = (ids: readonly string[]) => ids.map((id) => ({ id, attrs: {} }))
  setAuthz({
    engine: () => import("../../../hamur/src/server/authz/check.ts"),
    policies: async () => ({ default: set }),
    entities: async () => ({
      default: defineEntities({
        principal: (event) => {
          const id = event.url.searchParams.get("user")
          return id === null ? null : { type: "User", id }
        },
        sources: { User: known, Tenant: known },
      }),
    }),
  })
}

/** A request of tenant `a`, in draft mode unless `enabled` is false, signed in as `user` when one is given. */
function draftRequest(user?: string, enabled = true): HamurEvent {
  const event = createEvent(new Request(`http://a.test/${user === undefined ? "" : `?user=${user}`}`))
  eventInternals(event).tenant = { tenant: "a" } as SiteConfig
  eventInternals(event).draft = { buildId: "build", dev: false, path: "/", enabled }
  return event
}

test("in draft mode the request's own check decides: an editor the policies allow cms:readDrafts reads drafts, anyone else and an app that declares no such action or has no policies read what a visitor reads", async () => {
  setDbStore(createEntryStore({ database: () => db }))
  try {
    const ids = async (event: HamurEvent) => idsOf(await queryStore(store, "posts", {}, event))
    expect(await ids(draftRequest("editor"))).toEqual(["pub"])
    expect(await ids(draftRequest("editor", false))).toEqual(["pub"])
    policiesOf(true)
    expect(await ids(draftRequest("editor"))).toEqual(["draft", "due", "gone", "pub"])
    expect(await ids(draftRequest("author"))).toEqual(["pub"])
    expect(await ids(draftRequest())).toEqual(["pub"])
    policiesOf(false)
    expect(await ids(draftRequest("editor"))).toEqual(["pub"])
  } finally {
    setAuthz(undefined)
    setDbStore(byRequest)
  }
})

test("a query of a collection made in the admin reads its definition from the cache, not a row of cms_collections per read", async () => {
  mountStorage("cache", memoryDriver())
  const now = new Date()
  await db.run`insert into cms_collections (tenant_id, name, type, singleton, schema, version, created_at, updated_at)
    values ('base', 'header', 'data', 1, '{"type":"object"}', 1, ${now}, ${now})`
  setDbStore(
    createEntryStore({
      database: () => db,
      request: async (event) => ({ tenant: "base", drafts: false, now: new Date(), event }),
      app: ["posts"],
    }),
  )
  try {
    const page = cachedHandler(async (event) => idsOf(await queryStore(store, "header", {}, event)).join(","), {
      maxAge: 60,
    })
    const tagsOf = async (path: string) => {
      const event = createEvent(new Request(`http://a.test${path}`))
      expect((await runHandler(page, event)).status).toBe(200)
      return [...(answerTags(event) ?? [])].sort()
    }
    const tags = await tagsOf("/a")
    expect(tags).toContain("cms:base:settings")
    await db.run`delete from cms_collections`
    expect(await tagsOf("/b")).toEqual(tags.map((tag) => tag.replace("path:/a", "path:/b")))
  } finally {
    await db.run`delete from cms_collections`
    setDbStore(byRequest)
  }
})

test("a prerender that reads the collection fails, since its file would never show a publish", async () => {
  setDbStore(createEntryStore({ database: () => db }))
  try {
    const event = createEvent(markPrerender(new Request("http://a.test/docs/a")))
    await expect(queryStore(store, "posts", {}, event)).rejects.toThrow(
      '/docs/a was prerendered and read collection "posts", which has store: "db"; a prerendered file never shows a publish; remove prerender from its route rule or use swr',
    )
  } finally {
    setDbStore(byRequest)
  }
})

test("a cached answer that read the collection carries cms:<tenant>:<collection>, a lookup its entry's tag too, and revalidating them after a write drops it", async () => {
  mountStorage("cache", memoryDriver())
  mountStorage("db-collection-answers", memoryDriver())
  setDbStore(
    createEntryStore({
      database: () => db,
      request: async (event) => ({ tenant: "a", drafts: false, now: new Date(), event }),
      app: ["posts"],
    }),
  )
  try {
    const options = { maxAge: 60, base: "db-collection-answers" }
    const list = cachedHandler(async (event) => idsOf(await queryStore(store, "posts", {}, event)).join(","), options)
    const byPath = { where: [{ join: "AND", field: "path", operator: "=", value: "/pub" }] }
    const page = cachedHandler(async (event) => {
      const found = (await queryStore(store, "posts", byPath, event)) as Array<{ title: string }>
      return found.map(({ title }) => title).join(",")
    }, options)
    const answer = async (handler: typeof list, path: string) => {
      const event = createEvent(new Request(`http://a.test${path}`))
      const text = await (await runHandler(handler, event)).text()
      return { text, tags: [...(answerTags(event) ?? [])].sort() }
    }
    expect(await answer(list, "/posts")).toEqual({ text: "pub", tags: ["cms:a:posts", "path:/posts"] })
    expect(await answer(page, "/pub")).toEqual({ text: "pub", tags: ["cms:a:posts", "cms:a:posts:pub", "path:/pub"] })
    await insert("a", "written")
    await db.run`update cms_entries set data = ${JSON.stringify({ collection: "posts", id: "pub", path: "/pub", title: "edited" })} where tenant_id = ${"a"} and collection = ${"posts"} and id = ${"pub"}`
    expect((await answer(list, "/posts")).text).toBe("pub")
    expect((await answer(page, "/pub")).text).toBe("pub")
    await revalidateTag(["cms:a:posts", "cms:a:posts:pub"])
    expect((await answer(list, "/posts")).text).toBe("pub,written")
    expect((await answer(page, "/pub")).text).toBe("edited")
  } finally {
    await db.run`delete from cms_entries where tenant_id = ${"a"} and collection = ${"posts"} and id = ${"written"}`
    await db.run`update cms_entries set data = ${JSON.stringify({ collection: "posts", id: "pub", path: "/pub", title: "pub" })} where tenant_id = ${"a"} and collection = ${"posts"} and id = ${"pub"}`
    setDbStore(byRequest)
  }
})
