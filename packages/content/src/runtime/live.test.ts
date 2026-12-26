import { expect, test } from "bun:test"
import type { StandardSchemaV1 } from "hamur/server"
import type { LiveCollectionDefinition, LiveLoader, LiveLoaderEntry } from "../types.ts"
import { createLiveContent, liveKey, mergeHints, type LiveStorage } from "./live.ts"
import { isRefreshRefusal, parseRefreshBody } from "./refresh-body.ts"

function memoryStorage() {
  const items = new Map<string, unknown>()
  const ttls = new Map<string, number | undefined>()
  const storage: LiveStorage = {
    async getItem(key) {
      return items.has(key) ? JSON.parse(items.get(key) as string) : undefined
    },
    async setItem(key, value, options) {
      items.set(key, JSON.stringify(value))
      ttls.set(key, options?.ttl)
    },
    async removeItem(key) {
      items.delete(key)
    },
    async clear(prefix) {
      for (const key of [...items.keys()]) if (key === prefix || key.startsWith(`${prefix}:`)) items.delete(key)
    },
  }
  return { storage, items, ttls }
}

const titled: StandardSchemaV1<unknown, { title: string; published: Date }> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate(value) {
      const data = value as Record<string, unknown>
      if (typeof data.title !== "string") return { issues: [{ message: "Expected string", path: [{ key: "title" }] }] }
      return { value: { title: data.title, published: new Date(String(data.published)) } }
    },
  },
}

function cms(
  posts: () => Array<LiveLoaderEntry<Record<string, unknown>>>,
  hint: { maxAge?: number; tags?: string[] } = { maxAge: 60, tags: ["posts"] },
) {
  const calls: string[] = []
  const loader: LiveLoader<{ tag?: string } | undefined, { id: string }> = {
    name: "cms",
    loadCollection(filter) {
      calls.push(`collection ${JSON.stringify(filter ?? null)}`)
      return { entries: posts(), cacheHint: hint }
    },
    loadEntry({ id }) {
      calls.push(`entry ${id}`)
      if (id === "boom") throw new Error("CMS is down")
      return posts().find((post) => post.id === id)
    },
  }
  return { calls, loader }
}

const live = (collections: Record<string, LiveCollectionDefinition>, storage: LiveStorage) =>
  createLiveContent({ collections, names: ["blog", ...Object.keys(collections)], storage: () => storage })

test("getLiveCollection validates each entry through the schema and returns JSON data with the merged cache hint", async () => {
  const { loader } = cms(() => [
    {
      id: "a",
      data: { title: "A", published: "2026-11-01T00:00:00.000Z" },
      cacheHint: { lastModified: new Date("2026-11-02T00:00:00.000Z"), maxAge: 30 },
    },
    {
      id: "b",
      data: { title: "B", published: "2026-11-03T00:00:00.000Z" },
      cacheHint: { tags: ["b"], lastModified: new Date("2026-11-04T00:00:00.000Z") },
    },
  ])
  const { getLiveCollection } = live({ posts: { live: true, loader, schema: titled } }, memoryStorage().storage)
  const result = await getLiveCollection("posts")
  expect(result.error).toBeUndefined()
  expect(result.entries?.map((entry) => entry.data)).toEqual([
    { title: "A", published: "2026-11-01T00:00:00.000Z" },
    { title: "B", published: "2026-11-03T00:00:00.000Z" },
  ])
  expect(result.cacheHint).toEqual({
    tags: ["posts", "b"],
    maxAge: 30,
    lastModified: new Date("2026-11-04T00:00:00.000Z"),
  })
})

test("an invalid entry gives error with the schema issue instead of throwing", async () => {
  const { loader } = cms(() => [{ id: "x", data: { title: 42 } }])
  const { getLiveCollection, getLiveEntry } = live(
    { posts: { live: true, loader, schema: titled } },
    memoryStorage().storage,
  )
  const collection = await getLiveCollection("posts")
  expect(collection.entries).toBeUndefined()
  expect(collection.error?.message).toBe('getLiveCollection("posts"): entry "x": title: Expected string')
  expect(collection.error?.cause).toEqual([{ message: "Expected string", path: [{ key: "title" }] }])
  expect((await getLiveEntry("posts", { id: "x" })).error?.message).toBe(
    'getLiveEntry("posts"): entry "x": title: Expected string',
  )
})

