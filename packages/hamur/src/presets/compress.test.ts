import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { brotliDecompressSync } from "node:zlib"
import { servePublic, type StaticFile } from "../shared/static.ts"
import { createContentMemo } from "../build/memo.ts"
import { compressCodings, compressPublic } from "./compress.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const text = "compress me ".repeat(200)

async function tree(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-compress-"))
  dirs.push(dir)
  const files: Record<string, string | Uint8Array> = {
    "big.txt": text,
    "small.txt": "tiny",
    "app.js.map": text,
    "nested/page.html": `<p>${text}</p>`,
    "font.ttf": `${text} font`,
    "random.png": crypto.getRandomValues(new Uint8Array(4000)),
  }
  for (const [name, content] of Object.entries(files)) {
    await mkdir(dirname(join(dir, name)), { recursive: true })
    await writeFile(join(dir, name), content)
  }
  return dir
}

const variants = async (dir: string) =>
  (await readdir(dir, { recursive: true }))
    .map((name) => name.split("\\").join("/"))
    .filter((name) => /\.(br|zst|gz)$/.test(name))
    .toSorted()

test("true writes .br, .zst and .gz next to each compressible file of 1 KiB or more", async () => {
  const dir = await tree()
  await compressPublic(dir, true)
  expect(await variants(dir)).toEqual([
    "big.txt.br",
    "big.txt.gz",
    "big.txt.zst",
    "font.ttf.br",
    "font.ttf.gz",
    "font.ttf.zst",
    "nested/page.html.br",
    "nested/page.html.gz",
    "nested/page.html.zst",
  ])
  expect(new TextDecoder().decode(brotliDecompressSync(await Bun.file(join(dir, "big.txt.br")).bytes()))).toBe(text)
  expect(new TextDecoder().decode(Bun.gunzipSync(await Bun.file(join(dir, "big.txt.gz")).bytes()))).toBe(text)
  expect((await Bun.file(join(dir, "big.txt.gz")).bytes())[9]).toBe(3)
  expect(new TextDecoder().decode(Bun.zstdDecompressSync(await Bun.file(join(dir, "big.txt.zst")).bytes()))).toBe(text)
})

test("{ brotli: true } writes only .br, and each other coding only when set", async () => {
  const dir = await tree()
  await compressPublic(dir, { brotli: true })
  expect(await variants(dir)).toEqual(["big.txt.br", "font.ttf.br", "nested/page.html.br"])
  await compressPublic(dir, { gzip: true })
  expect(await variants(dir)).toEqual([
    "big.txt.br",
    "big.txt.gz",
    "font.ttf.br",
    "font.ttf.gz",
    "nested/page.html.br",
    "nested/page.html.gz",
  ])
})

test("a .map file, a file under 1 KiB and a binary image get no variant", async () => {
  const dir = await tree()
  const written = await compressPublic(dir, true)
  expect(written.some((path) => /app\.js\.map|small\.txt|random\.png/.test(path))).toBe(false)
})

test("false and an object with no coding on write nothing", async () => {
  const dir = await tree()
  expect(await compressPublic(dir, false)).toEqual([])
  expect(await compressPublic(dir, {})).toEqual([])
  expect(await compressPublic(dir, { gzip: false })).toEqual([])
  expect(await variants(dir)).toEqual([])
})

test("compressCodings reads every form", () => {
  expect(compressCodings(true)).toEqual({ gzip: true, brotli: true, zstd: true })
  expect(compressCodings(false)).toEqual({ gzip: false, brotli: false, zstd: false })
  expect(compressCodings(undefined)).toEqual({ gzip: false, brotli: false, zstd: false })
  expect(compressCodings({ brotli: true })).toEqual({ gzip: false, brotli: true, zstd: false })
})

test("gzip, br, zstd is answered with br from the written files, and br;q=0 refuses it", async () => {
  const dir = await tree()
  await compressPublic(dir, true)
  const read = async (path: string): Promise<StaticFile | undefined> => {
    const file = Bun.file(join(dir, path))
    if (!(await file.exists())) return undefined
    return { size: file.size, mtimeMs: file.lastModified, open: () => file }
  }
  const get = (encoding: string) =>
    servePublic(new Request("http://x/big.txt", { headers: { "accept-encoding": encoding } }), { read })
  const br = (await get("gzip, br, zstd"))!
  expect([br.headers.get("content-encoding"), br.headers.get("vary")]).toEqual(["br", "Accept-Encoding"])
  expect(new TextDecoder().decode(brotliDecompressSync(new Uint8Array(await br.arrayBuffer())))).toBe(text)
  expect((await get("gzip, br;q=0, zstd"))!.headers.get("content-encoding")).toBe("zstd")
  expect((await get("br;q=0, zstd;q=0, gzip"))!.headers.get("content-encoding")).toBe("gzip")
})

const memoOf = (root: string) => createContentMemo({ dir: join(root, "build/memo"), from: root })

const variantBytes = async (dir: string) =>
  Promise.all((await variants(dir)).map(async (name) => [name, await Bun.file(join(dir, name)).bytes()] as const))

test("a warm memo writes the same variants without compressing again", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-compress-memo-"))
  dirs.push(root)
  const [cold, warm] = [await tree(), await tree()]
  const first = memoOf(root)
  await compressPublic(cold, true, first)
  expect(first.counts("compress")).toEqual({ hits: 0, misses: 9 })
  const second = memoOf(root)
  await compressPublic(warm, true, second)
  expect(second.counts("compress")).toEqual({ hits: 9, misses: 0 })
  expect(await variantBytes(warm)).toEqual(await variantBytes(cold))
})

test("a variant that is not smaller is kept as such and writes no file", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-compress-memo-"))
  dirs.push(root)
  const noise = crypto.getRandomValues(new Uint8Array(4000))
  const dir = await mkdtemp(join(tmpdir(), "hamur-compress-"))
  dirs.push(dir)
  await writeFile(join(dir, "noise.ttf"), noise)
  for (const run of [0, 1]) {
    const memo = memoOf(root)
    expect(await compressPublic(dir, true, memo)).toEqual([])
    expect(memo.counts("compress")).toEqual(run ? { hits: 3, misses: 0 } : { hits: 0, misses: 3 })
    expect(await variants(dir)).toEqual([])
  }
})
