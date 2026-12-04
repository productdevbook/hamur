import { expect, test } from "bun:test"
import { QR_MAX_BYTES, qrLines, qrMatrix, reedSolomon } from "./qr.ts"

const FORMAT_M = [
  "101010000010010",
  "101000100100101",
  "101111001111100",
  "101101101001011",
  "100010111111001",
  "100000011001110",
  "100111110010111",
  "100101010100000",
]

const MASKS: Array<(x: number, y: number) => boolean> = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

/** Version 1 and 2 only: the modules that are not data. */
function isFunction(x: number, y: number, size: number): boolean {
  if ((x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8)) return true
  if (x === 6 || y === 6) return true
  return size === 25 && Math.abs(x - 18) <= 2 && Math.abs(y - 18) <= 2
}

function formatOf(modules: boolean[][]): string {
  const at = (x: number, y: number) => (modules[y]![x] ? "1" : "0")
  const size = modules.length
  const first = [
    at(8, 0),
    at(8, 1),
    at(8, 2),
    at(8, 3),
    at(8, 4),
    at(8, 5),
    at(8, 7),
    at(8, 8),
    at(7, 8),
    at(5, 8),
    at(4, 8),
    at(3, 8),
    at(2, 8),
    at(1, 8),
    at(0, 8),
  ]
  const second = [
    ...Array.from({ length: 8 }, (_, i) => at(size - 1 - i, 8)),
    ...Array.from({ length: 7 }, (_, i) => at(8, size - 7 + i)),
  ]
  expect(second.join("")).toBe(first.join(""))
  return first.reverse().join("")
}

/** Reads the one block of a version 1 or 2 code back: unmasks, collects the codewords, checks Reed-Solomon, returns the text. */
function decode(modules: boolean[][]): string {
  const size = modules.length
  const mask = FORMAT_M.indexOf(formatOf(modules))
  expect(mask).toBeGreaterThanOrEqual(0)
  const bits: number[] = []
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vertical = 0; vertical < size; vertical++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const y = ((right + 1) & 2) === 0 ? size - 1 - vertical : vertical
        if (!isFunction(x, y, size)) bits.push(modules[y]![x]! !== MASKS[mask]!(x, y) ? 1 : 0)
      }
    }
  }
  const bytes = Array.from({ length: Math.floor(bits.length / 8) }, (_, i) =>
    parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2),
  )
  const [data, ecc] = size === 21 ? [16, 10] : [28, 16]
  expect(bytes.slice(data, data + ecc)).toEqual(reedSolomon(bytes.slice(0, data), ecc))
  expect(bytes[0]! >> 4).toBe(0b0100)
  const length = ((bytes[0]! & 15) << 4) | (bytes[1]! >> 4)
  const text = Array.from({ length }, (_, i) => ((bytes[1 + i]! & 15) << 4) | (bytes[2 + i]! >> 4))
  return new TextDecoder().decode(new Uint8Array(text))
}

test("Reed-Solomon of the published HELLO WORLD example (thonky.com QR tutorial, 1-M) and the ISO/IEC 18004 Annex I example", () => {
  expect(reedSolomon([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], 10)).toEqual([
    196, 35, 39, 119, 235, 215, 231, 226, 93, 23,
  ])
  expect(reedSolomon([16, 32, 12, 86, 97, 128, 236, 17, 236, 17, 236, 17, 236, 17, 236, 17], 10)).toEqual([
    165, 36, 212, 193, 237, 54, 199, 135, 44, 85,
  ])
})

test("a version 2 code of a Network URL: finders, timing, dark module, a format word of the table, and the text read back", () => {
  const url = "http://192.168.1.20:3000/"
  const modules = qrMatrix(url)
  expect(modules.length).toBe(25)
  const row = (y: number, from: number, to: number) =>
    modules[y]!.slice(from, to)
      .map((dark) => (dark ? "1" : "0"))
      .join("")
  for (const [x, y] of [
    [0, 0],
    [18, 0],
    [0, 18],
  ] as const) {
    expect([0, 1, 2, 3, 4, 5, 6].map((dy) => row(y + dy, x, x + 7))).toEqual([
      "1111111",
      "1000001",
      "1011101",
      "1011101",
      "1011101",
      "1000001",
      "1111111",
    ])
  }
  expect(row(6, 8, 17)).toBe("101010101")
  expect(modules[17]![8]).toBe(true)
  expect(modules[18]![18]).toBe(true)
  expect(decode(modules)).toBe(url)
})

test("a version 1 code reads back, and 14 bytes is its capacity", () => {
  const url = "http://a.b:1/"
  expect(new TextEncoder().encode(url).length).toBe(13)
  expect(qrMatrix(url).length).toBe(21)
  expect(decode(qrMatrix(url))).toBe(url)
  expect(qrMatrix("a".repeat(14)).length).toBe(21)
  expect(qrMatrix("a".repeat(15)).length).toBe(25)
})

test("version 10 holds 213 bytes and 214 fail with the byte count", () => {
  expect(QR_MAX_BYTES).toBe(213)
  expect(qrMatrix("a".repeat(213)).length).toBe(57)
  expect(() => qrMatrix("a".repeat(214))).toThrow("--qr cannot encode a URL of 214 bytes")
  expect(() => qrMatrix("é".repeat(110))).toThrow("--qr cannot encode a URL of 220 bytes")
})

test("every version from 1 to 10 draws a code with a valid format word", () => {
  for (const [length, size] of [
    [14, 21],
    [26, 25],
    [42, 29],
    [62, 33],
    [84, 37],
    [106, 41],
    [122, 45],
    [152, 49],
    [180, 53],
    [213, 57],
  ] as const) {
    const modules = qrMatrix("b".repeat(length))
    expect(modules.length).toBe(size)
    expect(FORMAT_M).toContain(formatOf(modules))
  }
})

test("the terminal rows pair two module rows with half blocks and a light border", () => {
  const modules = qrMatrix("http://a.b:1/")
  const lines = qrLines("http://a.b:1/")
  expect(lines.length).toBe(Math.ceil((modules.length + 8) / 2))
  expect(new Set(lines.map((line) => [...line].length))).toEqual(new Set([modules.length + 8]))
  expect(lines[0]).toBe("█".repeat(modules.length + 8))
  expect(lines.join("")).toMatch(/^[▀▄█ ]+$/)
})
