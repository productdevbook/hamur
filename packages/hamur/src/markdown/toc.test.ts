import { expect, test } from "bun:test"
import type { MdHeading } from "./ast.ts"
import { toc } from "./toc.ts"

const headings: MdHeading[] = [
  { depth: 1, id: "title", text: "Title" },
  { depth: 2, id: "a", text: "A" },
  { depth: 4, id: "deep", text: "Deep" },
  { depth: 3, id: "b", text: "B" },
  { depth: 2, id: "c", text: "C" },
  { depth: 3, id: "d", text: "D" },
  { depth: 5, id: "e", text: "E" },
]

test("toc nests a skipped level under the nearest shallower heading", () => {
  expect(toc(headings, { depth: [2, 4] })).toEqual([
    {
      id: "a",
      text: "A",
      depth: 2,
      children: [
        { id: "deep", text: "Deep", depth: 4, children: [] },
        { id: "b", text: "B", depth: 3, children: [] },
      ],
    },
    { id: "c", text: "C", depth: 2, children: [{ id: "d", text: "D", depth: 3, children: [] }] },
  ])
})

test("toc defaults to depth 2 to 3 and a heading shallower than the first kept one starts a top-level entry", () => {
  expect(toc(headings).map((link) => link.id)).toEqual(["a", "c"])
  expect(toc(headings, { depth: [3, 4] }).map((link) => link.id)).toEqual(["deep", "b", "d"])
  expect(toc([])).toEqual([])
})
