import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, setSystemTime, test } from "bun:test"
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
import { setDbStore, setServerStore } from "../../content/src/runtime/server-store.ts"
import type { ContentEntry } from "@hamur/content"
import { appGrant } from "@hamur/content/db"
import { defineMiddleware } from "hamur/server"
import { createSqlFragment } from "hamur/server/internal"
import { createEvent, eventInternals } from "../../hamur/src/server/event.ts"
import { setAuthz } from "../../hamur/src/server/authz/define.ts"
import type { SiteConfig } from "../../hamur/src/shared/site.ts"
import { queryStore } from "../../content/src/runtime/query.ts"
import { createStore } from "../../content/src/runtime/store.ts"
import { setAppEvents } from "../../hamur/src/server/app-events.ts"
import cmsEvents from "../src/events.ts"
import { MIGRATIONS_DIR } from "../src/build/migrations.ts"
import { createEntryCheck, createEntryStore, publishedEntries } from "../src/server/entries.ts"
import { createLeaveOut } from "../src/server/left-out.ts"
import type { AppBlocks } from "../src/server/props.ts"
import { dashboard } from "../src/server/admin/entries.ts"
import { createCollection, deleteCollection } from "../src/server/collections.ts"
import {
  BURST_MS,
  createSearchIndexes,
  HEAL_MAX,
  HEAL_WAIT_MS,
  KEEP_REPLACED_MS,
  SCAN_BATCH,
  WANTED_AFTER_MS,
  type SearchBlob,
  type SearchIndexOptions,
  type SearchRun,
  type SearchState,
} from "../src/server/search-index.ts"
import { saveRedirect } from "../src/server/redirects.ts"
import { createRequestStep } from "../src/server/request.ts"
import { sweptTenants } from "../src/server/tenants.ts"
import {
  announceEntry,
  bindJson,
  createEntry,
  deleteEntry,
  publishEntry,
  runDue,
  statement,
  trashEntry,
  unpublishEntry,
  updateEntry,
  type Announcement,
  type Writer,
} from "../src/server/publish.ts"
import { useCmsPolicies } from "../../../tests/utils/cms-policies.ts"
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
const log = {
  warn: (message: string) => void logged.push(message),
  error: (_error: unknown, message: string) => void logged.push(message),
}
const stateOf = (tenant: string, collection = "posts") =>
  useStorage("data").getItem<SearchState>(`cms:search:${tenant}:${collection}`)
const sweep = () => indexes.sweep({ until: Date.now() + 50_000, log })

const writer = (tenant: string): Writer => ({
  db,
  tenant,
  user: "ada",
  now: new Date(Date.now() - HOUR),
  blocks: untightened,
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

/** A callout's `propsSchema`, which takes the type "tip" only. */
const blocks: AppBlocks = {
  list: [{ name: "callout", schema: {}, props: ["type"] }],
  schemas: {
    callout: {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value: unknown) =>
          (value as { type?: unknown }).type === "tip" ? { value } : { issues: [{ message: 'Expected "tip"' }] },
      },
    },
  },
}
/** The blocks as they were before `type` had to be "tip", which the rows of a test are saved under. */
const untightened: AppBlocks = { list: blocks.list, schemas: {} }
const check = createEntryCheck(() => db, blocks)

const make = (options: Partial<SearchIndexOptions> = {}) =>
  createSearchIndexes({
    collections: ["posts", "docs"],
    maxBytes: 8 * 1024 * 1024,
    baseURL: "/",
    accessFingerprint: "rules",
    blocksFingerprint: "blocks",
    leaveOut: createLeaveOut(
      () => db,
      (line) => void logged.push(line),
    ),
    files: async (collection) => (collection === "docs" ? [guide] : []),
    tenants: async () => [],
    entries: (tenant, collection) =>
      publishedEntries(
        db,
        { tenant, grant: appGrant(collection), now: new Date(), check },
        collection === "docs" ? [guide] : undefined,
      ),
    blob: () => createBlobStore(async () => openFs({ driver: "fs", base: dir } as never, undefined as never)),
    enqueue: async (run) => void queued.push(run),
    wait: async () => {},
    ...options,
  })

/** The file blob store of the test, with `over` in place of its own methods. */
const blobWith =
  (over: Partial<SearchBlob> = {}) =>
  (): SearchBlob => {
    const store = createBlobStore(async () => openFs({ driver: "fs", base: dir } as never, undefined as never))
    return {
      get: (path) => store.get(path),
      head: (path) => store.head(path),
      put: (path, body, options) => store.put(path, body, options),
      serve: (event, path, options) => store.serve(event, path, options),
      delete: (paths) => store.delete(paths),
      ...over,
    }
  }

const files = async () => {
  const found: string[] = []
  for (const name of await readdir(dir, { recursive: true }).catch(() => [])) found.push(name)
  return found.sort()
}

