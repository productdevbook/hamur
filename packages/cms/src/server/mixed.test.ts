import { afterAll, afterEach, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { answerTags, cachedHandler, revalidateTag } from "../../../hamur/src/server/cache.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import { createFileAccess, setFileAccess } from "../../../hamur/src/server/file-access.ts"
import { markPrerender } from "../../../hamur/src/shared/prerender.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import { answerQuery, createQuery, queryStore } from "../../../content/src/runtime/query.ts"
import { accessFor } from "../../../content/src/server/access.ts"
import { answerRest } from "../../../content/src/server/rest.ts"
import { contentItem, contentList } from "../../../content/src/server/graphql.ts"
import type { ContentEntry } from "@hamur/content"
import { appGrant } from "@hamur/content/db"
import type { HamurEvent } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { resolveOptions } from "../options.ts"
import { createEntryStore, type EntryRequest } from "./entries.ts"
import {
  FILE_CHANGED,
  FILE_HASH,
  checkMixedRows,
  editedRow,
  fileHash,
  hiddenRow,
  mixedState,
  type MixedRow,
  type MixedWrite,
} from "./mixed.ts"

const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
)
const DAY = 86_400_000
const at = (offset: number) => new Date(Date.now() + offset).toISOString()

const page = (id: string, title: string, order: number, text: string) =>
  ({
    collection: "docs",
    id,
    stem: id,
    extension: "md",
    path: `/${id}`,
    title,
    order,
    body: { type: "root", children: [{ type: "paragraph", children: [{ type: "text", value: text }] }] },
  }) as unknown as ContentEntry
const [intro, setup, usage] = [
  page("intro", "Intro", 1, "Welcome"),
  page("setup", "Setup", 2, "Install"),
  page("usage", "Usage", 3, "Run"),
] as [ContentEntry, ContentEntry, ContentEntry]
const FILES = [intro, setup, usage]

const store = createStore({ docs: { type: "page", expose: true, mixed: true, load: async () => ({ default: FILES }) } })

const asked = new Map<HamurEvent, Omit<EntryRequest, "event" | "now">>()
const requestOf = (facts: Omit<EntryRequest, "event" | "now">): HamurEvent => {
  const event = createEvent(new Request(`http://${facts.tenant}.test/`))
  asked.set(event, facts)
  return event
}
const visitor = requestOf({ tenant: "a", drafts: false })
const editor = requestOf({ tenant: "a", drafts: true })
const neighbour = requestOf({ tenant: "b", drafts: false })
const stranger = requestOf({ tenant: "c", drafts: false })

/** Writes the row of `id` as the write path does, then drops the cached rows of the tenant's collection as a publish does. */
async function save(
  tenant: string,
  id: string,
  row: MixedWrite,
  status = "published",
  collection = "docs",
  schedule: { publish?: string; unpublish?: string } = {},
) {
  await db.run`delete from cms_entries where tenant_id = ${tenant} and collection = ${collection} and id = ${id}`
  await db.run`insert into cms_entries (tenant_id, id, collection, locale, path, status, data, body, published_at, unpublish_at, hidden, created_at, updated_at)
    values (${tenant}, ${id}, ${collection}, ${row.locale ?? ""}, ${row.path ?? null}, ${status}, ${JSON.stringify(row.data)}, ${row.body === undefined ? null : JSON.stringify(row.body)}, ${status === "published" ? (schedule.publish ?? at(-DAY)) : null}, ${schedule.unpublish ?? null}, ${row.hidden ? 1 : 0}, ${at(0)}, ${at(0)})`
  await revalidateTag(`cms:${tenant}:${collection}`)
}

async function drop(tenant: string, id: string) {
  await db.run`delete from cms_entries where tenant_id = ${tenant} and collection = ${"docs"} and id = ${id}`
  await revalidateTag(`cms:${tenant}:docs`)
}

const edit = (file: ContentEntry, changes: Record<string, unknown>) =>
  editedRow(file, { ...file, ...changes } as ContentEntry)

beforeAll(async () => {
  setFileAccess(undefined)
  mountStorage("cache", memoryDriver())
  const dir = join(MIGRATIONS_DIR, "sqlite")
  for (const file of (await readdir(dir)).sort()) await db.exec(await Bun.file(join(dir, file)).text())
  setDbStore(
    createEntryStore({
      database: () => db,
      request: async (event) => ({ ...asked.get(event!)!, event, now: new Date() }),
    }),
  )
})

