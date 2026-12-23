import { expect, test } from "bun:test"
import { cutSheet } from "./css-pieces.ts"

const cut = (text: string, sizes: Record<string, number>) => {
  const pieces = cutSheet(
    new TextEncoder().encode(text),
    Object.fromEntries(Object.entries(sizes).map(([input, bytesInOutput]) => [input, { bytesInOutput }])),
  )
  return pieces && Object.fromEntries(pieces)
}

test("cutSheet gives the text of each stylesheet by its size in bytes, without the path comments of a build that is not minified", () => {
  expect(cut(".a{b:c}.é{d:e}\n", { a: 7, e: 8 })).toEqual({ a: ".a{b:c}", e: ".é{d:e}" })
  expect(cut("/* a.css */\n.a{b:c}\n\n/* b.css */\n.b{}\n", { a: 8, b: 5 })).toEqual({ a: ".a{b:c}\n", b: ".b{}\n" })
})

test("a file whose boundaries are not where the sizes say is not cut", () => {
  expect(cut(".a{b:c}.b{d:e}", { a: 9, b: 5 })).toBeUndefined()
  expect(cut(".a{b:c}.b{d:e}", { a: 7, b: 9 })).toBeUndefined()
  expect(cut(".a{b:c}.b{d:e}", { a: 7 })).toBeUndefined()
  expect(cut('@import "https://x.example/a.css";.a{b:c}', { a: 41 })).toBeUndefined()
})
