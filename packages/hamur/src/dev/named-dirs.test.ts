import { expect, test } from "bun:test"
import { resolve } from "node:path"
import { mayHold, namedDirs } from "./named-dirs.ts"

test.each([
  ["*.md", "a", false],
  ["a/*.md", "a", true],
  ["a/*.md", "a/b", false],
  ["a/*.md", "b", false],
  ["**/*.md", "a/b", true],
  ["**/*.md", "a/.b", false],
  ["a/**", "a/b", true],
  ["{a,b}/*.md", "b", true],
  ["{a,b}/*.md", "c", false],
  ["{a/b,c}/*.md", "a/b", true],
  ["**/.navigation.{yml,yaml}", ".cache", false],
  [".github/*.md", ".github", true],
])("a file of %s below %s: %p", (pattern, folder, held) => expect(mayHold(pattern, folder)).toBe(held))

test("the globs say which files count and which folders are entered; node_modules, .git and generated folders never are", () => {
  const at = (path: string) => resolve("/repo", path)
  const named = namedDirs(
    [{ dir: at("."), files: ["./*.md", "docs/**/*.md", "!docs/draft/**"] }, { dir: at("all") }],
    [at("all/out")],
  )
  expect(named.dirs).toEqual([at("."), at("all")])
  expect(["a.md", "docs/x/b.md", "all/c.bin", "all/d/e.txt"].filter((file) => !named.counts(at(file)))).toEqual([])
  expect(
    ["a.txt", "x/a.md", "docs/draft/a.md", "docs/node_modules/a.md", "all/out/a", "all/.git/a", "../a.md"].filter(
      (file) => named.counts(at(file)),
    ),
  ).toEqual([])
  expect(["docs", "docs/x", "all", "all/d"].filter((dir) => !named.enters(at(dir)))).toEqual([])
  expect(["x", "docs/node_modules", "all/out", "all/.git"].filter((dir) => named.enters(at(dir)))).toEqual([])
})

test("a directory named inside a generated one is entered", () => {
  const named = namedDirs([{ dir: resolve("/app/.hamur/api") }], [resolve("/app/.hamur")])
  expect(named.enters(resolve("/app/.hamur/api/v1"))).toBe(true)
  expect(named.counts(resolve("/app/.hamur/api/v1/a.md"))).toBe(true)
  expect(named.enters(resolve("/app/.hamur/types"))).toBe(false)
})