test("a loader that throws gives error naming the loader; a missing entry gives neither entry nor error", async () => {
  const { loader } = cms(() => [])
  const { getLiveEntry } = live({ posts: { live: true, loader } }, memoryStorage().storage)
  const failed = await getLiveEntry("posts", { id: "boom" })
  expect(failed).toEqual({ entry: undefined, error: expect.any(Error), cacheHint: {} })
  expect(failed.error?.message).toBe('getLiveEntry("posts"): loader "cms" failed: CMS is down')
  expect(await getLiveEntry("posts", { id: "nope" })).toEqual({ entry: undefined, error: undefined, cacheHint: {} })
})

test("a loader result that is not { entries } and an entry without an id are errors", async () => {
  const bad: LiveLoader = { loadCollection: () => ({}) as never, loadEntry: () => ({ data: {} }) as never }
  const { getLiveCollection, getLiveEntry } = live({ posts: { live: true, loader: bad } }, memoryStorage().storage)
  expect((await getLiveCollection("posts")).error?.message).toBe(
    'getLiveCollection("posts"): loadCollection must return { entries: [...] }',
  )
  expect((await getLiveEntry("posts", {})).error?.message).toBe(
    'getLiveEntry("posts"): an entry must be { id: string, data: object }',
  )
})

test("a Markdown body is parsed where Bun.markdown is, and is the entry's error elsewhere; an AST passes through", async () => {
  const { loader } = cms(() => [
    { id: "a", data: { title: "A" }, body: "# A" },
    { id: "b", data: { title: "B" }, body: ["root", {}, ["p", {}, "B"]] },
  ])
  const off = live({ posts: { live: true, loader } }, memoryStorage().storage)
  expect((await off.getLiveEntry("posts", { id: "a" })).error?.message).toBe(
    'getLiveEntry("posts"): entry "a" has a Markdown body, which only the bun preset parses at run time; return a Markdown AST',
  )
  expect((await off.getLiveEntry("posts", { id: "b" })).entry?.body).toEqual(["root", {}, ["p", {}, "B"]])
  const on = createLiveContent({
    collections: { posts: { live: true, loader } },
    names: ["posts"],
    storage: () => memoryStorage().storage,
    parseMarkdown: async (source) => ["root", {}, ["h1", {}, source.slice(2)]],
  })
  expect((await on.getLiveEntry("posts", { id: "a" })).entry?.body).toEqual(["root", {}, ["h1", {}, "A"]])
})

test("a result with cacheHint.maxAge is kept under content:live:<collection>:<hash> for maxAge seconds and reused; one without it is not kept", async () => {
  let title = "First"
  const { calls, loader } = cms(() => [{ id: "a", data: { title } }])
  const { storage, items, ttls } = memoryStorage()
  const { getLiveCollection } = live({ posts: { live: true, loader } }, storage)
  expect((await getLiveCollection("posts", { tag: "x" })).entries?.[0]?.data).toEqual({ title: "First" })
  title = "Second"
  const again = await getLiveCollection("posts", { tag: "x" })
  expect(again).toEqual({
    entries: [{ id: "a", data: { title: "First" } }],
    error: undefined,
    cacheHint: { tags: ["posts"], maxAge: 60 },
  })
  expect(calls).toEqual(['collection {"tag":"x"}'])
  const key = await liveKey("posts", "collection", { tag: "x" })
  expect(key).toMatch(/^content:live:posts:[0-9a-f]{32}$/)
  expect([...items.keys()]).toEqual([key])
  expect(ttls.get(key)).toBe(60)

  const { calls: uncachedCalls, loader: uncached } = cms(() => [{ id: "a", data: { title } }], {})
  const plain = live({ posts: { live: true, loader: uncached } }, memoryStorage().storage)
  await plain.getLiveCollection("posts")
  await plain.getLiveCollection("posts")
  expect(uncachedCalls).toEqual(["collection null", "collection null"])
})

