import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chunksOf, streamOf, tar, type TarFile } from "./tar.ts"

const encoder = new TextEncoder()
let dir: string
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "cms-tar-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

const textFile = (name: string, text: string): TarFile => {
  const bytes = encoder.encode(text)
  return { name, size: bytes.length, body: [bytes] }
}

async function* each(files: TarFile[]) {
  yield* files
}

test("the system's tar reads the archive: long names, names that are not ASCII, an empty file and one of several chunks", async () => {
  const files: Record<string, string> = {
    "a.txt": "a",
    "empty.txt": "",
    [`${"folder/".repeat(20)}deep.md`]: "deep",
    "münchen.md": "grüß",
    "block.bin": "x".repeat(512),
  }
  const chunks = [encoder.encode("one "), encoder.encode("two")]
  const given = Object.entries(files).map(([name, text]) => textFile(name, text))
  const archive = tar(each([...given, { name: "chunks.txt", size: 7, body: chunks }]), new Date("2026-12-18T00:00:00Z"))
  const path = join(dir, "a.tar.gz")
  await Bun.write(path, new Response(streamOf(archive).pipeThrough(new CompressionStream("gzip"))))
  const child = Bun.spawn(["tar", "-xzf", path, "-C", dir], { stderr: "pipe" })
  expect([await child.exited, await new Response(child.stderr).text()]).toEqual([0, ""])
  for (const [name, text] of Object.entries({ ...files, "chunks.txt": "one two" }))
    expect([name, await Bun.file(join(dir, name)).text()]).toEqual([name, text])
})

test("a body of another length than its header says fails the archive", async () => {
  const archive = streamOf(tar(each([{ name: "a", size: 2, body: [encoder.encode("abc")] }]), new Date()))
  const read = async () => {
    for await (const _ of chunksOf(archive));
  }
  await expect(read()).rejects.toThrow("a has 3 bytes where 2 were announced")
})
