import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chunkRangesOf, splitChunks } from "../build/index.ts"
import type { ContentEntry } from "../types.ts"
import { queryStore } from "./query.ts"
import { createStore, type StoredCollection } from "./store.ts"

const TOTAL = 10_000
const CHUNK = 1000

const entriesOf = (collection: string, count: number): ContentEntry[] =>
  Array.from({ length: count }, (_, at) => ({
    collection,
    id: `${collection}/${String(at).padStart(5, "0")}`,
    stem: `${collection}/${at}`,
    extension: "md",
    title: `Entry ${at}`,
    rank: at % 17,
    tags: [`t${at % 5}`],
  }))

test("on 10 000 entries a query imports only its collection's chunks and answers as the unchunked store does", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-content-chunks-"))
  try {
    const collections = {
      blog: entriesOf("blog", TOTAL - 2000),
      docs: entriesOf("docs", 1500),
      authors: entriesOf("authors", 500),
    }
    const imports: string[] = []
    const whole: Record<string, StoredCollection> = {}
    const chunked: Record<string, StoredCollection> = {}
    let chunkedBytes = 0
    let wholeBytes = 0
    for (const [name, entries] of Object.entries(collections)) {
      const text = JSON.stringify(entries)
      wholeBytes += text.length
      await Bun.write(join(dir, `${name}.json`), text)
      whole[name] = {
        type: "page",
        expose: true,
        load: async () => ({ default: JSON.parse(await Bun.file(join(dir, `${name}.json`)).text()) }),
      }
      const chunks = splitChunks(entries, CHUNK)
      const ranges = chunkRangesOf(chunks)
      for (const [at, chunk] of chunks.entries()) {
        const file = join(dir, `${name}.${at}.json`)
        const body = JSON.stringify(chunk)
        chunkedBytes += body.length
        await Bun.write(file, body)
      }
      chunked[name] = {
        type: "page",
        expose: true,
        chunks: ranges.map((range, at) => ({
          ...range,
          load: async () => {
            imports.push(`${name}.${at}`)
            return { default: JSON.parse(await Bun.file(join(dir, `${name}.${at}.json`)).text()) }
          },
        })),
      }
    }
    const store = createStore(chunked)
    const reference = createStore(whole)
    expect(Object.values(collections).reduce((sum, list) => sum + list.length, 0)).toBe(TOTAL)

    const start = performance.now()
    const query = {
      where: [{ join: "AND", field: "rank", operator: "=", value: 3 }],
      order: [["title", "ASC"]],
      limit: 25,
    }
    const [got, again] = await Promise.all([queryStore(store, "blog", query), queryStore(store, "blog", query)])
    const firstQueryMs = performance.now() - start
    expect(again).toEqual(got)
    expect(imports.sort()).toEqual(Array.from({ length: 8 }, (_, at) => `blog.${at}`))
    expect(got).toEqual(await queryStore(reference, "blog", query))

    expect(await queryStore(store, "blog", { count: true })).toBe(TOTAL - 2000)
    expect(imports).toHaveLength(8)
    expect(await queryStore(store, "docs", { count: true })).toBe(1500)
    expect(imports.filter((name) => name.startsWith("docs."))).toEqual(["docs.0", "docs.1"])
    expect(imports.some((name) => name.startsWith("authors."))).toBe(false)
    expect(await queryStore(store, "authors", {})).toEqual(await queryStore(reference, "authors", {}))
    console.log(
      `measurements: ${TOTAL} entries, whole ${wholeBytes} B, chunked ${chunkedBytes} B in ${Object.values(chunked).reduce((sum, { chunks }) => sum + chunks!.length, 0)} chunks, first blog query (8 chunks imported and parsed) ${firstQueryMs.toFixed(1)} ms`,
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