afterEach(async () => {
  await db.run`delete from cms_entries`
  await revalidateTag(["cms:a:docs", "cms:b:docs", "cms:c:docs"])
})

afterAll(() => db.close())

const entries = (event: HamurEvent) =>
  createQuery((query) => queryStore(store, "docs", query, event)).all() as Promise<Array<Record<string, unknown>>>
const byId = async (event: HamurEvent, id: string) => (await entries(event)).find((entry) => entry.id === id)
const idsOf = (found: unknown) => (found as Array<{ id: string }>).map(({ id }) => id)

/** The ids each route answers for `event`: queryCollection on the server, the door, REST and GraphQL. */
async function routes(event: HamurEvent): Promise<string[][]> {
  return [
    idsOf(await entries(event)),
    idsOf(await answerQuery(store, { collection: "docs", query: {} }, accessFor(event), event)),
    idsOf(await answerRest(store, "docs", {}, event)),
    idsOf(await contentList(store, "docs", {}, event)),
  ]
}

test("a row overrides a file entry's title; its other fields and its body stay the file's", async () => {
  const row = await edit(intro, { title: "Start here" })
  expect(row).toEqual({
    path: "/intro",
    data: { title: "Start here", [FILE_HASH]: await fileHash(intro) },
    hidden: false,
  })
  await save("a", "intro", row)
  const found = await createQuery((query) => queryStore(store, "docs", query, visitor))
    .path("/intro")
    .first()
  expect(found).toEqual({ ...intro, title: "Start here" } as never)
  expect(
    await answerQuery(store, { collection: "docs", query: { select: ["title"] } }, accessFor(visitor), visitor),
  ).toEqual([
    { id: "intro", title: "Start here" },
    { id: "setup", title: "Setup" },
    { id: "usage", title: "Usage" },
  ])
})

test("REST and GraphQL refuse a query for one page as the page is refused", async () => {
  await save("a", "intro", await edit(intro, { title: "Start here" }))
  setFileAccess(createFileAccess({ "/intro": { basicAuth: { username: "admin", password: "secret" } } }, true))
  try {
    for (const ask of [
      () => answerRest(store, "docs", { "where[path]": "/intro" }, visitor),
      () => contentItem(store, "docs", "path", "/intro", visitor),
    ])
      expect(
        await ask().then(
          () => undefined,
          (error: { status: number }) => error.status,
        ),
      ).toBe(401)
    expect(idsOf(await answerRest(store, "docs", {}, visitor))).toEqual(["setup", "usage"])
  } finally {
    setFileAccess(undefined)
  }
})

test("a row with a body replaces the file's body whole", async () => {
  const body = { type: "root", children: [{ type: "heading", depth: 2, children: [{ type: "text", value: "New" }] }] }
  const row = await edit(setup, { body })
  expect(row.data).toEqual({ [FILE_HASH]: await fileHash(setup) })
  expect(row.body).toEqual(body)
  await save("a", "setup", row)
  expect(await byId(visitor, "setup")).toEqual({ ...setup, body } as never)
})

test("deleting a file entry writes a hidden row, which removes it from every route", async () => {
  const row = await hiddenRow(setup)
  expect(row).toEqual({ path: "/setup", data: { [FILE_HASH]: await fileHash(setup) }, hidden: true })
  await save("a", "setup", row)
  for (const ids of await routes(visitor)) expect(ids).toEqual(["intro", "usage"])
  expect(await createQuery((query) => queryStore(store, "docs", query, visitor)).count()).toBe(2)
  expect(await mixedState(setup, { id: "setup", ...row })).toBeUndefined()
})

test("a row without a file is an entry of its own, after the files", async () => {
  const data = { stem: "faq", extension: "md", title: "FAQ", order: 4 }
  const row: MixedWrite = { path: "/faq", data, body: intro.body, hidden: false }
  await save("a", "faq", row)
  for (const ids of await routes(visitor)) expect(ids).toEqual(["intro", "setup", "usage", "faq"])
  expect(await byId(visitor, "faq")).toEqual({
    id: "faq",
    collection: "docs",
    path: "/faq",
    ...data,
    body: intro.body,
  })
  expect(await mixedState(undefined, { id: "faq", ...row })).toEqual({ state: "admin" })
  expect(await mixedState(usage, undefined)).toEqual({ state: "file" })
})

