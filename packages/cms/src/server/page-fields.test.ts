import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createEvent, eventInternals } from "../../../hamur/src/server/event.ts"
import { setFileAccess } from "../../../hamur/src/server/file-access.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import type { SiteConfig } from "../../../hamur/src/shared/site.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { collectionEntries } from "../../../content/src/build/index.ts"
import { queryStore, runQuery, type CollectionQuery } from "../../../content/src/runtime/query.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import type { ContentEntry } from "@hamur/content"
import type { ParseMarkdownOptions } from "hamur/markdown"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { createCollectionReader } from "./collections.ts"
import { createEntriesApi } from "./entries-api.ts"
import { createEntryStore, type EntryStoreOptions } from "./entries.ts"
import { editedRow, type MixedWrite } from "./mixed.ts"

const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
)
const NOW = new Date(Date.now() - 1000)
const markdown: ParseMarkdownOptions = {
  externalLinks: {},
  headingLinks: "prepend",
  wordsPerMinute: 5,
  siteUrl: "https://a.test",
}
let root: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-cms-page-fields-"))
  setFileAccess(undefined)
  mountStorage("cache", memoryDriver())
  const dir = join(MIGRATIONS_DIR, "sqlite")
  for (const file of (await readdir(dir)).sort()) await db.exec(await Bun.file(join(dir, file)).text())
})
afterAll(async () => {
  setDbStore(undefined as never)
  await db.close()
  await rm(root, { recursive: true, force: true })
})

/** The entry of `docs` the build reads from a file with this text. */
async function fileEntry(text: string): Promise<ContentEntry> {
  await mkdir(join(root, "content/docs"), { recursive: true })
  await Bun.write(join(root, "content/docs/page.md"), text)
  const [entry] = await collectionEntries(
    "docs",
    { type: "page", source: "docs/*.md" },
    {
      rootDir: root,
      buildDir: join(root, ".hamur"),
      digest: "one",
      markdown,
      siteUrl: "https://a.test",
      dev: false,
      log: () => {},
    },
  )
  return entry!
}

/** Each page as a file, and as the admin saves it: the front matter as `data`, the body as its AST without what a build adds to it. */
const PAGES: Array<[name: string, file: string, older: string, data: Record<string, unknown>, body: unknown]> = [
  [
    "with front matter and a <!--more-->",
    `---
title: Install
order: 3
seo:
  title: Install it
  robots: noindex
navigation:
  title: Setup
---

Read the [notes](https://other.test/) and [ours](https://a.test/x).

<!--more-->

## Get it

Run it on a machine of your own.

### On Linux

## Get it
`,
    "---\ntitle: Old\norder: 1\n---\n\nOld words.\n\n## Old\n",
    {
      title: "Install",
      order: 3,
      seo: { title: "Install it", robots: "noindex" },
      navigation: { title: "Setup" },
    },
    [
      "root",
      {},
      [
        "p",
        {},
        "Read the ",
        ["a", { href: "https://other.test/" }, "notes"],
        " and ",
        ["a", { href: "https://a.test/x" }, "ours"],
        ".",
      ],
      ["p", {}, "<!--more-->"],
      ["h2", {}, "Get it"],
      ["p", {}, "Run it on a machine of your own."],
      ["h3", {}, "On Linux"],
      ["h2", {}, "Get it"],
    ],
  ],
  [
    "whose title and description come from its body",
    "# Start\n\nHere.\n",
    "# Old\n\nOld words.\n",
    {},
    ["root", {}, ["h1", {}, "Start"], ["p", {}, "Here."]],
  ],
]

let tenants = 0

/** A request for a site of its own that holds `row` alone. */
async function siteOf(row: MixedWrite) {
  const tenant = `site${tenants++}`
  await db.run`insert into cms_entries (tenant_id, id, collection, path, status, data, body, published_at, hidden, created_at, updated_at)
    values (${tenant}, 'docs/page', 'docs', '/docs/page', 'published', ${JSON.stringify(row.data)}, ${row.body === undefined ? null : JSON.stringify(row.body)}, ${NOW}, 0, ${NOW}, ${NOW})`
  const event = createEvent(new Request("https://a.test/api/_cms/docs/docs%2Fpage"))
  eventInternals(event).tenant = { tenant } as SiteConfig
  return { tenant, event }
}

const useStore = (app?: EntryStoreOptions["app"]) =>
  setDbStore(
    createEntryStore({
      database: () => db,
      request: async (event) => ({
        tenant: eventInternals(event!).tenant!.tenant,
        drafts: false,
        now: new Date(),
        event: event!,
      }),
      ...(app ? { app } : {}),
      markdown,
    }),
  )

const APP = { docs: { type: "page" } } as const
const rowsOnly = createStore({ docs: { type: "page", expose: true, store: "db" } })
const mixed = (files: ContentEntry[]) =>
  createStore({ docs: { type: "page", expose: true, mixed: true, load: async () => ({ default: files }) } })

