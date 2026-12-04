import { expect, test } from "bun:test"
import { compileFilter, hookOf, narrowest } from "./filter.ts"

test("a hook is a function or { handler, order, filter }; anything else is no hook", () => {
  const handler = () => null
  expect(hookOf(handler)).toEqual({ handler })
  expect(hookOf({ handler, order: "pre", filter: { id: /x/ } })).toEqual({ handler, order: "pre", filter: { id: /x/ } })
  expect(hookOf({ handler, order: null })).toEqual({ handler })
  expect(hookOf({ order: "pre" })).toBeUndefined()
  expect(hookOf(undefined)).toBeUndefined()
})

test("an id filter takes a RegExp, a glob, an array and include/exclude, and exclude wins", () => {
  expect(compileFilter(undefined, "id", "/app")).toBeUndefined()
  const md = compileFilter(/\.md$/, "id", "/app")!
  expect(md("/app/a.md")).toBe(true)
  expect(md("/app/a.ts")).toBe(false)
  const glob = compileFilter("**/*.svg", "id", "/app")!
  expect(glob("/app/icons/a.svg")).toBe(true)
  expect(glob("/app/icons/a.png")).toBe(false)
  const relative = compileFilter("content/*.md", "id", "/app")!
  expect(relative("/app/content/a.md")).toBe(true)
  expect(relative("/other/content/a.md")).toBe(false)
  const both = compileFilter({ include: [/\.md$/, /\.mdx$/], exclude: /draft/ }, "id", "/app")!
  expect(both("/app/a.mdx")).toBe(true)
  expect(both("/app/draft.md")).toBe(false)
  const excludeOnly = compileFilter({ exclude: "**/node_modules/**" }, "id", "/app")!
  expect(excludeOnly("/app/a.ts")).toBe(true)
  expect(excludeOnly("/app/node_modules/x/a.ts")).toBe(false)
})

test("a code filter string is a substring, and a g flag does not carry lastIndex between calls", () => {
  const code = compileFilter(["import.meta.glob", /__X__/g], "code", "/app")!
  expect(code("const a = import.meta.glob('./*')")).toBe(true)
  expect(code("__X__")).toBe(true)
  expect(code("__X__")).toBe(true)
  expect(code("nothing")).toBe(false)
})

test("the Bun filter is the include RegExps when they have no flags, else /.*/", () => {
  expect(narrowest(undefined).source).toBe(".*")
  expect(narrowest(/^virtual:/).source).toBe("^virtual:")
  expect(narrowest({ include: [/\.md$/, /\.mdx$/] }).source).toBe("(?:\\.md$)|(?:\\.mdx$)")
  expect(narrowest(/x/i).source).toBe(".*")
  expect(narrowest("**/*.md").source).toBe(".*")
  expect(narrowest({ exclude: /x/ }).source).toBe(".*")
})
