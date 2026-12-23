import { expect, test } from "bun:test"
import { chunkClosure } from "./chunk-closure.ts"

const manifest = {
  entry: "/_hamur/entry.js",
  chunks: {
    urls: ["/_hamur/a.js", "/_hamur/b.js", "/_hamur/c.js", "/_hamur/d.js", "/_hamur/e.js"],
    keys: ["a", "b", "c", "d", "e"],
    imports: [[1, 2], [3], [3], [], [3, 0]],
  },
}

test("a file's static imports come before it, dependencies first, each file once", () => {
  expect(chunkClosure(manifest, ["/_hamur/a.js"])).toEqual([
    "/_hamur/d.js",
    "/_hamur/b.js",
    "/_hamur/c.js",
    "/_hamur/a.js",
  ])
  expect(chunkClosure(manifest, ["/_hamur/b.js", "/_hamur/e.js", "/_hamur/a.js"])).toEqual([
    "/_hamur/d.js",
    "/_hamur/b.js",
    "/_hamur/c.js",
    "/_hamur/a.js",
    "/_hamur/e.js",
  ])
})

test("the entry is left out, and a URL the table lacks is kept where it is, once, with no imports", () => {
  expect(
    chunkClosure(manifest, ["/_hamur/entry.js", "/extra.js", "/_hamur/c.js", "/extra.js", "/_hamur/b.js"]),
  ).toEqual(["/extra.js", "/_hamur/d.js", "/_hamur/c.js", "/_hamur/b.js"])
})

test("cycles and repeated edges preserve depth-first order across roots", () => {
  const chunks = { ...manifest.chunks, imports: [[1, 2, 1], [1, 0, 3], [3], [0], [2]] }
  const [a, b, c, d, e] = chunks.urls
  expect(chunkClosure({ ...manifest, chunks }, [a!, "/extra", e!, b!])).toEqual([d, b, c, a, "/extra", e])
})

test("without a table the URLs are returned as they are, without repeats", () => {
  expect(chunkClosure({ entry: "/e.js" }, ["/a.js", "/b.js", "/a.js", "/e.js"])).toEqual(["/a.js", "/b.js"])
})

test("a chain longer than a call stack is walked", () => {
  const size = 50_000
  const urls = Array.from({ length: size }, (_, at) => `/_hamur/${String(at).padStart(5, "0")}.js`)
  const chain = {
    entry: "",
    chunks: { urls, keys: urls.map(() => ""), imports: urls.map((_, at) => (at + 1 < size ? [at + 1] : [])) },
  }
  const walked = chunkClosure(chain, [urls[0]!])
  expect(walked).toHaveLength(size)
  expect(walked[0]).toBe(urls[size - 1]!)
  expect(walked.at(-1)).toBe(urls[0])
})
