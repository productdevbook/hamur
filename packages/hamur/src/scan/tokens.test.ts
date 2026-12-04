import { expect, test } from "bun:test"
import { tokenize } from "./tokens.ts"

test("tokenize marks template parts and line breaks", () => {
  const tokens = tokenize("a\n`x${b}y`")
  expect(tokens.map((token) => token.value)).toEqual(["a", "${", "b", "}", "y"])
  expect(tokens[1]!.nl).toBe(true)
})

test("tokenize gives each token its offset in the code", () => {
  const code = "f('a', /b/g)\n`x${y}z`"
  const tokens = tokenize(code)
  expect(tokens.map((token) => [token.value, token.start])).toEqual([
    ["f", 0],
    ["(", 1],
    ["a", 2],
    [",", 5],
    ["/b/g", 7],
    [")", 11],
    ["${", 15],
    ["y", 17],
    ["}", 18],
    ["z", 19],
  ])
  for (const token of tokens.filter((t) => t.type === "name" || t.type === "punct" || t.type === "regex"))
    expect(code.startsWith(token.value, token.start)).toBe(true)
})
