import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { parseMarkdown } from "hamur/markdown"
import type { StandardSchemaV1 } from "hamur/server"
import { file } from "../loaders/file.ts"
import { glob } from "../loaders/glob.ts"
import { generatedIn } from "../runtime/generated.ts"
import type { CollectionDefinition, CollectionSource, ContentLoader } from "../types.ts"
import {
  chunkRangesOf,
  collectionEntries,
  resolveChunkSize,
  splitChunks,
  buildIndex,
  storeModule,
  toJson,
  transformersKey,
  type IndexContext,
} from "./index.ts"

let root: string
let logs: string[]

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-content-index-"))
  logs = []
})
afterEach(() => rm(root, { recursive: true, force: true }))

const files = async (entries: Record<string, string>): Promise<void> => {
  for (const [path, text] of Object.entries(entries)) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), text)
  }
}

const ctx = (dev = false, extra: Partial<IndexContext> = {}): IndexContext => ({
  rootDir: root,
  buildDir: join(root, ".hamur"),
  digest: "config-1",
  markdown: {},
  dev,
  log: (message) => void logs.push(message),
  ...extra,
})

const counting = (): { calls: string[]; parseMarkdown: typeof parseMarkdown } => {
  const calls: string[] = []
  return {
    calls,
    parseMarkdown: (source, options) => {
      calls.push(source)
      return parseMarkdown(source, options)
    },
  }
}

/** A Standard Schema that wants a string `date` and turns it into a `Date`. */
const dated: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate(value) {
      const data = value as Record<string, unknown>
      if (typeof data.date !== "string") return { issues: [{ message: "Expected string", path: [{ key: "date" }] }] }
      return { value: { ...data, date: new Date(data.date) } }
    },
  },
}

const page = (source: CollectionSource, schema?: StandardSchemaV1): CollectionDefinition => ({
  type: "page",
  source,
  ...(schema ? { schema } : {}),
})

test("a page entry has the page fields, the schema's output and the body AST", async () => {
  await files({
    "content/blog/1.hello.md":
      '---\ntitle: Hi\ndate: "2026-11-01"\nseo:\n  title: Hi there\n---\n\n# Hello\n\nFirst.\n',
  })
  const [entry] = await collectionEntries("blog", page("blog/*.md", dated), ctx())
  expect(entry).toEqual({
    collection: "blog",
    id: "blog/1.hello",
    stem: "blog/1.hello",
    extension: "md",
    path: "/blog/hello",
    title: "Hi",
    description: "First.",
    seo: { title: "Hi there", description: "First." },
    navigation: true,
    draft: false,
    date: "2026-11-01T00:00:00.000Z",
    body: ["root", {}, ["h1", { id: "hello" }, "Hello"], ["p", {}, "First."]],
    excerpt: ["root", {}, ["p", {}, "First."]],
    headings: [{ depth: 1, id: "hello", text: "Hello" }],
    toc: [],
    readingTime: 1,
  })
})

test("frontmatter path and navigation replace the computed ones; without a schema every field is kept", async () => {
  await files({ "content/a.md": "---\npath: /elsewhere\nnavigation:\n  title: A\nextra: [1, 2]\n---\n\nText.\n" })
  const [entry] = await collectionEntries("pages", page("*.md"), ctx())
  expect(entry).toMatchObject({ path: "/elsewhere", navigation: { title: "A" }, extra: [1, 2] })
})

test("a schema failure names the file below the root, the issue's path and its message", async () => {
  await files({ "content/blog/a.md": "---\ndate: 1\n---\n\nText.\n" })
  await expect(collectionEntries("blog", page("blog/*.md", dated), ctx())).rejects.toThrow(
    "content/blog/a.md: date: Expected string",
  )
})

