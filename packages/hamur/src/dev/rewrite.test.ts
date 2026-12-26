import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createSeen, rewriteInPlace } from "./rewrite.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function file(text: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-rewrite-"))
  dirs.push(dir)
  const path = join(dir, "q.ts")
  await writeFile(path, text)
  await utimes(path, new Date(1_000_000), new Date(1_000_000))
  return path
}

test("rewriteInPlace keeps the bytes and moves the mtime", async () => {
  const path = await file("export const a = 1;\n")
  expect(await rewriteInPlace(path)).toBe(true)
  expect(await readFile(path, "utf8")).toBe("export const a = 1;\n")
  expect((await stat(path)).mtimeMs).toBeGreaterThan(1_000_000)
})

test("rewriteInPlace leaves an empty file empty", async () => {
  const path = await file("")
  expect(await rewriteInPlace(path)).toBe(true)
  expect(await readFile(path, "utf8")).toBe("")
})

test("a save made while the file was read is not overwritten with the older bytes", async () => {
  const path = await file("export const a = 1;\n")
  expect(await rewriteInPlace(path, () => writeFile(path, "export const a = 22222;\n"))).toBe(false)
  expect(await readFile(path, "utf8")).toBe("export const a = 22222;\n")
})

test("an event for a file whose mtime and size were taken is a repeat; a save, a deletion and a new file are not", async () => {
  const path = await file("export const a = 1;\n")
  const seen = createSeen()
  expect([await seen.isNew(path), await seen.isNew(path), await seen.isNew(path)]).toEqual([true, false, false])
  await writeFile(path, "export const a = 2;\n")
  await utimes(path, new Date(2_000_000), new Date(2_000_000))
  expect([await seen.isNew(path), await seen.isNew(path)]).toEqual([true, false])
  await rm(path)
  expect([await seen.isNew(path), await seen.isNew(path)]).toEqual([true, true])
})

test("a rewrite the runner made and took comes back as a repeat, and the next save is new", async () => {
  const path = await file("export const a = 1;\n")
  const seen = createSeen()
  expect(await seen.isNew(path)).toBe(true)
  expect(await rewriteInPlace(path)).toBe(true)
  expect(await seen.isNew(path)).toBe(true)
  expect(await rewriteInPlace(path)).toBe(true)
  await seen.take(path)
  expect([await seen.isNew(path), await seen.isNew(path)]).toEqual([false, false])
  await writeFile(path, "export const a = 3;\n")
  await utimes(path, new Date(4_000_000), new Date(4_000_000))
  expect(await seen.isNew(path)).toBe(true)
})
