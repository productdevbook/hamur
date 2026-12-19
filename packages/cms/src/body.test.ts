import { expect, test } from "bun:test"
import { documentProblem } from "./body.ts"

test("a component named as a property every object has is a component", () => {
  for (const name of ["constructor", "valueOf", "toString"])
    expect(() => documentProblem(["root", {}, [name, { title: 1 }, "x"]], [])).not.toThrow()
  expect(documentProblem(["root", {}, ["constructor", { title: 1 }, "x"]], [])).toBeUndefined()
})
