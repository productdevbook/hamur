import { expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fromComponent } from "./component.ts"
import {
  checkConfig,
  defineCollection,
  defineContentConfig,
  defineLiveCollection,
  defineTransformer,
  setupConfig,
} from "./config.ts"

test("defineContentConfig and defineCollection return what they are given", () => {
  const blog = defineCollection({ type: "page", source: "blog/**/*.md", expose: false, order: ["date", "DESC"] })
  expect(blog).toEqual({ type: "page", source: "blog/**/*.md", expose: false, order: ["date", "DESC"] })
  expect(defineContentConfig({ collections: { blog } }).collections.blog).toBe(blog)
})

test("a collection name must match [a-z][A-Za-z0-9]*", () => {
  expect(() => checkConfig({ collections: { "my-blog": { type: "page", source: "x" } } })).toThrow(
    'content.config.ts: collection name "my-blog" must match [a-z][A-Za-z0-9]*',
  )
  expect(checkConfig({ collections: { myBlog: { type: "page", source: "x" } } }).collections.myBlog).toBeDefined()
})

test("a collection sets exactly one of source and loader, and a type", () => {
  expect(() => checkConfig({ collections: { blog: { type: "page", source: "x", loader: {} } } })).toThrow(
    'content.config.ts: collection "blog" sets source and loader; set one',
  )
  expect(() => checkConfig({ collections: { blog: { type: "page" } } })).toThrow(
    'content.config.ts: collection "blog" sets neither source nor loader',
  )
  expect(() => checkConfig({ collections: { blog: { type: "pages", source: "x" } } })).toThrow(
    'content.config.ts: collection "blog": type must be "page" or "data" (got "pages")',
  )
})

test('a collection with store: "db" needs no source, joins source and refuses a loader; any other store is refused', () => {
  expect(checkConfig({ collections: { posts: { type: "page", store: "db" } } }).collections.posts).toEqual({
    type: "page",
    store: "db",
  })
  expect(
    checkConfig({ collections: { docs: { type: "page", store: "db", source: "docs/*.md" } } }).collections.docs,
  ).toEqual({ type: "page", store: "db", source: "docs/*.md" })
  const loader = { name: "cms", load: async () => {} }
  expect(() =>
    checkConfig({ collections: { docs: { type: "page", store: "db", source: "docs/*.md", loader } } }),
  ).toThrow('content.config.ts: collection "docs" sets source and loader; set one')
  expect(() => checkConfig({ collections: { posts: { type: "page", store: "db", loader } } })).toThrow(
    'content.config.ts: collection "posts" sets store: "db" and loader; set one',
  )
  expect(() => checkConfig({ collections: { posts: { type: "page", store: "sql" } } })).toThrow(
    'collection "posts": store must be "db" (got "sql")',
  )
})

test("a loader is { name, load }", () => {
  const loader = { name: "cms", load: async () => {} }
  expect(checkConfig({ collections: { blog: { type: "data", loader } } }).collections.blog).toEqual({
    type: "data",
    loader,
  })
  expect(() => checkConfig({ collections: { blog: { type: "data", loader: { name: "cms" } } } })).toThrow(
    'content.config.ts: collection "blog": loader must be { name: string, load(ctx) }',
  )
})

test("defineLiveCollection marks the collection live; checkConfig moves it from collections to live", () => {
  const loader = { name: "cms", loadCollection: () => ({ entries: [] }), loadEntry: () => undefined }
  const posts = defineLiveCollection({ loader })
  expect(posts).toEqual({ live: true, loader })
  const blog = defineCollection({ type: "page", source: "blog/*.md" })
  const checked = checkConfig(defineContentConfig({ collections: { blog, posts } }))
  expect(checked.collections).toEqual({ blog })
  expect(checked.live).toEqual({ posts })
})

test("a live loader is { name?, loadCollection, loadEntry } and a live schema a Standard Schema", () => {
  const message =
    'content.config.ts: live collection "posts": loader must be { name?: string, loadCollection(filter), loadEntry(filter) }'
  expect(() => checkConfig({ collections: { posts: { live: true, loader: { loadCollection() {} } } } })).toThrow(
    message,
  )
  expect(() =>
    checkConfig({ collections: { posts: { live: true, loader: { name: 1, loadCollection() {}, loadEntry() {} } } } }),
  ).toThrow(message)
  expect(() =>
    checkConfig({
      collections: { posts: { live: true, loader: { loadCollection() {}, loadEntry() {} }, schema: {} } },
    }),
  ).toThrow('content.config.ts: live collection "posts": schema must be a Standard Schema')
  expect(() =>
    checkConfig({ collections: { "my-posts": { live: true, loader: { loadCollection() {}, loadEntry() {} } } } }),
  ).toThrow('content.config.ts: collection name "my-posts" must match [a-z][A-Za-z0-9]*')
  expect(() =>
    checkConfig({
      collections: {
        posts: {
          live: true,
          loader: { loadCollection() {}, loadEntry() {} },
          schema: fromComponent("#app/components/Hero"),
        },
      },
    }),
  ).toThrow(
    'content.config.ts: live collection "posts": fromComponent is build-time only; pass the component\'s propsSchema itself',
  )
})