test("where reads the overridden field, not the file's", async () => {
  await save("a", "intro", await edit(intro, { title: "Zeta" }))
  await save("a", "usage", await edit(usage, { order: 0 }))
  const ids = (field: string, operator: "=" | ">", value: unknown) =>
    createQuery((query) => queryStore(store, "docs", query, visitor))
      .where(field, operator, value)
      .all()
      .then(idsOf)
  expect(await ids("title", "=", "Intro")).toEqual([])
  expect(await ids("title", "=", "Zeta")).toEqual(["intro"])
  expect(await ids("order", ">", 0)).toEqual(["intro", "setup"])
})

test("order, skip and limit run over the files and the rows together", async () => {
  await save("a", "faq", {
    path: "/faq",
    data: { collection: "docs", id: "faq", path: "/faq", title: "FAQ", order: 0 },
    hidden: false,
  })
  await save("a", "usage", await edit(usage, { order: 1.5 }))
  const ordered = (direction: "ASC" | "DESC", skip: number, limit: number) =>
    createQuery((query) => queryStore(store, "docs", query, visitor))
      .order("order", direction)
      .skip(skip)
      .limit(limit)
      .all()
      .then(idsOf)
  expect(await ordered("ASC", 0, 3)).toEqual(["faq", "intro", "usage"])
  expect(await ordered("ASC", 1, 2)).toEqual(["intro", "usage"])
  expect(await ordered("DESC", 0, 2)).toEqual(["setup", "usage"])
})

test("a write that would add a row past cms.mixed.maxRows answers 403, per tenant and collection", async () => {
  const { maxRows } = resolveOptions({}).mixed
  expect(maxRows).toBe(5000)
  const fill = (count: number) =>
    db.run`with recursive n(i) as (select 1 union all select i + 1 from n where i < ${count})
      insert into cms_entries (tenant_id, id, collection, path, status, data, published_at, created_at, updated_at)
      select ${"a"}, 'row-' || i, ${"docs"}, '/row-' || i, 'published', '{}', ${at(-DAY)}, ${at(0)}, ${at(0)} from n`
  await fill(maxRows - 1)
  await checkMixedRows(db, "a", "docs", "intro", maxRows)
  await save("a", "intro", await edit(intro, { title: "The last one" }))
  const refused = await checkMixedRows(db, "a", "docs", "setup", maxRows).catch(
    (error: { status: number; message: string }) => [error.status, error.message],
  )
  expect(refused).toEqual([
    403,
    "docs holds at most 5000 edited entries; drop some edits or move the collection to the database",
  ])
  await checkMixedRows(db, "b", "docs", "setup", maxRows)
  await checkMixedRows(db, "a", "notes", "setup", maxRows)
})

test("at cms.mixed.maxRows an edit of an entry that already has a row is allowed, since it adds none", async () => {
  const maxRows = 3
  await save("a", "intro", await edit(intro, { title: "One" }))
  await save("a", "setup", await edit(setup, { title: "Two" }))
  await save("a", "usage", await hiddenRow(usage))
  await checkMixedRows(db, "a", "docs", "intro", maxRows)
  await checkMixedRows(db, "a", "docs", "usage", maxRows)
  await expect(checkMixedRows(db, "a", "docs", "faq", maxRows)).rejects.toThrow("docs holds at most 3 edited entries")
  await db.run`update cms_entries set trashed_at = ${at(0)} where tenant_id = ${"a"} and collection = ${"docs"} and id = ${"intro"}`
  await checkMixedRows(db, "a", "docs", "faq", maxRows)
})

test("an edit keeps the hash of the file it was written over; a file changed since shows it", async () => {
  const row = await edit(intro, { title: "Start here" })
  const stored: MixedRow = { id: "intro", ...row }
  expect(await mixedState(intro, stored)).toEqual({ state: "file, edited" })
  const changed = { ...intro, body: setup.body } as ContentEntry
  expect(await mixedState(changed, stored)).toEqual({ state: "file, edited", note: FILE_CHANGED })
  expect(FILE_CHANGED).toBe("the file changed since this edit")
  await save("a", "intro", row)
  expect(row.data[FILE_HASH]).not.toBe(await fileHash(changed))
})

test("drop the edit deletes the row and gives the file back", async () => {
  await save("a", "intro", await edit(intro, { title: "Start here", order: 9 }))
  expect(await byId(visitor, "intro")).toMatchObject({ title: "Start here", order: 9 })
  await drop("a", "intro")
  expect(await byId(visitor, "intro")).toEqual(intro as never)
})

