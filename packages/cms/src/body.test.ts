import { expect, test } from "bun:test"
import type { MdNode } from "hamur/markdown"
import { documentProblem, isSavedProp } from "./body.ts"

test("what a save refuses is refused in a document a prop holds too", () => {
  const isTaken = (...nodes: MdNode[]) => isSavedProp("badge", "content", ["root", {}, ...nodes])
  expect(isTaken("a", ["p", {}, ["a", { href: "/" }, "x"]])).toBe(true)
  expect(isTaken(["p", {}, ["a", { href: "javascript:x" }, "x"]])).toBe(false)
  expect(isTaken(["html", {}, "<b>"])).toBe(false)
  expect(isTaken(["badge", { content: ["root", {}, ["html", {}, "<b>"]] }])).toBe(false)
})

test("a component named as a property every object has is a component", () => {
  for (const name of ["constructor", "valueOf", "toString"])
    expect(() => documentProblem(["root", {}, [name, { title: 1 }, "x"]], [])).not.toThrow()
  expect(documentProblem(["root", {}, ["constructor", { title: 1 }, "x"]], [])).toBeUndefined()
})