test("drafts stay in dev and are left out of a build with one log line", async () => {
  await files({
    "content/blog/a.md": "---\ndraft: true\n---\n\nA.\n",
    "content/blog/b.md": "---\ndraft: true\n---\n\nB.\n",
    "content/blog/c.md": "C.\n",
  })
  expect(
    (await collectionEntries("blog", page("blog/*.md"), ctx(true))).map((entry) => [entry.id, entry.draft]),
  ).toEqual([
    ["blog/a", true],
    ["blog/b", true],
    ["blog/c", false],
  ])
  expect(logs).toEqual([])
  expect((await collectionEntries("blog", page("blog/*.md"), ctx())).map((entry) => entry.id)).toEqual(["blog/c"])
  expect(logs).toEqual(["blog: 2 drafts left out"])
})

test("two entries with one path fail the build, naming both files", async () => {
  await files({ "content/blog/1.hello.md": "A.\n", "content/blog/hello.md": "B.\n" })
  await expect(collectionEntries("blog", page("blog/*.md"), ctx())).rejects.toThrow(
    "content: content/blog/1.hello.md and content/blog/hello.md both have path /blog/hello",
  )
})

test("a reserved field fails", async () => {
  await files({ "content/blog/a.md": "---\nbody: x\n---\n\nA.\n" })
  await expect(collectionEntries("blog", page("blog/*.md"), ctx())).rejects.toThrow(
    'content/blog/a.md: frontmatter field "body" is reserved',
  )
})

test("a data collection reads YAML, JSON and Markdown frontmatter; an array file gives <stem>/<index> ids", async () => {
  await files({
    "content/people/ada.yml": "name: Ada\n",
    "content/people/team.json": '[{ "name": "Bo" }, { "name": "Cy" }]',
    "content/people/zed.md": "---\nname: Zed\n---\n\nIgnored body.\n",
  })
  expect(await collectionEntries("people", { type: "data", source: "people/*" }, ctx())).toEqual([
    { collection: "people", id: "people/ada", stem: "people/ada", extension: "yml", name: "Ada" },
    { collection: "people", id: "people/team/0", stem: "people/team", extension: "json", name: "Bo" },
    { collection: "people", id: "people/team/1", stem: "people/team", extension: "json", name: "Cy" },
    { collection: "people", id: "people/zed", stem: "people/zed", extension: "md", name: "Zed" },
  ])
})

test("an array file in a page collection fails", async () => {
  await files({ "content/blog/list.yml": "- title: A\n" })
  await expect(collectionEntries("blog", page("blog/*.yml"), ctx())).rejects.toThrow(
    "content/blog/list.yml: a page collection entry is one document; move the file to a data collection",
  )
})

test("a schema output that is not JSON fails with the field's path", () => {
  expect(toJson({ a: [1, { b: new Date(0) }] }, "content/x.md")).toEqual({ a: [1, { b: "1970-01-01T00:00:00.000Z" }] })
  expect(() => toJson({ date: () => 1 }, "content/blog/a.md")).toThrow(
    "content/blog/a.md: date: a schema output must be JSON (got function)",
  )
  expect(() => toJson({ tags: [new Map()] }, "content/blog/a.md")).toThrow(
    "content/blog/a.md: tags.0: a schema output must be JSON (got Map)",
  )
})

test("the store module lists each collection with its type, expose and order and a JSON chunk import", () => {
  const text = storeModule(
    {
      collections: {
        blog: { type: "page", source: "blog/*.md", order: ["date", "DESC"] },
        authors: { type: "data", source: "a/*.yml", expose: false },
      },
    },
    "/x/store.ts",
  )
  expect(text).toBe(
    [
      'import { createStore } from "/x/store.ts";',
      "",
      "export default createStore({",
      '  "blog": {"type":"page","expose":true,"order":["date","DESC"], load: () => import("#hamur/content/chunks/blog.json") },',
      '  "authors": {"type":"data","expose":false, load: () => import("#hamur/content/chunks/authors.json") },',
      "});",
      "",
    ].join("\n"),
  )
})