test("two tenants' overrides of one file entry do not see each other", async () => {
  await save("a", "intro", await edit(intro, { title: "A's intro" }))
  await save("b", "intro", await edit(intro, { title: "B's intro" }))
  await save("b", "usage", await hiddenRow(usage))
  expect((await byId(visitor, "intro"))?.title).toBe("A's intro")
  expect((await byId(neighbour, "intro"))?.title).toBe("B's intro")
  expect((await byId(stranger, "intro"))?.title).toBe("Intro")
  expect(idsOf(await entries(visitor))).toEqual(["intro", "setup", "usage"])
  expect(idsOf(await entries(neighbour))).toEqual(["intro", "setup"])
})

test("the published rows are read once per tenant and collection until cms:<tenant>:<collection> is revalidated; a request that reads drafts reads them each time", async () => {
  await save("a", "intro", await edit(intro, { title: "Published" }))
  expect((await byId(visitor, "intro"))?.title).toBe("Published")
  await db.run`update cms_entries set data = ${JSON.stringify({ title: "Unannounced" })} where tenant_id = ${"a"} and collection = ${"docs"} and id = ${"intro"}`
  expect((await byId(visitor, "intro"))?.title).toBe("Published")
  expect((await byId(editor, "intro"))?.title).toBe("Unannounced")
  await revalidateTag("cms:a:docs")
  expect((await byId(visitor, "intro"))?.title).toBe("Unannounced")
  await save("a", "setup", await edit(setup, { title: "Draft" }), "draft")
  expect((await byId(visitor, "setup"))?.title).toBe("Setup")
  expect((await byId(editor, "setup"))?.title).toBe("Draft")
})

test("a scheduled publish or unpublish shows once it comes due, with no revalidation", async () => {
  await save("a", "intro", await edit(intro, { title: "Scheduled" }), "published", "docs", { publish: at(600) })
  await save("a", "setup", await edit(setup, { title: "Until soon" }), "published", "docs", { unpublish: at(600) })
  expect((await byId(visitor, "intro"))?.title).toBe("Intro")
  expect((await byId(visitor, "setup"))?.title).toBe("Until soon")
  await Bun.sleep(800)
  expect((await byId(visitor, "intro"))?.title).toBe("Scheduled")
  expect((await byId(visitor, "setup"))?.title).toBe("Setup")
})

test("one tenant keeps a row of the same id in two collections", async () => {
  const blogIndex = { ...page("index", "Blog", 1, "Posts"), collection: "blog" } as ContentEntry
  const docsIndex = page("index", "Docs", 1, "Pages")
  const two = createStore({
    docs: { type: "page", expose: true, mixed: true, load: async () => ({ default: [docsIndex] }) },
    blog: { type: "page", expose: true, mixed: true, load: async () => ({ default: [blogIndex] }) },
  })
  await save("a", "index", await edit(docsIndex, { title: "Docs home" }))
  await save("a", "index", await hiddenRow(blogIndex), "published", "blog")
  expect(await queryStore(two, "docs", {}, visitor)).toEqual([{ ...docsIndex, title: "Docs home" }] as never)
  expect(await queryStore(two, "blog", {}, visitor)).toEqual([])
  await save("a", "index", await edit(blogIndex, { title: "Blog home" }), "published", "blog")
  expect(await queryStore(two, "docs", {}, visitor)).toEqual([{ ...docsIndex, title: "Docs home" }] as never)
  expect(await queryStore(two, "blog", {}, visitor)).toEqual([{ ...blogIndex, title: "Blog home" }] as never)
})

test("the cached rows of a tenant and a collection whose names hold a colon do not answer another pair", async () => {
  const pair = createStore({
    docs: { type: "page", expose: true, mixed: true, load: async () => ({ default: FILES }) },
    "x:docs": { type: "page", expose: true, mixed: true, load: async () => ({ default: FILES }) },
  })
  const first = createEvent(new Request("http://t.test/"))
  asked.set(first, { tenant: "t:x", drafts: false })
  const second = createEvent(new Request("http://t.test/"))
  asked.set(second, { tenant: "t", drafts: false })
  await save("t:x", "intro", await edit(intro, { title: "Edited" }))
  const title = async (name: string, event: HamurEvent) =>
    ((await queryStore(pair, name, {}, event)) as Array<{ id: string; title: string }>).find(({ id }) => id === "intro")
      ?.title
  expect(await title("docs", first)).toBe("Edited")
  expect(await title("x:docs", second)).toBe("Intro")
  await db.run`delete from cms_entries`
  await revalidateTag(["cms:t:x:docs"])
})

