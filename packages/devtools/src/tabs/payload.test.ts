import { expect, test } from "bun:test"
import { parseStateValue, shown } from "./payload.ts"

test("a typed useState value is read as JSON, and a parse error names the key", () => {
  expect(parseStateValue("count", "5")).toBe(5)
  expect(parseStateValue("user", '{"name":"Ada"}')).toEqual({ name: "Ada" })
  expect(() => parseStateValue("count", "five")).toThrow(/^The value of "count" must be JSON: /)
})

test("a value is shown as JSON, undefined and values JSON cannot write as text", () => {
  expect(shown("client")).toBe('"client"')
  expect(shown({ a: 1 }, 2)).toBe('{\n  "a": 1\n}')
  expect(shown(undefined)).toBe("undefined")
  expect(shown(10n)).toBe("10")
  const loop: Record<string, unknown> = {}
  loop.self = loop
  expect(shown(loop)).toBe("[object Object]")
})
