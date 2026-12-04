import { afterEach, expect, test } from "bun:test"
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { entriesSource, mountAssets } from "./assets.ts"
import { liveSource } from "./assets-fs.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

test("an assets mount reads bytes, parses .json, gives other text as text and refuses every write", async () => {
  const encode = (text: string) => new TextEncoder().encode(text)
  const storage = mountAssets(
    "assets:t",
    entriesSource({
      "a:data.json": async () => encode('{"n":1}'),
      "note.txt": async () => encode("hi"),
      "x.bin": async () => new Uint8Array([1, 2]),
    }),
  )
  expect(await storage.getItem("a/data.json")).toEqual({ n: 1 })
  expect(await storage.getItem("note.txt")).toBe("hi")
  expect(await storage.getItem("x.bin")).toEqual(new Uint8Array([1, 2]))
  expect(await storage.getItem("none.txt")).toBeUndefined()
  expect(await storage.hasItem("x.bin")).toBe(true)
  expect(await storage.getKeys("a")).toEqual(["a:data.json"])
  expect(await storage.getKeys()).toEqual(["a:data.json", "note.txt", "x.bin"])
  for (const write of [
    () => storage.setItem("a", 1),
    () => storage.setItemRaw("a", new Uint8Array(1)),
    () => storage.removeItem("note.txt"),
    () => storage.clear(),
  ]) {
    await expect(write()).rejects.toThrow(new TypeError("assets:t is read-only"))
  }
})

test("liveSource reads the directories on every call, the first one winning by path", async () => {
  const high = await mkdtemp(join(tmpdir(), "hamur-assets-"))
  const low = await mkdtemp(join(tmpdir(), "hamur-assets-"))
  dirs.push(high, low)
  await mkdir(join(low, "sub"))
  await writeFile(join(low, "sub/a.txt"), "low")
  await writeFile(join(low, "b.txt"), "low b")
  await writeFile(join(high, "b.txt"), "high b")
  const storage = mountAssets("assets:live", liveSource([high, low]))
  expect(await storage.getKeys()).toEqual(["b.txt", "sub:a.txt"])
  expect(await storage.getItem("b.txt")).toBe("high b")
  await writeFile(join(high, "b.txt"), "edited")
  expect(await storage.getItem("b.txt")).toBe("edited")
  expect(await storage.getItem("sub/a.txt")).toBe("low")
  expect(await storage.getItem("sub")).toBeUndefined()
})

test("getItems on an assets mount gives what getItem gives, for json, text and bytes", async () => {
  const encode = (text: string) => new TextEncoder().encode(text)
  const storage = mountAssets(
    "assets:batch",
    entriesSource({
      "d.json": async () => encode('{"n":1}'),
      "note.txt": async () => encode("hello world"),
      "x.png": async () => new Uint8Array([137, 80]),
    }),
  )
  const keys = ["x.png", "note.txt", "none", "d.json"]
  const batch = await storage.getItems(keys)
  expect(batch).toEqual([
    { key: "x.png", value: new Uint8Array([137, 80]) },
    { key: "note.txt", value: "hello world" },
    { key: "none", value: undefined },
    { key: "d.json", value: { n: 1 } },
  ])
  for (const { key, value } of batch) expect(value).toEqual(await storage.getItem(key))
})