test("a cached answer that read a mixed collection carries cms:<tenant>:<collection>", async () => {
  mountStorage("mixed-answers", memoryDriver())
  const list = cachedHandler(async (event) => idsOf(await queryStore(store, "docs", {}, event)).join(","), {
    maxAge: 60,
    base: "mixed-answers",
  })
  const event = createEvent(new Request("http://a.test/docs"))
  asked.set(event, { tenant: "a", drafts: false })
  setDbStore(
    createEntryStore({
      database: () => db,
      request: async (given) => ({ tenant: "a", drafts: false, now: new Date(), event: given }),
    }),
  )
  try {
    expect(await (await runHandler(list, event)).text()).toBe("intro,setup,usage")
    expect([...(answerTags(event) ?? [])].sort()).toEqual(["cms:a:docs", "path:/docs"])
  } finally {
    setDbStore(
      createEntryStore({
        database: () => db,
        request: async (given) => ({ ...asked.get(given!)!, event: given, now: new Date() }),
      }),
    )
  }
})

test("the files a file's body names are read too, with no row, under a row that keeps the body, and not where a row replaced it", async () => {
  const id = "0b6f2f5e-31a0-4d52-9d5b-1c1e6c1a0001"
  const file = { url: `/${id}.1.png`, alt: "A cat", type: "image/png", position: "50% 50%" }
  const body = ["root", {}, ["img", { src: `/_hamur/cms/media/${id}`, alt: "" }]]
  const files = [
    { ...intro, body },
    { ...setup, body },
    { ...usage, body },
  ] as unknown as ContentEntry[]
  const stored = JSON.stringify(files)
  const { merge } = createEntryStore({
    database: () => db,
    request: async (given) => ({ ...asked.get(given!)!, event: given, now: new Date() }),
    media: () => ({ baseURL: "/", read: async () => new Map([[id, file]]) }),
  })
  await save("a", "setup", await edit(files[1]!, { title: "Edited" }))
  await save("a", "usage", await edit(files[2]!, { body: ["root", {}, "none"] }))
  const shown = ["root", {}, ["img", { src: file.url, alt: "A cat", loading: "lazy", decoding: "async" }]]
  for (let n = 0; n < 2; n++) {
    const merged = (await merge(appGrant("docs"), files, visitor)) as unknown as Array<Record<string, unknown>>
    expect(merged.map((entry) => [entry.title, entry.body])).toEqual([
      ["Intro", shown],
      ["Edited", shown],
      ["Usage", ["root", {}, "none"]],
    ])
  }
  expect(JSON.stringify(files)).toBe(stored)
})

test("the files an entry names are read with each request, not from the cached rows", async () => {
  const id = "0b6f2f5e-31a0-4d52-9d5b-1c1e6c1a0001"
  let version = 1
  setDbStore(
    createEntryStore({
      database: () => db,
      request: async (given) => ({ ...asked.get(given!)!, event: given, now: new Date() }),
      media: () => ({
        baseURL: "/",
        read: async () =>
          new Map([[id, { url: `/${id}.${version}.png`, alt: "A cat", type: "image/png", position: "50% 50%" }]]),
      }),
    }),
  )
  try {
    const body = ["root", {}, ["img", { src: `/_hamur/cms/media/${id}`, alt: "" }]]
    await save("a", "cat", { path: "/cat", data: { title: "Cat" }, body, hidden: false } as MixedWrite)
    const src = async () => (await byId(visitor, "cat"))?.body
    const shownAt = (n: number) => [
      "root",
      {},
      ["img", { src: `/${id}.${n}.png`, alt: "A cat", loading: "lazy", decoding: "async" }],
    ]
    expect(await src()).toEqual(shownAt(1))
    version = 2
    expect(await src()).toEqual(shownAt(2))
  } finally {
    setDbStore(
      createEntryStore({
        database: () => db,
        request: async (given) => ({ ...asked.get(given!)!, event: given, now: new Date() }),
      }),
    )
  }
})

test("a prerender that reads a mixed collection fails, since its file would never show an edit", async () => {
  const event = createEvent(markPrerender(new Request("http://a.test/docs/intro")))
  asked.set(event, { tenant: "a", drafts: false, prerender: true })
  await expect(queryStore(store, "docs", {}, event)).rejects.toThrow(
    '/docs/intro was prerendered and read collection "docs", which has store: "db"; a prerendered file never shows a publish; remove prerender from its route rule or use swr',
  )
})
