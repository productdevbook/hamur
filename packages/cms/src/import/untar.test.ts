import { expect, test } from "bun:test"
import { tar, type TarFile } from "../server/tar.ts"
import { tarBytes, untar } from "./untar.ts"

type Bytes = Uint8Array<ArrayBuffer>

const encoder = new TextEncoder()
const fail = (problem: string) => new Error(problem)

const textFile = (name: string, text: string): TarFile => {
  const bytes = encoder.encode(text)
  return { name, size: bytes.length, body: [bytes] }
}

async function archive(...files: TarFile[]): Promise<Bytes> {
  async function* each() {
    yield* files
  }
  return new Blob(await Array.fromAsync(tar(each(), new Date(0)))).bytes()
}

async function* inParts(bytes: Bytes, size: number): AsyncGenerator<Bytes, void> {
  for (let at = 0; at < bytes.length; at += size) yield bytes.subarray(at, at + size)
}

async function unpacked(chunks: AsyncIterable<Bytes>): Promise<Array<[name: string, text: string]>> {
  const files: Array<[string, string]> = []
  for await (const { name, body } of untar(chunks, fail))
    files.push([name, await new Blob(await Array.fromAsync(body, (part) => part.slice())).text()])
  return files
}

/** The archive with the byte at `at` of its first header as `value`, and the checksum that then is right. */
function changed(bytes: Bytes, at: number, value: string): Bytes {
  const made = bytes.slice()
  made.set(encoder.encode(value), at)
  made.fill(32, 148, 156)
  const sum = made.subarray(0, 512).reduce((all, byte) => all + byte, 0)
  made.set(encoder.encode(`${sum.toString(8).padStart(6, "0")}\0 `), 148)
  return made
}

const FILES: Array<[string, string]> = [
  ["a.txt", "a"],
  ["empty.txt", ""],
  [`${"folder/".repeat(20)}deep.md`, "deep"],
  ["münchen.md", "grüß"],
  ["block.bin", "x".repeat(1024)],
]

test("reads what the export writes, in chunks of any size, plain or packed, and passes over what nobody reads", async () => {
  const bytes = await archive(...FILES.map(([name, text]) => textFile(name, text)))
  for (const size of [1, 511, 512, 700, bytes.length]) expect(await unpacked(inParts(bytes, size))).toEqual(FILES)
  for (const file of [new Blob([bytes]), new Blob([Bun.gzipSync(bytes)])])
    expect(await unpacked(tarBytes(file, fail))).toEqual(FILES)
  const names: string[] = []
  for await (const { name } of untar(inParts(bytes, 300), fail)) names.push(name)
  expect(names).toEqual(FILES.map(([name]) => name))
})

test("refuses a path that leaves the archive, and a link", async () => {
  for (const name of ["../a", "/etc/passwd", "a/../../b", "a\\..\\..\\b", "./../a"])
    await expect(unpacked(inParts(await archive(textFile(name, "a")), 512))).rejects.toThrow(
      `holds ${JSON.stringify(name)}, a path outside the archive`,
    )
  const plain = await archive(textFile("a", ""))
  for (const type of ["1", "2", "3", "6"])
    await expect(unpacked(inParts(changed(plain, 156, type), 512))).rejects.toThrow(
      'holds "a", which is a link or something else that is no file',
    )
  expect(await unpacked(inParts(changed(plain, 156, "5"), 512))).toEqual([])
})

test("refuses an archive that is cut short at any place, has a wrong checksum or goes on after its end", async () => {
  const bytes = await archive(textFile("a.txt", "a"), textFile("b.txt", "b"))
  for (const length of [0, 100, 512, 513, 1024, 1500, bytes.length - 1024, bytes.length - 512, bytes.length - 1])
    await expect(unpacked(inParts(bytes.slice(0, length), 512))).rejects.toThrow("is cut short")
  const flipped = bytes.slice()
  flipped[0] = 98
  await expect(unpacked(inParts(flipped, 512))).rejects.toThrow("a header of it has a wrong checksum")
  await expect(unpacked(inParts(encoder.encode("no archive".repeat(100)), 512))).rejects.toThrow("or no archive")
  const longer = new Uint8Array(bytes.length + 10_240)
  longer.set(bytes)
  expect(await unpacked(inParts(longer, 512))).toHaveLength(2)
  longer[longer.length - 1] = 1
  await expect(unpacked(inParts(longer, 512))).rejects.toThrow("goes on after its end")
  const packed = Bun.gzipSync(bytes)
  await expect(unpacked(tarBytes(new Blob([packed.slice(0, -6)]), fail))).rejects.toThrow("is damaged or cut short")
})

test("refuses a pax record that names more bytes than there are, or ends without its line feed", async () => {
  for (const record of ["99 path=tables/cms_entries.jsonl\n", "9 path=ab"]) {
    const bytes = changed(await archive(textFile("pax", record), textFile("a", "a")), 156, "x")
    await expect(unpacked(inParts(bytes, 512))).rejects.toThrow("is damaged")
  }
})

test("reads no endless archive to its end, and holds no header of any length", async () => {
  async function* endless() {
    for (;;) yield new Uint8Array(65_536)
  }
  await expect(unpacked(endless())).rejects.toThrow("goes on after its end")
  const long = changed(await archive(textFile("a", "x".repeat(70_000))), 156, "x")
  await expect(unpacked(inParts(long, 512))).rejects.toThrow("a header of it is too long")
})
