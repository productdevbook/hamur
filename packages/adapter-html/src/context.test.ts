import { expect, test } from "bun:test"
import { keepDocument, setRepaint } from "./context.ts"

const paint = (): void => setRepaint(undefined)

test("a document whose files load shows what the paint before showed in its place, and nothing a paint before that showed", () => {
  paint()
  expect(keepDocument("page", "first")).toBe("first")
  paint()
  expect(keepDocument<string>("page", undefined)).toBe("first")
  paint()
  expect(keepDocument<string>("page", undefined)).toBe("first")
  paint()
  paint()
  expect(keepDocument<string>("page", undefined)).toBeUndefined()
})

test("the second document of an entry keeps its own", () => {
  paint()
  keepDocument("page", "one")
  keepDocument("page", "two")
  paint()
  expect([keepDocument<string>("page", undefined), keepDocument<string>("page", undefined)]).toEqual(["one", "two"])
})