test("content.config.ts is required in the root and its default export is read", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-content-config-"))
  try {
    await expect(setupConfig(root)).rejects.toThrow(`@hamur/content needs content.config.ts in ${root}`)
    await writeFile(
      join(root, "content.config.ts"),
      'export default { collections: { blog: { type: "page", source: "blog/*.md" } } };\n',
    )
    expect((await setupConfig(root)).collections).toEqual({ blog: { type: "page", source: "blog/*.md" } })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("defineTransformer returns what it is given, and transformers are checked", () => {
  const adoc = defineTransformer({ name: "adoc", extensions: [".adoc"], parse: () => ({}) })
  const collections = { blog: { type: "page", source: "x" } }
  expect(checkConfig({ collections, transformers: [adoc] }).transformers).toEqual([adoc])
  expect(() => checkConfig({ collections, transformers: {} })).toThrow(
    "content.config.ts: transformers must be an array of defineTransformer({ … })",
  )
  expect(() => checkConfig({ collections, transformers: [{ extensions: [".a"] }] })).toThrow(
    "content.config.ts: transformers[0]: name must be a non-empty string",
  )
  expect(() => checkConfig({ collections, transformers: [{ name: "a", extensions: ["adoc"] }] })).toThrow(
    'content.config.ts: transformers[0] "a": extensions must be an array of extensions with a dot, like [".adoc"]',
  )
  expect(() => checkConfig({ collections, transformers: [{ name: "a", extensions: [".a"], parse: 1 }] })).toThrow(
    'content.config.ts: transformers[0] "a": parse must be a function',
  )
  expect(() =>
    checkConfig({ collections, transformers: [{ name: "a", extensions: [".md"], parse: () => ({}) }] }),
  ).toThrow('content.config.ts: transformers[0] "a": .md is a built-in content format')
  expect(() => checkConfig({ collections, transformers: [adoc, { ...adoc, name: "b" }] })).toThrow(
    'content.config.ts: transformers[1] "b": .adoc is already parsed by transformer "adoc"',
  )
  expect(() => checkConfig({ collections, transformers: [adoc, adoc] })).toThrow(
    'content.config.ts: transformers[1]: name "adoc" is listed twice',
  )
})

test("read is one of three values, and a closed one is for a collection of files or of a loader", () => {
  const collection = (fields: object) => checkConfig({ collections: { guides: { type: "page", ...fields } } })
  const loader = { name: "cms", load: async () => {} }
  for (const read of ["everyone", "signedIn", "policy"] as const) {
    expect(collection({ source: "x", read }).collections.guides!.read).toBe(read)
    expect(collection({ loader, read }).collections.guides!.read).toBe(read)
  }
  expect(() => collection({ source: "x", read: "members" })).toThrow(
    'content.config.ts: collection "guides": read must be "everyone", "signedIn" or "policy" (got "members")',
  )
  const circular: { self?: unknown } = {}
  circular.self = circular
  for (const [read, shown] of [
    [null, "null"],
    [1n, "1"],
    [circular, "an object"],
  ])
    expect(() => collection({ source: "x", read })).toThrow(
      `read must be "everyone", "signedIn" or "policy" (got ${shown})`,
    )
  expect(collection({ store: "db", read: "everyone" }).collections.guides!.read).toBe("everyone")
  for (const source of [undefined, "x"])
    expect(() => collection({ store: "db", ...(source ? { source } : {}), read: "signedIn" })).toThrow(
      'content.config.ts: collection "guides": read "signedIn" is for a collection of files or of a loader; one with store: "db" is open to everyone',
    )
})

test("a live collection takes no read", () => {
  const loader = { name: "cms", loadCollection: () => ({ entries: [] }), loadEntry: () => undefined }
  expect(() => checkConfig({ collections: { posts: { live: true, loader, read: "signedIn" } } })).toThrow(
    'content.config.ts: collection "posts" is live and takes no read; its loader decides who reads it',
  )
})