test("the store module lists a collection's chunks with their id ranges, one import each", () => {
  const text = storeModule(
    { collections: { blog: { type: "page", source: "blog/*.md" }, empty: { type: "data", source: "e/*.yml" } } },
    "/x/store.ts",
    undefined,
    {
      blog: [
        { first: "a", last: "b" },
        { first: "c", last: "c" },
      ],
      empty: [],
    },
  )
  expect(text).toBe(
    [
      'import { createStore } from "/x/store.ts";',
      "",
      "export default createStore({",
      '  "blog": {"type":"page","expose":true, chunks: [{ first: "a", last: "b", load: () => import("#hamur/content/chunks/blog.0") }, { first: "c", last: "c", load: () => import("#hamur/content/chunks/blog.1") }] },',
      '  "empty": {"type":"data","expose":true, chunks: [] },',
      "});",
      "",
    ].join("\n"),
  )
})

test("a collection read from rows has no chunk in the store module: its queries go to the db store", () => {
  const text = storeModule(
    { collections: { posts: { type: "page", store: "db", order: ["date", "DESC"] } } },
    "/x/store.ts",
    undefined,
    {},
    new Set(["posts"]),
  )
  expect(text).toContain('  "posts": {"type":"page","expose":true,"order":["date","DESC"],"store":"db"},')
})

test("a mixed collection keeps its file chunks in the store module and is marked mixed, so the db store merges its rows", () => {
  const text = storeModule(
    { collections: { docs: { type: "page", source: "docs/*.md", store: "db" } } },
    "/x/store.ts",
    undefined,
    { docs: [{ first: "a", last: "b" }] },
    new Set(),
    new Set(["docs"]),
  )
  expect(text).toContain(
    '  "docs": {"type":"page","expose":true,"mixed":true, chunks: [{ first: "a", last: "b", load: () => import("#hamur/content/chunks/docs.0") }] },',
  )
})

test("a closed collection keeps its read in the store module, wherever its entries are; without it every visitor would read them", () => {
  const closed = <const T extends object>(more: T) => ({ type: "page" as const, read: "policy" as const, ...more })
  const text = storeModule(
    {
      collections: {
        files: closed({ source: "a/*.md" }),
        rows: closed({ store: "db" }),
        mixed: closed({ source: "b/*.md", store: "db" }),
      },
    },
    "/x/store.ts",
    undefined,
    {},
    new Set(["rows"]),
    new Set(["mixed"]),
  )
  const metas = text.split("\n").filter((line) => line.includes('"type"'))
  expect(metas.map((line) => line.includes('"read":"policy"'))).toEqual([true, true, true])
})

test('the index of files leaves out a collection with store: "db" and no source', async () => {
  const config = { collections: { posts: { type: "page" as const, store: "db" as const } } }
  expect(await buildIndex(config, ctx())).toEqual({})
})

test("splitChunks cuts source order into chunks of the size and rangesOf names each one's first and last id", () => {
  const entries = ["a", "b", "c", "d", "e"].map((id) => ({ collection: "x", id, stem: id, extension: "md" }))
  const chunks = splitChunks(entries, 2)
  expect(chunks.map((chunk) => chunk.map((entry) => entry.id))).toEqual([["a", "b"], ["c", "d"], ["e"]])
  expect(chunkRangesOf(chunks)).toEqual([
    { first: "a", last: "b" },
    { first: "c", last: "d" },
    { first: "e", last: "e" },
  ])
  expect(splitChunks([], 2)).toEqual([])
})

test("content.chunkSize is a positive integer, 1000 by default", () => {
  expect(resolveChunkSize(undefined)).toBe(1000)
  expect(resolveChunkSize(50)).toBe(50)
  for (const bad of [0, 1.5, "10", -1])
    expect(() => resolveChunkSize(bad)).toThrow(
      `content.chunkSize must be a positive integer (got ${JSON.stringify(bad)})`,
    )
})

const index = async (
  name: string,
): Promise<{
  digest: string
  meta: Record<string, string>
  entries: Array<{ digest: string | null; entry: { id: string } }>
}> => JSON.parse(await Bun.file(join(root, ".hamur/content", `${name}.json`)).text())

