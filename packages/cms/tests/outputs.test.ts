import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createAppHandler } from "../../hamur/src/runtime/handler.ts"
import { siteBase } from "../../hamur/src/shared/site.ts"
import { memoryDriver } from "../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../hamur/src/server/storage/index.ts"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import { setDbStore } from "../../content/src/runtime/server-store.ts"
import { createStore } from "../../content/src/runtime/store.ts"
import { createQuery, queryStore } from "../../content/src/runtime/query.ts"
import type { ContentEntry } from "@hamur/content"
import { defineMiddleware } from "hamur/server"
import { setAppEvents } from "../../hamur/src/server/app-events.ts"
import cmsEvents from "../src/events.ts"
import { MIGRATIONS_DIR } from "../src/build/migrations.ts"
import { createEntryStore } from "../src/server/entries.ts"
import type { LlmsTemplate } from "../src/server/outputs.ts"
import {
  announceEntry,
  createEntry,
  publishEntry,
  trashEntry,
  type Announcement,
  type Writer,
} from "../src/server/publish.ts"

mock.module("#hamur/cms/tenancy", () => ({ baseURL: "/", adminPath: "/admin", admin: "/admin" }))
const { createOutputs } = await import("../src/server/outputs.ts")
const { checkFeeds } = await import("../src/server/feeds.ts")

const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
)

setAppEvents({ events: [async () => ({ default: cmsEvents })], listeners: [] })

const md = (words: string) => ["root", {}, ["p", {}, words]]
const HOUR = 3_600_000

const guide = {
  collection: "guide",
  id: "start",
  stem: "start",
  extension: "md",
  path: "/start",
  title: "Start",
  body: md("Begin"),
} as unknown as ContentEntry

const store = createStore(
  {
    posts: { type: "page", expose: true, store: "db" },
    news: { type: "page", expose: true, store: "db" },
    notes: { type: "data", expose: true, store: "db" },
    docs: { type: "page", expose: true, mixed: true, load: async () => ({ default: [guide] }) },
  },
  { cache: false },
)

const LLMS: LlmsTemplate = {
  raw: true,
  title: "Site",
  description: "All of it",
  sections: [
    {
      title: "Guide",
      collection: "guide",
      entries: [{ collection: "guide", id: "start", path: "/start", title: "Start", description: "From files" }],
    },
    { title: "Posts", collection: "posts", where: { field: "title", operator: "<>", value: "Hidden" } },
  ],
}

const pending: Announcement[] = []
const writer = (tenant: string, now = new Date()): Writer => ({
  db,
  tenant,
  user: "ada",
  now,
  announce: async (announcement) => void pending.push(announcement),
})
const announce = async () => {
  for (const announcement of pending.splice(0)) await announceEntry(db, announcement)
}

async function published(
  tenant: string,
  collection: string,
  id: string,
  data: Record<string, unknown>,
  at = new Date(Date.now() - HOUR),
) {
  await createEntry(writer(tenant, at), collection, { id, path: id === "home" ? "/" : `/${id}`, data, body: md(id) })
  await publishEntry(writer(tenant, at), collection, id, { version: 1 })
}

