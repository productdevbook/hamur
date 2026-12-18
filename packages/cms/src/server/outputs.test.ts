import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createAppHandler } from "../../../hamur/src/runtime/handler.ts"
import { siteBase } from "../../../hamur/src/shared/site.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../hamur/src/server/storage/index.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import { createQuery, queryStore } from "../../../content/src/runtime/query.ts"
import type { ContentEntry } from "@hamur/content"
import { defineMiddleware } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { createEntryStore } from "./entries.ts"
import { createOutputs } from "./outputs.ts"
import { announceEntry, createEntry, publishEntry, updateEntry, type Announcement, type Writer } from "./publish.ts"

const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
)

const text = (words: string) => ["root", {}, ["p", {}, words]]

const docs: ContentEntry[] = [
  {
    collection: "docs",
    id: "intro",
    stem: "intro",
    extension: "md",
    path: "/intro",
    title: "Intro",
    body: text("Welcome"),
  } as unknown as ContentEntry,
]

const store = createStore(
  {
    posts: { type: "page", expose: true, store: "db" },
    notes: { type: "data", expose: true, store: "db" },
    docs: { type: "page", expose: true, mixed: true, load: async () => ({ default: docs }) },
  },
  { cache: false },
)

const outputs = createOutputs({
  pages: ["posts", "docs"],
  baseURL: "/",
  query: (event, name) => createQuery((query) => queryStore(store, name, query, event)),
})

const pending: Announcement[] = []
const writer = (tenant: string): Writer => ({
  db,
  tenant,
  user: "ada",
  announce: async (announcement) => void pending.push(announcement),
})
const announce = async () => {
  for (const announcement of pending.splice(0)) await announceEntry(db, announcement)
}

async function published(tenant: string, collection: string, id: string, path: string, data: Record<string, unknown>) {
  await createEntry(writer(tenant), collection, { id, path, data, body: text(String(data.title)) })
  return (await publishEntry(writer(tenant), collection, id, { version: 1 })).version
}

function serve() {
  return createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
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
    routeRules: { "/locked": { basicAuth: { username: "admin", password: "secret" } } },
    server: { logLevel: "silent" },
    serverRoot: [
      {
        door: ".hamur/cms/server/door.ts",
        kind: "module",
        server: {
          middleware: [
            {
              route: "/_sitemap",
              handler: defineMiddleware(async ({ event }) => Response.json(await outputs.sitemap(event))),
            },
            defineMiddleware(({ event }) => outputs.markdown(event)),
          ],
        },
      },
    ],
  } as unknown as Parameters<typeof createAppHandler>[0])
}

let get: (url: string, init?: RequestInit) => Promise<Response>
const sitemapOf = async (host: string) =>
  ((await (await get(`http://${host}/_sitemap`)).json()) as Array<{ loc: string }>).map(({ loc }) => loc)

beforeAll(async () => {
  const dir = join(MIGRATIONS_DIR, "sqlite")
  for (const file of (await readdir(dir)).sort()) await db.exec(await Bun.file(join(dir, file)).text())
  setDbStore(createEntryStore({ database: () => db }))
})
afterAll(() => db.close())
beforeEach(async () => {
  mountStorage("cache", memoryDriver())
  await db.exec("delete from cms_entries")
  await db.exec("delete from cms_revisions")
  await db.exec("delete from cms_audit")
  pending.length = 0
  const handler = serve()
  get = (url, init = {}) => handler.fetch(new Request(url, init))
})
afterAll(() => unmountStorage("cache"))

describe("<path>.md of a db page collection", () => {
  test("answers the published entry's body with its frontmatter as text/markdown", async () => {
    await published("a", "posts", "hello", "/hello", { title: "Hello", description: "First" })
    await published("a", "posts", "home", "/", { title: "Home" })
    await announce()
    const answer = await get("http://a.com/hello.md")
    expect(answer.status).toBe(200)
    expect(answer.headers.get("content-type")).toBe("text/markdown; charset=utf-8")
    expect(await answer.text()).toBe("---\ntitle: Hello\ndescription: First\n---\n\nHello\n")
    expect(await (await get("http://a.com/index.md")).text()).toBe("---\ntitle: Home\n---\n\nHome\n")
    const head = await get("http://a.com/hello.md", { method: "HEAD" })
    expect(head.status).toBe(200)
    expect(await head.text()).toBe("")
  })

  test("a publish shows on the first request after its announce", async () => {
    const version = await published("a", "posts", "hello", "/hello", { title: "Hello" })
    await announce()
    expect(await (await get("http://a.com/hello.md")).text()).toContain("Hello")
    await updateEntry(writer("a"), "posts", "hello", { version, data: { title: "Again" }, body: text("Again") })
    expect(await (await get("http://a.com/hello.md")).text()).toContain("Hello")
    await announce()
    expect(await (await get("http://a.com/hello.md")).text()).toBe("---\ntitle: Again\n---\n\nAgain\n")
    await createEntry(writer("a"), "posts", { id: "new", path: "/new", data: { title: "New" }, body: text("New") })
    await announce()
    expect((await get("http://a.com/new.md")).status).toBe(404)
    await publishEntry(writer("a"), "posts", "new", { version: 1 })
    await announce()
    expect(await (await get("http://a.com/new.md")).text()).toContain("New")
  })

  test("a draft, a data collection, a path no entry has, another method and a page under an access rule pass on to the app", async () => {
    await createEntry(writer("a"), "posts", { id: "draft", path: "/draft", data: { title: "Draft" }, body: text("x") })
    await published("a", "notes", "note", "/note", { title: "Note" })
    await published("a", "posts", "locked", "/locked", { title: "Locked" })
    await announce()
    for (const path of ["/draft.md", "/note.md", "/nobody.md", "/locked.md"])
      expect((await get(`http://a.com${path}`)).status, path).toBe(404)
    expect((await get("http://a.com/hello.md", { method: "POST" })).headers.get("content-type")).not.toBe(
      "text/markdown; charset=utf-8",
    )
  })

  test("a mixed collection answers its file entries", async () => {
    expect(await (await get("http://a.com/intro.md")).text()).toBe("---\ntitle: Intro\n---\n\nWelcome\n")
  })
})

describe("the sitemap source", () => {
  test("lists the path of each published page of the site's db collections, and a publish after its announce", async () => {
    await published("a", "posts", "hello", "/hello", { title: "Hello" })
    await published("a", "notes", "note", "/note", { title: "Note" })
    await createEntry(writer("a"), "posts", { id: "draft", path: "/draft", data: { title: "Draft" }, body: text("x") })
    await announce()
    expect(await sitemapOf("a.com")).toEqual(["/hello", "/intro"])
    await createEntry(writer("a"), "posts", { id: "next", path: "/next", data: { title: "Next" }, body: text("x") })
    await publishEntry(writer("a"), "posts", "next", { version: 1 })
    expect(await sitemapOf("a.com")).toEqual(["/hello", "/intro"])
    await announce()
    expect(await sitemapOf("a.com")).toEqual(["/hello", "/next", "/intro"])
  })
})