test("the index file holds each entry with its digest, drafts included", async () => {
  await files({ "content/blog/a.md": "A.\n", "content/blog/b.md": "---\ndraft: true\n---\n\nB.\n" })
  expect((await collectionEntries("blog", page("blog/*.md"), ctx())).map((entry) => entry.id)).toEqual(["blog/a"])
  const written = await index("blog")
  expect(written.digest).toBe("config-1")
  expect(written.entries.map(({ digest, entry }) => [entry.id, typeof digest])).toEqual([
    ["blog/a", "string"],
    ["blog/b", "string"],
  ])
})

test("an unchanged entry is not parsed again; a changed one, or any entry after a config change, is", async () => {
  await files({ "content/blog/a.md": "A.\n", "content/blog/b.md": "B.\n" })
  const first = counting()
  const before = await collectionEntries("blog", page("blog/*.md"), ctx(false, { parseMarkdown: first.parseMarkdown }))
  expect(first.calls).toEqual(["A.\n", "B.\n"])

  const second = counting()
  expect(
    await collectionEntries("blog", page("blog/*.md"), ctx(false, { parseMarkdown: second.parseMarkdown })),
  ).toEqual(before)
  expect(second.calls).toEqual([])

  await files({ "content/blog/b.md": "B2.\n" })
  const third = counting()
  const after = await collectionEntries("blog", page("blog/*.md"), ctx(false, { parseMarkdown: third.parseMarkdown }))
  expect(third.calls).toEqual(["B2.\n"])
  expect(after.map((entry) => entry.title ?? entry.description)).toEqual(["A.", "B2."])

  const fourth = counting()
  await collectionEntries(
    "blog",
    page("blog/*.md"),
    ctx(false, { digest: "config-2", parseMarkdown: fourth.parseMarkdown }),
  )
  expect(fourth.calls).toEqual(["A.\n", "B2.\n"])
})

test("an entry removed from the source leaves the index", async () => {
  await files({ "content/blog/a.md": "A.\n", "content/blog/b.md": "B.\n" })
  await collectionEntries("blog", page("blog/*.md"), ctx())
  await rm(join(root, "content/blog/b.md"))
  await collectionEntries("blog", page("blog/*.md"), ctx())
  expect((await index("blog")).entries.map(({ entry }) => entry.id)).toEqual(["blog/a"])
})

test("glob({ pattern, base }) reads the same files as a source", async () => {
  await files({ "content/docs/en/1.start.md": "Start.\n", "content/docs/en/skip.md": "Skip.\n" })
  const [entry] = await collectionEntries(
    "docs",
    { type: "page", loader: glob({ pattern: "*.md", base: "docs/en", exclude: ["skip.md"], prefix: "/en" }) },
    ctx(),
  )
  expect(entry).toMatchObject({ id: "1.start", path: "/en/start" })
})

test("file(path) reads an array with ids from the id field or the index, and an object with one entry per key", async () => {
  await files({
    "content/people.json": '[{ "id": "ada", "name": "Ada" }, { "name": "Bo" }]',
    "content/tags.yml": "red:\n  hex: f00\nblue:\n  hex: 00f\n",
  })
  expect(await collectionEntries("people", { type: "data", loader: file("people.json") }, ctx())).toEqual([
    { collection: "people", id: "ada", stem: "ada", extension: "json", name: "Ada" },
    { collection: "people", id: "1", stem: "1", extension: "json", name: "Bo" },
  ])
  expect(await collectionEntries("tags", { type: "data", loader: file("tags.yml") }, ctx())).toEqual([
    { collection: "tags", id: "red", stem: "red", extension: "yml", hex: "f00" },
    { collection: "tags", id: "blue", stem: "blue", extension: "yml", hex: "00f" },
  ])
  await expect(collectionEntries("people", { type: "data", loader: file("nope.json") }, ctx())).rejects.toThrow(
    "content/nope.json: file not found",
  )
})