async function site(id: string, settings: Record<string, unknown> = {}) {
  await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at)
    values (${id}, ${id}, ${id}, 'free', 'active', ${JSON.stringify(settings)}, ${new Date().toISOString()})`
}

const LOCKED = { "/locked": { basicAuth: { username: "admin", password: "secret" } } }

function serve(llms: LlmsTemplate = LLMS, routeRules: Record<string, unknown> = LOCKED) {
  const lines: string[] = []
  const outputs = createOutputs({
    pages: ["posts", "news", "docs"],
    baseURL: "/",
    llms,
    llmsFull: { "guide\0start": "# Start\n\nFrom the file.\n" },
    database: () => db,
    query: (event, name) => createQuery((query) => queryStore(store, name, query, event)),
  })
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    runtime: { name: "bun" },
    site: siteBase(
      {
        url: "https://example.com",
        name: "Example",
        description: "About us",
        tenants: [
          { id: "a", hosts: ["a.com"], url: "https://a.com", name: "Site A" },
          { id: "b", hosts: ["b.com"], url: "https://b.com" },
        ],
      },
      "production",
    ),
    siteEnv: {},
    routeRules,
    server: { logLevel: "warn" },
    writeLine: (_level: string, line: string) => void lines.push(line),
    serverRoot: [
      {
        door: ".hamur/cms/server/door.ts",
        kind: "module",
        server: {
          middleware: [
            {
              route: "/_sitemap",
              handler: defineMiddleware(async ({ event }) => {
                const offset = Number(event.url.searchParams.get("offset") ?? 0)
                const limit = Number(event.url.searchParams.get("limit") ?? 100)
                return Response.json(await outputs.sitemap(event, { offset, limit }))
              }),
            },
            defineMiddleware(({ event }) => outputs.answer(event)),
          ],
        },
      },
    ],
  } as unknown as Parameters<typeof createAppHandler>[0])
  const get = (url: string, init: RequestInit = {}) => handler.fetch(new Request(url, init))
  const body = async (url: string) => (await get(url)).text()
  return { get, body, lines }
}

beforeAll(async () => {
  const dir = join(MIGRATIONS_DIR, "sqlite")
  for (const file of (await readdir(dir)).sort()) await db.exec(await Bun.file(join(dir, file)).text())
  setDbStore(createEntryStore({ database: () => db }))
})
afterAll(() => db.close())
beforeEach(async () => {
  mountStorage("cache", memoryDriver())
  for (const table of ["cms_entries", "cms_revisions", "cms_audit", "cms_tenants"])
    await db.exec(`delete from ${table}`)
  pending.length = 0
})

describe("<path>.md", () => {
  test("answers stringifyMarkdown(entry.body) of a published page of a db collection, on its tenant's host only", async () => {
    await published("a", "posts", "hello", { title: "Hello" })
    await published("a", "posts", "home", { title: "Home" })
    await announce()
    const { get, body } = serve()
    const answer = await get("http://a.com/hello.md")
    expect(answer.status).toBe(200)
    expect(answer.headers.get("content-type")).toBe("text/markdown; charset=utf-8")
    expect(await answer.text()).toBe("hello\n")
    expect(await body("http://a.com/index.md")).toBe("home\n")
    expect(await body("http://a.com/start.md")).toBe("Begin\n")
    expect((await get("http://b.com/hello.md")).status).toBe(404)
    const head = await get("http://a.com/hello.md", { method: "HEAD" })
    expect([head.status, await head.text()]).toEqual([200, ""])
  })

  test("a publish shows on the next request after its announce", async () => {
    const { get, body } = serve()
    await createEntry(writer("a"), "posts", { id: "new", path: "/new", data: { title: "New" }, body: md("new") })
    await announce()
    expect((await get("http://a.com/new.md")).status).toBe(404)
    await publishEntry(writer("a"), "posts", "new", { version: 1 })
    expect((await get("http://a.com/new.md")).status).toBe(404)
    await announce()
    expect(await body("http://a.com/new.md")).toBe("new\n")
  })

  test("a draft, a data collection, a protected page, a path no entry has and another method pass on", async () => {
    await createEntry(writer("a"), "posts", { id: "draft", path: "/draft", data: { title: "Draft" }, body: md("x") })
    await published("a", "notes", "note", { title: "Note" })
    await published("a", "posts", "locked", { title: "Locked" })
    await announce()
    const { get } = serve()
    for (const path of ["/draft.md", "/note.md", "/locked.md", "/nobody.md"])
      expect((await get(`http://a.com${path}`)).status, path).toBe(404)
    expect((await get("http://a.com/locked.md", { method: "POST" })).headers.get("content-type")).not.toContain(
      "text/markdown",
    )
  })

  test("without content.raw nothing is answered", async () => {
    await published("a", "posts", "hello", { title: "Hello" })
    await announce()
    const { get } = serve({ ...LLMS, raw: false })
    expect((await get("http://a.com/hello.md")).status).toBe(404)
  })
})