function serve({
  baseURL = "/",
  step = undefined as ReturnType<typeof createRequestStep> | undefined,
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
            defineMiddleware(async ({ event }) => (await indexes.answer(event)) ?? step?.(event)),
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

const useStore = () => {
  const collection = { type: "page", expose: true, store: "db" } as const
  setServerStore(createStore({ posts: collection, docs: collection, notes: collection }))
  setDbStore({ ...createEntryStore({ database: () => db }), searchIndex: (grant) => indexes.reader(grant) })
}

function suite(name: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      await migrate(db, await migrationsOf(dialect))
      useStore()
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
      await published("a", "posts", "slashed", "sunflower")
      await db.sql`update cms_entries set path = '/locked/' where tenant_id = 'a' and id = 'slashed'`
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

    test("no right to read drafts reaches the index: an editor in draft mode, whose own query reads a draft, searches what a visitor does", async () => {
      await published("a", "posts", "open", "sunflower")
      await createEntry(writer("a"), "posts", {
        id: "secret",
        path: "/secret",
        data: { title: "Secret" },
        body: md("sunflower"),
      })
      await db.sql`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'editor', 'editor', ${new Date()})`
      const event = createEvent(new Request("http://a.com/"))
      eventInternals(event).tenant = { tenant: "a" } as SiteConfig
      eventInternals(event).draft = { buildId: "build", dev: false, path: "/", enabled: true }
      await useCmsPolicies({ database: () => db, user: async () => "editor", tenant: () => "a" })
      try {
        const own = (await queryStore(
          createStore({ posts: { type: "page", expose: true, store: "db" } }),
          "posts",
          {},
          event,
        )) as Array<{ id: string }>
        expect(own.map(({ id }) => id).sort()).toEqual(["open", "secret"])
        await build("a")
        const index = await indexes.reader(appGrant("posts"))!(event)
        expect(searchIndex(index, "sunflower", 5).map(({ id }) => id)).toEqual(["/open"])
      } finally {
        setAuthz(undefined)
        await db.exec("delete from cms_memberships")
      }
    })

    test("the index of a mixed collection holds its file entries with the rows over them", async () => {
      await published("a", "docs", "extra", "tulip")
      const { payload, found } = serve()
      await build("a", "docs")
      const url = urlOf("a.com", "docs", (await payload("http://a.com/"))!.docs)
      expect(await found(url, "written")).toEqual(["/start"])
      expect(await found(url, "tulip")).toEqual(["/extra"])
    })

    test.each(["posts", "docs"])("a block its propsSchema refuses gives %s no word", async (collection) => {
      const body = [
        "root",
        {},
        ["callout", { type: "tip" }, ["p", {}, "tulip"]],
        ["callout", { type: "note" }, ["p", {}, "orchid"]],
      ]
      await createEntry(writer("a"), collection, { id: "one", path: "/one", data: { title: "One" }, body })
      await publishEntry(writer("a"), collection, "one", { version: 1 })
      const { payload, found } = serve()
      await build("a", collection)
      const url = urlOf("a.com", collection, (await payload("http://a.com/"))![collection])
      expect(await found(url, "tulip")).toEqual(["/one"])
      expect(await found(url, "orchid")).toEqual([])
    })

    test("a node of a stored body that is no node is left out of the index, and the rest of the entry is indexed", async () => {
      await published("a", "posts", "bad", "orchid")
      await published("a", "posts", "good", "tulip")
      await db.run`${statement((bind, dialect) => `UPDATE cms_entries SET body = ${bindJson(bind, dialect, ["root", {}, null, ["p", {}, "lily"]])} WHERE id = ${bind("bad")}`)}`
      const { payload, found } = serve()
      logged.length = 0
      await build("a")
      await build("a")
      const url = urlOf("a.com", "posts", (await payload("http://a.com/"))!.posts)
      expect(await found(url, "tulip")).toEqual(["/good"])
      expect(await found(url, "orchid")).toEqual([])
      expect(await found(url, "lily")).toEqual(["/bad"])
      expect(logged.filter((line) => line.includes("left out of the search index"))).toEqual([])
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
      expect(await runDue(db, undefined, indexes)).toBe(true)
      expect(new Set(queued.map((run) => JSON.stringify(run)))).toEqual(
        new Set([JSON.stringify({ tenant: "a", collection: "posts" })]),
      )
    })

    test("a collection made in the admin has no index: its publish, its delete and a leftover ask enqueue nothing", async () => {
      const editor = { db, tenant: "made", user: "ada", app: ["posts", "docs"] }
      const schema = { type: "object", properties: {} }
      await createCollection(editor, "events", { type: "page", singleton: false, schema })
      await published("made", "events", "fair", "Balloons", "/fair")
      await announce()
      await trashEntry(writer("made"), "events", "fair", { version: 2 })
      await deleteEntry(writer("made"), "events", "fair", { version: 3 })
      await deleteCollection(editor, "events", 1)
      await db.run`insert into cms_search_asks (tenant_id, collection, write_id) values ('made', 'events', 'lost')`
      await runDue(db, log, indexes)
      expect(await db.sql`select collection from cms_search_asks where tenant_id = 'made'`).toEqual([])
      expect(await db.sql`select entry_id from cms_deletes where tenant_id = 'made'`).toEqual([])
      expect(queued.filter(({ collection }) => collection === "events")).toEqual([])
      expect(await stateOf("made", "events")).toBeUndefined()
      expect(indexes.reader(appGrant("events"))).toBeUndefined()
      expect((await serve().get("http://a.com/_search?in=events&q=balloons")).status).toBe(500)
      pending.length = queued.length = 0
    })

    test("an unpublished, a trashed and a newly protected page are not readable by the old hash once the new index is stored", async () => {
      const { get, payload, found } = serve()
      const url = async () => urlOf("a.com", "posts", (await payload("http://a.com/"))!.posts)
      const statuses = (urls: string[]) =>
        Promise.all(
          urls.map(async (one) => {
            const answer = await get(one)
            await answer.arrayBuffer()
            return answer.status
          }),
        )
      for (const id of ["one", "two", "three"]) await published("a", "posts", id, "sunflower")
      await build("a")
      const first = await url()
      await updateEntry(writer("a"), "posts", "one", { version: 2, body: md("sunflower field") })
      await announce()
      await runQueued()
      const second = await url()
      expect(second).not.toBe(first)
      expect(await statuses([first, second])).toEqual([200, 200])
      await unpublishEntry(writer("a"), "posts", "one", { version: 3 })
      await announce()
      await runQueued()
      const third = await url()
      expect(await statuses([first, second, third])).toEqual([404, 404, 200])
      expect((await found(third, "sunflower")).sort()).toEqual(["/three", "/two"])
      await trashEntry(writer("a"), "posts", "two", { version: 2 })
      await announce()
      await runQueued()
      expect(await statuses([third, await url()])).toEqual([404, 200])
    })

    test("a redirect hides no index: the admin refuses a new one and an older row does not answer", async () => {
      await published("a", "posts", "open", "sunflower")
      await build("a")
      const step = createRequestStep({
        database: () => db,
        baseURL: "/",
        adminPath: "/admin",
        trailingSlash: "ignore",
        mayRead: async () => true,
        outputAt: async (_event, path) => indexes.at(path),
      } as Parameters<typeof createRequestStep>[0])
      const { get, payload } = serve({ step })
      const url = urlOf("a.com", "posts", (await payload("http://a.com/"))!.posts)
      const from = new URL(url).pathname
      const site = { db, tenant: "a", outputAt: async (path: string) => indexes.at(path) }
      expect(await saveRedirect(site, { from, to: "/x" }).catch((error: Error) => error.message)).toBe(
        `${from} is the path of a search index; a redirect cannot hide it`,
      )
      await saveRedirect({ db, tenant: "a" }, { from, to: "/x" })
      await saveRedirect({ db, tenant: "a" }, { from: "/old", to: "/x" })
      const answer = await get(url)
      expect([answer.status, (await answer.json()) !== null]).toEqual([200, true])
      expect((await get("http://a.com/old", { redirect: "manual" })).headers.get("location")).toBe("/x")
      await db.sql`delete from cms_redirects`
    })

    test("the first sweep asks for the index of every site, not for a suspended one, and the runs heal them", async () => {
      await published("a", "posts", "open", "sunflower")
      await announce()
      queued.length = 0
      await db.sql`delete from cms_tenants`
      for (const [id, status] of [
        ["a", "active"],
        ["b", "suspended"],
      ])
        await db.sql`insert into cms_tenants (id, slug, name, status, settings, created_at) values (${id}, ${id}, ${id}, ${status}, ${"{}"}, ${new Date()})`
      expect(await sweptTenants(db, ["base", "listed"], true)).toEqual(["base", "listed", "a"])
      expect(await sweptTenants(db, [], false)).toEqual(["base"])
      indexes = make({ tenants: () => sweptTenants(db, [], true) })
      expect(await runDue(db, log, indexes)).toBe(true)
      expect(queued).toEqual([
        { tenant: "a", collection: "docs" },
        { tenant: "a", collection: "posts" },
        { tenant: "base", collection: "docs" },
        { tenant: "base", collection: "posts" },
      ])
      await runQueued()
      const { payload, found } = serve()
      const { posts, docs } = (await payload("http://a.com/"))!
      expect(await found(urlOf("a.com", "posts", posts), "sunflower")).toEqual(["/open"])
      expect(await found(urlOf("a.com", "docs", docs), "written")).toEqual(["/start"])
      expect(await runDue(db, log, indexes)).toBe(true)
      expect(queued).toEqual([])
      await db.sql`delete from cms_tenants`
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
    useStore()
    serve()
  })
  afterEach(async () => {
    setSystemTime()
    await rm(dir, { recursive: true, force: true })
  })
  const statusOf = async (url: string) => {
    const answer = await serve().get(url)
    return [answer.status, answer.status === 200 ? void (await answer.arrayBuffer()) : await answer.text()] as const
  }
  const GONE = [404, "No search index answers at this address."] as const
  const later = (ms: number) => setSystemTime(new Date(Date.now() + ms))

  test("an index built under other access rules is served nowhere, until a run builds it under the build's", async () => {
    const tenants = async () => ["a"]
    const swr = serve({ routeRules: { "/": { swr: 600 } } })
    await build("a")
    const hash = (await swr.payload("http://a.com/"))!.posts!
    own({ tenants, accessFingerprint: "more rules", collections: ["posts"] })
    const { get, payload } = serve()
    expect(await statusOf(urlOf("a.com", "posts", hash))).toEqual(GONE)
    expect(await payload("http://a.com/")).toEqual({ posts: null })
    expect(await (await get("http://a.com/_search?in=posts&q=first")).json()).toEqual([])
    mountStorage("cache", memoryDriver())
    expect((await swr.payload("http://a.com/"))!.posts).toBeNull()
    await sweep()
    expect(queued).toEqual([{ tenant: "a", collection: "posts" }])
    await runQueued()
    expect((await swr.payload("http://a.com/"))!.posts).toBe(hash)
    expect((await statusOf(urlOf("a.com", "posts", hash)))[0]).toBe(200)
    rows.two = "second"
    await build("a")
    own({ tenants })
    expect(await statusOf(urlOf("a.com", "posts", hash))).toEqual(GONE)
  })

  test("changed file entries and a state of an earlier version ask for a run, and the old index of the first is served until then", async () => {
    const entry = { id: "start", title: "Start" } as unknown as ContentEntry
    const options = { tenants: async () => ["a"], collections: ["posts"] }
    own({ ...options, files: async () => [entry] })
    await build("a")
    const { hash, built } = (await stateOf("a"))!
    await sweep()
    expect(queued).toEqual([])
    own({ ...options, files: async () => [{ ...entry, title: "Begin" }] })
    await sweep()
    expect(queued).toEqual([{ tenant: "a", collection: "posts" }])
    expect((await statusOf(urlOf("a.com", "posts", hash!)))[0]).toBe(200)
    await runQueued()
    expect((await stateOf("a"))!.built!.files).not.toBe(built!.files)
    expect((await stateOf("a"))!.hash).toBe(hash!)
    later(HEAL_WAIT_MS)
    await sweep()
    expect(queued).toEqual([])
    await useStorage("data").setItem("cms:search:a:posts", { hash })
    expect(await statusOf(urlOf("a.com", "posts", hash!))).toEqual(GONE)
    await sweep()
    expect(queued).toEqual([{ tenant: "a", collection: "posts" }])
  })

  test("a changed propsSchema asks for a run", async () => {
    const options = { tenants: async () => ["a"], collections: ["posts"] }
    own({ ...options, blocksFingerprint: "one" })
    await build("a")
    await sweep()
    expect(queued).toEqual([])
    own({ ...options, blocksFingerprint: "two" })
    await sweep()
    expect(queued).toEqual([{ tenant: "a", collection: "posts" }])
  })

  test("a run lost after the sweep asked is asked again after ten minutes, and one sweep asks for a hundred at most", async () => {
    own({
      tenants: async () => Array.from({ length: HEAL_MAX + 1 }, (_, index) => `t${1000 + index}`),
      collections: ["posts"],
    })
    await sweep()
    expect(queued.splice(0)).toHaveLength(HEAL_MAX)
    await sweep()
    expect(queued.splice(0)).toEqual([{ tenant: `t${1000 + HEAL_MAX}`, collection: "posts" }])
    await sweep()
    expect(queued).toEqual([])
    later(HEAL_WAIT_MS)
    await sweep()
    expect(queued.splice(0)).toHaveLength(HEAL_MAX)
    expect([HEAL_MAX, HEAL_WAIT_MS]).toEqual([100, 600_000])
  })

  /** `count` sites whose index is up to date, the last one with an ask no run answered. */
  async function manySites(count: number) {
    own({ tenants: async () => ["a"], collections: ["posts"] })
    serve()
    await build("a")
    const { built, hash } = (await stateOf("a"))!
    const sites = Array.from({ length: count }, (_, index) => `t${1000 + index}`)
    const wanted = { id: "lost", at: new Date(Date.now() - WANTED_AFTER_MS).toISOString() }
    for (const site of sites)
      await useStorage("data").setItem(`cms:search:${site}:posts`, {
        built,
        hash,
        ...(site === sites.at(-1) ? { wanted } : {}),
      } as never)
    return sites
  }

  test("a sweep that runs out of time goes on at the next one, so a site at the end is reached", async () => {
    const sites = await manySites(3 * SCAN_BATCH)
    const states = await Promise.all(sites.map((site) => stateOf(site)))
    const data = memoryDriver()
    const getItem = data.getItem.bind(data)
    data.getItem = async (key) => {
      if (key.startsWith("cms:search:")) later(500)
      return getItem(key)
    }
    mountStorage("data", data)
    for (const [index, site] of sites.entries())
      await useStorage("data").setItem(`cms:search:${site}:posts`, states[index] as never)
    own({ tenants: async () => sites, collections: ["posts"] })
    for (const left of [2, 1]) {
      await sweep()
      expect([left, queued.length]).toEqual([left, 0])
    }
    await sweep()
    expect(queued).toEqual([{ tenant: sites.at(-1)!, collection: "posts" }])
  })

  test("a sweep asks for a lost run before the indexes that are missing", async () => {
    const sites = await manySites(2)
    const missing = Array.from({ length: HEAL_MAX }, (_, index) => `a${1000 + index}`)
    own({ tenants: async () => [...missing, ...sites], collections: ["posts"] })
    await sweep()
    expect(queued).toHaveLength(HEAL_MAX)
    expect(queued[0]).toEqual({ tenant: sites.at(-1)!, collection: "posts" })
    queued.length = 0
    await sweep()
    expect(queued).toEqual([{ tenant: missing.at(-1)!, collection: "posts" }])
  })

  test("an index refused for its size is asked for again under another cms.search.maxBytes", async () => {
    const options = { tenants: async () => ["a"], collections: ["posts"] }
    own({ ...options, maxBytes: 16 })
    await build("a")
    expect((await stateOf("a"))!.message).toContain("over cms.search.maxBytes (16 B)")
    await sweep()
    expect(queued).toEqual([])
    own(options)
    await sweep()
    expect(queued).toEqual([{ tenant: "a", collection: "posts" }])
    await runQueued()
    expect((await stateOf("a"))!.message).toBeUndefined()
    expect((await stateOf("a"))!.hash).toBeString()
  })

  test("the words a page lost before it was unpublished end with it, and the index without them stays", async () => {
    rows = { one: "first", two: "second" }
    await build("a")
    const worded = (await stateOf("a"))!.hash!
    rows.one = ""
    await build("a")
    const emptied = (await stateOf("a"))!.hash!
    expect((await statusOf(urlOf("a.com", "posts", worded)))[0]).toBe(200)
    delete rows.one
    await build("a")
    expect((await stateOf("a"))!.hash).toBe(emptied)
    expect(await statusOf(urlOf("a.com", "posts", worded))).toEqual(GONE)
    expect((await statusOf(urlOf("a.com", "posts", emptied)))[0]).toBe(200)
    rows.two = "other"
    await build("a")
    expect((await statusOf(urlOf("a.com", "posts", emptied)))[0]).toBe(200)
  })

  test.each([false, true])(
    "a page unpublished after the sweep withdrew an index ends the files before it (over maxBytes: %p)",
    async (over) => {
      own({ maxBytes: 2048 })
      rows = { one: "first", two: "second" }
      await build("a")
      const old = (await stateOf("a"))!.hash!
      rows.two = "other"
      await build("a")
      const { hash: _hash, built: _built, ...withdrawn } = (await stateOf("a"))!
      await useStorage("data").setItem("cms:search:a:posts", withdrawn as never)
      expect((await statusOf(urlOf("a.com", "posts", old)))[0]).toBe(200)
      delete rows.one
      if (over) rows.two = Array.from({ length: 400 }, (_, index) => `word${index}`).join(" ")
      await build("a")
      expect(await statusOf(urlOf("a.com", "posts", old))).toEqual(GONE)
    },
  )

  test("a replaced file is served for an hour, then 404, and the sweep deletes it", async () => {
    own({ tenants: async () => ["a"], collections: ["posts"] })
    await build("a")
    const old = (await stateOf("a"))!.hash!
    rows.two = "second"
    await build("a")
    const now = (await stateOf("a"))!.hash!
    const named = (await files()).filter((name) => name.includes(old))
    expect(named.length).toBeGreaterThan(0)
    later(KEEP_REPLACED_MS - 60_000)
    await sweep()
    expect((await statusOf(urlOf("a.com", "posts", old)))[0]).toBe(200)
    later(60_000)
    expect(await statusOf(urlOf("a.com", "posts", old))).toEqual(GONE)
    expect((await files()).filter((name) => name.includes(old))).toEqual(named)
    await sweep()
    expect((await files()).filter((name) => name.includes(old))).toEqual([])
    expect((await stateOf("a"))!.replaced).toBeUndefined()
    expect((await statusOf(urlOf("a.com", "posts", now)))[0]).toBe(200)
    expect(KEEP_REPLACED_MS).toBe(3_600_000)
  })

  test.each([false, true])(
    "a replaced index a sweep deletes, or past its hour, is no page that left: the others stay (over maxBytes: %p)",
    async (over) => {
      own({ maxBytes: 2048, tenants: async () => ["a"], collections: ["posts"] })
      await build("a")
      const gone = (await stateOf("a"))!.hash!
      rows.two = "second"
      await build("a")
      const recent = (await stateOf("a"))!.hash!
      later(KEEP_REPLACED_MS - 60_000)
      rows.two = "other"
      await build("a")
      const last = (await stateOf("a"))!.hash!
      later(60_000)
      const store = blobWith()()
      own({
        maxBytes: 2048,
        tenants: async () => ["a"],
        collections: ["posts"],
        blob: blobWith({
          delete: async (paths) => {
            await store.delete(paths)
            rows.two = over ? Array.from({ length: 400 }, (_, index) => `word${index}`).join(" ") : "newest"
            await indexes.run({ tenant: "a", collection: "posts" }, { log })
          },
        }),
      })
      await sweep()
      expect((await statusOf(urlOf("a.com", "posts", gone)))[0]).toBe(404)
      expect((await statusOf(urlOf("a.com", "posts", recent)))[0]).toBe(200)
      expect((await statusOf(urlOf("a.com", "posts", last)))[0]).toBe(200)
      const { hash } = (await stateOf("a"))!
      if (over) expect(hash).toBe(last)
      else expect(hash).not.toBe(last)
    },
  )

  test("an index whose content comes back is not deleted with the files it replaced before", async () => {
    own({ tenants: async () => ["a"], collections: ["posts"] })
    await build("a")
    const first = (await stateOf("a"))!.hash!
    rows.one = "other"
    await build("a")
    rows.one = "first"
    await build("a")
    expect((await stateOf("a"))!.hash).toBe(first)
    later(KEEP_REPLACED_MS)
    await sweep()
    expect((await statusOf(urlOf("a.com", "posts", first)))[0]).toBe(200)
    expect((await stateOf("a"))!.replaced).toBeUndefined()
  })

  test("a replaced file that could not be deleted is logged and tried again", async () => {
    const store = blobWith()()
    let fails = true
    own({
      tenants: async () => ["a"],
      collections: ["posts"],
      blob: blobWith({
        delete: async (paths) => {
          if (fails) throw new Error("no storage")
          await store.delete(paths)
        },
      }),
    })
    await build("a")
    const old = (await stateOf("a"))!.hash!
    rows.two = "second"
    await build("a")
    later(KEEP_REPLACED_MS)
    await sweep()
    expect(logged).toEqual([`cms: the replaced search index file "a/search/posts/${old}.json" could not be deleted`])
    expect((await stateOf("a"))!.replaced).toHaveLength(1)
    fails = false
    await sweep()
    expect((await stateOf("a"))!.replaced).toBeUndefined()
    expect((await files()).filter((name) => name.includes(old))).toEqual([])
  })

  const A = { tenant: "a", collection: "posts" }
  const one = { tenants: async () => ["a"], collections: ["posts"] }
  /** Index H1 with the page `one`, then `one` unpublished and asked for; the ask's run is handed back, not run. */
  async function unpublishedOne() {
    own(one)
    rows = { one: "first", two: "second" }
    await build("a")
    const old = (await stateOf("a"))!.hash!
    delete rows.one
    await indexes.ask("a", "posts")
    expect(queued.splice(0)).toEqual([A])
    return old
  }
  /** The sweep asks again once the ask is `WANTED_AFTER_MS` old, not before, and the run ends the old index. */
  async function healed(old: string) {
    expect(queued).toEqual([])
    expect((await stateOf("a"))!.hash).toBe(old)
    const { at } = (await stateOf("a"))!.wanted!
    own(one)
    setSystemTime(new Date(Date.parse(at) + WANTED_AFTER_MS - 1))
    await sweep()
    expect(queued).toEqual([])
    later(1)
    await sweep()
    expect(queued).toEqual([A])
    await runQueued()
    expect(await statusOf(urlOf("a.com", "posts", old))).toEqual(GONE)
    expect((await stateOf("a"))!.wanted).toBeUndefined()
    later(HEAL_WAIT_MS)
    await sweep()
    expect(queued).toEqual([])
  }
  /** A step that never ends, and what resolves once a run is in it. */
  const hang = () => {
    const { promise: reached, resolve } = Promise.withResolvers<void>()
    const step = () => {
      resolve()
      return new Promise<never>(() => {})
    }
    return { reached, step }
  }
  /** Mounts a `data` storage; `tried` resolves once the lock `name` is asked for after the call. */
  const watchLocks = () => {
    const data = memoryDriver()
    const increment = data.increment!.bind(data)
    const waiting = new Map<string, () => void>()
    data.increment = (key, ...rest) => {
      waiting.get(key)?.()
      return increment(key, ...rest)
    }
    mountStorage("data", data)
    return (name: string) => new Promise<void>((resolve) => void waiting.set(name, resolve))
  }

  test.each<[string, (step: () => Promise<never>) => Partial<SearchIndexOptions>]>([
    ["in its burst", (step) => ({ wait: step })],
    ["between reading its rows and storing", (step) => ({ entries: step })],
    ["while it stores the file", (step) => ({ blob: blobWith({ put: step }) })],
  ])("a run killed %s is asked again five minutes later, with an index in place", async (_, options) => {
    const old = await unpublishedOne()
    const { reached, step } = hang()
    own({ ...one, ...options(step) })
    void indexes.run(A, { log })
    await reached
    await healed(old)
    expect(WANTED_AFTER_MS).toBe(300_000)
  })

  test.each<[string, () => Partial<SearchIndexOptions>]>([
    ["the database", () => ({ entries: () => Promise.reject(new Error("down")) })],
    ["the blob store", () => ({ blob: blobWith({ put: () => Promise.reject(new Error("down")) }) })],
  ])("a run that throws on %s is asked again by the sweep, not at once", async (_, options) => {
    const old = await unpublishedOne()
    own({ ...one, ...options() })
    expect(await indexes.run(A, { log }).catch((error: Error) => error.message)).toBe("down")
    await healed(old)
  })

  test.each<[string, () => void]>([
    ["replaced an index", () => void delete rows.one],
    ["withdrew one", () => void (rows = { two: Array.from({ length: 400 }, (_, index) => `word${index}`).join(" ") })],
  ])(
    "a run that %s and was killed before it revalidated the tag is run again, and the cached page drops the old hash",
    async (_, edit) => {
      const cache = memoryDriver()
      let killed = false
      const { reached, step } = hang()
      mountStorage("cache", { ...cache, increment: (...args) => (killed ? step() : cache.increment!(...args)) })
      const limited = { ...one, maxBytes: 2048 }
      own(limited)
      rows = { one: "first", two: "second" }
      await build("a")
      const { payload } = serve({ routeRules: { "/": { swr: 86_400 } } })
      const old = (await stateOf("a"))!.hash!
      expect((await payload("http://a.com/"))!.posts).toBe(old)
      edit()
      killed = true
      void indexes.run(A, { log })
      await reached
      killed = false
      const { hash, wanted } = (await stateOf("a"))!
      expect(hash).not.toBe(old)
      expect((await payload("http://a.com/"))!.posts).toBe(old)
      own(limited)
      setSystemTime(new Date(Date.parse(wanted!.at) + WANTED_AFTER_MS))
      await sweep()
      expect(queued).toEqual([A])
      await runQueued()
      expect((await payload("http://a.com/"))!.posts).toBe(hash ?? null)
      expect((await stateOf("a"))!.wanted).toBeUndefined()
    },
  )

  test("the paths of the indexes are an output no redirect hides, unless no collection has one", () => {
    own(one)
    expect([indexes.at("/_hamur/cms/search/posts.x.json"), indexes.at("/about")]).toEqual(["a search index", undefined])
    own({ collections: [] })
    expect(indexes.at("/_hamur/cms/search/posts.x.json")).toBeUndefined()
  })

  test("a run past its lease stores nothing and is asked again", async () => {
    const old = await unpublishedOne()
    own({
      ...one,
      entries: async (tenant) => {
        later(121_000)
        return pages(tenant)
      },
    })
    await indexes.run(A, { log })
    expect(logged).toEqual([
      'cms search index of "posts" for site "a" took longer than 120 seconds; the previous index stays',
    ])
    await healed(old)
  })

  test("a run that finds the index changed since it read it stores nothing over it and is asked again", async () => {
    const old = await unpublishedOne()
    const other = "f".repeat(64)
    own({
      ...one,
      blob: blobWith({
        put: async () =>
          useStorage("data").setItem("cms:search:a:posts", { ...(await stateOf("a")), hash: other } as never),
      }),
    })
    await indexes.run(A, { log })
    expect(logged).toEqual([
      'cms search index of "posts" for site "a" was changed by another run while this one read its rows; the previous index stays',
    ])
    expect((await stateOf("a"))!.hash).toBe(other)
    await useStorage("data").setItem("cms:search:a:posts", { ...(await stateOf("a")), hash: old } as never)
    await healed(old)
  })

  test("a run and an ask that find the state's lock held give up, and the ask enqueues nothing", async () => {
    const tried = watchLocks()
    const old = await unpublishedOne()
    const lock = "lock:cms:search-state:a:posts"
    await useStorage("data").increment(lock, 1)
    const runTried = tried(lock)
    const run = indexes.run(A, { log })
    await runTried
    later(30_000)
    await run
    expect(logged).toEqual([
      'cms search index of "posts" for site "a" could not be stored, as another change of it holds its lock; the previous index stays',
    ])
    const askTried = tried(lock)
    const ask = indexes.ask("a", "posts").catch((error: Error) => error.message)
    await askTried
    later(5000)
    expect(await ask).toBe(
      'cms search index of "posts" for site "a" could not be marked as wanted, as another change of it holds its lock',
    )
    await useStorage("data").removeItem(lock)
    await healed(old)
  })

  test("an ask is marked before it is enqueued, and a run clears only the one it read before its rows", async () => {
    const seen: Array<string | undefined> = []
    own({
      ...one,
      enqueue: async (run) => {
        seen.push((await stateOf("a"))?.wanted?.id)
        queued.push(run)
      },
      entries: async (tenant) => {
        const read = await pages(tenant)
        if (reads === 1) await indexes.ask(tenant, "posts")
        return read
      },
    })
    await indexes.ask("a", "posts")
    expect(seen[0]).toBeString()
    queued.length = 0
    await indexes.run(A, { log })
    const { hash, wanted } = (await stateOf("a"))!
    expect(hash).toBeString()
    expect([wanted!.id, seen[1] === seen[0]]).toEqual([seen[1]!, false])
    expect(queued).toEqual([A, A])
    await runQueued()
    expect((await stateOf("a"))!.wanted).toBeUndefined()
  })

  test("a sweep whose delete outlasts the state's lock leaves what a run stored meanwhile", async () => {
    own(one)
    rows = { one: "first", two: "second" }
    await build("a")
    const expired = (await stateOf("a"))!.hash!
    rows.one = "changed"
    await build("a")
    const old = (await stateOf("a"))!.hash!
    later(KEEP_REPLACED_MS)
    const store = blobWith()()
    const slow: SearchBlob["delete"] = async (paths) => {
      later(31_000)
      delete rows.one
      await indexes.run(A, { log })
      await store.delete(paths)
    }
    own({ ...one, blob: blobWith({ delete: slow }) })
    await sweep()
    const state = (await stateOf("a"))!
    expect(state.hash).not.toBe(old)
    expect(state.replaced).toMatchObject([{ hash: old, served: false }])
    expect(await statusOf(urlOf("a.com", "posts", old))).toEqual(GONE)
    expect((await files()).filter((name) => name.includes(expired))).toEqual([])
    expect((await statusOf(urlOf("a.com", "posts", state.hash!)))[0]).toBe(200)
  })

  test("an index whose content comes back while the sweep deletes its file is stored again", async () => {
    own(one)
    await build("a")
    const first = (await stateOf("a"))!.hash!
    rows.one = "other"
    await build("a")
    later(KEEP_REPLACED_MS)
    rows.one = "first"
    const store = blobWith()()
    const { payload } = serve({ routeRules: { "/": { swr: 86_400 } } })
    own({
      ...one,
      blob: blobWith({
        delete: async (paths) => {
          await indexes.run(A, { log })
          expect((await payload("http://a.com/"))!.posts).toBe(first)
          await store.delete(paths)
        },
      }),
    })
    await sweep()
    expect((await stateOf("a"))!.hash).toBeUndefined()
    expect(await payload("http://a.com/")).toEqual({ posts: null })
    own(one)
    later(WANTED_AFTER_MS)
    await sweep()
    expect(queued).toEqual([A])
    await runQueued()
    expect((await stateOf("a"))!.hash).toBe(first)
    expect((await statusOf(urlOf("a.com", "posts", first)))[0]).toBe(200)
  })

  /** Mounts a `data` storage whose lock of the state another change holds for as long as `held.now`; each try for it takes 5 seconds. */
  const holdState = () => {
    const held = { now: false }
    const data = memoryDriver()
    const increment = data.increment!.bind(data)
    data.increment = (key, ...rest) => {
      if (!held.now || key !== "lock:cms:search-state:a:posts") return increment(key, ...rest)
      later(5000)
      return Promise.resolve(2)
    }
    mountStorage("data", data)
    return held
  }
  /** The index `first` replaced an hour ago, its content back in the rows. */
  async function returned() {
    own(one)
    await build("a")
    const first = (await stateOf("a"))!.hash!
    rows.one = "other"
    await build("a")
    later(KEEP_REPLACED_MS)
    rows.one = "first"
    return first
  }

  test("a sweep that cannot change the state after its delete leaves the index that came back to the next ones", async () => {
    const held = holdState()
    const first = await returned()
    const store = blobWith()()
    own({
      ...one,
      blob: blobWith({
        delete: async (paths) => {
          await indexes.run(A, { log })
          await store.delete(paths)
          held.now = true
        },
      }),
    })
    await sweep()
    held.now = false
    own(one)
    expect((await stateOf("a"))!.hash).toBe(first)
    expect(await statusOf(urlOf("a.com", "posts", first))).toEqual(GONE)
    await sweep()
    expect(await serve().payload("http://a.com/")).toEqual({ posts: null })
    later(WANTED_AFTER_MS)
    await sweep()
    expect(queued).toEqual([A])
    await runQueued()
    const state = (await stateOf("a"))!
    expect([state.hash, state.wanted]).toEqual([first, undefined])
    expect(state.replaced?.map(({ hash }) => hash)).not.toContain(first)
    expect((await statusOf(urlOf("a.com", "posts", first)))[0]).toBe(200)
  })

  test("a sweep that cannot mark a replaced file in the state deletes nothing, and the next one does", async () => {
    const held = holdState()
    const first = await returned()
    const kept = async () => (await files()).some((name) => name.includes(first))
    held.now = true
    await sweep()
    expect(await kept()).toBe(true)
    held.now = false
    await sweep()
    expect(await kept()).toBe(false)
    expect((await stateOf("a"))!.replaced).toBeUndefined()
  })

  test("a run whose file a sweep deletes before the state names it stores the file again", async () => {
    own(one)
    await build("a")
    const first = (await stateOf("a"))!.hash!
    rows.one = "other"
    await build("a")
    later(KEEP_REPLACED_MS)
    rows.one = "first"
    const store = blobWith()()
    let swept = false
    own({
      ...one,
      blob: blobWith({
        put: async (path, body, options) => {
          await store.put(path, body, options)
          if (swept || !path.endsWith(`${first}.json`)) return
          swept = true
          await sweep()
          expect((await files()).filter((name) => name.includes(first))).toEqual([])
        },
      }),
    })
    await build("a")
    expect(swept).toBe(true)
    expect((await stateOf("a"))!.hash).toBe(first)
    expect((await statusOf(urlOf("a.com", "posts", first)))[0]).toBe(200)
  })

  test.each([false, true])(
    "the entry of one locale unpublished at a path another shares ends the old index (over maxBytes: %p)",
    async (over) => {
      let locales = ["en", "tr"]
      let words = "about"
      const entries = async () =>
        locales.map(
          (locale) =>
            ({
              collection: "posts",
              id: `about-${locale}`,
              path: "/about",
              locale,
              title: locale,
              body: md(words),
            }) as unknown as ContentEntry,
        )
      own({ ...one, entries, maxBytes: 1024 })
      await build("a")
      const old = (await stateOf("a"))!.hash!
      locales = ["en"]
      if (over) words = Array.from({ length: 200 }, (_, index) => `word${index}`).join(" ")
      await build("a")
      expect(await statusOf(urlOf("a.com", "posts", old))).toEqual(GONE)
      const { hash, message } = (await stateOf("a"))!
      if (!over) expect(hash).toBeString()
      else {
        expect(hash).toBeUndefined()
        expect(message).toEndWith("; the previous index is withdrawn, as it holds a page that is no longer readable")
      }
    },
  )

  test("the entry list of an index is never served", async () => {
    await build("a")
    const { hash } = (await stateOf("a"))!
    expect((await files()).some((name) => name.includes(`${hash}%2Eentries%2Ejson`))).toBe(true)
    expect(await statusOf(`http://a.com/_hamur/cms/search/posts.${hash}.entries.json`)).toEqual(GONE)
  })

  test("an index over cms.search.maxBytes that dropped a page withdraws the previous one", async () => {
    own({ maxBytes: 1024, tenants: async () => ["a"], collections: ["posts"] })
    await build("a")
    const old = (await stateOf("a"))!.hash!
    delete rows.one
    rows.two = Array.from({ length: 200 }, (_, index) => `word${index}`).join(" ")
    await build("a")
    const { message } = (await stateOf("a"))!
    expect(message).toEndWith(
      ", over cms.search.maxBytes (1 KiB); the previous index is withdrawn, as it holds a page that is no longer readable",
    )
    expect(await statusOf(urlOf("a.com", "posts", old))).toEqual(GONE)
    expect(await serve().payload("http://a.com/")).toEqual({ posts: null })
    await build("a")
    expect((await stateOf("a"))!.message).toBe(message!)
    await sweep()
    expect(queued).toEqual([])
    rows.two = "second"
    await build("a")
    expect((await stateOf("a"))!.message).toBeUndefined()
  })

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
      accessFingerprint: "rules",
      files: async () => [],
      tenants: async () => [],
      entries: pages,
      blob: () => createBlobStore(async () => openFs({ driver: "fs", base: dir } as never, undefined as never)),
      enqueue: async (run) => void queued.push(run),
    })
    const drain = new AbortController()
    const { promise: waits, resolve } = Promise.withResolvers<void>()
    Object.defineProperty(drain.signal, "addEventListener", {
      value: (type: string, listener: () => void) => {
        EventTarget.prototype.addEventListener.call(drain.signal, type, listener)
        resolve()
      },
    })
    const run = indexes.run({ tenant: "a", collection: "posts" }, { log, signal: drain.signal })
    await waits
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
          await indexes.ask(tenant, "posts")
          await indexes.run(queued.shift()!, { log })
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
        await indexes.ask(tenant, "posts")
        await indexes.run(queued.shift()!, { log })
        throw new Error("no database")
      },
    })
    await expect(indexes.run({ tenant: "a", collection: "posts" }, { log })).rejects.toThrow("no database")
    expect(queued).toHaveLength(1)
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
    const readable = () => createSqlFragment(() => ({ text: "1 = 1", values: [] }))
    expect((await dashboard(db, "a", [], readable, await indexes.problems("a"))).searchIndex).toEqual([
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
