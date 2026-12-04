import { expect, test } from "bun:test"
import { readTables } from "../build/fallbacks.ts"
import { base128, writeWoff2 } from "./woff2.ts"

test("UIntBase128", () => {
  expect(base128(0)).toEqual([0])
  expect(base128(127)).toEqual([0x7f])
  expect(base128(128)).toEqual([0x81, 0x00])
  expect(base128(0x3fff)).toEqual([0xff, 0x7f])
  expect(base128(0xffffffff)).toEqual([0x8f, 0xff, 0xff, 0xff, 0x7f])
})

test("the header, the known-tag directory with the null transforms and 4-byte padding", () => {
  const head = new Uint8Array(54)
  const tables = new Map<string, Uint8Array>([
    ["head", head],
    ["glyf", new Uint8Array([1, 2, 3])],
    ["loca", new Uint8Array([0, 0, 0, 2])],
    ["Zzzz", new Uint8Array(130).fill(7)],
  ])
  const file = writeWoff2(tables)
  const data = new DataView(file.buffer)
  expect(String.fromCharCode(...file.subarray(0, 4))).toBe("wOF2")
  expect(data.getUint32(4)).toBe(0x00010000)
  expect(data.getUint32(8)).toBe(file.byteLength)
  expect(file.byteLength % 4).toBe(0)
  expect(data.getUint16(12)).toBe(4)
  expect(data.getUint32(16)).toBe(12 + 16 * 4 + 56 + 4 + 4 + 132)
  expect(48 + 13 + data.getUint32(20)).toBeLessThanOrEqual(file.byteLength)
  expect([...file.subarray(48, 61)]).toEqual([
    63,
    0x5a,
    0x7a,
    0x7a,
    0x7a,
    0x81,
    0x02,
    10 | 0xc0,
    3,
    1,
    54,
    11 | 0xc0,
    4,
  ])
  const back = readTables(file)
  expect(back.get("glyf")!.transformed).toBe(false)
  expect(back.get("loca")!.transformed).toBe(false)
  expect(back.get("head")!.data.getUint16(16)).toBe(0x0800)
  expect([...new Uint8Array(back.get("Zzzz")!.data.buffer, back.get("Zzzz")!.data.byteOffset, 130)]).toEqual([
    ...tables.get("Zzzz")!,
  ])
})
