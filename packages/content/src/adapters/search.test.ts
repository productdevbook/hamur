import { expect, test } from "bun:test"
import { noProseFiles, searchLoads } from "./test/support.ts"

noProseFiles()

const message = 'useSearchCollection("blog"): add "blog" to content.search.collections'

test("html: the index loads on the first search and status is a getter with a listener", async () => {
  const { useSearchCollection } = await import("./html.ts")
  const search = useSearchCollection("docs")
  const seen: string[] = []
  const stop = search.onStatus((status) => seen.push(status))
  expect(search.status).toBe("idle")
  const [a, b] = await Promise.all([search.search("compo"), search.search("inst", { limit: 1 })])
  expect(a.map((hit) => hit.id)).toEqual(["/a#components"])
  expect(b.map((hit) => hit.id)).toEqual(["/a#install"])
  expect(search.status).toBe("ready")
  expect(seen).toEqual(["loading", "ready"])
  expect(searchLoads.count).toBe(1)
  stop()
  await search.init()
  expect(useSearchCollection("docs").status).toBe("ready")
  expect(searchLoads.count).toBe(1)
})

test("an unlisted collection whose rows are read at run time names cms.search.collections", async () => {
  const { default: searches } = await import("../runtime/search-loaders.ts")
  const { useSearchCollection } = await import("./html.ts")
  searches.posts = false
  try {
    expect(() => useSearchCollection("posts")).toThrow(
      'useSearchCollection("posts"): add "posts" to cms.search.collections',
    )
  } finally {
    delete searches.posts
  }
})

test("a collection that content.search does not list throws in every adapter", async () => {
  for (const adapter of ["./html.ts", "./react.ts", "./preact.ts", "./vue.ts", "./solid.ts", "./svelte-search.ts"]) {
    const { useSearchCollection } = (await import(adapter)) as { useSearchCollection(name: string): unknown }
    expect(() => useSearchCollection("blog")).toThrow(message)
    expect(() => useSearchCollection("blog")).toThrow(expect.objectContaining({ code: "HAMUR_E5376" }))
  }
})
