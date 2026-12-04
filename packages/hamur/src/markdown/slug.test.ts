import { expect, test } from "bun:test"
import { createSlugger, slug } from "./slug.ts"

test("slug follows GitHub's rules", () => {
  expect(slug("Hello, World!")).toBe("hello-world")
  expect(slug("Two  spaces - and_under")).toBe("two--spaces---and_under")
  expect(slug("Çalışma ağacı 2")).toBe("çalışma-ağacı-2")
  expect(slug("C++ & Rust?")).toBe("c--rust")
  expect(slug("!!!")).toBe("section")
})

test("a repeated heading gets -1, -2 in document order, skipping ids already taken", () => {
  const unique = createSlugger()
  expect(["Intro", "Intro", "Intro", "Intro-1", "", ""].map(unique)).toEqual([
    "intro",
    "intro-1",
    "intro-2",
    "intro-1-1",
    "section",
    "section-1",
  ])
  const other = createSlugger()
  expect(["A-1", "A", "A"].map(other)).toEqual(["a-1", "a", "a-2"])
})
