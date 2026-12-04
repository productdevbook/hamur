import { expect, test } from "bun:test"
import { readCmap } from "../build/fallbacks.ts"
import { writeCmap } from "./cmap.ts"

const read = (bytes: Uint8Array) => readCmap({ data: new DataView(bytes.buffer), transformed: false })

test("format 4 alone maps a BMP text, runs and gaps included", () => {
  const bytes = writeCmap([
    [0x48, 1],
    [0x65, 2],
    [0x6c, 3],
    [0x6d, 4],
    [0x6f, 6],
    [0xe9, 5],
  ])
  const data = new DataView(bytes.buffer)
  expect(data.getUint16(2)).toBe(1)
  expect([data.getUint16(4), data.getUint16(6), data.getUint16(data.getUint32(8))]).toEqual([3, 1, 4])
  const glyphOf = read(bytes)
  expect([0x48, 0x65, 0x6c, 0x6d, 0x6f, 0xe9].map(glyphOf)).toEqual([1, 2, 3, 4, 6, 5])
  for (const missing of [0x20, 0x49, 0x6e, 0xffff]) expect(glyphOf(missing)).toBe(0)
})

test("a code point above U+FFFF adds format 12 under (3, 10) beside format 4", () => {
  const bytes = writeCmap([
    [0x41, 1],
    [0x1f600, 2],
    [0x1f601, 3],
  ])
  const data = new DataView(bytes.buffer)
  expect(data.getUint16(2)).toBe(2)
  expect([data.getUint16(12), data.getUint16(14), data.getUint16(data.getUint32(16))]).toEqual([3, 10, 12])
  const glyphOf = read(bytes)
  expect([0x41, 0x1f600, 0x1f601, 0x1f602].map(glyphOf)).toEqual([1, 2, 3, 0])
})
