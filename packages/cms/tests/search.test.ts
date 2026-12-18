import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createAppHandler } from "../../hamur/src/runtime/handler.ts"
import { parse } from "../../hamur/src/shared/serialize.ts"
import { siteBase } from "../../hamur/src/shared/site.ts"
import { memoryDriver } from "../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, useStorage } from "../../hamur/src/server/storage/index.ts"
import openFs from "../../blob/src/drivers/fs.ts"
import { createBlobStore } from "../../blob/src/runtime/store.ts"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import openBunSql from "../../db/src/connectors/bun-sql.ts"
import type { Connector } from "../../db/src/runtime/connector.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import { migrate } from "../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../db/src/types.ts"
import { searchIndex, type SearchIndex } from "../../content/src/runtime/search.ts"
import { setDbStore } from "../../content/src/runtime/server-store.ts"
import type { ContentEntry } from "@hamur/content"
import { defineMiddleware } from "hamur/server"
import { setAppEvents } from "../../hamur/src/server/app-events.ts"
import cmsEvents from "../src/events.ts"
import { MIGRATIONS_DIR } from "../src/build/migrations.ts"
import { createEntryStore, publishedEntries } from "../src/server/entries.ts"
import { dashboard } from "../src/server/admin/entries.ts"
import { BURST_MS, createSearchIndexes, type SearchIndexOptions, type SearchRun } from "../src/server/search-index.ts"
import {
  announceEntry,
  createEntry,
  publishEntry,
  runDue,
  trashEntry,
  updateEntry,
  type Announcement,
  type Writer,
} from "../src/server/publish.ts"
import { ownDatabase } from "../../../tests/utils/own-database.ts"

type Indexes = ReturnType<typeof createSearchIndexes>

let db: Database
let dir: string
let indexes: Indexes

mock.module("../src/server/site-search.ts", () => ({
  searchIndexes: { hashes: (...args: Parameters<Indexes["hashes"]>) => indexes.hashes(...args) },
}))
mock.module("#hamur/content/search", () => ({ default: { posts: false, docs: false, notes: false } }))

setAppEvents({ events: [async () => ({ default: cmsEvents })], listeners: [] })

const md = (words: string) => ["root", {}, ["p", {}, words]]
const HOUR = 3_600_000
const IMMUTABLE = "public, max-age=31536000, immutable"
const FILE = /^\/_hamur\/cms\/search\/(\w+)\.([0-9a-f]{64})\.json$/

const guide = {
  collection: "docs",
  id: "start",
  path: "/start",
  title: "Start",
  body: md("Written in a file"),
} as unknown as ContentEntry

const pending: Announcement[] = []
const queued: SearchRun[] = []
const logged: string[] = []
const log = { warn: (message: string) => void logged.push(message) }

const writer = (tenant: string): Writer => ({
  db,
  tenant,
  user: "ada",
  now: new Date(Date.now() - HOUR),
  announce: async (announcement) => void pending.push(announcement),
})

const announce = async () => {
  for (const announcement of pending.splice(0)) await announceEntry(db, announcement, { search: indexes.ask })
}

/** Runs what the announces and the runs themselves enqueued, one after another. */
const runQueued = async () => {
  for (let run = queued.shift(); run; run = queued.shift()) await indexes.run(run, { log })
}

async function published(tenant: string, collection: string, id: string, words = id, path = `/${id}`) {
  await createEntry(writer(tenant), collection, { id, path, data: { title: id }, body: md(words) })
  await publishEntry(writer(tenant), collection, id, { version: 1 })
}

const build = async (tenant: string, collection = "posts") => {
  await indexes.run({ tenant, collection }, { log })
  await runQueued()
}

const make = (options: Partial<SearchIndexOptions> = {}) =>
  createSearchIndexes({
    collections: ["posts", "docs"],
    maxBytes: 8 * 1024 * 1024,
    baseURL: "/",
    entries: (tenant, collection) =>
      publishedEntries(db, { tenant, collection, now: new Date() }, collection === "docs" ? [guide] : undefined),
    blob: () => createBlobStore(async () => openFs({ driver: "fs", base: dir } as never, undefined as never)),
    enqueue: async (run) => void queued.push(run),
    wait: async () => {},
    ...options,
  })

const files = async () => {
  const found: string[] = []
  for (const name of await readdir(dir, { recursive: true }).catch(() => [])) found.push(name)
  return found.sort()
}

