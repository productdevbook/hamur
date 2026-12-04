import { expect, test } from "bun:test"
import { missingOutlets, noteOutlet } from "./outlet.ts"
import type { RenderEntry } from "./types.ts"

const entry = (id: string, extra: Partial<RenderEntry> = {}): RenderEntry => ({ id, component: undefined, ...extra })
const route = (...names: string[]) => ({ matched: names.map((name) => ({ name, path: `/${name}` })) })

test("a matched parent whose Outlet never rendered is reported with the child below it", () => {
  const tree = { components: [entry("layout:default"), entry("noted"), entry("noted-child")] }
  expect(missingOutlets(tree, route("noted", "noted-child"))).toEqual([{ parent: "noted", child: "noted-child" }])
  noteOutlet("noted")
  expect(missingOutlets(tree, route("noted", "noted-child"))).toEqual([])
})

test("layouts, templates, caught and pending entries and a lone page are not judged", () => {
  expect(missingOutlets({ components: [entry("layout:default"), entry("lone")] }, route("lone"))).toEqual([])
  expect(
    missingOutlets({ components: [entry("p1"), entry("template:/p1"), entry("p1-c")] }, route("p1", "p1-c")),
  ).toEqual([{ parent: "p1", child: "p1-c" }])
  expect(
    missingOutlets({ components: [entry("p2"), entry("p2-c:error", { caught: "error" })] }, route("p2", "p2-c")),
  ).toEqual([])
  expect(
    missingOutlets({ components: [entry("p3"), entry("p3-c:pending", { pending: true })] }, route("p3", "p3-c")),
  ).toEqual([])
})

test("a parent whose outlet keeps pages alive is not judged", () => {
  expect(missingOutlets({ components: [entry("p4", { kept: [] }), entry("p4-c")] }, route("p4", "p4-c"))).toEqual([])
  expect(missingOutlets({ components: [entry("p5"), entry("p5-c")], kept: [] }, route("p5", "p5-c"))).toEqual([])
})
