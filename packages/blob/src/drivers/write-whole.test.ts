import { expect, test } from "bun:test"
import { writeWhole } from "./write-whole.ts"

/** A file that takes at most `most` bytes a write and `room` in all, as a full disk does. */
const fileOf = (most: number, room = Infinity) => {
  const taken: number[] = []
  const write = async (chunk: Uint8Array, at: number, length: number) => {
    const bytesWritten = Math.min(most, length, room - taken.length)
    taken.push(...chunk.subarray(at, at + bytesWritten))
    return { bytesWritten, buffer: chunk }
  }
  return { taken, handle: { write } as unknown as Parameters<typeof writeWhole>[0] }
}

test("a write that takes a part of the bytes is followed by one for the rest", async () => {
  const { taken, handle } = fileOf(3)
  await writeWhole(handle, new Uint8Array([1, 2, 3, 4, 5, 6, 7]))
  expect(taken).toEqual([1, 2, 3, 4, 5, 6, 7])
})

test("a file that takes no more bytes fails the write", async () => {
  const { handle } = fileOf(3, 4)
  await expect(writeWhole(handle, new Uint8Array(7))).rejects.toThrow("The file system took no more bytes")
})
