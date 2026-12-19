import { expect, test } from "bun:test"
import type { ContentEntry } from "../types.ts"
import { rowPage } from "./page-fields.ts"

const entry = (fields: Record<string, unknown>) =>
  ({ collection: "docs", id: "a", path: "/a", ...fields }) as unknown as ContentEntry

test("a list that reads no field of the document never reads the body", () => {
  const body: unknown[] = ["root", {}]
  let reads = 0
  Object.defineProperty(body, 2, {
    enumerable: true,
    get: () => {
      reads++
      return ["p", {}, "Words."]
    },
  })
  const page = rowPage(entry({ title: "A", description: "B", body })) as unknown as Record<string, unknown>
  expect([page.title, page.description, page.seo, page.navigation, page.draft]).toEqual([
    "A",
    "B",
    { title: "A", description: "B" },
    true,
    false,
  ])
  expect(reads).toBe(0)
  expect(page.excerpt).toEqual(["root", {}, ["p", {}, "Words."]])
  const once = reads
  expect([page.toc, page.readingTime]).toEqual([[], 1])
  expect(reads).toBe(once)
})

test("a body that is no document reads as the nodes it holds", () => {
  expect(rowPage(entry({ body: { nope: true } })) as unknown).toMatchObject({ body: ["root", {}], headings: [] })
  expect(rowPage(entry({ body: ["root", {}, null, ["h2", {}, "Part", 4], ["h2"]] })) as unknown).toMatchObject({
    headings: [{ depth: 2, id: "part", text: "Part" }],
  })
})
