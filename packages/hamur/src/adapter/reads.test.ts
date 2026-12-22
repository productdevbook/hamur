import { describe, expect, test } from "bun:test"
import { param, read, searchParam, type Reads } from "../app/read.ts"
import type { ReadRecord } from "../shared/page-reads.ts"
import { dataOfLevel } from "./reads.ts"
import type { KeptUnit, RenderEntry, RenderTree } from "./types.ts"

const handler = (id: string) => Object.assign(async (_input?: unknown) => "", { id })
const getPost = handler("post-id")
const getTeam = handler("team-id")

const entry = (id: string, reads?: Record<string, ReadRecord>, more: Partial<RenderEntry> = {}): RenderEntry => ({
  id,
  component: id,
  ...(reads ? { reads } : {}),
  ...more,
})
const route = { path: "/posts/7", matched: [{ name: "posts-id", path: "/posts/:id", meta: {} }] }
const pageReads = { post: read(getPost, { id: param("id") }) }
const layoutReads = { post: read(getTeam) }
const pageEntry = entry("posts-id", { post: { h: "post-id", i: { id: { "~p": "id" } } } })
const layoutEntry = entry("layout:team", { post: { h: "team-id" } })
const data = { "layout:team": { post: "team" }, "posts-id": { post: "seven" } }

const at = (id: string | undefined, reads: Reads, components: RenderEntry[], values: Record<string, unknown> = data) =>
  dataOfLevel("useData", reads, { tree: { components } as RenderTree, id, reads: values, route }) as unknown

