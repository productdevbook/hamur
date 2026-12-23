import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { compressPublic } from "./compress.ts"
import { contentETag, pageFiles, publicAssets, writePublicAssets } from "./public-assets.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function tree(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-assets-"))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    await mkdir(dirname(join(dir, name)), { recursive: true })
    await writeFile(join(dir, name), content)
  }
  return dir
}

const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16)
const files = {
  "robots.txt": "User-agent: *\n",
  "z.txt": "last",
  "_hamur/app-1.js": "console.log(1)",
  "big.txt": "compress me ".repeat(200),
}

test("each file lists its size and a strong ETag of its size and SHA-256", async () => {
  const dir = await tree(files)
  const { version, files: table } = await publicAssets(dir)
  expect(version).toBe(1)
  expect(table["robots.txt"]).toEqual({ size: 14, etag: `"e-${sha("User-agent: *\n")}"` })
  expect(table["_hamur/app-1.js"]!.etag).toBe(`"e-${sha("console.log(1)")}"`)
  expect(table["robots.txt"]!.etag.startsWith("W/")).toBe(false)
  expect(contentETag(new TextEncoder().encode("User-agent: *\n"))).toBe(table["robots.txt"]!.etag)
})

test("the HTML of a prerendered page is marked, a file of public/ and a page's other file are not", async () => {
  const dir = await tree({ "about/index.html": "about", "docs/index.html": "docs", "feed.xml": "feed" })
  const pages = pageFiles([
    { path: "/about", status: 200, file: "about/index.html" },
    { path: "/feed.xml", status: 200, file: "feed.xml" },
  ])
  const { files: table } = await publicAssets(dir, pages)
  expect(Object.entries(table).map(([path, asset]) => [path, asset.page])).toEqual([
    ["about/index.html", true],
    ["docs/index.html", undefined],
    ["feed.xml", undefined],
  ])
})

test("keys are sorted", async () => {
  const dir = await tree(files)
  const keys = Object.keys((await publicAssets(dir)).files)
  expect(keys).toEqual(keys.toSorted())
  expect(keys).toEqual(["_hamur/app-1.js", "big.txt", "robots.txt", "z.txt"])
})

test("precompressed files appear only as encodings of their file, in br, zstd, gzip order", async () => {
  const dir = await tree(files)
  await compressPublic(dir, true)
  const { files: table } = await publicAssets(dir)
  expect(Object.keys(table)).toEqual(["_hamur/app-1.js", "big.txt", "robots.txt", "z.txt"])
  expect(table["big.txt"]!.encodings).toEqual(["br", "zstd", "gzip"])
  expect(table["big.txt"]!.etag).toBe(`"${(2400).toString(16)}-${sha("compress me ".repeat(200))}"`)
  expect("encodings" in table["robots.txt"]!).toBe(false)
})

test("a .gz file with no original beside it is a file of its own", async () => {
  const dir = await tree({ "archive.tar.gz": "bytes", "a.txt": "x" })
  expect(Object.keys((await publicAssets(dir)).files)).toEqual(["a.txt", "archive.tar.gz"])
})

test("two builds of an unchanged tree write a byte-identical table, whatever the mtimes", async () => {
  const dir = await tree(files)
  await compressPublic(dir, true)
  const out = `${dir}-public-assets.json`
  await writePublicAssets(dir, out)
  const first = await Bun.file(out).text()
  const later = new Date(Date.now() + 60_000)
  for (const name of Object.keys(files)) await utimes(join(dir, name), later, later)
  await writePublicAssets(dir, out)
  const second = await Bun.file(out).text()
  await rm(out, { force: true })
  expect(JSON.parse(first).version).toBe(1)
  expect(second).toBe(first)
})
