import { afterAll, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createAppHandler } from "../../hamur/src/runtime/handler.ts"
import { siteBase } from "../../hamur/src/shared/site.ts"
import { memoryDriver } from "../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../hamur/src/server/storage/index.ts"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import openBunSql from "../../db/src/connectors/bun-sql.ts"
import type { Connector } from "../../db/src/runtime/connector.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import { migrate } from "../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../db/src/types.ts"
import { eventInternals } from "../../hamur/src/server/event.ts"
import { setAuthz } from "../../hamur/src/server/authz/define.ts"
import { setDbStore } from "../../content/src/runtime/server-store.ts"
import { createStore } from "../../content/src/runtime/store.ts"
import { createQuery, queryStore } from "../../content/src/runtime/query.ts"
import type { ContentEntry } from "@hamur/content"
import { appGrant } from "@hamur/content/db"
import { defineMiddleware, revalidateTag, useSiteConfig, type HamurEvent } from "hamur/server"
import { setAppEvents } from "../../hamur/src/server/app-events.ts"
import cmsEvents from "../src/events.ts"
import { MIGRATIONS_DIR } from "../src/build/migrations.ts"
import {
  createCollection,
  createCollectionReader,
  deleteCollection,
  listCollections,
  updateCollection,
} from "../src/server/collections.ts"
import { createEntriesApi } from "../src/server/entries-api.ts"
import { createEntryCheck, createEntryStore } from "../src/server/entries.ts"
import { answerAdminApi } from "../src/server/admin/api.ts"
import { checkFeeds, isPublicFile } from "../src/server/feeds.ts"
import { settingsTag } from "../src/server/cache-tags.ts"
import { createOutputs, type LlmsTemplate } from "../src/server/outputs.ts"
import { previewLink } from "../src/server/preview.ts"
import type { AppBlocks } from "../src/server/props.ts"
import { createPreviewHook } from "../src/server/request.ts"
import {
  announceEntry,
  bindJson,
  createEntry,
  publishEntry,
  statement,
  trashEntry,
  updateEntry,
  type Announcement,
  type Writer,
} from "../src/server/publish.ts"
import { useCmsPolicies } from "../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../tests/utils/own-database.ts"

let db: Database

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
  description: "From the file",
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

const APP = ["posts", "news", "notes", "docs"]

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
  blocks: untightened,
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
  await db.run`${statement(
    (bind, dialect) =>
      `insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (${bind(id)}, ${bind(id)}, ${bind(id)}, 'free', 'active', ${bindJson(bind, dialect, settings)}, ${bind(new Date())})`,
  )}`
}

const LOCKED = { "/locked": { basicAuth: { username: "admin", password: "secret" } } }

interface Served {
  siteUrl?: string | undefined
  baseURL?: string
  /** Every request is in draft mode. */
  draft?: boolean
  /** The `db` the outputs read. */
  database?: () => Database
  /** Whether the app answers a path itself. */
  answered?: (path: string) => boolean
  blocksFingerprint?: string
}

/** The admin's routes are asked by `ada`, any other as the `user` parameter says. */
const signedIn = async (event: HamurEvent) =>
  event.url.pathname.includes("/admin/") ? "ada" : (event.url.searchParams.get("user") ?? undefined)