function serve({
  baseURL = "/",
  routeRules = { "/locked": { basicAuth: { username: "admin", password: "secret" } } } as Record<string, unknown>,
} = {}) {
  const handler = createAppHandler({
    routes: [{ name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    plugins: [{ name: "search", load: () => import("../src/runtime/search-payload.ts") }],
    rootId: "r",
    runtime: { name: "bun" },
    site: siteBase(
      {
        url: "https://example.com",
        name: "Example",
        tenants: [
          { id: "a", hosts: ["a.com"], url: "https://a.com" },
          { id: "b", hosts: ["b.com"], url: "https://b.com" },
        ],
      },
      "production",
    ),
    siteEnv: {},
    baseURL,
    routeRules,
    server: { logLevel: "error" },
    writeLine: () => {},
    serverRoot: [
      {
        door: ".hamur/cms/server/door.ts",
        kind: "module",
        server: {
          middleware: [
            defineMiddleware(({ event }) => indexes.answer(event)),
            {
              route: "/_search",
              handler: defineMiddleware(async ({ event }) => {
                const { searchCollection } = await import("../../content/src/server/search.ts")
                const { searchParams } = event.url
                return Response.json(await searchCollection(event, searchParams.get("in")!, searchParams.get("q")!))
              }),
            },
          ],
        },
      },
    ],
  } as unknown as Parameters<typeof createAppHandler>[0])
  const get = (url: string, init: RequestInit = {}) => handler.fetch(new Request(url, init))
  const payload = async (url: string) => {
    const html = await (await get(url, { headers: { accept: "text/html" } })).text()
    const { modules } = parse(/id="__hamur_payload"[^>]*>(.*?)<\/script>/s.exec(html)![1]!) as {
      modules?: { cms?: { search?: Record<string, string | null> } }
    }
    return modules?.cms?.search
  }
  const found = async (url: string, query: string, limit = 5) =>
    searchIndex((await (await get(url)).json()) as SearchIndex, query, limit).map(({ id }) => id)
  return { get, payload, found }
}

const urlOf = (host: string, collection: string, hash: string | null | undefined) =>
  `http://${host}/_hamur/cms/search/${collection}.${hash}.json`

async function migrationsOf(dialect: Dialect) {
  const from = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(from)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(from, file)).text(), checksum: file }
    }),
  )
}

function suite(name: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      await migrate(db, await migrationsOf(dialect))
      setDbStore({ ...createEntryStore({ database: () => db }), searchIndex: (name) => indexes.reader(name) })
    })
    afterAll(() => db.close())
    beforeEach(async () => {
      mountStorage("cache", memoryDriver())
      mountStorage("data", memoryDriver())
      for (const table of ["cms_entries", "cms_revisions", "cms_audit", "cms_deletes"])
        await db.exec(`delete from ${table}`)
      pending.length = queued.length = logged.length = 0
      dir = await mkdtemp(join(tmpdir(), "hamur-cms-search-"))
      indexes = make()
    })
    afterEach(() => rm(dir, { recursive: true, force: true }))

    test("the index holds the published pages of its tenant: no draft, no entry without a path, no protected page in any form", async () => {
      await published("a", "posts", "open", "sunflower")
      await published("a", "posts", "locked", "sunflower")
      await published("a", "posts", "coded", "sunflower", "/%6cocked")
      await published("a", "posts", "slashed", "sunflower", "/locked/")
      await createEntry(writer("a"), "posts", {
        id: "draft",
        path: "/draft",
        data: { title: "Draft" },
        body: md("sunflower"),
      })
      await createEntry(writer("a"), "posts", { id: "bare", data: { title: "Bare" }, body: md("sunflower") })
      await publishEntry(writer("a"), "posts", "bare", { version: 1 })
      await published("b", "posts", "other", "sunflower")
      const { payload, found } = serve()
      await build("a")
      const hash = (await payload("http://a.com/"))!.posts
      expect(await found(urlOf("a.com", "posts", hash), "sunflower")).toEqual(["/open"])
    })

    test("the index of a mixed collection holds its file entries with the rows over them", async () => {
      await published("a", "docs", "extra", "tulip")
      const { payload, found } = serve()
      await build("a", "docs")
      const url = urlOf("a.com", "docs", (await payload("http://a.com/"))!.docs)
      expect(await found(url, "written")).toEqual(["/start"])
      expect(await found(url, "tulip")).toEqual(["/extra"])
    })

    test("a publish, a save and a trash change the hash; a run that finds nothing new stores nothing", async () => {
      const { payload } = serve()
      const hash = async () => (await payload("http://a.com/"))!.posts
      expect(await hash()).toBeNull()
      const seen = new Set<string | null | undefined>()
      const next = async () => {
        await announce()
        expect(queued.length).toBeGreaterThan(0)
        await runQueued()
        seen.add(await hash())
      }
      await published("a", "posts", "one", "first words")
      await next()
      await updateEntry(writer("a"), "posts", "one", { version: 2, body: md("second words") })
      await next()
      await trashEntry(writer("a"), "posts", "one", { version: 3 })
      await next()
      expect(seen.size).toBe(3)
      const stored = await files()
      await build("a")
      expect(await files()).toEqual(stored)
    })

    test("a search after the announce finds the publish in a handler too, and nothing on another site", async () => {
      const { get } = serve()
      const search = async (host: string) =>
        ((await (await get(`http://${host}/_search?in=posts&q=sunflower`)).json()) as Array<{ id: string }>).map(
          ({ id }) => id,
        )
      expect(await search("a.com")).toEqual([])
      await published("a", "posts", "open", "sunflower")
      await announce()
      await runQueued()
      expect(await search("a.com")).toEqual(["/open"])
      expect(await search("b.com")).toEqual([])
      expect((await get("http://a.com/_search?in=notes&q=x")).status).toBe(500)
    })

    test("a sweep that publishes a due entry asks for its index, and a collection without one asks for none", async () => {
      await createEntry(writer("a"), "posts", { id: "due", path: "/due", data: { title: "Due" }, body: md("due") })
      await publishEntry(writer("a"), "posts", "due", { version: 1, at: new Date(Date.now() - HOUR / 2) })
      await published("a", "news", "n")
      pending.length = 0
      expect(await runDue(db, undefined, indexes.ask)).toBe(true)
      expect(new Set(queued.map((run) => JSON.stringify(run)))).toEqual(
        new Set([JSON.stringify({ tenant: "a", collection: "posts" })]),
      )
    })
  })
}

