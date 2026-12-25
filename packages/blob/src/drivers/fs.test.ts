import { afterAll, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createBlobStore } from "../runtime/store.ts"
import { openFsDriver } from "./fs.ts"
import { blobSuite } from "./suite.ts"

const dirs: string[] = []
afterAll(async () => {
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
})

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-blob-"))
  dirs.push(dir)
  return dir
}

const fsStore = (base: string) => {
  const driver = openFsDriver({ driver: "fs", base }, () => undefined)
  return createBlobStore(async () => driver)
}

blobSuite("fs", { make: async () => fsStore(await tempDir()) })

test("fs keeps metadata at meta/<pathname>.json naming its object file objects/<pathname>.<id>.data; a put replaces both", async () => {
  const base = await tempDir()
  const blob = fsStore(base)
  const stored = await blob.put("a b/..x.txt", "hi", { customMetadata: { k: "v" } })
  const meta = JSON.parse(await readFile(join(base, "meta", "a%20b", "%2E%2Ex%2Etxt.json"), "utf8"))
  expect(meta).toEqual({
    id: expect.stringMatching(/^[0-9a-f]{32}$/),
    contentType: "text/plain; charset=utf-8",
    size: 2,
    etag: stored.etag,
    uploadedAt: stored.uploadedAt.toISOString(),
    customMetadata: { k: "v" },
  })
  expect(await readdir(join(base, "objects", "a%20b"))).toEqual([`%2E%2Ex%2Etxt.${meta.id}.data`])
  expect(stored.etag).toBe('"2-8f434346648f6b96"')
  await blob.put("a b/..x.txt", "again")
  expect(await readdir(join(base, "objects", "a%20b"))).toHaveLength(1)
  expect(await readdir(join(base, "tmp"))).toEqual([])
  await blob.delete("a b/..x.txt")
  expect([await readdir(join(base, "objects", "a%20b")), await readdir(join(base, "meta", "a%20b"))]).toEqual([[], []])
})

test("get retries when a replacement removes the selected object before it opens", async () => {
  const base = await tempDir()
  const blob = fsStore(base)
  await blob.put("item", "before")
  const prototype = Object.getPrototypeOf(Bun.file(join(base, "item"))) as Bun.BunFile
  const exists = spyOn(prototype, "exists").mockImplementationOnce(async () => {
    await blob.put("item", "after")
    return false
  })
  try {
    expect(await (await blob.get("item"))?.text()).toBe("after")
  } finally {
    exists.mockRestore()
  }
})

test("a published replacement succeeds and the next put retries old object cleanup", async () => {
  const base = await tempDir()
  const blob = fsStore(base)
  await blob.put("item", "before")
  const [name] = await readdir(join(base, "objects"))
  const old = join(base, "objects", name!)
  await rm(old)
  await mkdir(old)
  const stored = await blob.put("item", "after")
  expect((await blob.head("item"))?.etag).toBe(stored.etag)
  expect(await (await blob.get("item"))?.text()).toBe("after")
  await rm(old, { recursive: true })
  await Bun.write(old, "before")
  await blob.put("other", "next")
  expect(await Bun.file(old).exists()).toBe(false)
})

test("a delete that could not remove the object file is done by the next one", async () => {
  const base = await tempDir()
  const blob = fsStore(base)
  await blob.put("a.txt", "hi")
  const [name] = await readdir(join(base, "objects"))
  const object = join(base, "objects", name!)
  await rm(object)
  await mkdir(join(object, "held"), { recursive: true })
  await expect(blob.delete("a.txt")).rejects.toThrow()
  await rm(object, { recursive: true })
  await Bun.write(object, "hi")
  await blob.delete("a.txt")
  expect([await readdir(join(base, "objects")), await readdir(join(base, "meta"))]).toEqual([[], []])
})

test("a failed metadata rename removes both staged files and keeps the previous object", async () => {
  const base = await tempDir()
  const blob = fsStore(base)
  await blob.put("held", "before")
  const previous = await readdir(join(base, "objects"))
  const meta = join(base, "meta", "held.json")
  const contents = await readFile(meta)
  await rm(meta)
  await mkdir(meta)
  await expect(blob.put("held", "after")).rejects.toThrow()
  expect(await readdir(join(base, "objects"))).toEqual(previous)
  expect(await readdir(join(base, "tmp"))).toEqual([])
  await rm(meta, { recursive: true })
  await Bun.write(meta, contents)
  expect(await (await blob.get("held"))?.text()).toBe("before")
})

test("racing puts to one pathname leave exactly the object file the metadata names", async () => {
  const base = await tempDir()
  const blob = fsStore(base)
  await Promise.all(Array.from({ length: 12 }, (_, at) => blob.put("race.txt", String(at).repeat(at + 1))))
  const { id } = JSON.parse(await readFile(join(base, "meta", "race%2Etxt.json"), "utf8"))
  expect(await readdir(join(base, "objects"))).toEqual([`race%2Etxt.${id}.data`])
  expect(await readdir(join(base, "tmp"))).toEqual([])
})

test("a stream fs is serving keeps the version it opened while a put replaces the pathname", async () => {
  const blob = fsStore(await tempDir())
  const first = "a".repeat(300 * 1024)
  await blob.put("long.txt", first)
  const response = await blob.serve({ request: new Request("http://x/") } as never, "long.txt")
  await blob.put("long.txt", "b".repeat(10))
  expect(await response.text()).toBe(first)
  expect(await (await blob.get("long.txt"))!.text()).toBe("b".repeat(10))
})

test("a segment too long for a file name is the pathname error, not ENAMETOOLONG", async () => {
  const blob = fsStore(await tempDir())
  const long = "ü".repeat(40)
  await expect(blob.put(`a/${long}`, "x")).rejects.toThrow(
    new TypeError(`Invalid blob pathname ${JSON.stringify(`a/${long}`)}`),
  )
  await expect(blob.put("x".repeat(201), "x")).rejects.toThrow("Invalid blob pathname")
  expect((await blob.put("x".repeat(200), "x")).size).toBe(1)
})

test("fs get is lazy: the Blob reads the file when it is read", async () => {
  const blob = fsStore(await tempDir())
  await blob.put("lazy.txt", "first")
  const got = await blob.get("lazy.txt")
  expect(got!.size).toBe(5)
  expect(await got!.text()).toBe("first")
})

test("an invalid cursor is a TypeError", async () => {
  const blob = fsStore(await tempDir())
  await expect(blob.list({ cursor: "%%%" })).rejects.toThrow('Invalid blob list cursor "%%%"')
})

test("presign is not available on fs", async () => {
  await expect(fsStore(await tempDir()).presign("a.txt", { method: "GET" })).rejects.toThrow(
    new Error("presign is not available on the fs driver; use serve(event, pathname), or the s3 driver"),
  )
})
