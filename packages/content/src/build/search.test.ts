import { expect, test } from "bun:test"
import { join, relative } from "node:path"
import { Glob } from "bun"
import { parseMarkdown } from "hamur/markdown"
import { searchIndex } from "../runtime/search.ts"
import type { CollectionDefinition, ContentConfig, PageEntry } from "../types.ts"
import { resolveSearch, searchIndexOf, searchModule } from "./search.ts"

const collection = (extra: Partial<CollectionDefinition> = {}): CollectionDefinition =>
  ({ type: "page", source: "**/*.md", ...extra }) as CollectionDefinition
const config: ContentConfig = {
  collections: {
    docs: collection(),
    authors: collection({ type: "data", expose: false }),
    hidden: collection({ expose: false }),
    data: collection({ type: "data" }),
  },
}

test("content.search is false by default and lists exposed page collections", () => {
  expect(resolveSearch(undefined, config)).toEqual([])
  expect(resolveSearch(false, config)).toEqual([])
  expect(resolveSearch({ collections: ["docs", "docs"] }, config)).toEqual(["docs"])
})

test.each<[unknown, string]>([
  [{ collections: ["nope"] }, 'content.search.collections[0] "nope" is not a collection of content.config.ts'],
  [
    { collections: ["docs", "hidden"] },
    'content.search.collections[1] "hidden" is not exposed to the client (expose: false); the search index is served to the browser',
  ],
  [
    { collections: ["data"] },
    'content.search.collections[0] "data" is not a page collection; only pages have sections',
  ],
  [{ collections: "docs" }, "content.search must be false or { collections: string[] }"],
  [true, "content.search must be false or { collections: string[] }"],
])("content.search %j is a config error", (value, message) => {
  expect(() => resolveSearch(value as never, config)).toThrow(message)
})

test("the search module imports one chunk per collection, and none without a collection", () => {
  expect(searchModule(["docs"])).toBe(
    'export default {\n  "docs": () => import("#hamur/content/search-index/docs.json"),\n};\n',
  )
  expect(searchModule([])).toBe("export default {\n};\n")
})

test("the index leaves code blocks out and finds the rest of a page", async () => {
  const { ast } = await parseMarkdown("## Setup\n\nInstall the thing.\n\n```ts\nsecretCodeWord()\n```\n")
  const index = searchIndexOf([{ path: "/a", title: "A", body: ast } as unknown as PageEntry])
  expect(searchIndex(index, "install", 5).map((hit) => hit.id)).toEqual(["/a#setup"])
  expect(searchIndex(index, "secretcodeword", 5)).toEqual([])
})

const DOCS = join(import.meta.dir, "../../../../apps/web/content")

async function docsEntries(): Promise<PageEntry[]> {
  const entries: PageEntry[] = []
  for (const name of [...new Glob("**/*.md").scanSync(DOCS)].sort()) {
    const document = await parseMarkdown(await Bun.file(join(DOCS, name)).text(), {
      file: relative(DOCS, join(DOCS, name)),
    })
    entries.push({
      path: `/${name.replace(/\.md$/, "")}`,
      title: document.title,
      body: document.ast,
    } as unknown as PageEntry)
  }
  return entries
}

test("on the docs site, search for laye ranks the Layers page first", async () => {
  const index = searchIndexOf(await docsEntries())
  const hits = searchIndex(index, "laye", 20)
  expect(hits[0]!.id.split("#")[0]).toBe("/12.1-layers")
  expect(hits.length).toBe(20)
  expect(searchIndex(index, "LAYERS", 1)[0]!.id.split("#")[0]).toBe("/12.1-layers")
  const json = JSON.stringify(index)
  console.log(
    `apps/web search index: ${index.sections.length} sections, ${index.terms.length} terms, ${json.length} bytes JSON, ${Bun.gzipSync(json).length} bytes gzip`,
  )
})
