import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { collectionEntries, type IndexContext } from "./build/index.ts"
import type { StandardSchemaV1 } from "hamur/server"
import { renderEntry } from "./render.ts"
import type { CollectionItemOf } from "./types.ts"

let root: string
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-content-render-"))
})
afterEach(() => rm(root, { recursive: true, force: true }))

const write = async (path: string, text: string): Promise<void> => {
  await mkdir(dirname(join(root, path)), { recursive: true })
  await writeFile(join(root, path), text)
}

const ctx = (): IndexContext => ({
  rootDir: root,
  buildDir: join(root, ".hamur"),
  markdown: {},
  digest: "test",
  dev: false,
  log() {},
})

test("a page entry renders its HTML and gives a heading for every ##", async () => {
  await write(
    "content/blog/post.md",
    "---\ntitle: Post\n---\n\n# Post\n\nIntro **bold**.\n\n## First\n\nText.\n\n## Second part\n\nMore.\n",
  )
  const [entry] = await collectionEntries("blog", { type: "page", source: "blog/*.md" }, ctx())
  const { html, headings, ast } = await renderEntry(entry!)
  expect(html).toContain("<p>Intro <strong>bold</strong>.</p>")
  expect(html).toContain('id="first"')
  expect(headings.filter((heading) => heading.depth === 2)).toEqual([
    { depth: 2, id: "first", text: "First" },
    { depth: 2, id: "second-part", text: "Second part" },
  ])
  expect(ast[0]).toBe("root")
})

test("an entry typed by its collection's schema is an entry to render", async () => {
  await write("content/blog/post.md", "---\ntitle: Post\n---\n\nText.\n")
  const [entry] = await collectionEntries("blog", { type: "page", source: "blog/*.md" }, ctx())
  const typed = entry as unknown as CollectionItemOf<{
    type: "page"
    schema: StandardSchemaV1<unknown, { title: string }>
  }>
  expect((await renderEntry(typed)).html).toContain("<p>Text.</p>")
})

test("a data entry throws", async () => {
  await write("content/authors/ada.yml", "name: Ada\n")
  const [entry] = await collectionEntries("authors", { type: "data", source: "authors/*" }, ctx())
  await expect(renderEntry(entry!)).rejects.toThrow(
    'renderEntry needs a page collection entry (got data collection "authors")',
  )
  await expect(renderEntry(entry!)).rejects.toMatchObject({ code: "HAMUR_E5377" })
})

test("the import graph of the render entry has no node: or bun import", async () => {
  const seen = new Set<string>()
  const bad: string[] = []
  const visit = async (file: string): Promise<void> => {
    if (seen.has(file)) return
    seen.add(file)
    for (const { path: specifier } of new Bun.Transpiler({ loader: "ts" }).scanImports(await Bun.file(file).text())) {
      if (/^(node:|bun:|bun$)/.test(specifier)) bad.push(`${file}: ${specifier}`)
      else if (specifier.startsWith(".") || specifier === "hamur" || specifier.startsWith("hamur/"))
        await visit(Bun.resolveSync(specifier, dirname(file)))
    }
  }
  await visit(Bun.resolveSync("@hamur/content/render", import.meta.dir))
  expect(seen.size).toBeGreaterThan(3)
  expect(bad).toEqual([])
})
