import { expect, test } from "bun:test"
import type { RichParts } from "../types.ts"
import { renderRich, richText } from "./rich.ts"

const parts: RichParts = [
  "a ",
  { tag: "b", children: ["x ", { tag: "i", children: ["y"] }] },
  { tag: "br", children: [] },
  " z",
]
const join = (items: readonly (string | { node: string })[]): string =>
  items.map((item) => (typeof item === "string" ? item : "(" + item.node + ")")).join("")

test("richText drops every tag and keeps the text", () => {
  expect(richText(parts)).toBe("a x y z")
})

test("renderRich gives a handler the joined chunks and wraps each result as a node", () => {
  expect(renderRich(parts, { b: (chunks: string) => "B<" + chunks + ">" }, join)).toBe("a (B<x (y)>)() z")
})

test("a tag without a handler renders its chunks, and Object.prototype names are not handlers", () => {
  expect(renderRich(parts, {}, join)).toBe("a (x (y))() z")
  expect(renderRich([{ tag: "constructor", children: ["c"] }], {}, join)).toBe("(c)")
})
