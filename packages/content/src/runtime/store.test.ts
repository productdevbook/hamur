import { expect, test } from "bun:test"
import { appGrant } from "./grant.ts"
import { createStore } from "./store.ts"

test("a collection's chunk is imported on its first read only, and the metadata leaves out the loader", async () => {
  let imports = 0
  const store = createStore({
    blog: {
      type: "page",
      expose: false,
      order: ["date", "DESC"],
      load: async () => (imports++, { default: [{ collection: "blog", id: "a", stem: "a", extension: "md" }] }),
    },
  })
  expect(store.collections).toEqual({ blog: { type: "page", expose: false, order: ["date", "DESC"] } })
  expect(imports).toBe(0)
  const [first, second] = await Promise.all([store.entries(appGrant("blog")), store.entries(appGrant("blog"))])
  expect(first).toEqual([{ collection: "blog", id: "a", stem: "a", extension: "md" }])
  expect(second).toBe(first)
  expect(imports).toBe(1)
})

test("a failed import is tried again on the next read; an unknown name rejects", async () => {
  let calls = 0
  const store = createStore({
    blog: {
      type: "data",
      expose: true,
      load: async () => (++calls === 1 ? Promise.reject(new Error("boom")) : { default: [] }),
    },
  })
  await expect(store.entries(appGrant("blog"))).rejects.toThrow("boom")
  expect(await store.entries(appGrant("blog"))).toEqual([])
  await expect(store.entries(appGrant("nope"))).rejects.toThrow(
    'content: "nope" is not a collection of content.config.ts',
  )
})

test("with cache: false every read calls load", async () => {
  let calls = 0
  const store = createStore(
    {
      blog: {
        type: "data",
        expose: true,
        load: async () => ({ default: [{ collection: "blog", id: String(++calls), stem: "a", extension: "md" }] }),
      },
    },
    { cache: false },
  )
  expect((await store.entries(appGrant("blog")))[0]!.id).toBe("1")
  expect((await store.entries(appGrant("blog")))[0]!.id).toBe("2")
})

test("a collection's chunks are imported together on its first read, once for concurrent reads, and no other collection's", async () => {
  const imported: string[] = []
  const chunk = (name: string, ids: string[]) => ({
    first: ids[0]!,
    last: ids.at(-1)!,
    load: async () => (
      imported.push(`${name}:${ids[0]}`),
      { default: ids.map((id) => ({ collection: name, id, stem: id, extension: "md" })) }
    ),
  })
  const store = createStore({
    blog: { type: "page", expose: true, chunks: [chunk("blog", ["a", "b"]), chunk("blog", ["c"])] },
    docs: { type: "page", expose: true, chunks: [chunk("docs", ["x"])] },
  })
  expect(store.collections).toEqual({ blog: { type: "page", expose: true }, docs: { type: "page", expose: true } })
  const [first, second] = await Promise.all([store.entries(appGrant("blog")), store.entries(appGrant("blog"))])
  expect(first.map((entry) => entry.id)).toEqual(["a", "b", "c"])
  expect(second).toBe(first)
  expect(imported.sort()).toEqual(["blog:a", "blog:c"])
})

test("a collection with no chunk has no entries, and a failed chunk import is tried again", async () => {
  let calls = 0
  const store = createStore({
    none: { type: "data", expose: true, chunks: [] },
    flaky: {
      type: "data",
      expose: true,
      chunks: [
        {
          first: "a",
          last: "a",
          load: async () => (++calls === 1 ? Promise.reject(new Error("boom")) : { default: [] }),
        },
      ],
    },
  })
  expect(await store.entries(appGrant("none"))).toEqual([])
  await expect(store.entries(appGrant("flaky"))).rejects.toThrow("boom")
  expect(await store.entries(appGrant("flaky"))).toEqual([])
})