const cms = (url: string): ContentLoader => ({
  name: "cms",
  async load({ store, meta, parseData, digest }) {
    const posts = (await (await fetch(`${url}/posts`)).json()) as Array<{
      id: string
      title: string
      date: unknown
      body: string
      etag: string
    }>
    meta.set("count", String(posts.length))
    for (const { id, body, etag, ...data } of posts)
      store.set({ id, data: await parseData({ id, data }), body, digest: digest(etag) })
  },
})

test("a loader that fetches a server gives entries validated by the schema, and an invalid one names the loader and the entry", async () => {
  let posts: unknown[] = [
    { id: "one", title: "One", date: "2026-11-01", body: "First.\n", etag: "1" },
    { id: "two", title: "Two", date: "2026-11-02", body: "Second.\n", etag: "1" },
  ]
  const server = Bun.serve({ port: 0, fetch: () => Response.json(posts) })
  try {
    const url = `http://localhost:${server.port}`
    const collection: CollectionDefinition = { type: "page", loader: cms(url), schema: dated }
    const entries = await collectionEntries("posts", collection, ctx())
    expect(entries.map((entry) => [entry.id, entry.path, entry.title, entry.date, entry.extension])).toEqual([
      ["one", "/one", "One", "2026-11-01T00:00:00.000Z", ""],
      ["two", "/two", "Two", "2026-11-02T00:00:00.000Z", ""],
    ])
    expect((await index("posts")).meta).toEqual({ count: "2" })

    posts = [{ id: "bad", title: "Bad", date: 5, body: "x\n", etag: "1" }]
    await expect(collectionEntries("posts", collection, ctx())).rejects.toThrow(
      'content: loader "cms", entry "bad": date: Expected string',
    )
  } finally {
    await server.stop(true)
  }
})

test("store.set validates data a loader did not run through parseData", async () => {
  const loader: ContentLoader = { name: "raw", load: async ({ store }) => store.set({ id: "x", data: { date: 1 } }) }
  await expect(collectionEntries("raw", { type: "data", loader, schema: dated }, ctx())).rejects.toThrow(
    'content: loader "raw", entry "x": date: Expected string',
  )
})

test("a loader that throws fails with its name; meta is read back by the next build", async () => {
  const seen: Array<string | undefined> = []
  const loader: ContentLoader = {
    name: "sync",
    async load({ meta, store }) {
      seen.push(meta.get("token"))
      meta.set("token", "t1")
      store.set({ id: "a", data: {} })
      if (seen.length > 1) throw new Error("boom")
    },
  }
  await collectionEntries("sync", { type: "data", loader }, ctx())
  await expect(collectionEntries("sync", { type: "data", loader }, ctx())).rejects.toThrow(
    'content: loader "sync" failed: boom',
  )
  expect(seen).toEqual([undefined, "t1"])
})

test(".navigation.yml of each directory above a page lands on the page as navigationDirs, and a change to it parses the page again", async () => {
  await files({
    "content/docs/1.guide/.navigation.yml": "title: Guide\nicon: book\n",
    "content/docs/1.guide/2.deep/a.md": "A.\n",
    "content/docs/1.guide/2.deep/.navigation.yaml": "title: Deep\n",
    "content/docs/top.md": "Top.\n",
  })
  const entries = await collectionEntries("docs", page("docs/**/*.md"), ctx())
  expect(entries.map((entry) => [entry.stem, (entry as { navigationDirs?: unknown }).navigationDirs])).toEqual([
    [
      "docs/1.guide/2.deep/a",
      { "docs/1.guide": { title: "Guide", icon: "book" }, "docs/1.guide/2.deep": { title: "Deep" } },
    ],
    ["docs/top", undefined],
  ])
  await files({ "content/docs/1.guide/.navigation.yml": "title: Manual\n" })
  const again = counting()
  const changed = await collectionEntries(
    "docs",
    page("docs/**/*.md"),
    ctx(false, { parseMarkdown: again.parseMarkdown }),
  )
  expect(again.calls).toEqual(["A.\n"])
  expect((changed[0] as { navigationDirs?: Record<string, unknown> }).navigationDirs?.["docs/1.guide"]).toEqual({
    title: "Manual",
  })
})