suite("sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
const POSTGRES = process.env.HAMUR_TEST_POSTGRES_URL
const MYSQL = process.env.HAMUR_TEST_MYSQL_URL
const postgresDatabase = ownDatabase(POSTGRES, "hamur_cms_search")
suite(
  "postgres",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  POSTGRES ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)
const mysqlDatabase = ownDatabase(MYSQL, "hamur_cms_search")
suite(
  "mysql",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  MYSQL ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)

describe("runs and files", () => {
  let rows: Record<string, string>
  let reads: number
  const pages = async (tenant: string) => {
    reads++
    return Object.entries(rows).map(
      ([id, words]) =>
        ({
          collection: "posts",
          id,
          path: `/${id}`,
          title: `${id} of ${tenant}`,
          body: md(words),
        }) as unknown as ContentEntry,
    )
  }
  const own = (options: Partial<SearchIndexOptions> = {}) => (indexes = make({ entries: pages, ...options }))

  beforeEach(async () => {
    mountStorage("cache", memoryDriver())
    mountStorage("data", memoryDriver())
    rows = { one: "first" }
    reads = queued.length = logged.length = 0
    dir = await mkdtemp(join(tmpdir(), "hamur-cms-search-"))
    own()
  })
  afterEach(() => rm(dir, { recursive: true, force: true }))

  test("ten publishes in a second build once, ten seconds after the first", async () => {
    const waits: number[] = []
    const gate = Promise.withResolvers<void>()
    own({ wait: (ms) => (waits.push(ms), gate.promise) })
    const first = indexes.run({ tenant: "a", collection: "posts" }, { log })
    while (!waits.length) await Promise.resolve()
    await Promise.all(Array.from({ length: 9 }, () => indexes.run({ tenant: "a", collection: "posts" }, { log })))
    expect(reads).toBe(0)
    gate.resolve()
    await first
    expect([waits, reads, queued]).toEqual([[BURST_MS], 1, []])
    expect(BURST_MS).toBe(10_000)
  })

  test("a run whose server drains stops waiting and stores the index", async () => {
    indexes = createSearchIndexes({
      collections: ["posts"],
      maxBytes: 1024 * 1024,
      baseURL: "/",
      entries: pages,
      blob: () => createBlobStore(async () => openFs({ driver: "fs", base: dir } as never, undefined as never)),
      enqueue: async (run) => void queued.push(run),
    })
    const drain = new AbortController()
    const run = indexes.run({ tenant: "a", collection: "posts" }, { log, signal: drain.signal })
    await Bun.sleep(5)
    expect(reads).toBe(0)
    drain.abort()
    await run
    expect((await serve().payload("http://a.com/"))!.posts).toMatch(/^[0-9a-f]{64}$/)
  })

  test("a publish after the rows were read, while the run still holds the lock, enqueues one more run", async () => {
    own({
      entries: async (tenant) => {
        const read = await pages(tenant)
        if (reads === 1) {
          rows.two = "second"
          await indexes.run({ tenant, collection: "posts" }, { log })
        }
        return read
      },
    })
    await indexes.run({ tenant: "a", collection: "posts" }, { log })
    expect(queued).toEqual([{ tenant: "a", collection: "posts" }])
    await runQueued()
    const { payload, found } = serve()
    expect(await found(urlOf("a.com", "posts", (await payload("http://a.com/"))!.posts), "second")).toEqual(["/two"])
    expect(reads).toBe(2)
  })

  test("a run that fails frees the lock, and one that came meanwhile is enqueued", async () => {
    let failed = false
    own({
      entries: async (tenant) => {
        if (failed) return pages(tenant)
        failed = true
        await indexes.run({ tenant, collection: "posts" }, { log })
        throw new Error("no database")
      },
    })
    expect(indexes.run({ tenant: "a", collection: "posts" }, { log })).rejects.toThrow("no database")
    while (!queued.length) await Bun.sleep(1)
    await runQueued()
    expect((await serve().payload("http://a.com/"))!.posts).toMatch(/^[0-9a-f]{64}$/)
  })

  test("the payload's hash and the stored file agree, and the file is immutable JSON below app.baseURL", async () => {
    own({ baseURL: "/shop/" })
    await build("a")
    const { get, payload } = serve({ baseURL: "/shop/" })
    const hash = (await payload("http://a.com/shop/"))!.posts!
    const path = new URL(urlOf("a.com", "posts", hash)).pathname
    expect(path).toMatch(FILE)
    const answer = await get(`http://a.com/shop${path}`)
    expect([answer.status, answer.headers.get("cache-control"), answer.headers.get("content-type")]).toEqual([
      200,
      IMMUTABLE,
      "application/json",
    ])
    const text = await answer.text()
    expect(new Bun.CryptoHasher("sha256").update(text).digest("hex")).toBe(hash)
    const head = await get(`http://a.com/shop${path}`, { method: "HEAD" })
    expect([head.status, await head.text()]).toEqual([200, ""])
  })

  test("tenant B's hash on tenant A's host is 404, and so is every address that is no index", async () => {
    await build("a")
    await build("b")
    const { get, payload } = serve()
    const [a, b] = [(await payload("http://a.com/"))!.posts!, (await payload("http://b.com/"))!.posts!]
    expect(a).not.toBe(b)
    expect(await (await get(urlOf("b.com", "posts", b))).json()).toMatchObject({ version: 1 })
    for (const url of [
      urlOf("a.com", "posts", b),
      urlOf("example.com", "posts", a),
      urlOf("a.com", "docs", a),
      urlOf("a.com", "news", a),
      urlOf("a.com", "posts", "0".repeat(63)),
      urlOf("a.com", "..%2F..%2Fb%2Fsearch%2Fposts", b),
      urlOf("a.com", "%ff", a),
      "http://a.com/_hamur/cms/search/",
    ]) {
      const answer = await get(url)
      expect([url, answer.status, answer.headers.get("cache-control")]).toEqual([url, 404, "no-store"])
    }
  })

  test("a page in the cache shows the new hash on the first request after the run", async () => {
    const { payload } = serve({ routeRules: { "/": { swr: 600 } } })
    await build("a")
    const before = (await payload("http://a.com/"))!.posts
    rows.two = "second"
    expect((await payload("http://a.com/"))!.posts).toBe(before!)
    await build("a")
    expect((await payload("http://a.com/"))!.posts).not.toBe(before!)
  })

  test("an index over cms.search.maxBytes is not stored: the message is logged and shown in the dashboard, the previous index stays, and the next that fits clears it", async () => {
    own({ maxBytes: 1024 })
    await build("a")
    const { payload } = serve()
    const before = (await payload("http://a.com/"))!.posts
    const stored = await files()
    rows.two = Array.from({ length: 200 }, (_, index) => `word${index}`).join(" ")
    await build("a")
    const { length } = JSON.stringify(
      (await import("../../content/src/runtime/search-index.ts")).searchIndexOf(await pages("a")),
    )
    const size = Math.ceil((length / 1024) * 10) / 10
    const message = `cms search index of "posts" for site "a" is ${size} KiB, over cms.search.maxBytes (1 KiB); the previous index stays`
    expect(logged).toEqual([message])
    expect((await payload("http://a.com/"))!.posts).toBe(before!)
    expect(await files()).toEqual(stored)
    expect((await dashboard(db, "a", [], await indexes.problems("a"))).searchIndex).toEqual([
      { collection: "posts", message },
    ])
    expect(await indexes.problems("b")).toEqual([])
    delete rows.two
    await build("a")
    expect(await indexes.problems("a")).toEqual([])
    expect((await payload("http://a.com/"))!.posts).toBe(before!)
  })

  test("a run of a collection that has no index does nothing, and no collection means no answer", async () => {
    await indexes.run({ tenant: "a", collection: "news" }, { log })
    await indexes.run(undefined as never, { log })
    expect(reads).toBe(0)
    expect(logged[0]).toContain("cms:search takes { tenant, collection }")
    expect(await useStorage("data").getKeys()).toEqual([])
    own({ collections: [] })
    expect((await serve().get(urlOf("a.com", "posts", "0".repeat(64)))).headers.get("cache-control")).not.toBe(
      "no-store",
    )
  })
})