test("live loaders and their cache keys share the filter as it was at the call", async () => {
  const { calls, loader } = cms(() => [{ id: "a", data: {}, cacheHint: { maxAge: 60 } }])
  const content = live({ posts: { live: true, loader } }, memoryStorage().storage)
  const filter = { tag: "books" }
  const entry = { id: "a" }
  const first = content.getLiveCollection("posts", filter)
  filter.tag = "music"
  await first
  const second = content.getLiveEntry("posts", entry)
  entry.id = "b"
  expect((await second).entry?.id).toBe("a")
  await content.getLiveCollection("posts", { tag: "books" })
  await content.getLiveEntry("posts", { id: "a" })
  expect(calls).toEqual(['collection {"tag":"books"}', "entry a"])
})

test("the cache key does not depend on the filter's key order, and differs between a collection and an entry call", async () => {
  expect(await liveKey("posts", "collection", { a: 1, b: { c: 2, d: 3 } })).toBe(
    await liveKey("posts", "collection", { b: { d: 3, c: 2 }, a: 1 }),
  )
  expect(await liveKey("posts", "collection", { id: "a" })).not.toBe(await liveKey("posts", "entry", { id: "a" }))
})

test("an entry's cache hint is the result's, and a cached result keeps its Date", async () => {
  const modified = new Date("2026-11-02T00:00:00.000Z")
  const { calls, loader } = cms(() => [
    { id: "a", data: { title: "A" }, cacheHint: { maxAge: 5, lastModified: modified } },
  ])
  const { getLiveEntry } = live({ posts: { live: true, loader } }, memoryStorage().storage)
  expect((await getLiveEntry("posts", { id: "a" })).cacheHint).toEqual({ maxAge: 5, lastModified: modified })
  const hit = await getLiveEntry("posts", { id: "a" })
  expect(calls).toEqual(["entry a"])
  expect(hit.cacheHint.lastModified).toEqual(modified)
  expect(hit.entry?.cacheHint?.lastModified).toEqual(modified)
})

test("refreshContent drops the cached live results of the collections named, or of all", async () => {
  let title = "First"
  const posts = cms(() => [{ id: "a", data: { title } }])
  const news = cms(() => [{ id: "n", data: { title } }])
  const { storage, items } = memoryStorage()
  const content = live(
    { posts: { live: true, loader: posts.loader }, news: { live: true, loader: news.loader } },
    storage,
  )
  await content.getLiveCollection("posts")
  await content.getLiveCollection("news")
  title = "Second"
  await content.refreshContent({ collections: ["posts", "blog"] })
  expect((await content.getLiveCollection("posts")).entries?.[0]?.data).toEqual({ title: "Second" })
  expect((await content.getLiveCollection("news")).entries?.[0]?.data).toEqual({ title: "First" })
  await content.refreshContent()
  expect((await content.getLiveCollection("news")).entries?.[0]?.data).toEqual({ title: "Second" })
  expect(items.size).toBe(1)
})

test("a load in flight when a refresh runs returns its result but never stores it", async () => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  let started!: () => void
  const begun = new Promise<void>((resolve) => (started = resolve))
  let title = "Stale"
  let calls = 0
  const loader: LiveLoader = {
    async loadCollection() {
      calls++
      const seen = title
      if (calls === 1) {
        started()
        await gate
      }
      return { entries: [{ id: "a", data: { title: seen } }], cacheHint: { maxAge: 60 } }
    },
    loadEntry: () => undefined,
  }
  const { storage, items } = memoryStorage()
  const content = live({ posts: { live: true, loader } }, storage)
  const inFlight = content.getLiveCollection("posts")
  await begun
  title = "Fresh"
  await content.refreshContent({ collections: ["posts"] })
  release()
  expect((await inFlight).entries?.[0]?.data).toEqual({ title: "Stale" })
  expect(items.size).toBe(0)
  expect((await content.getLiveCollection("posts")).entries?.[0]?.data).toEqual({ title: "Fresh" })
  expect(calls).toBe(2)
})

