import { describe, expect, test } from "bun:test"
import { differencesOf, mediaNamed, withMediaNames, type EntryContent } from "./differences.ts"
import { MEDIA_ROUTE } from "./media-url.ts"

const schema = {
  type: "object",
  properties: {
    title: { type: "string", title: "Title" },
    seo: { type: "object", title: "SEO", properties: { description: { type: "string", title: "Description" } } },
    tags: { type: "array", items: { type: "string" } },
    live: { type: "boolean" },
    links: {
      type: "array",
      title: "Links",
      items: { type: "object", properties: { label: { type: "string", title: "Label" } } },
    },
  },
}
const callout = { type: "object", properties: { tone: { type: "string", title: "Tone" } } }
const forms = { data: schema, block: (tag: string) => (tag === "callout" ? callout : undefined) }

const entry = (data: Record<string, unknown>, ...blocks: unknown[]): EntryContent => ({
  path: "/a",
  data,
  body: ["root", {}, ...blocks],
})
const between = (before: EntryContent, after: EntryContent) => differencesOf(before, after, forms)

describe("the difference between two versions of an entry", () => {
  test("names each field by its label, in the order of the form", () => {
    const before = entry({ live: false, tags: ["a"], seo: { description: "Old" }, title: "One", gone: 1 })
    const after = entry({ title: "Two", seo: { description: "New" }, tags: ["a", "b"], live: true })
    expect(between(before, { ...after, path: "/b" })).toEqual([
      { label: "Path", change: "changed", before: "/a", after: "/b" },
      { label: "Title", change: "changed", before: "One", after: "Two" },
      { label: "SEO › Description", change: "changed", before: "Old", after: "New" },
      { label: "tags", change: "changed", before: "a", after: "a, b" },
      { label: "live", change: "changed", before: "No", after: "Yes" },
      { label: "gone", change: "removed", before: "1" },
    ])
  })

  test("is nothing for the same content, whatever the order of its keys and the empty fields", () => {
    const before = entry({ title: "One", seo: { description: "x" }, tags: [] }, ["p", {}, "Text"])
    expect(between(before, entry({ seo: { description: "x" }, title: "One", live: null }, ["p", {}, "Text"]))).toEqual(
      [],
    )
  })

  test("says which blocks came and went, and leaves out those that only moved down", () => {
    const before = entry({}, ["h2", {}, "Head"], ["p", {}, "Stays"], ["p", {}, "Goes"])
    const after = entry({}, ["p", {}, "First"], ["h2", {}, "Head"], ["p", {}, "Stays"])
    expect(between(before, after)).toEqual([
      { label: "Body › 1. Paragraph", change: "added", after: "First" },
      { label: "Body › 3. Paragraph", change: "removed", before: "Goes" },
    ])
  })

  test("goes into a component: its props by their labels, its blocks by their places", () => {
    const before = entry({}, ["callout", { tone: "calm" }, ["p", {}, "One"]])
    const after = entry({}, ["callout", { tone: "loud" }, ["p", {}, "Two"]])
    const found = between(before, after)
    expect(found.map(({ label, before, after }) => [label.split(" › ").slice(2).join(" › "), before, after])).toEqual([
      ["Tone", "calm", "loud"],
      ["1. Paragraph", "One", "Two"],
    ])
  })

  test("shows a component and a field the app no longer has by their own names", () => {
    const [found] = between(entry({}, ["old-box", { size: 2 }, ["p", {}, "Kept"]]), entry({}))
    expect(found).toMatchObject({ change: "removed", before: "size: 2\nKept" })
  })

  test("goes into the items of a list", () => {
    const before = entry({ links: [{ label: "Home" }, { label: "Blog" }] })
    const after = entry({ links: [{ label: "Home" }, { label: "News" }, { label: "Shop" }] })
    expect(between(before, after)).toEqual([
      { label: "Links › 2. Item › Label", change: "changed", before: "Blog", after: "News" },
      { label: "Links › 3. Item", change: "added", after: "Label: Shop" },
    ])
  })
})

test("a media file is written by its name", () => {
  const id = "0b7c6a3e-6f0a-4b0e-9a51-0f5f0c1d2e3f"
  const found = [{ label: "Cover", change: "added" as const, after: `${MEDIA_ROUTE}${id}.3.png` }]
  expect(mediaNamed(found)).toEqual([id])
  expect(withMediaNames(found, () => "cat.png")).toEqual([{ label: "Cover", change: "added", after: "cat.png" }])
})
