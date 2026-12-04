import { expect, test } from "bun:test"
import { applyPublicPatches, unsafeKey } from "./protocol.ts"

test("public patches land on each distinct public object in edit order, nested paths included, prototype keys skipped", () => {
  const shared: Record<string, unknown> = { greeting: "hello", nested: { level: 1 } }
  const other: Record<string, unknown> = { greeting: "hello" }
  applyPublicPatches(
    [shared, shared, other, undefined],
    [
      [["greeting"], "bonjour"],
      [["nested", "level"], 2],
      [["fresh", "deep"], true],
      [["__proto__", "polluted"], true],
      [["constructor"], 1],
    ],
  )
  expect(shared).toEqual({ greeting: "bonjour", nested: { level: 2 }, fresh: { deep: true } })
  expect(other).toEqual({ greeting: "bonjour", nested: { level: 2 }, fresh: { deep: true } })
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
})

test("unsafeKey finds an own __proto__, constructor or prototype key at any depth of a JSON value", () => {
  expect(unsafeKey(JSON.parse('{"a":{"__proto__":{"x":1}}}'))).toBe("__proto__")
  expect(unsafeKey({ list: [1, { constructor: "x" }] })).toBe("constructor")
  expect(unsafeKey([{ prototype: 1 }])).toBe("prototype")
  expect(unsafeKey({ a: { b: [1, "constructor"] } })).toBeUndefined()
  expect(unsafeKey("prototype")).toBeUndefined()
})
