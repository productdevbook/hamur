import { expect, test } from "bun:test"
import { sameField } from "./same-field.ts"

test("a field left out is one with nothing in it, at any depth; keys come in any order", () => {
  for (const empty of [false, "", [], null, {}, { title: "", tags: [] }]) expect(sameField(empty, undefined)).toBe(true)
  expect(sameField({ a: 1, b: { c: false } }, { b: {}, a: 1 })).toBe(true)
  expect(sameField([{ a: "" }, 2], [{}, 2])).toBe(true)
})

test("a value is not another one", () => {
  for (const [a, b] of [
    [true, undefined],
    [0, undefined],
    ["a", "b"],
    [
      [1, 2],
      [2, 1],
    ],
    [[""], []],
    [{ a: 1 }, { a: 1, b: 1 }],
    [["a"], { 0: "a" }],
  ])
    expect([sameField(a, b), sameField(b, a)]).toEqual([false, false])
})