test("unknown names throw: a live read of a name that is no live collection, a refresh of a name that is no collection", async () => {
  const { loader } = cms(() => [])
  const content = live({ posts: { live: true, loader } }, memoryStorage().storage)
  await expect(content.getLiveCollection("blog")).rejects.toThrow(
    'getLiveCollection("blog"): "blog" is not a live collection of content.config.ts',
  )
  await expect(content.getLiveEntry("nope", {})).rejects.toThrow(
    'getLiveEntry("nope"): "nope" is not a live collection of content.config.ts',
  )
  await expect(content.refreshContent({ collections: ["nope"] })).rejects.toThrow(
    'refreshContent: "nope" is not a collection of content.config.ts',
  )
  await expect(content.refreshContent({ collections: "posts" as never })).rejects.toThrow(
    "refreshContent: collections must be an array of collection names",
  )
  await expect(content.getLiveCollection("blog")).rejects.toMatchObject({ code: "HAMUR_E5379" })
  await expect(content.refreshContent({ collections: ["nope"] })).rejects.toMatchObject({ code: "HAMUR_E5381" })
  await expect(content.refreshContent({ collections: "posts" as never })).rejects.toMatchObject({ code: "HAMUR_E5380" })
  for (const run of [
    () => content.refreshContent({ collections: "posts" as never }),
    () => content.refreshContent({ collections: ["nope"] }),
  ])
    expect(isRefreshRefusal(await run().catch((error: unknown) => error))).toBe(true)
})

test("the refresh body is empty or { collections?: string[] }", () => {
  expect(parseRefreshBody("")).toEqual({})
  expect(parseRefreshBody("{}")).toEqual({})
  expect(parseRefreshBody('{"collections":["posts"]}')).toEqual({ collections: ["posts"] })
  for (const text of ["nope", "[]", '{"collections":"posts"}', '{"collections":[1]}']) {
    expect(() => parseRefreshBody(text)).toThrow(
      "POST /_hamur/content/refresh: the body must be JSON { collections?: string[] }",
    )
    expect(() => parseRefreshBody(text)).toThrow(expect.objectContaining({ code: "HAMUR_E5383" }))
    expect(
      isRefreshRefusal(
        (() => {
          try {
            parseRefreshBody(text)
          } catch (error) {
            return error
          }
        })(),
      ),
    ).toBe(true)
  }
})

test("merged hints take every tag once, the shortest maxAge and the latest lastModified", () => {
  expect(
    mergeHints([
      { tags: ["a"], maxAge: 60, lastModified: new Date(1) },
      undefined,
      { tags: ["a", "b"], maxAge: 10, lastModified: new Date(5) },
      {},
    ]),
  ).toEqual({ tags: ["a", "b"], maxAge: 10, lastModified: new Date(5) })
  expect(mergeHints([])).toEqual({})
})

test("a cache write that lands after a refresh's clear is removed again", async () => {
  let title = "Stale"
  const { loader } = cms(() => [{ id: "a", data: { title } }])
  const { storage, items } = memoryStorage()
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  let writing!: () => void
  const written = new Promise<void>((resolve) => (writing = resolve))
  let slow = true
  const slowStorage: LiveStorage = {
    ...storage,
    async setItem(key, value, options) {
      if (slow) {
        slow = false
        writing()
        await gate
      }
      await storage.setItem(key, value, options)
    },
  }
  const content = live({ posts: { live: true, loader } }, slowStorage)
  const first = content.getLiveCollection("posts")
  await written
  title = "Fresh"
  await content.refreshContent({ collections: ["posts"] })
  release()
  expect((await first).entries?.[0]?.data).toEqual({ title: "Stale" })
  expect(items.size).toBe(0)
  expect((await content.getLiveCollection("posts")).entries?.[0]?.data).toEqual({ title: "Fresh" })
})

