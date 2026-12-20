import { expect, test } from "bun:test"
import { join, relative } from "node:path"
import { Glob } from "bun"
import { parseMarkdown } from "hamur/markdown"
import { searchIndex } from "../runtime/search.ts"
import type { CollectionDefinition, ContentConfig, PageEntry } from "../types.ts"
import { searchIndexOf } from "../runtime/search-index.ts"
import { resolveSearch, searchLoadersHook, searchModule } from "./search.ts"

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
    'export default {\n  "docs": () => import("#hamur/content/search-index/docs"),\n};\n',
  )
  expect(searchModule([])).toBe("export default {\n};\n")
})

test("the adapters' search module imports no chunk in the server build", () => {
  const module = searchModule(["docs"], undefined, true)
  const importsWith = (server: boolean) =>
    new Bun.Transpiler({ loader: "js", define: { "import.meta.server": String(server) } }).transformSync(module)
  expect(importsWith(false)).toContain('import("#hamur/content/search-index/docs.json")')
  expect(importsWith(true)).not.toContain("search-index")
})

test("a collection whose rows are read at run time has no loader of its own; the browser's are those of @hamur/cms", () => {
  expect(searchModule(["docs"], undefined, false, ["posts"])).toBe(
    'export default {\n  "docs": () => import("#hamur/content/search-index/docs"),\n  "posts": false,\n};\n',
  )
  expect(searchModule([], undefined, true, ["posts"])).toBe(
    'import cms from "#hamur/cms/search-client";\n\nexport default {\n  "posts": false,\n  ...cms,\n};\n',
  )
})

test("a collection with store db in content.search is refused on a server preset", () => {
  const rows: ContentConfig = { collections: { docs: { type: "page", store: "db" } as CollectionDefinition } }
  expect(resolveSearch({ collections: ["docs"] }, rows)).toEqual(["docs"])
  expect(() => resolveSearch({ collections: ["docs"] }, rows, true)).toThrow(
    'content.search.collections[0] "docs" has store: "db"; @hamur/cms builds its search index at run time',
  )
})

test("the import hook answers the adapters' import of search-loaders.ts and no other file of that name", async () => {
  const { filter, resolve } = searchLoadersHook()
  const runtime = join(import.meta.dir, "../runtime")
  expect(filter.id).toEqual({ files: [join(runtime, "search-loaders.ts")] })
  const answer = (path: string, importer: string) => resolve({ path, importer } as Bun.OnResolveArgs)
  expect(await answer("../runtime/search-loaders.ts", join(import.meta.dir, "../adapters/search.ts"))).toEqual({
    path: join(runtime, "built-search-loaders.ts"),
  })
  expect(await answer("./search-loaders.ts", join(import.meta.dir, "page.ts"))).toBeUndefined()
  expect(await answer("#app/search-loaders", join(import.meta.dir, "../adapters/search.ts"))).toBeUndefined()
})

test("the index leaves code blocks out and finds the rest of a page", async () => {
  const { ast } = await parseMarkdown("## Setup\n\nInstall the thing.\n\n```ts\nsecretCodeWord()\n```\n")
  const bad = { id: "bad", path: "/b", title: "B", body: ["root", {}, null] } as unknown as PageEntry
  const failed: unknown[] = []
  const good = { path: "/a", title: "A", body: ast } as unknown as PageEntry
  expect(searchIndexOf([bad, good], (entry) => void failed.push(entry))).toEqual(searchIndexOf([good]))
  expect(failed).toEqual([bad])
  expect(() => searchIndexOf([bad, good])).toThrow()
  const index = searchIndexOf([good])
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

test("a closed collection has no search index, which is one file for every visitor", () => {
  const closed: ContentConfig = { collections: { guides: collection({ read: "signedIn" }) } }
  expect(() => resolveSearch({ collections: ["guides"] }, closed)).toThrow(
    'content.search.collections[0] "guides" has read "signedIn"; a search index is one file for every visitor',
  )
})