describe("dataOfLevel", () => {
  test("a page and its layout with one read name each get their own data", () => {
    const components = [layoutEntry, pageEntry]
    expect(at("posts-id", pageReads, components)).toEqual({ post: "seven" })
    expect(at("layout:team", layoutReads, components)).toEqual({ post: "team" })
    expect(at("posts-id", layoutReads, components)).toEqual({ post: "team" })
  })

  test("the search goes outwards only: a layout does not find the reads of its page", () => {
    expect(() => at("layout:team", pageReads, [layoutEntry, pageEntry])).toThrow(
      "HAMUR_E3082 useData(reads): no level of /posts/:id has these reads (post)",
    )
  })

  test("another handler, input, name or lazy is another declaration", () => {
    const others: Reads[] = [
      { post: read(getTeam, { id: param("id") }) },
      { post: read(getPost, { id: searchParam("id") }) },
      { post: read(getPost, { id: param("id"), size: 1 }) },
      { posts: read(getPost, { id: param("id") }) },
      { post: read(getPost, { id: param("id") }), more: read(getTeam) },
      { post: read(getPost, { id: param("id") }, { lazy: true }) },
    ]
    for (const reads of others)
      expect(() => at("posts-id", reads, [pageEntry])).toThrow(expect.objectContaining({ code: "HAMUR_E3082" }))
    expect(at("posts-id", { post: read(getPost, { id: param("id"), size: undefined }) }, [pageEntry])).toEqual({
      post: "seven",
    })
  })

  test("a page of a slot finds its own reads and those of the page above it, and the page not those of the slot", () => {
    const slot = entry("posts-id@side", { post: { h: "team-id" } })
    const owner = { ...pageEntry, outlets: { side: { components: [slot] } } }
    const values = { ...data, "posts-id@side": { post: "side" } }
    expect(at("posts-id@side", layoutReads, [owner], values)).toEqual({ post: "side" })
    expect(at("posts-id@side", pageReads, [owner], values)).toEqual({ post: "seven" })
    expect(() => at("posts-id", layoutReads, [owner], values)).toThrow(expect.objectContaining({ code: "HAMUR_E3082" }))
  })

  test("a kept page finds its own reads and those of the layout above it", () => {
    const kept = [{ key: "posts-id:7", tree: { components: [pageEntry] }, payload: {}, route }] as unknown as KeptUnit[]
    const shown = entry("about")
    for (const tree of [
      { components: [{ ...layoutEntry, kept }, shown] },
      { components: [layoutEntry, { ...entry("section"), kept }, shown] },
    ] as RenderTree[]) {
      const get = (reads: Reads): unknown => dataOfLevel("useData", reads, { tree, id: "posts-id", reads: data, route })
      expect(get(pageReads)).toEqual({ post: "seven" })
      expect(get(layoutReads)).toEqual({ post: "team" })
    }
    const top = { components: [shown], kept } as RenderTree
    expect(dataOfLevel("useData", pageReads, { tree: top, id: "posts-id", reads: data, route }) as unknown).toEqual({
      post: "seven",
    })
  })

  describe("a call site that gave data before", () => {
    const Shared = () => {}
    const page = (id: string, more: Partial<RenderEntry> = {}) => ({ ...pageEntry, id, component: id, ...more })
    const opened = (components: RenderEntry[], reads: Reads, id = "posts-id") => {
      const last = {}
      const get = (now: RenderEntry[], values?: Record<string, unknown>, nowId = id): unknown =>
        dataOfLevel("useData", reads, { tree: { components: now }, id: nowId, reads: values, route }, last)
      get(components, data)
      return get
    }
    const code = (code: string) => expect.objectContaining({ code })

    test("keeps its data while its page is being removed, also when the level that holds the data stays without it", () => {
      const own = opened([layoutEntry, pageEntry], pageReads)
      expect(own([layoutEntry, entry("about")])).toEqual({ post: "seven" })
      expect(own([entry("about")])).toEqual({ post: "seven" })
      const above = opened([layoutEntry, pageEntry], layoutReads)
      expect(above([layoutEntry, entry("about")])).toEqual({ post: "team" })
      expect(above([layoutEntry, entry("about")], undefined, "about")).toEqual({ post: "team" })
    })

    test("throws for a page on screen without data, and gives the new data", () => {
      const get = opened([layoutEntry, pageEntry], pageReads)
      expect(() => get([layoutEntry, pageEntry])).toThrow(code("HAMUR_E3082"))
      expect(get([layoutEntry, pageEntry], { "posts-id": { post: "eight" } })).toEqual({ post: "eight" })
    })

    test("gives nothing of the last page once its instance renders another page with the same component", () => {
      const first = page("posts-id", { component: Shared })
      const get = opened([layoutEntry, first], pageReads)
      const other = entry("twin", undefined, { component: Shared })
      expect(() => get([layoutEntry, other], {}, "twin")).toThrow(code("HAMUR_E3082"))
      expect(() => get([layoutEntry, page("twin", { component: Shared })], {}, "twin")).toThrow(code("HAMUR_E3082"))
    })

    test("goes by what the library keeps, where its components have an identity of their own", () => {
      const restored = page("posts-id", { key: "k", component: { hash: "a" } })
      const exported = page("twin", { key: "k", component: { hash: "a" } })
      const hash = ({ component }: RenderEntry) => (component as { hash: string }).hash
      const get = (last: object, now: RenderEntry, reads?: Record<string, unknown>): unknown => {
        const source = { tree: { components: [now] }, id: now.id, reads, route }
        const keeps = (was: RenderEntry, next: RenderEntry) => was.key === next.key && hash(was) === hash(next)
        return dataOfLevel("useData", pageReads, { ...source, keeps }, last)
      }
      const last = {}
      expect(get(last, restored, data)).toEqual({ post: "seven" })
      expect(get(last, { ...exported, component: { hash: "b" } })).toEqual({ post: "seven" })
      expect(() => get(last, exported)).toThrow(code("HAMUR_E3082"))
    })

    test("keeps its data when its page, or a level above it, is made anew under another key", () => {
      const get = opened([layoutEntry, page("posts-id", { key: "7" })], pageReads)
      expect(get([layoutEntry, page("posts-id", { key: "8" })])).toEqual({ post: "seven" })
      expect(get([{ ...layoutEntry, key: "b" }, page("posts-id", { key: "7" })])).toEqual({ post: "seven" })
    })

    test("keeps its data in a boundary of the render while the page it covers is replaced", () => {
      const get = opened([layoutEntry, pageEntry], layoutReads, "posts-id:error")
      expect(get([layoutEntry, { ...pageEntry }])).toEqual({ post: "team" })
      expect(() => get([layoutEntry, pageEntry])).toThrow(code("HAMUR_E3083"))
    })

    test("keeps the data of its unit when its page is kept", () => {
      const get = opened([layoutEntry, pageEntry], pageReads)
      const kept = [
        { key: "posts-id:7", tree: { components: [pageEntry] }, payload: {}, route },
      ] as unknown as KeptUnit[]
      expect(get([{ ...layoutEntry, kept }, entry("about")], data)).toEqual({ post: "seven" })
    })
  })

  test("a component that stands in the place of the page gets a layout's data and never the page's", () => {
    const message =
      "HAMUR_E3083 useData(reads) ran in the pending, error or not-found component of /posts/:id, where the page's data may be missing; use useMatches()"
    for (const kind of ["error", "pending", "not-found"]) {
      const covering = entry(`posts-id:${kind}`)
      expect(at(covering.id, layoutReads, [layoutEntry, covering])).toEqual({ post: "team" })
      expect(() => at(covering.id, pageReads, [layoutEntry, covering])).toThrow(message)
      // caught while the page rendered: the tree still holds the page
      expect(() => at(covering.id, pageReads, [layoutEntry, pageEntry])).toThrow(message)
    }
  })

  test("a level that shows no values is none, and the data of a function of app/ is the read's like any other", () => {
    const source = { tree: { components: [pageEntry] } as RenderTree, id: "posts-id", route }
    for (const reads of [undefined, {}, { "posts-id": {} }])
      expect(() => dataOfLevel("useData", pageReads, { ...source, reads })).toThrow(
        "HAMUR_E3082 useData(reads): no level of /posts/:id has these reads (post)",
      )
    const local = { stock: read((input: { id: string }) => input.id, { id: param("id") }) }
    const shop = entry("shop", { stock: { code: true, i: { id: { "~p": "id" } } } })
    expect(at("shop", local, [shop], { shop: { stock: 4 } })).toEqual({ stock: 4 })
  })

  test("a lazy read gives its promise beside the other data", () => {
    const late = { post: pageReads.post, notes: read(getTeam, undefined, { lazy: true }) }
    const records = { ...pageEntry.reads, notes: { h: "team-id", lazy: true } } as Record<string, ReadRecord>
    const notes = Promise.resolve("notes")
    const values = { "posts-id": { post: "seven", notes } }
    expect(at("posts-id", late, [entry("posts-id", records)], values)).toEqual({ post: "seven", notes } as never)
  })

  test("outside a level it names the page", () => {
    expect(() => at(undefined, pageReads, [pageEntry])).toThrow(expect.objectContaining({ code: "HAMUR_E3082" }))
  })
})
