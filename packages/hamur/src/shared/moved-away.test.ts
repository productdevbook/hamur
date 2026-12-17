import { expect, test } from "bun:test"
import { movedAway } from "./moved-away.ts"

test("a location is moved away from the page the document was rendered for only after a reload or a back or forward", () => {
  const at = (path: string) => new URL(path, "http://localhost")
  expect(movedAway(at("/a"), "/", "/b?", "navigate")).toBe(false)
  expect(movedAway(at("/a"), "/", "/b?", "reload")).toBe(true)
  expect(movedAway(at("/a#x"), "/", "/a?", "reload")).toBe(false)
  expect(movedAway(at("/a?x=1"), "/", "/a?", "back_forward")).toBe(true)
  expect(movedAway(at("/a?x=1"), "/", "/a?x=1", "back_forward")).toBe(false)
  expect(movedAway(at("/a?x=1"), "/", "/a", "reload")).toBe(false)
  expect(movedAway(at("/a/"), "/", "/a", "reload")).toBe(false)
  expect(movedAway(at("/"), "/", "/a", "reload")).toBe(true)
  expect(movedAway(at("/docs/a"), "/docs/", "/a?", "reload")).toBe(false)
  expect(movedAway(at("/other"), "/docs/", "/a?", "reload")).toBe(false)
  expect(movedAway(at("/a"), "/", undefined, "reload")).toBe(false)
})