test("a cache that cannot be read or written is a miss: the loaded result is returned and one warning is logged", async () => {
  let title = "One"
  const { calls, loader } = cms(() => [{ id: "a", data: { title } }])
  const down: LiveStorage = {
    getItem: () => Promise.reject(new Error("KV is down")),
    setItem: () => Promise.reject(new Error("KV is down")),
    removeItem: () => Promise.resolve(),
    clear: () => Promise.resolve(),
  }
  const warnings: string[] = []
  const content = createLiveContent({
    collections: { posts: { live: true, loader } },
    names: ["posts"],
    storage: () => down,
    warn: (message) => void warnings.push(message),
  })
  expect((await content.getLiveCollection("posts")).entries?.[0]?.data).toEqual({ title: "One" })
  title = "Two"
  expect((await content.getLiveCollection("posts")).entries?.[0]?.data).toEqual({ title: "Two" })
  expect(calls).toHaveLength(2)
  expect(warnings).toEqual(["content: live results are not cached: reading the cache storage failed: KV is down"])

  const unwritable = memoryStorage().storage
  const content2 = createLiveContent({
    collections: {
      posts: {
        live: true,
        loader: {
          loadCollection: () => ({
            entries: [{ id: "a", data: { n: 1 }, body: ["root", { big: 1n as never }] }],
            cacheHint: { maxAge: 60 },
          }),
          loadEntry: () => undefined,
        },
      },
    },
    names: ["posts"],
    storage: () => unwritable,
    warn: (message) => void warnings.push(message),
  })
  const result = await content2.getLiveCollection("posts")
  expect(result.error).toBeUndefined()
  expect(result.entries?.[0]?.data).toEqual({ n: 1 })
  expect(warnings[1]).toStartWith("content: live results are not cached: writing the cache storage failed: ")
})

test("a filter that is not plain JSON gives error naming what and where; an undefined key equals an absent one", async () => {
  const { calls, loader } = cms(() => [])
  const content = live({ posts: { live: true, loader } }, memoryStorage().storage)
  const cycle: Record<string, unknown> = {}
  cycle.self = cycle
  const cases: Array<[unknown, string]> = [
    [new Map(), "got Map at filter"],
    [{ tags: new Set(["a"]) }, "got Set at filter.tags"],
    [{ since: new Date(0) }, "got Date at filter.since"],
    [{ n: 1n }, "got bigint at filter.n"],
    [{ n: Number.NaN }, "got NaN at filter.n"],
    [{ n: Infinity }, "got Infinity at filter.n"],
    [{ f: () => 1 }, "got function at filter.f"],
    [{ list: new Array(1) }, "got undefined at filter.list[0]"],
    [{ list: [1, undefined] }, "got undefined at filter.list[1]"],
    [cycle, "filter.self refers to itself"],
  ]
  for (const [filter, detail] of cases) {
    const result = await content.getLiveCollection("posts", filter)
    expect(result.entries).toBeUndefined()
    expect(result.error?.message).toContain(
      `getLiveCollection("posts"): HAMUR_E5378 the filter must be plain JSON (${detail})`,
    )
  }
  expect((await content.getLiveEntry("posts", new Map())).error?.message).toStartWith(
    'getLiveEntry("posts"): HAMUR_E5378 the filter must be plain JSON (got Map at filter)',
  )
  expect(calls).toEqual([])
  expect(await liveKey("posts", "collection", { tag: "a", page: undefined })).toBe(
    await liveKey("posts", "collection", { tag: "a" }),
  )
  expect(await liveKey("posts", "collection", null)).not.toBe(await liveKey("posts", "collection", undefined))
  expect(await liveKey("posts", "collection", [null])).not.toBe(await liveKey("posts", "collection", [0]))
})