describe("/llms.txt and /llms-full.txt", () => {
  test("list the built section, then the db one per tenant with its own host, title and description", async () => {
    await published("a", "posts", "one", { title: "One", description: "First" })
    await published("a", "posts", "two", { title: "Hidden" })
    await published("a", "posts", "locked", { title: "Locked" })
    await createEntry(writer("a"), "posts", { id: "draft", path: "/draft", data: { title: "Draft" }, body: md("x") })
    await published("b", "posts", "theirs", { title: "Theirs" })
    await announce()
    const { get, body } = serve()
    const answer = await get("http://a.com/llms.txt")
    expect(answer.headers.get("content-type")).toBe("text/plain; charset=utf-8")
    expect(await answer.text()).toBe(
      [
        "# Site A",
        "",
        "> All of it",
        "",
        "## Guide",
        "",
        "- [Start](https://a.com/start): From files",
        "",
        "## Posts",
        "",
        "- [One](https://a.com/one): First",
        "",
      ].join("\n"),
    )
    expect(await body("http://b.com/llms.txt")).toContain("# Site\n\n> All of it\n")
    expect(await body("http://b.com/llms.txt")).toContain("- [Theirs](https://b.com/theirs)\n")
    expect(await body("http://example.com/llms.txt")).toStartWith("# Site\n")
    expect(await body("http://a.com/llms-full.txt")).toBe("# Start\n\nFrom the file.\n\n---\n\none\n")
  })

  test("a publish shows on the next request after its announce", async () => {
    const { body } = serve()
    expect(await body("http://a.com/llms.txt")).not.toContain("Later")
    await published("a", "posts", "later", { title: "Later" })
    expect(await body("http://a.com/llms-full.txt")).not.toContain("later")
    await announce()
    expect(await body("http://a.com/llms.txt")).toContain("- [Later](https://a.com/later)")
    expect(await body("http://a.com/llms-full.txt")).toContain("later\n")
  })

  test("without a db section the build wrote the files and the step passes on", async () => {
    const { get } = serve({ ...LLMS, sections: [] })
    expect((await get("http://a.com/llms.txt")).status).toBe(404)
  })
})

describe("the sitemap source", () => {
  test("is paged over the tenant's published pages with their published_at, and shows a publish after its announce", async () => {
    const at = new Date("2026-12-01T10:00:00.000Z")
    await published("a", "posts", "hello", { title: "Hello" }, at)
    await published("a", "notes", "note", { title: "Note" })
    await published("b", "posts", "theirs", { title: "Theirs" })
    await announce()
    const { body } = serve()
    expect(JSON.parse(await body("http://a.com/_sitemap?offset=0&limit=0"))).toEqual({ total: 2, entries: [] })
    expect(JSON.parse(await body("http://a.com/_sitemap"))).toEqual({
      total: 2,
      entries: [{ loc: "/hello", lastmod: "2026-12-01T10:00:00.000Z" }, { loc: "/start" }],
    })
    expect(JSON.parse(await body("http://a.com/_sitemap?offset=1&limit=1")).entries).toEqual([{ loc: "/start" }])
    expect(JSON.parse(await body("http://b.com/_sitemap")).entries.map(({ loc }: { loc: string }) => loc)).toEqual([
      "/theirs",
      "/start",
    ])
    await published("a", "news", "fresh", { title: "Fresh" })
    expect(JSON.parse(await body("http://a.com/_sitemap")).total).toBe(2)
    await announce()
    expect(JSON.parse(await body("http://a.com/_sitemap")).total).toBe(3)
  })
})