function serve(
  llms: LlmsTemplate = LLMS,
  routeRules: Record<string, unknown> = LOCKED,
  {
    siteUrl = "https://example.com",
    baseURL = "/",
    draft = false,
    database = () => db,
    answered = () => false,
    blocksFingerprint = "one",
  }: Served = {},
) {
  const lines: string[] = []
  const outputs = createOutputs({
    collections: createCollectionReader(() => db, APP),
    pages: ["posts", "news", "docs"],
    baseURL,
    adminPath: "/admin",
    llms,
    llmsFull: { "guide\0start": "# Start\n\nFrom the file.\n" },
    database,
    answered,
    blocksFingerprint,
    query: (event, name) => createQuery((query) => queryStore(store, name, query, event)),
    granted: async (_event, name) => appGrant(name),
  })
  const entriesApi = createEntriesApi({ store, collections: createCollectionReader(() => db, APP), baseURL })
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    runtime: { name: "bun" },
    site: siteBase(
      {
        ...(siteUrl ? { url: siteUrl } : {}),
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
    baseURL,
    routeRules,
    server: { logLevel: "warn" },
    writeLine: (_level: string, line: string) => void lines.push(line),
    serverRoot: [
      {
        door: ".hamur/cms/server/door.ts",
        kind: "module",
        server: {
          middleware: [
            defineMiddleware(({ event }) => {
              if (draft) eventInternals(event).draft = { ...eventInternals(event).draft!, enabled: true }
            }),
            {
              route: "/admin/api/settings",
              handler: defineMiddleware(({ event }) =>
                answerAdminApi(event, {
                  admin: {
                    path: "/admin",
                    baseURL,
                    trailingSlash: "ignore",
                    assets: { styles: [] },
                    collections: ["posts", "news", "docs"].map((name) => ({ name, type: "page" as const, schema: {} })),
                  },
                  schemas: {},
                  appCollections: APP,
                  answered,
                  feedsSaved: outputs.forgetFeeds,
                  db: () => db,
                  user: signedIn,
                  tenant: (asked) => useSiteConfig(asked).tenant,
                  site: (asked) => ({ origin: new URL(asked.request.url).origin, name: "Site" }),
                  login: "/login",
                }),
              ),
            },
            {
              route: "/_own",
              handler: defineMiddleware(async ({ event }) =>
                Response.json(await queryStore(store, event.url.searchParams.get("of") ?? "posts", {}, event)),
              ),
            },
            defineMiddleware(({ event }) =>
              event.url.pathname.startsWith("/api/_cms/") ? entriesApi(event) : undefined,
            ),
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
  handler.hooks.hook("request", createPreviewHook({ baseURL, adminPath: "/admin" }))
  const get = (url: string, init: RequestInit = {}) => handler.fetch(new Request(url, init))
  const body = async (url: string) => (await get(url)).text()
  return { get, body, lines, forgetFeeds: outputs.forgetFeeds }
}

async function migrationsOf(dialect: Dialect) {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

function suite(name: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    const drop = async () => {
      const tables = (await migrationsOf(dialect)).flatMap(({ sql }) =>
        [...sql.matchAll(/^create table (\w+)/gm)].map((match) => match[1]!),
      )
      for (const table of [...tables, "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      await migrate(db, await migrationsOf(dialect))
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${new Date()}), ('a', 'editor', 'editor', ${new Date()})`
      await useCmsPolicies({ database: () => db, user: signedIn, tenant: (event) => useSiteConfig(event).tenant })
      setDbStore(createEntryStore({ database: () => db, check: createEntryCheck(() => db, blocks) }))
    })
    afterAll(async () => {
      setAuthz(undefined)
      if (dialect !== "sqlite") await drop()
      await db.close()
    })
    beforeEach(async () => {
      mountStorage("cache", memoryDriver())
      for (const table of ["cms_entries", "cms_revisions", "cms_audit", "cms_tenants", "cms_collections"])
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
        await createEntry(writer("a"), "posts", {
          id: "draft",
          path: "/draft",
          data: { title: "Draft" },
          body: md("x"),
        })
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

      test("a page published in an earlier collection answers its path on the next request", async () => {
        const at = writer("a", new Date(Date.now() - HOUR))
        await createEntry(at, "news", { id: "about", path: "/about", data: { title: "News" }, body: md("from news") })
        await publishEntry(at, "news", "about", { version: 1 })
        await announce()
        const { body } = serve()
        expect(await body("http://a.com/about.md")).toBe("from news\n")
        await createEntry(at, "posts", { id: "about", path: "/about", data: { title: "Post" }, body: md("from posts") })
        await publishEntry(at, "posts", "about", { version: 1 })
        await announce()
        expect(await body("http://a.com/about.md")).toBe("from posts\n")
      })

      test("without content.raw nothing is answered", async () => {
        await published("a", "posts", "hello", { title: "Hello" })
        await announce()
        const { get } = serve({ ...LLMS, raw: false })
        expect((await get("http://a.com/hello.md")).status).toBe(404)
      })
    })

    test("a block its propsSchema refuses gives no text to the Markdown, /llms-full.txt, /llms.txt or a feed", async () => {
      await site("a", { feeds: [{ path: "/feed.xml", collections: ["posts", "docs"] }] })
      const body = ["root", {}, ["callout", { type: "tip" }, "tulip"], ["callout", { type: "note" }, "orchid"]]
      for (const collection of ["posts", "docs"]) {
        const id = `in-${collection}`
        await createEntry(writer("a"), collection, {
          id,
          path: `/${id}`,
          data: { title: "One", description: ["root", {}, ["callout", { type: "note" }, "orchid"]] },
          body,
        })
        await publishEntry(writer("a"), collection, id, { version: 1 })
      }
      await announce()
      const { body: read } = serve()
      for (const path of ["/in-posts.md", "/in-docs.md", "/llms-full.txt"]) {
        expect(await read(`http://a.com${path}`)).toContain("tulip")
        expect(await read(`http://a.com${path}`)).not.toContain("orchid")
      }
      expect(await read("http://a.com/llms.txt")).toContain("- [One](https://a.com/in-posts)")
      expect(await read("http://a.com/llms.txt")).not.toContain("orchid")
      expect(await read("http://a.com/feed.xml")).toContain("<title>One</title>")
      expect(await read("http://a.com/feed.xml")).not.toContain("orchid")
    })

    test("what is stored of a body is not answered by a build with other blocks", async () => {
      await published("a", "posts", "hello", { title: "Hello" })
      await announce()
      const before = serve()
      const after = serve(LLMS, LOCKED, { blocksFingerprint: "two" })
      for (const path of ["/hello.md", "/llms-full.txt"])
        expect(await before.body(`http://a.com${path}`)).toContain("hello\n")
      await db.run`${statement(
        (bind, dialect) => `update cms_entries set body = ${bindJson(bind, dialect, md("changed"))} where id = 'hello'`,
      )}`
      for (const path of ["/hello.md", "/llms-full.txt"]) {
        expect(await before.body(`http://a.com${path}`)).toContain("hello\n")
        expect(await after.body(`http://a.com${path}`)).toContain("changed\n")
      }
    })

    describe("a stored block its propsSchema refuses is left out", () => {
      const body = ["root", {}, ["callout", { type: "tip" }, "tulip"], ["callout", { type: "note" }, "orchid"]]
      const before = process.env.HAMUR_KEY
      beforeAll(() => void (process.env.HAMUR_KEY = btoa("k".repeat(32))))
      afterAll(() => {
        if (before === undefined) delete process.env.HAMUR_KEY
        else process.env.HAMUR_KEY = before
      })
      const draft = async (collection: string) => {
        const { id } = await createEntry(writer("a"), collection, {
          id: `in-${collection}`,
          path: `/in-${collection}`,
          data: { title: "One", intro: body },
          body,
        })
        return id
      }

      test("of GET /api/_cms/<collection> and /<id>, of a collection made in the admin too", async () => {
        await createCollection({ db, tenant: "a", user: "ada", app: APP }, "events", {
          type: "page",
          singleton: false,
          schema: { type: "object" },
        })
        for (const collection of ["posts", "events"])
          await publishEntry(writer("a"), collection, await draft(collection), { version: 1 })
        await announce()
        const { body: read } = serve()
        for (const path of ["posts", "posts/in-posts", "events", "events/in-events"]) {
          const text = await read(`http://a.com/api/_cms/${path}`)
          expect(text, path).toContain("tulip")
          expect(text, path).not.toContain("orchid")
        }
      })

      test("of a draft an editor reads in draft mode, and of one a preview link opens", async () => {
        for (const collection of ["posts", "docs"]) {
          const id = await draft(collection)
          const editor = serve(LLMS, LOCKED, { draft: true })
          const link = await previewLink(`/_own?of=${collection}`, { tenant: "a", collection, id })
          for (const text of [
            await editor.body(`http://a.com/_own?of=${collection}&user=editor`),
            await serve().body(`http://a.com${link}`),
          ]) {
            expect(text, collection).toContain("tulip")
            expect(text, collection).not.toContain("orchid")
          }
          expect(await serve().body(`http://a.com/_own?of=${collection}`)).not.toContain("tulip")
        }
      })
    })

    describe("one entry never fails an output", () => {
      /** Writes a body past the CMS, which its own saves refuse. */
      const put = (id: string, body: unknown) =>
        db.run`${statement((bind, dialect) => `UPDATE cms_entries SET body = ${bindJson(bind, dialect, body)} WHERE tenant_id = ${bind("a")} AND id = ${bind(id)}`)}`

      test("a u is written as its children and a math as its source", async () => {
        for (const id of ["one", "two"]) await published("a", "posts", id, { title: id })
        await put("one", ["root", {}, ["p", {}, "Let ", ["u", {}, ["strong", {}, "x"]], " be ", ["math", {}, "a_1"]]])
        await announce()
        const { get, body, lines } = serve()
        expect((await get("http://a.com/one.md")).status).toBe(200)
        expect(await body("http://a.com/one.md")).toBe("Let **x** be a_1\n")
        expect(await body("http://a.com/llms-full.txt")).toContain("Let **x** be a_1\n\n---\n\ntwo")
        expect(lines.filter((line) => line.includes("left out"))).toEqual([])
      })

      test("an entry whose body cannot be written is left out with a line that names it, and the rest is served", async () => {
        for (const id of ["bad", "good"]) await published("a", "posts", id, { title: id })
        await put("bad", ["root", {}, ["p", {}, ["root", {}, "x"]]])
        await announce()
        const { get, body, lines } = serve()
        expect((await get("http://a.com/bad.md")).status).toBe(404)
        const full = await get("http://a.com/llms-full.txt")
        expect([full.status, await full.text()]).toEqual([200, "# Start\n\nFrom the file.\n\n---\n\ngood\n"])
        expect(await body("http://a.com/llms.txt")).toContain("- [bad](https://a.com/bad)")
        mountStorage("cache", memoryDriver())
        await body("http://a.com/llms-full.txt")
        const why = 'stringifyMarkdown: unknown node type "root" at children[0].children[0]'
        const logged = lines.filter((line) => line.includes("left out"))
        expect(logged).toHaveLength(2)
        for (const [index, path] of ["/bad.md", "/llms-full.txt"].entries())
          expect(JSON.parse(logged[index]!).msg).toBe(`cms: entry "posts/bad" is left out of ${path}: ${why}`)
      })
    })

    describe("/llms.txt and /llms-full.txt", () => {
      test("list the built section, then the db one per tenant with its own host, title and description", async () => {
        await published("a", "posts", "one", { title: "One", description: "First" })
        await published("a", "posts", "two", { title: "Hidden" })
        await published("a", "posts", "locked", { title: "Locked" })
        await createEntry(writer("a"), "posts", {
          id: "draft",
          path: "/draft",
          data: { title: "Draft" },
          body: md("x"),
        })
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
        const { get } = serve({ ...LLMS, title: undefined, sections: [] })
        expect((await get("http://a.com/llms.txt")).status).toBe(404)
      })

      test("the site's own page collections follow, one section each by label, and a relabel or a delete rebuilds the file", async () => {
        const editor = { db, tenant: "a", user: "ada", app: APP }
        const schema = { type: "object", properties: { title: { type: "string" } } }
        const page = { type: "page", singleton: false, schema } as const
        await createCollection(editor, "shows", page)
        await createCollection(editor, "events", { ...page, schema: { ...schema, title: "What's on" } })
        await createCollection(editor, "facts", { ...page, type: "data" })
        await createCollection({ ...editor, tenant: "b" }, "shows", page)
        await published("a", "events", "fair", { title: "Fair", description: "In May" })
        await published("a", "events", "locked", { title: "Locked" })
        await published("a", "facts", "fact", { title: "A fact" })
        await published("b", "shows", "theirs", { title: "Theirs" })
        await createEntry(writer("a"), "shows", {
          id: "soon",
          path: "/soon",
          data: { title: "Soon" },
          body: md("soon"),
        })
        await createEntry(writer("a"), "events", { id: "gone", path: "/gone", data: { title: "Gone" }, body: md("x") })
        await publishEntry(writer("a"), "events", "gone", { version: 1 })
        await trashEntry(writer("a"), "events", "gone", { version: 2 })
        await announce()
        const { body, get } = serve({ ...LLMS, sections: LLMS.sections.slice(0, 1) })
        const guides = "## Guide\n\n- [Start](https://a.com/start): From files\n"
        const index = await body("http://a.com/llms.txt")
        expect(index.slice(index.indexOf("##"))).toBe(
          `${guides}\n## What's on\n\n- [Fair](https://a.com/fair): In May\n`,
        )
        expect(await body("http://a.com/llms-full.txt")).toBe("# Start\n\nFrom the file.\n\n---\n\nfair\n")
        expect(await body("http://b.com/llms.txt")).toEndWith(
          "\n## shows\n\n- [Theirs](https://b.com/theirs): theirs\n",
        )
        await publishEntry(writer("a"), "shows", "soon", { version: 1 })
        await announce()
        expect(await body("http://a.com/llms.txt")).toEndWith("\n## shows\n\n- [Soon](https://a.com/soon): soon\n")
        const [events] = await listCollections(db, "a")
        await updateCollection(editor, events!, 1, { ...page, schema: { ...schema, title: " " } })
        expect(await body("http://a.com/llms.txt")).toContain("## events\n\n- [Fair]")
        await db.run`delete from cms_entries where collection = 'events'`
        await deleteCollection(editor, "events", 2)
        expect(await body("http://a.com/llms.txt")).not.toContain("Fair")
        expect(await body("http://a.com/llms-full.txt")).not.toContain("fair")
        expect((await get("http://a.com/fair.md")).status).toBe(404)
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

    describe("in draft mode", () => {
      test("no output holds a draft, for an editor whose own query reads them too", async () => {
        await site("a", { feeds: [{ path: "/feed.xml", collections: ["posts"] }] })
        await published("a", "posts", "open", { title: "Open" })
        await createEntry(writer("a"), "posts", {
          id: "secret",
          path: "/secret",
          data: { title: "Secret" },
          body: md("s"),
        })
        await announce()
        const { body, get } = serve(LLMS, LOCKED, { draft: true })
        expect(await body("http://a.com/_own?user=editor")).toContain("Secret")
        for (const path of ["/llms.txt", "/llms-full.txt", "/_sitemap", "/feed.xml", "/open.md"]) {
          const answer = await body(`http://a.com${path}?user=editor`)
          expect(answer, path).toMatch(/open/i)
          expect(answer, path).not.toMatch(/secret/i)
        }
        expect((await get("http://a.com/secret.md?user=editor")).status).toBe(404)
      })
    })

    describe("with a preview link", () => {
      const before = process.env.HAMUR_KEY
      beforeAll(() => void (process.env.HAMUR_KEY = btoa("k".repeat(32))))
      afterAll(() => {
        if (before === undefined) delete process.env.HAMUR_KEY
        else process.env.HAMUR_KEY = before
      })

      test("no output holds the draft the link opens, nor the draft edit of a file entry", async () => {
        await site("a", { feeds: [{ path: "/feed.xml", collections: ["posts", "docs"] }] })
        await published("a", "posts", "open", { title: "Open" })
        const at = new Date(Date.now() - HOUR)
        await createEntry(writer("a", at), "posts", {
          id: "secret",
          path: "/secret",
          data: { title: "Secret" },
          body: md("Secret words"),
        })
        const files = async (name: string) => (name === "docs" ? [guide] : undefined)
        await updateEntry({ ...writer("a", at), mixed: { maxRows: 100, files } }, "docs", "start", {
          version: 0,
          data: { title: "Secret edit" },
          body: md("Secret words"),
        })
        await db.exec("update cms_entries set status = 'draft', published_at = null where id = 'start'")
        await announce()
        const sections = [...LLMS.sections, { title: "Docs", collection: "docs" }]
        const { body, get } = serve({ ...LLMS, sections })
        const linked = async (path: string, collection: string, id: string) =>
          `http://a.com${await previewLink(path, { tenant: "a", collection, id })}`
        expect(await body(await linked("/_own", "posts", "secret"))).toContain("Secret")
        for (const [collection, id] of [
          ["posts", "secret"],
          ["docs", "start"],
        ] as const) {
          for (const path of ["/llms.txt", "/llms-full.txt", "/_sitemap", "/feed.xml", "/open.md"]) {
            const answer = await get(await linked(path, collection, id))
            expect([path, answer.status]).toEqual([path, 200])
            const text = await answer.text()
            expect(text, path).toMatch(/open/i)
            expect(text, path).not.toMatch(/Secret|\/secret/)
          }
          expect(await body(await linked("/start.md", collection, id))).toContain("Begin")
          expect((await get(await linked("/secret.md", collection, id))).status).toBe(404)
        }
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
        const feed = (await json.json()) as {
          description: string
          items: Array<{ title: string; content_text: string }>
        }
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
        ...["/x/../llms.txt", "/./api/feed.xml", "/x/%2e%2e/admin"].map((path): [unknown, string] => [
          [{ path, collections: ["posts"] }],
          `settings.feeds[0].path "${path}" is served by Hamur or the CMS; choose another`,
        ]),
        [
          [
            { path: "/güncel.xml", collections: ["posts"] },
            { path: "/a/../g%C3%BCncel.xml", collections: ["posts"] },
          ],
          'settings.feeds[1].path "/a/../g%C3%BCncel.xml" is used twice',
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
          checkFeeds(value, ["posts", "news"], "/admin")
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

      test("a page under an access rule is in no output whichever form of its path an entry or a feed holds", async () => {
        const at = new Date("2026-12-04T00:00:00.000Z")
        const forms = [
          "/locked",
          "/locked/",
          "/%6cocked",
          "/locked.html",
          "/locked/index.html",
          "//locked",
          "/x/../locked",
        ]
        await site("a", {
          feeds: ["/locked.html", "/locked/index.html", "/feed.xml"].map((path) => ({ path, collections: ["posts"] })),
        })
        for (const [index, path] of forms.entries()) {
          await createEntry(writer("a", at), "posts", {
            id: `p${index}`,
            path: path === "/locked/" ? "/slashed" : path,
            data: { title: `Secret ${index}`, description: "Secret" },
            body: md("Secret"),
          })
          await publishEntry(writer("a", at), "posts", `p${index}`, { version: 1 })
        }
        // A save drops the slash at a path's end; a row written any other way may hold one.
        await db.run`update cms_entries set path = '/locked/' where tenant_id = 'a' and path = '/slashed'`
        const stored = await db.sql<{ path: string }>`select path from cms_entries where tenant_id = 'a'`
        expect(stored.map(({ path }) => path).sort()).toEqual([...forms].sort())
        await published("a", "posts", "open", { title: "Open" })
        await announce()
        const { body, get } = serve()
        for (const path of [
          "/feed.xml",
          "/locked.html",
          "/locked/index.html",
          "/llms.txt",
          "/llms-full.txt",
          "/_sitemap",
        ]) {
          const answer = await body(`http://a.com${path}`)
          expect(answer, path).not.toMatch(/secret|locked(?!\.html|\/index)/i)
          expect(answer, path).toMatch(/open/i)
        }
        for (const path of ["/locked.md", "/%6cocked.md", "/locked.html.md", "/locked/index.html.md"])
          expect((await get(`http://a.com${path}`)).status, path).toBe(404)
      })

      test("protected pages take no place in a feed: it reads on until it holds its limit", async () => {
        await site("a", { feeds: [{ path: "/feed.xml", collections: ["posts"], limit: 2 }] })
        const at = (day: number) => new Date(Date.UTC(2026, 10, day))
        for (const day of [1, 2, 3]) await published("a", "posts", `open${day}`, { title: `Open ${day}` }, at(day))
        for (const day of [4, 5, 6, 7]) {
          const write = writer("a", at(day))
          await createEntry(write, "posts", {
            id: `m${day}`,
            path: `/members/${day}`,
            data: { title: "Member" },
            body: md("m"),
          })
          await publishEntry(write, "posts", `m${day}`, { version: 1 })
        }
        await announce()
        const { body } = serve(LLMS, { "/members/**": { basicAuth: { username: "admin", password: "secret" } } })
        const rss = await body("http://a.com/feed.xml")
        expect([...rss.matchAll(/<title>(Open \d|Member)<\/title>/g)].map((match) => match[1])).toEqual([
          "Open 3",
          "Open 2",
        ])
      })

      test("an edited file entry is listed with the fields its file holds", async () => {
        await site("a", { feeds: [{ path: "/feed.xml", collections: ["docs"] }] })
        const mixed = { maxRows: 100, files: async (name: string) => (name === "docs" ? [guide] : undefined) }
        const at = { ...writer("a", new Date(Date.now() - HOUR)), mixed }
        await updateEntry(at, "docs", "start", { version: 0, body: md("Edited") })
        const row = await db.first<{
          version: number
        }>`select version from cms_entries where tenant_id = 'a' and id = 'start'`
        const { status } = (await db.first<{ status: string }>`select status from cms_entries where id = 'start'`)!
        if (status === "draft") await publishEntry(at, "docs", "start", { version: Number(row!.version) })
        await announce()
        const rss = await serve().body("http://a.com/feed.xml")
        expect(rss).toContain("<title>Start</title>")
        expect(rss).toContain("<description>From the file</description>")
      })

      test("a base site without site.url answers its feeds with links of the request's origin, an empty atom feed too", async () => {
        await site("base", {
          feeds: [
            { path: "/feed.xml", collections: ["posts"] },
            { path: "/atom.xml", collections: ["news"], format: "atom" },
          ],
        })
        await published("base", "posts", "hello", { title: "Hello" })
        await announce()
        const { get } = serve(LLMS, {}, { siteUrl: "" })
        const rss = await get("http://localhost:3000/feed.xml")
        expect(rss.status).toBe(200)
        expect(await rss.text()).toContain("<link>http://localhost:3000/hello</link>")
        expect((await get("http://localhost:3000/atom.xml")).status).toBe(200)
      })

      test("below app.baseURL a feed's path and links carry it", async () => {
        await site("a", { feeds: [{ path: "/feed.xml", collections: ["posts"] }] })
        await published("a", "posts", "hello", { title: "Hello" })
        await announce()
        const { body } = serve(LLMS, {}, { baseURL: "/shop/" })
        expect(await body("http://a.com/shop/feed.xml")).toContain("<link>https://a.com/shop/hello</link>")
      })

      test("a feed whose path ends in .md answers with content.raw on", async () => {
        await site("a", { feeds: [{ path: "/feed.md", collections: ["posts"] }] })
        await published("a", "posts", "hello", { title: "Hello" })
        await announce()
        expect(await serve().body("http://a.com/feed.md")).toContain("<title>Hello</title>")
      })

      test("a save of the feeds through the admin's API shows on the next request", async () => {
        await entries()
        const { get, body } = serve()
        const save = (version: number, feeds: unknown) =>
          get("http://a.com/admin/api/settings", {
            method: "PATCH",
            headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
            body: JSON.stringify({ version, feeds }),
          })
        expect(await body("http://a.com/feed.xml")).not.toContain("<title>Old</title>")
        expect((await save(0, [{ path: "/feed.xml", collections: ["posts"] }])).status).toBe(200)
        expect(await body("http://a.com/feed.xml")).toContain("<title>Old</title>")
        expect((await save(1, [{ path: "/new.xml", collections: ["posts"] }])).status).toBe(200)
        expect((await get("http://a.com/feed.xml")).status).toBe(404)
        expect((await get("http://a.com/new.xml")).status).toBe(200)
      })

      test.each([
        ["/güncel.xml", "/g%C3%BCncel.xml"],
        ["/my feed.xml", "/my%20feed.xml"],
        ["/a/../dots.xml", "/dots.xml"],
      ])("a feed at %s, saved or already stored, is answered there and kept as %s", async (path, kept) => {
        await entries()
        const { get, body, forgetFeeds } = serve()
        const saved = await get("http://a.com/admin/api/settings", {
          method: "PATCH",
          headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
          body: JSON.stringify({ version: 0, feeds: [{ path, collections: ["posts"] }] }),
        })
        expect(saved.status).toBe(200)
        expect(await saved.json()).toEqual({ version: 1, feeds: [{ path: kept, collections: ["posts"] }] })
        expect(await body(`http://a.com${path}`)).toContain("<title>Old</title>")
        expect((await get(`http://a.com${kept}`)).status).toBe(200)
        const feeds = [{ path, collections: ["posts"] }]
        await db.run`${statement((bind, dialect) => `update cms_tenants set settings = ${bindJson(bind, dialect, { feeds })} where id = 'a'`)}`
        await revalidateTag(settingsTag("a"))
        forgetFeeds("a")
        expect(await body(`http://a.com${path}`)).toContain("<title>Old</title>")
      })

      test("a save between the read of the feeds and the fill of one never keeps the old feed", async () => {
        await entries()
        let reads = 0
        const database = () => {
          const own: Database = Object.create(db)
          own.first = (async (...args: Parameters<Database["first"]>) => {
            const row = await db.first(...args)
            if (++reads === 1) {
              const feeds = [{ path: "/feed.xml", collections: ["posts", "news"], limit: 1 }]
              await db.run`${statement((bind, dialect) => `update cms_tenants set settings = ${bindJson(bind, dialect, { feeds })} where id = 'a'`)}`
              await revalidateTag(settingsTag("a"))
              forgetFeeds("a")
            }
            return row
          }) as unknown as Database["first"]
          return own
        }
        const { body, forgetFeeds } = serve(LLMS, LOCKED, { database })
        await body("http://a.com/feed.xml")
        const rss = await body("http://a.com/feed.xml")
        expect(rss).toContain("<title>New</title>")
        expect(rss).not.toContain("<title>/mid</title>")
      })

      test("a feed at a path the app answers is a 422 and one stored before the app did is dropped; a catch-all page is no answer", async () => {
        await entries()
        const { get } = serve(LLMS, LOCKED, { answered: (path) => path === "/about" || path === "/feed.xml" })
        const saved = await get("http://a.com/admin/api/settings", {
          method: "PATCH",
          headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
          body: JSON.stringify({ version: 0, feeds: [{ path: "/about", collections: ["posts"] }] }),
        })
        expect([saved.status, ((await saved.json()) as { message: string }).message]).toEqual([
          422,
          'settings.feeds[0].path "/about" is answered by the app; choose another',
        ])
        expect((await get("http://a.com/feed.xml")).headers.get("content-type")).toStartWith("text/html")
        expect((await get("http://a.com/atom.xml")).status).toBe(200)
      })

      test("a stored feed that is not served is logged once, with the reason", async () => {
        await site("a", {
          feeds: [
            { path: "/atom.xml", collections: ["posts"] },
            { path: "/feed.xml", collections: ["posts"] },
          ],
        })
        const { get, lines, forgetFeeds } = serve(LLMS, LOCKED, { answered: (path) => path === "/feed.xml" })
        for (let round = 0; round < 3; round++) {
          await get("http://a.com/feed.xml")
          await get("http://a.com/about")
          forgetFeeds("a")
        }
        const logged = lines.filter((line) => line.includes("is not served"))
        expect(logged).toHaveLength(1)
        expect((JSON.parse(logged[0]!) as { msg: string }).msg).toBe(
          'cms: a stored feed of site a is not served: settings.feeds[1].path "/feed.xml" is answered by the app; choose another',
        )
      })

      test("a request of no output reads neither the cache nor the database once its instance holds the site's feeds", async () => {
        await entries()
        let reads = 0
        const driver = memoryDriver()
        mountStorage(
          "cache",
          new Proxy(driver, {
            get(target, key) {
              const value = Reflect.get(target, key) as unknown
              return typeof value === "function"
                ? (...args: unknown[]) => {
                    reads++
                    return (value as (...args: unknown[]) => unknown).apply(target, args)
                  }
                : value
            },
          }),
        )
        const { get } = serve(LLMS, LOCKED, { database: () => (reads++, db) })
        await get("http://a.com/about")
        expect(reads).toBeGreaterThan(0)
        reads = 0
        for (const path of ["/about", "/pricing", "/a/b"]) await get(`http://a.com${path}`)
        expect(reads).toBe(0)
      })

      test("a save shows at once on its own instance and within 30 s on another", async () => {
        await entries()
        const [one, two] = [serve(), serve()]
        for (const { get } of [one, two]) expect((await get("http://a.com/feed.xml")).status).toBe(200)
        const start = Date.now()
        try {
          await one.get("http://a.com/admin/api/settings", {
            method: "PATCH",
            headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
            body: JSON.stringify({ version: 0, feeds: [{ path: "/new.xml", collections: ["posts"] }] }),
          })
          expect((await one.get("http://a.com/new.xml")).status).toBe(200)
          expect((await two.get("http://a.com/new.xml")).status).toBe(404)
          setSystemTime(start + 31_000)
          expect((await two.get("http://a.com/new.xml")).status).toBe(200)
          expect((await two.get("http://a.com/feed.xml")).status).toBe(404)
        } finally {
          setSystemTime()
        }
      })

      test("a file of public/ answers its own path, and an HTML one each path the server serves it at", () => {
        const files = ["/feed.xml", "/index.html", "/updates.html", "/news/index.html", "/a b/c", "/v1.0.html"]
        for (const [path, answered] of [
          ["/feed.xml", true],
          ["/feed.atom", false],
          ["/", true],
          ["/updates.html", true],
          ["/updates", true],
          ["/updates/", true],
          ["/news", true],
          ["/news/", true],
          ["/news/all", false],
          ["/a%20b/c", true],
          ["/a%20b", false],
          ["/v1.0", false],
          ["/%", false],
        ] as const)
          expect([path, isPublicFile(files, path)]).toEqual([path, answered])
      })

      test("checkFeeds passes a valid list", () => {
        expect(checkFeeds(FEEDS.slice(0, 3), ["posts", "news"], "/admin")).toEqual(FEEDS.slice(0, 3))
      })
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_outputs")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_outputs")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)
