import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtemp, rename, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { devChunk } from "./dev-store.ts"

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-content-dev-store-"))
})
afterEach(() => rm(dir, { recursive: true, force: true }))

const write = async (file: string, ids: string[]): Promise<void> => {
  await writeFile(
    `${file}.tmp`,
    JSON.stringify({ default: ids.map((id) => ({ collection: "blog", id, stem: id, extension: "md" })) }),
  )
  await rename(`${file}.tmp`, file)
}

test("the dev chunk is read again after the dev index replaced its file, and kept while it did not", async () => {
  const file = join(dir, "blog.json")
  await write(file, ["a"])
  const load = devChunk(file)
  const first = (await load()).default
  expect(first.map((entry) => entry.id)).toEqual(["a"])
  expect((await load()).default).toBe(first)
  await write(file, ["a", "b"])
  expect((await load()).default.map((entry) => entry.id)).toEqual(["a", "b"])
})