describe("feeds", () => {
  const FEEDS = [
    { path: "/feed.xml", collections: ["posts", "news"], limit: 2 },
    { path: "/atom.xml", collections: ["posts", "news"], format: "atom", limit: 2, title: "A's atom" },
    { path: "/feed.json", collections: ["posts", "news"], format: "json", limit: 2, description: "Latest" },
    { path: "/empty.xml", collections: ["gone"], format: "atom" },
  ]

  async function entries() {
    await site("a", { feeds: FEEDS })
    await site("b")
    await published("a", "posts", "old", { title: "Old" }, new Date("2026-12-01T00:00:00.000Z"))
    await published("a", "news", "mid", { description: "No title" }, new Date("2026-12-02T00:00:00.000Z"))
    await published("a", "posts", "new", { title: "New" }, new Date("2026-12-03T00:00:00.000Z"))
    await announce()
  }

  test("rss lists the latest limit entries of its collections together, newest first", async () => {
    await entries()
    const { get } = serve()
    const answer = await get("http://a.com/feed.xml")
    expect(answer.headers.get("content-type")).toBe("application/rss+xml; charset=utf-8")
    const rss = await answer.text()
    expect(rss).toContain("<title>Site A</title>")
    expect(rss).toContain("<description>About us</description>")
    expect(rss.indexOf("<title>New</title>")).toBeLessThan(rss.indexOf("<title>/mid</title>"))
    expect(rss).toContain("<link>https://a.com/new</link>")
    expect(rss).toContain("<description>No title</description>")
    expect(rss).not.toContain("Old")
    expect((await get("http://b.com/feed.xml")).status).toBe(404)
  })

  test("atom and json write the same items in their own shape", async () => {
    await entries()
    const { get, body } = serve()
    const atom = await body("http://a.com/atom.xml")
    expect(atom).toContain("<title>A&apos;s atom</title>")
    expect(atom).toContain("<updated>2026-12-03T00:00:00.000Z</updated>")
    expect(atom).toContain("<summary>No title</summary>")
    const json = await get("http://a.com/feed.json")
    expect(json.headers.get("content-type")).toBe("application/feed+json; charset=utf-8")
    const feed = (await json.json()) as { description: string; items: Array<{ title: string; content_text: string }> }
    expect(feed.description).toBe("Latest")
    expect(feed.items.map(({ title }) => title)).toEqual(["New", "/mid"])
    expect(feed.items[0]!.content_text).toBe("New")
  })

  test("a collection the site does not have is skipped and logged once; an empty atom feed answers", async () => {
    await entries()
    const { get, lines } = serve()
    const empty = await get("http://a.com/empty.xml")
    expect(empty.status).toBe(200)
    expect(await empty.text()).not.toContain("<entry>")
    await get("http://a.com/empty.xml")
    const logged = lines.filter((line) => line.includes("cms: feed"))
    expect(logged).toHaveLength(1)
    expect(logged[0]).toContain(
      'cms: feed /empty.xml of site a lists collection \\"gone\\", which this site does not have',
    )
  })

  test("a publish shows on the next request after its announce", async () => {
    await entries()
    const { body } = serve()
    expect(await body("http://a.com/feed.xml")).toContain("<title>New</title>")
    await published("a", "posts", "newest", { title: "Newest" })
    expect(await body("http://a.com/feed.xml")).not.toContain("Newest")
    await announce()
    expect(await body("http://a.com/feed.xml")).toContain("<title>Newest</title>")
    await trashEntry(writer("a"), "posts", "newest", { version: 2 })
    await announce()
    expect(await body("http://a.com/feed.xml")).not.toContain("Newest")
  })

  test.each([
    [{}, "settings.feeds must be an array (got {})"],
    [[{ path: "/f.xml", collections: ["posts"], url: "x" }], 'settings.feeds[0] has no key "url"'],
    [
      [{ path: "feed.xml", collections: ["posts"] }],
      'settings.feeds[0].path must start with "/" and hold no "?" or "#" (got "feed.xml")',
    ],
    [
      [{ path: "/api/feed.xml", collections: ["posts"] }],
      'settings.feeds[0].path "/api/feed.xml" is served by Hamur or the CMS; choose another',
    ],
    [
      [{ path: "/admin/feed.xml", collections: ["posts"] }],
      'settings.feeds[0].path "/admin/feed.xml" is served by Hamur or the CMS; choose another',
    ],
    [
      [{ path: "/llms.txt", collections: ["posts"] }],
      'settings.feeds[0].path "/llms.txt" is served by Hamur or the CMS; choose another',
    ],
    [
      [
        { path: "/feed.xml", collections: ["posts"] },
        { path: "/feed.xml", collections: ["posts"] },
      ],
      'settings.feeds[1].path "/feed.xml" is used twice',
    ],
    [[{ path: "/f.xml", collections: [] }], "settings.feeds[0].collections must name at least one collection"],
    [
      [{ path: "/f.xml", collections: ["authors"] }],
      'settings.feeds[0].collections[0] "authors" is not a page collection the CMS stores on this site',
    ],
    [
      [{ path: "/f.xml", collections: ["posts"], format: "xml" }],
      'settings.feeds[0].format must be "rss", "atom" or "json" (got "xml")',
    ],
    [[{ path: "/f.xml", collections: ["posts"], title: 3 }], "settings.feeds[0].title must be a string (got 3)"],
    [
      [{ path: "/f.xml", collections: ["posts"], description: false }],
      "settings.feeds[0].description must be a string (got false)",
    ],
    [
      [{ path: "/f.xml", collections: ["posts"], limit: 0 }],
      "settings.feeds[0].limit must be a whole number from 1 to 500 (got 0)",
    ],
    [
      [{ path: "/f.xml", collections: ["posts"], limit: 501 }],
      "settings.feeds[0].limit must be a whole number from 1 to 500 (got 501)",
    ],
  ])("checkFeeds answers 422 for %j", (value, message) => {
    let thrown: { status?: number; message?: string } | undefined
    try {
      checkFeeds(value, ["posts", "news"])
    } catch (error) {
      thrown = error as typeof thrown
    }
    expect(thrown).toMatchObject({ status: 422, message })
  })

  test("a stored feed a save would refuse is not answered", async () => {
    await site("a", {
      feeds: [
        { path: "/bad.xml", collections: ["posts"], limit: "1; drop table cms_entries" },
        { path: "/good.xml", collections: ["posts"] },
      ],
    })
    const { get } = serve()
    expect((await get("http://a.com/bad.xml")).status).toBe(404)
    expect((await get("http://a.com/good.xml")).status).toBe(200)
  })

  test("a page an access rule protects is in no llms file, sitemap or feed", async () => {
    await entries()
    await published("a", "posts", "locked", { title: "Locked" })
    await announce()
    const { body } = serve()
    for (const path of ["/llms.txt", "/llms-full.txt", "/_sitemap", "/feed.xml"])
      expect(await body(`http://a.com${path}`), path).not.toMatch(/locked/i)
  })

  test("under one access rule with its page every output holds the page", async () => {
    await entries()
    const { get } = serve(LLMS, { "/**": { basicAuth: { username: "admin", password: "secret" } } })
    const headers = { authorization: `Basic ${btoa("admin:secret")}` }
    for (const path of ["/new.md", "/llms.txt", "/llms-full.txt", "/_sitemap", "/feed.xml"]) {
      expect((await get(`http://a.com${path}`)).status, path).toBe(401)
      expect(await (await get(`http://a.com${path}`, { headers })).text(), path).toMatch(/new/i)
    }
  })

  test("checkFeeds passes a valid list", () => {
    expect(checkFeeds(FEEDS.slice(0, 3), ["posts", "news"])).toEqual(FEEDS.slice(0, 3))
  })
})
