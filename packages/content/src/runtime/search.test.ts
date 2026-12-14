import { expect, test } from "bun:test"
import { buildSearchIndex, fold, searchIndex, tokenize } from "./search.ts"
import { createSearchCollection } from "./search-store.ts"
import type { SearchSection } from "./sections.ts"

const section = (id: string, title: string, content: string, titles: string[] = []): SearchSection => ({
  id,
  title,
  titles,
  content,
  level: 2,
})

const SECTIONS = [
  section("/a#install", "Install", "Run the installer once. The installer writes a file."),
  section("/a#compose", "Compose", "Compose pieces together."),
  section("/a#components", "Components", "Components are pieces."),
  section(
    "/b#other",
    "Other",
    "A component is mentioned in the text of this longer section with many other words around it.",
  ),
  section("/b#cafe", "Café", "Crème brûlée served in a café, Ünïcode naïve."),
]

const INDEX = buildSearchIndex(SECTIONS)
const ids = (query: string, limit = 20): string[] => searchIndex(INDEX, query, limit).map((hit) => hit.id)

test("terms fold to lower case without diacritics through NFD", () => {
  expect(fold("Crème Brûlée ÜNÏCODE İstanbul")).toBe("creme brulee unicode istanbul")
  expect(tokenize("Hello, wörld! useAsyncData-2")).toEqual(["hello", "world", "useasyncdata", "2"])
})

test("a query without accents finds accented text and the other way round", () => {
  expect(ids("cafe")[0]).toBe("/b#cafe")
  expect(ids("brulee")).toEqual(["/b#cafe"])
  expect(ids("CRÈME")).toEqual(["/b#cafe"])
  expect(ids("naive unicode")).toEqual(["/b#cafe"])
})

test("the last term matches by prefix and an earlier one only whole", () => {
  expect(ids("inst")).toEqual(["/a#install"])
  expect(ids("inst run")).toEqual(["/a#install"])
  expect(ids("inst pieces")).toEqual(["/a#compose", "/a#components"])
  expect(ids("zzz")).toEqual([])
  expect(ids("   ")).toEqual([])
})

test("BM25 ranks a title hit over a body hit, and a short section over a long one", () => {
  const found = searchIndex(INDEX, "component", 20)
  expect(found.map((hit) => hit.id)).toEqual(["/a#components", "/b#other"])
  expect(found[0]!.score).toBeGreaterThan(found[1]!.score)
  expect(ids("compo")).toEqual(["/a#compose", "/a#components", "/b#other"])
})

test("a rarer term counts for more than a common one", () => {
  const sections = [
    section("/1", "One", "alpha beta"),
    section("/2", "Two", "alpha gamma"),
    section("/3", "Three", "alpha alpha delta"),
  ]
  const index = buildSearchIndex(sections)
  expect(searchIndex(index, "gamma alpha", 3)[0]!.id).toBe("/2")
})

test("limit cuts the list, equal scores keep section order", () => {
  const sections = [section("/1", "Same", "word"), section("/2", "Same", "word"), section("/3", "Same", "word")]
  const index = buildSearchIndex(sections)
  expect(searchIndex(index, "word", 2).map((hit) => hit.id)).toEqual(["/1", "/2"])
  expect(searchIndex(index, "word", 0)).toEqual([])
})

test("a hit is a copy: changing it leaves the index and the next answer alone", () => {
  const sections = [section("/1", "Title", "word", ["Parent"])]
  const index = buildSearchIndex(sections)
  const [hit] = searchIndex(index, "word", 5)
  hit!.titles.push("x")
  hit!.title = "changed"
  expect(searchIndex(index, "word", 5)[0]).toMatchObject({ title: "Title", titles: ["Parent"] })
  expect(index.sections[0]!.titles).toEqual(["Parent"])
  expect(Object.keys(hit!).sort()).toEqual(["id", "level", "score", "title", "titles"])
})

test("an empty collection answers nothing", () => {
  expect(searchIndex(buildSearchIndex([]), "a", 5)).toEqual([])
})

test("the index is JSON that survives a round trip", () => {
  expect(searchIndex(JSON.parse(JSON.stringify(INDEX)), "compo", 20)).toEqual(searchIndex(INDEX, "compo", 20))
})

test("the index loads on the first search, once for concurrent calls, and status follows", async () => {
  let loads = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const collection = createSearchCollection(async () => {
    loads++
    await gate
    return { default: INDEX }
  })
  const seen: string[] = []
  collection.subscribe(() => seen.push(collection.status))
  expect(collection.status).toBe("idle")
  const first = collection.search("component")
  const second = collection.search("inst", { limit: 1 })
  const init = collection.init()
  expect(collection.status).toBe("loading")
  release()
  expect((await first)[0]!.id).toBe("/a#components")
  expect((await second).map((hit) => hit.id)).toEqual(["/a#install"])
  await init
  expect(loads).toBe(1)
  expect(collection.status).toBe("ready")
  expect(seen).toEqual(["loading", "ready"])
  await collection.init()
  expect(loads).toBe(1)
})

test("a failed load is status error and the next call tries again", async () => {
  let loads = 0
  const collection = createSearchCollection(async () => {
    if (++loads === 1) throw new Error("offline")
    return { default: INDEX }
  })
  await expect(collection.search("a")).rejects.toThrow("offline")
  expect(collection.status).toBe("error")
  expect((await collection.search("inst")).length).toBe(1)
  expect(collection.status).toBe("ready")
  expect(loads).toBe(2)
})

test("search refuses a bad limit and a non-string query", async () => {
  const collection = createSearchCollection(async () => ({ default: INDEX }))
  await expect(collection.search("a", { limit: -1 })).rejects.toThrow("search: limit must be a non-negative integer")
  await expect(collection.search(1 as never)).rejects.toThrow("search: the query is a string (got 1)")
  await expect(collection.search("a", { limit: -1 })).rejects.toMatchObject({ code: "HAMUR_E5385" })
  await expect(collection.search(1 as never)).rejects.toMatchObject({ code: "HAMUR_E5384" })
})

test("reset loads a loaded index again, a slow earlier load cannot replace it, and an idle one stays idle", async () => {
  const idle = createSearchCollection(async () => ({ default: INDEX }))
  idle.reset()
  expect(idle.status).toBe("idle")

  const gates: Array<() => void> = []
  const indexes = [
    buildSearchIndex([section("/old", "Old", "word")]),
    buildSearchIndex([section("/new", "New", "word")]),
  ]
  let loads = 0
  const collection = createSearchCollection(async () => {
    const index = indexes[loads++]!
    await new Promise<void>((resolve) => gates.push(resolve))
    return { default: index }
  })
  const first = collection.search("word")
  collection.reset()
  expect(loads).toBe(2)
  gates[1]!()
  const second = await collection.search("word")
  gates[0]!()
  expect((await first)[0]!.id).toBe("/old")
  expect(second[0]!.id).toBe("/new")
  expect((await collection.search("word"))[0]!.id).toBe("/new")
  expect(collection.status).toBe("ready")
})
