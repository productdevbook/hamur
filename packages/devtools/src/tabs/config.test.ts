import { expect, test } from "bun:test"
import { leaves, parseConfigValue } from "./config.ts"

test("the rows of a config section are its leaves by dot path; arrays and empty objects are one row", () => {
  expect(leaves({ greeting: "hello", nested: { level: 1, list: [1, 2], empty: {} } }, "public")).toEqual([
    ["public.greeting", "hello"],
    ["public.nested.level", 1],
    ["public.nested.list", [1, 2]],
    ["public.nested.empty", {}],
  ])
  expect(leaves({ apiKey: "[redacted]", db: { url: "••••" } }, "")).toEqual([
    ["apiKey", "[redacted]"],
    ["db.url", "••••"],
  ])
  expect(leaves({}, "public")).toEqual([])
})

test("an edited public value is read as JSON and a parse error names the path", () => {
  expect(parseConfigValue("public.greeting", '"bonjour"')).toBe("bonjour")
  expect(parseConfigValue("public.level", "2")).toBe(2)
  expect(() => parseConfigValue("public.greeting", "bonjour")).toThrow('The value of "public.greeting" must be JSON: ')
})
