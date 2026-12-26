import { expect, test } from "bun:test"
import { literalJson } from "./literal.ts"

test("only self-contained JSON literals are eligible", () => {
  const item = String(Date.now())
  expect(literalJson(() => ({ nested: [{ title: "literal: yes", count: 2 }] }))).toBe(
    '{"nested":[{"title":"literal: yes","count":2}]}',
  )
  expect(literalJson(() => [item])).toBeUndefined()
  expect(literalJson(() => ({ item }))).toBeUndefined()
  expect(literalJson(() => ({ [item]: true }))).toBeUndefined()
  expect(literalJson(() => ({ now: Date.now() }))).toBeUndefined()
  expect(
    literalJson(() => ({
      get now() {
        return Date.now()
      },
    })),
  ).toBeUndefined()
  expect(literalJson(() => ({ ...{ item } }))).toBeUndefined()
  expect(literalJson((x: string) => ({ x }))).toBeUndefined()
})
