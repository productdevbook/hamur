import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { answerTags, cachedHandler, revalidateTag } from "../../../hamur/src/server/cache.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import { setFileAccess } from "../../../hamur/src/server/file-access.ts"
import { markPrerender } from "../../../hamur/src/shared/prerender.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import { answerQuery, createQuery, queryStore } from "../../../content/src/runtime/query.ts"
import { accessFor } from "../../../content/src/server/access.ts"
import { answerRest } from "../../../content/src/server/rest.ts"
import { contentItem, contentList } from "../../../content/src/server/graphql.ts"
import type { HamurEvent } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { createEntryStore, MAX_BOUND_VALUES, type EntryRequest } from "./entries.ts"

const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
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

const store = createStore({ posts: { type: "page", expose: true, store: "db" } })

async function insert(tenant: string, id: string, row: Record<string, unknown> = {}) {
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
  await db.run`insert into cms_entries (tenant_id, id, collection, path, status, data, body, published_at, unpublish_at, hidden, trashed_at, created_at, updated_at)
    values (${tenant}, ${id}, ${fields.collection as string}, ${`/${id}`}, ${fields.status as string}, ${data}, ${JSON.stringify(["root", {}])}, ${fields.published_at as string | null}, ${fields.unpublish_at as string | null}, ${fields.hidden as number}, ${fields.trashed_at as string | null}, ${at(-2 * DAY)}, ${at(-2 * DAY)})`
}

beforeAll(async () => {
  setFileAccess(undefined)
  const dir = join(MIGRATIONS_DIR, "sqlite")
  for (const file of (await readdir(dir)).sort()) await db.exec(await Bun.file(join(dir, file)).text())
  await insert("a", "draft", { status: "draft", published_at: null })
  await insert("a", "due", { published_at: at(DAY) })
  await insert("a", "gone", { unpublish_at: at(-DAY / 2) })
  await insert("a", "hidden", { hidden: 1 })
  await insert("a", "pub")
  await insert("a", "trashed", { trashed_at: at(-DAY / 2) })
  await insert("a", "note", { collection: "notes" })
  await insert("b", "theirs")
  setDbStore(byRequest)
})

const byRequest = createEntryStore({
  database: () => db,
  request: async (event) => ({ ...asked.get(event!)!, event, now: new Date() }),
})

afterAll(() => db.close())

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

test("select picks the fields of the rows the gates let through", async () => {
  expect(
    await createQuery((query) => queryStore(store, "posts", query, visitor))
      .select("title")
      .all(),
  ).toEqual([{ id: "pub", title: "pub" }])
})

test(`a query that would bind more than ${MAX_BOUND_VALUES} values is refused before it runs`, async () => {
  const query = createQuery((query) => queryStore(store, "posts", query, visitor))
  for (let index = 0; index < MAX_BOUND_VALUES; index++) query.orWhere("title", "=", `t${index}`)
  await expect(query.all()).rejects.toThrow(/^queryCollection\("posts"\): the query binds \d+ values, over the 100/)
  const fits = createQuery((query) => queryStore(store, "posts", query, visitor))
  for (let index = 0; index < 40; index++) fits.orWhere("title", "=", `t${index}`)
  expect(idsOf(await fits.orWhere("title", "=", "pub").all())).toEqual(["pub"])
})

test("a prerender that reads the collection fails, since its file would never show a publish", async () => {
  const event = createEvent(markPrerender(new Request("http://a.test/docs/a")))
  asked.set(event, { tenant: "a", drafts: false })
  await expect(queryStore(store, "posts", {}, event)).rejects.toThrow(
    '/docs/a was prerendered and read collection "posts", which has store: "db"; a prerendered file never shows a publish; remove prerender from its route rule or use swr',
  )
})

test("a cached answer that read the collection carries cms:<tenant>:<collection>, a lookup its entry's tag too, and revalidating them after a write drops it", async () => {
  mountStorage("cache", memoryDriver())
  mountStorage("db-collection-answers", memoryDriver())
  setDbStore(
    createEntryStore({
      database: () => db,
      request: async (event) => ({ tenant: "a", drafts: false, now: new Date(), event }),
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
    await db.run`update cms_entries set data = ${JSON.stringify({ collection: "posts", id: "pub", path: "/pub", title: "edited" })} where tenant_id = ${"a"} and id = ${"pub"}`
    expect((await answer(list, "/posts")).text).toBe("pub")
    expect((await answer(page, "/pub")).text).toBe("pub")
    await revalidateTag(["cms:a:posts", "cms:a:posts:pub"])
    expect((await answer(list, "/posts")).text).toBe("pub,written")
    expect((await answer(page, "/pub")).text).toBe("edited")
  } finally {
    await db.run`delete from cms_entries where tenant_id = ${"a"} and id = ${"written"}`
    await db.run`update cms_entries set data = ${JSON.stringify({ collection: "posts", id: "pub", path: "/pub", title: "pub" })} where tenant_id = ${"a"} and id = ${"pub"}`
    setDbStore(byRequest)
  }
})