test("a .navigation.yml that is not an object fails with its file", async () => {
  await files({ "content/docs/g/.navigation.yml": "- a\n", "content/docs/g/a.md": "A.\n" })
  await expect(collectionEntries("docs", page("docs/**/*.md"), ctx())).rejects.toThrow(
    "content/docs/g/.navigation.yml: a .navigation.yml file holds an object",
  )
})

const adoc = {
  name: "adoc",
  extensions: [".adoc"],
  parse: ({ body }: { body: string }) => ({ title: body.split("\n")[0] }),
}

test("a transformer with parse makes a file of its extension an entry; any other extension still fails", async () => {
  await files({ "content/n/a.adoc": "Hello\nrest", "content/n/b.txt": "x" })
  const entries = await collectionEntries(
    "n",
    { type: "data", source: "n/*.adoc" },
    ctx(false, { transformers: [adoc] }),
  )
  expect(entries).toEqual([{ collection: "n", id: "n/a", stem: "n/a", extension: "adoc", title: "Hello" }])
  await expect(
    collectionEntries("n", { type: "data", source: "n/*.txt" }, ctx(false, { transformers: [adoc] })),
  ).rejects.toThrow("content/n/b.txt: .txt is not a content format")
})

test("a collection that matches an .mdx file fails: MDX is code, so it is a page or an import", async () => {
  await files({ "content/docs/intro.mdx": "# Intro\n", "content/docs/a.md": "A.\n" })
  await expect(collectionEntries("docs", page("docs/**"), ctx())).rejects.toThrow(
    'content.config.ts: collection "docs" matched content/docs/intro.mdx; MDX is code, not data: make it a page or import it',
  )
})

test("an app transformer whose parse takes .mdx makes an .mdx file an entry", async () => {
  await files({ "content/n/a.mdx": "Hello\n<Box />" })
  const mdx = { ...adoc, name: "mdx-text", extensions: [".mdx"] }
  const entries = await collectionEntries("n", { type: "data", source: "n/*.mdx" }, ctx(false, { transformers: [mdx] }))
  expect(entries).toEqual([{ collection: "n", id: "n/a", stem: "n/a", extension: "mdx", title: "Hello" }])
})

test("a failing parse names the file and the transformer", async () => {
  await files({ "content/n/a.adoc": "x" })
  const bad = {
    ...adoc,
    parse: () => {
      throw new Error("no")
    },
  }
  await expect(
    collectionEntries("n", { type: "data", source: "n/*.adoc" }, ctx(false, { transformers: [bad] })),
  ).rejects.toThrow('content/n/a.adoc: transformer "adoc" failed: no')
})

test("a page transformer's body field is the Markdown the page parses", async () => {
  await files({ "content/p/a.adoc": "x" })
  const page = { ...adoc, parse: () => ({ title: "T", body: "# Heading\n\nText." }) }
  const [entry] = await collectionEntries(
    "p",
    { type: "page", source: "p/*.adoc" },
    ctx(false, { transformers: [page] }),
  )
  expect(entry).toMatchObject({ title: "T", path: "/p/a", headings: [{ text: "Heading" }] })
})

test("transform runs on every entry in list order, after the schema", async () => {
  await files({ "content/d/a.yml": "n: 1\n" })
  const add = (name: string) => ({
    name,
    extensions: [] as string[],
    transform: (entry: Record<string, unknown>) => ({
      ...entry,
      order: [...((entry.order as string[] | undefined) ?? []), name],
    }),
  })
  const [entry] = await collectionEntries(
    "d",
    { type: "data", source: "d/*.yml" },
    ctx(false, { transformers: [add("a"), add("b")] as never }),
  )
  expect(entry).toMatchObject({ n: 1, order: ["a", "b"] })
})

