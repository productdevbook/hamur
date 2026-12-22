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

  test("a call whose level left the tree keeps the data it gave last", () => {
    const last: { data?: unknown } = {}
    const get = (components: RenderEntry[], reads: Record<string, unknown> | undefined): unknown =>
      dataOfLevel("useData", pageReads, { tree: { components }, id: "posts-id", reads, route }, last)
    expect(() => get([entry("about")], undefined)).toThrow(expect.objectContaining({ code: "HAMUR_E3082" }))
    expect(get([pageEntry], data)).toEqual({ post: "seven" })
    expect(get([entry("about")], undefined)).toEqual({ post: "seven" })
    expect(() => get([pageEntry], undefined)).toThrow(expect.objectContaining({ code: "HAMUR_E3081" }))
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

  test("a level without values says why", () => {
    const source = { tree: { components: [pageEntry] } as RenderTree, id: "posts-id", route }
    for (const reads of [undefined, {}, { "posts-id": {} }])
      expect(() => dataOfLevel("useData", pageReads, { ...source, reads })).toThrow(
        "HAMUR_E3081 useData(reads) gives no data yet for a page the browser renders by itself;",
      )
    const local = { stock: read((input: { id: string }) => input.id, { id: param("id") }) }
    expect(() => at("shop", local, [entry("shop", { stock: { code: true, i: { id: { "~p": "id" } } } })], {})).toThrow(
      "gives no data yet for stock, a function of app/;",
    )
  })

  test("outside a level it names the page", () => {
    expect(() => at(undefined, pageReads, [pageEntry])).toThrow(expect.objectContaining({ code: "HAMUR_E3082" }))
  })
})