type Read = (query?: CollectionQuery) => Promise<ContentEntry[]>

describe.each(PAGES)("a page %s reads the same from a row as from its file", (_, text, older, data, body) => {
  /** Compares the entry `read` gives with the file's, beside `differs`: the only fields a row answers in its own way. */
  async function compare(read: Read, differs: Record<string, unknown>) {
    const file = await fileEntry(text)
    const [row] = await read()
    expect(row).toEqual({ ...file, ...differs } as ContentEntry)
    const select = ["title", "description", "seo", "navigation", "toc", "readingTime"]
    expect(await read({ select })).toEqual(runQuery("docs", { type: "page" }, [file], { select }) as ContentEntry[])
  }
  /** A row has no file, and always its locale, `""` without i18n. */
  const OF_A_ROW = { extension: "", locale: "" }

  test("of a collection of rows", async () => {
    useStore(APP)
    const { event } = await siteOf({ data, body, hidden: false })
    await compare(async (query = {}) => (await queryStore(rowsOnly, "docs", query, event)) as ContentEntry[], OF_A_ROW)
  })

  test("of a collection made in the admin", async () => {
    useStore()
    const { tenant, event } = await siteOf({ data, body, hidden: false })
    await db.run`insert into cms_collections (tenant_id, name, type, singleton, schema, version, created_at, updated_at)
      values (${tenant}, 'docs', 'page', 0, '{"type":"object"}', 1, ${NOW}, ${NOW})`
    await compare(
      async (query = {}) => (await queryStore(createStore({}), "docs", query, event)) as ContentEntry[],
      OF_A_ROW,
    )
  })

  test("of a mixed collection, without a file", async () => {
    useStore(APP)
    const { event } = await siteOf({ data, body, hidden: false })
    const { locale: _, ...differs } = OF_A_ROW
    await compare(async (query = {}) => (await queryStore(mixed([]), "docs", query, event)) as ContentEntry[], differs)
  })

  test("of a mixed collection, over an older file, whose extension it keeps", async () => {
    useStore(APP)
    const old = await fileEntry(older)
    const { event } = await siteOf(await editedRow(old, { ...old, ...data, body } as ContentEntry))
    await compare(async (query = {}) => (await queryStore(mixed([old]), "docs", query, event)) as ContentEntry[], {})
  })

  test("of GET /api/_cms/", async () => {
    useStore(APP)
    const { event } = await siteOf({ data, body, hidden: false })
    const collections = createCollectionReader(() => db, ["docs"])
    const answer = await createEntriesApi({ store: rowsOnly, collections, baseURL: "/" })(event)
    expect(await answer.json()).toEqual({ ...(await fileEntry(text)), ...OF_A_ROW })
  })
})

test("an edit of a file's title alone keeps its document and reaches its seo", async () => {
  useStore(APP)
  const file = await fileEntry("---\ntitle: Old\n---\n\nWords.\n\n## Part\n")
  const { event } = await siteOf(await editedRow(file, { ...file, title: "New" } as ContentEntry))
  expect(await queryStore(mixed([file]), "docs", {}, event)).toEqual([
    { ...file, title: "New", seo: { title: "New", description: "Words." } },
  ] as never)
})

test("a saved value of a field a document gives is not read, and a page without a body has an empty one", async () => {
  useStore(APP)
  const { event } = await siteOf({ data: { title: "T", toc: "mine", headings: 1, readingTime: 9 }, hidden: false })
  expect(await queryStore(rowsOnly, "docs", {}, event)).toMatchObject([
    {
      title: "T",
      seo: { title: "T" },
      navigation: true,
      draft: false,
      body: ["root", {}],
      headings: [],
      toc: [],
      readingTime: 1,
    },
  ])
})

test("a query reads draft, navigation and extension of a row as its page has them", async () => {
  useStore(APP)
  const { event } = await siteOf({ data: { title: "T" }, hidden: false })
  for (const store of [rowsOnly, mixed([])])
    for (const [field, value, count] of [
      ["draft", false, 1],
      ["draft", true, 0],
      ["navigation", true, 1],
      ["navigation", false, 0],
      ["extension", "", 1],
    ] as const) {
      const where = [{ join: "AND" as const, field, operator: "=" as const, value }]
      expect(await queryStore(store, "docs", { where, count: true }, event)).toBe(count)
    }
})

test("a data collection's row is read as it is saved", async () => {
  useStore({ docs: { type: "data" } })
  const { event } = await siteOf({ data: { title: "T" }, hidden: false })
  const store = createStore({ docs: { type: "data", expose: true, store: "db" } })
  expect(await queryStore(store, "docs", {}, event)).toEqual([
    { id: "docs/page", collection: "docs", path: "/docs/page", locale: "", title: "T" },
  ] as never)
})