test("the content:file hooks rewrite the body before parsing and the entry after it", async () => {
  await files({ "content/d/a.yml": "n: 1\n" })
  const seen: string[] = []
  const hooks = {
    async beforeParse(file: { body: string; path: string }, collection: string) {
      seen.push(`${collection}:${file.path}`)
      file.body = "n: 2\n"
    },
    async afterParse(_file: unknown, entry: Record<string, unknown>) {
      entry.after = true
    },
  }
  const [entry] = await collectionEntries(
    "d",
    { type: "data", source: "d/*.yml" },
    ctx(false, { hooks: hooks as never }),
  )
  expect(entry).toMatchObject({ n: 2, after: true })
  expect(seen).toEqual(["d:content/d/a.yml"])
})

test("a cached entry is not parsed again and keeps what the hooks gave it", async () => {
  await files({ "content/d/a.yml": "n: 1\n" })
  let calls = 0
  const hooks = {
    beforeParse: async () => {},
    afterParse: async (_f: unknown, entry: Record<string, unknown>) => void (calls++, (entry.after = calls)),
  }
  await collectionEntries("d", { type: "data", source: "d/*.yml" }, ctx(false, { hooks: hooks as never }))
  const [entry] = await collectionEntries(
    "d",
    { type: "data", source: "d/*.yml" },
    ctx(false, { hooks: hooks as never }),
  )
  expect(calls).toBe(1)
  expect(entry).toMatchObject({ after: 1 })
})

test("a page keeps beside it which fields the build made, from the cache too; one a hook changed is not among them", async () => {
  await files({
    "content/p/a.md": "# A\n\nWords.\n",
    "content/p/b.md": "---\ntitle: B\nseo:\n  description: Words.\n---\n\n# B\n\nWords.\n",
  })
  const read = async (extra: Partial<IndexContext> = {}) =>
    (await collectionEntries("p", page("p/*.md"), ctx(false, extra))).map(generatedIn)
  const made = [
    ["title", "seo.title", "description", "seo.description"],
    ["seo.title", "description"],
  ]
  expect(await read()).toEqual(made as never)
  expect(await read()).toEqual(made as never)
  const hooks = {
    beforeParse: async () => {},
    afterParse: async (_file: unknown, entry: { seo: Record<string, unknown> }) => void (entry.seo.title = "Hook"),
  }
  expect(await read({ digest: "hooked", hooks: hooks as never })).toEqual([
    ["title", "description", "seo.description"],
    ["description"],
  ])
})

test("transformersKey changes with a name, an extension and the source of parse or transform", () => {
  const base = transformersKey([adoc])
  expect(transformersKey([{ ...adoc, name: "x" }])).not.toBe(base)
  expect(transformersKey([{ ...adoc, extensions: [".a"] }])).not.toBe(base)
  expect(transformersKey([{ ...adoc, parse: () => ({}) }])).not.toBe(base)
  expect(transformersKey([{ ...adoc, transform: (entry) => entry }])).not.toBe(base)
})

test('a loader\'s body is kept for content.raw: "body", whatever the file on disk says', async () => {
  await files({ "content/a.md": "# A\n\n@include x.ts\n" })
  const loader: ContentLoader = {
    name: "included",
    load: async ({ store }) =>
      store.set({ id: "a", path: "/a", file: join(root, "content/a.md"), body: "# A\n\n````ts\nx\n````\n", data: {} }),
  }
  const bodies = new Map<string, string>()
  await collectionEntries("docs", { type: "page", loader }, ctx(false, { bodies }))
  expect(bodies.get("docs\0a")).toBe("# A\n\n````ts\nx\n````\n")
})

test("the store module holds the read of a closed collection alone", () => {
  const text = storeModule(
    {
      collections: {
        guides: { type: "page", source: "g/*.md", read: "policy" },
        news: { type: "page", source: "n/*.md", read: "everyone" },
      },
    },
    "/x/store.ts",
  )
  expect(text).toContain('  "guides": {"type":"page","expose":true,"read":"policy", load: ')
  expect(text).toContain('  "news": {"type":"page","expose":true, load: ')
})
