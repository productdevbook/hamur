import { expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { compareSource, pagePath, setupSources } from "./source.ts"

test("a page path drops number prefixes, the extension and a last index segment", () => {
  expect(pagePath("/", "blog/1.hello.md")).toBe("/blog/hello")
  expect(pagePath("/", "blog/index.md")).toBe("/blog")
  expect(pagePath("/", "2.guide/10.setup/1.index.md")).toBe("/guide/setup")
  expect(pagePath("/", "index.md")).toBe("/")
  expect(pagePath("/docs/", "1.intro.md")).toBe("/docs/intro")
  expect(pagePath("/docs", "index.md")).toBe("/docs")
  expect(pagePath("/", "2024.md")).toBe("/2024")
})

test("source order: number prefixes numerically and before none, then by name, segment by segment", () => {
  const files = ["b.md", "10.a.md", "a.md", "2.b.md", "1.z/a.md", "1.a.md"]
  expect(files.sort(compareSource)).toEqual(["1.a.md", "1.z/a.md", "2.b.md", "10.a.md", "a.md", "b.md"])
})

test("a source reads its globs below content/, with exclude, prefix and cwd", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-content-source-"))
  const file = async (path: string) => {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), "x")
  }
  try {
    for (const path of [
      "content/blog/10.b.md",
      "content/blog/2.a.md",
      "content/blog/skip.md",
      "content/docs/en/1.start.md",
    ])
      await file(path)
    const blog = await setupSources(root, { include: "blog/*.md", exclude: ["blog/skip.md"] })
    expect(blog.map(({ relative, stem, extension, path }) => ({ relative, stem, extension, path }))).toEqual([
      { relative: "blog/2.a.md", stem: "blog/2.a", extension: "md", path: "/blog/a" },
      { relative: "blog/10.b.md", stem: "blog/10.b", extension: "md", path: "/blog/b" },
    ])
    const docs = await setupSources(root, [{ include: "*.md", cwd: "docs/en", prefix: "/en" }, "docs/**/*.md"])
    expect(docs.map(({ stem, path }) => [stem, path])).toEqual([["1.start", "/en/start"]])
    expect(await setupSources(root, "missing/*.md")).toEqual([])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
