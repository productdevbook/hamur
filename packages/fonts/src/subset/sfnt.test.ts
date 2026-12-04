import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { readCmap, readFontMetrics, readTables, type Table } from "../build/fallbacks.ts"
import { fontTables, woff, woff2 as transformedWoff2 } from "../../test/sfnt.ts"
import { components, glyphOffsets } from "./glyf.ts"
import { AUTOHINT_LATIN, checksum, subsetFont, subsetKern, writeSfnt } from "./sfnt.ts"
import { writeWoff2 } from "./woff2.ts"

// Poppins Regular, google/fonts ofl/poppins, SIL OFL 1.1 (tests/fixtures/Poppins-OFL.txt); TrueType outlines, 1060 glyphs, 230 of them composite.
const FONT = new Uint8Array(readFileSync(join(import.meta.dir, "../../test/fixtures/Poppins-Regular.ttf")))

const bytesOf = (table: Table): Uint8Array =>
  new Uint8Array(table.data.buffer, table.data.byteOffset, table.data.byteLength)

function open(bytes: Uint8Array) {
  const tables = readTables(bytes)
  const need = (tag: string): Table => tables.get(tag)!
  const numGlyphs = need("maxp").data.getUint16(4)
  const glyf = bytesOf(need("glyf"))
  const offsets = glyphOffsets(bytesOf(need("loca")), need("head").data.getInt16(50), numGlyphs, glyf.byteLength)
  const hmtx = need("hmtx").data
  const metrics = need("hhea").data.getUint16(34)
  return {
    tables,
    numGlyphs,
    metrics,
    glyphOf: readCmap(tables.get("cmap")),
    glyph: (id: number) => glyf.subarray(offsets[id]!, offsets[id + 1]!),
    advance: (id: number) => hmtx.getUint16(4 * Math.min(id, metrics - 1)),
    bearing: (id: number) =>
      id < metrics ? hmtx.getInt16(4 * id + 2) : hmtx.getInt16(4 * metrics + 2 * (id - metrics)),
  }
}

const glyfTables = (bytes: Uint8Array, text: string): Map<string, Uint8Array> => {
  const result = subsetFont(bytes, text)
  if (result.outlines !== "glyf") throw new Error(`not cut: ${result.outlines}`)
  return result.tables
}

/** The subset's glyph data starts with the original's (its own padding aside) and only zeros follow. */
function expectSameOutline(subset: Uint8Array, original: Uint8Array): void {
  const own = components(original).length > 0 ? 10 : original.byteLength
  expect([...subset.subarray(0, own)]).toEqual([...original.subarray(0, own)])
  expect(subset.subarray(original.byteLength).every((byte) => byte === 0)).toBe(true)
}

const original = open(FONT)

/** The glyphs a glyph of the original font is drawn from, itself included, components resolved recursively. */
function drawnFrom(glyph: number, found = new Set<number>()): Set<number> {
  found.add(glyph)
  for (const part of components(original.glyph(glyph))) if (!found.has(part.glyph)) drawnFrom(part.glyph, found)
  return found
}

/** The glyphs a subset to `text` holds: glyph 0 and every glyph its characters and the autohinter's Latin characters are drawn from. */
const keptFor = (text: string): Set<number> =>
  new Set([
    0,
    ...[...text, ...AUTOHINT_LATIN]
      .map((char) => original.glyphOf(char.codePointAt(0)!))
      .filter((glyph) => glyph > 0)
      .flatMap((glyph) => [...drawnFrom(glyph)]),
  ])

describe('a subset of a real TrueType font to "Hello"', () => {
  const tables = glyfTables(FONT, "Hello")
  const ttf = writeSfnt(tables)
  const subset = open(ttf)

  test("is under 10 % of the original as WOFF2", () => {
    expect(writeWoff2(tables).byteLength).toBeLessThan(FONT.byteLength * 0.1)
  })

  test("the cmap maps H, e, l and o, each to its own glyph, the autohinter's Latin characters, and nothing else", () => {
    const glyphs = [..."Helo"].map((char) => subset.glyphOf(char.codePointAt(0)!))
    expect(new Set(glyphs).size).toBe(4)
    for (const glyph of glyphs) expect(glyph).toBeGreaterThan(0)
    for (const char of AUTOHINT_LATIN)
      expect(subset.glyphOf(char.codePointAt(0)!) > 0, char).toBe(original.glyphOf(char.codePointAt(0)!) > 0)
    for (const char of "Aamnw !") expect(subset.glyphOf(char.codePointAt(0)!), char).toBe(0)
  })

  test("glyph 0 and each character keep their outline, advance and side bearing", () => {
    expectSameOutline(subset.glyph(0), original.glyph(0))
    expect(subset.advance(0)).toBe(original.advance(0))
    for (const char of "Helo") {
      const from = original.glyphOf(char.codePointAt(0)!)
      const to = subset.glyphOf(char.codePointAt(0)!)
      expectSameOutline(subset.glyph(to), original.glyph(from))
      expect(subset.advance(to)).toBe(original.advance(from))
      expect(subset.bearing(to)).toBe(original.bearing(from))
    }
  })

  test("maxp, hhea, hmtx, loca and head agree on the glyph count", () => {
    const { numGlyphs, metrics } = subset
    expect(numGlyphs).toBe(keptFor("Hello").size)
    expect(metrics).toBeGreaterThan(0)
    expect(metrics).toBeLessThanOrEqual(numGlyphs)
    expect(tables.get("hmtx")!.byteLength).toBe(4 * metrics + 2 * (numGlyphs - metrics))
    const format = subset.tables.get("head")!.data.getInt16(50)
    expect(format).toBe(0)
    expect(tables.get("loca")!.byteLength).toBe(2 * (numGlyphs + 1))
  })

  test("the reader reads its metrics", () => {
    const metrics = readFontMetrics(ttf)!
    const full = readFontMetrics(FONT)!
    expect(metrics).toMatchObject({
      unitsPerEm: full.unitsPerEm,
      ascender: full.ascender,
      descender: full.descender,
      lineGap: full.lineGap,
    })
  })

  test("every table checksum and head.checkSumAdjustment are valid", () => {
    const data = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength)
    const count = data.getUint16(4)
    for (let i = 0; i < count; i++) {
      const record = 12 + 16 * i
      const tag = String.fromCharCode(...ttf.subarray(record, record + 4))
      const table = ttf.slice(data.getUint32(record + 8), data.getUint32(record + 8) + data.getUint32(record + 12))
      if (tag === "head") new DataView(table.buffer).setUint32(8, 0)
      expect(data.getUint32(record + 4), tag).toBe(checksum(table))
      expect(data.getUint32(record + 8) % 4, tag).toBe(0)
    }
    expect(checksum(ttf)).toBe(0xb1b0afba)
  })

  test("keeps name, OS/2, head, hhea and maxp; drops the tables that name glyphs; post has no glyph names", () => {
    for (const tag of ["name", "OS/2", "head", "hhea", "maxp", "cmap", "glyf", "loca", "hmtx"])
      expect(tables.has(tag), tag).toBe(true)
    for (const tag of ["GPOS", "GSUB", "GDEF", "kern", "hdmx"]) expect(tables.has(tag), tag).toBe(false)
    expect([...tables.get("name")!]).toEqual([...bytesOf(original.tables.get("name")!)])
    const post = new DataView(tables.get("post")!.buffer)
    expect(post.byteLength).toBe(32)
    expect(post.getUint32(0)).toBe(0x00030000)
  })

  test("WOFF2 holds the same tables", () => {
    const back = readTables(writeWoff2(tables))
    expect([...back.keys()].sort()).toEqual([...tables.keys()].sort())
    for (const [tag, table] of tables) {
      const read = bytesOf(back.get(tag)!)
      if (tag === "head")
        expect(new DataView(read.buffer, read.byteOffset).getUint16(16)).toBe(
          new DataView(table.buffer).getUint16(16) | 0x0800,
        )
      else expect([...read], tag).toEqual([...table])
    }
  })
})

test("a composite glyph keeps its parts, renumbered", () => {
  const char = [..."ÀÁÂÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÖÙÚÛÜàáâäåçèéêëìíîïñòóôöùúûüÿ"].find(
    (candidate) => components(original.glyph(original.glyphOf(candidate.codePointAt(0)!))).length > 0,
  )
  expect(char, "the test font has an accented letter built from components").toBeDefined()
  const from = original.glyphOf(char!.codePointAt(0)!)
  const subset = open(writeSfnt(glyfTables(FONT, char!)))
  const to = subset.glyphOf(char!.codePointAt(0)!)
  const before = components(original.glyph(from))
  const after = components(subset.glyph(to))
  expect(after.map((part) => part.at)).toEqual(before.map((part) => part.at))
  const expected = original.glyph(from).slice()
  for (const part of after) new DataView(expected.buffer).setUint16(part.at, part.glyph)
  expect([...subset.glyph(to).subarray(0, expected.byteLength)]).toEqual([...expected])
  expect(subset.numGlyphs).toBe(keptFor(char!).size)
  after.forEach((part, i) => {
    expect(part.glyph).toBeLessThan(subset.numGlyphs)
    expectSameOutline(subset.glyph(part.glyph), original.glyph(before[i]!.glyph))
    expect(subset.advance(part.glyph)).toBe(original.advance(before[i]!.glyph))
  })
})

test("a WOFF of the font and a WOFF2 with null-transformed glyf give the same subset as the TTF", () => {
  const sourceTables = new Map([...original.tables].map(([tag, table]) => [tag, bytesOf(table)]))
  const fromTtf = glyfTables(FONT, "Hello")
  for (const bytes of [woff(sourceTables), writeWoff2(sourceTables)]) {
    const tables = glyfTables(bytes, "Hello")
    for (const tag of ["cmap", "glyf", "loca", "hmtx", "maxp", "hhea"])
      expect([...tables.get(tag)!], tag).toEqual([...fromTtf.get(tag)!])
  }
})

test("a WOFF2 whose glyf is transformed is not read", () => {
  const tables = fontTables({
    unitsPerEm: 1000,
    ascender: 900,
    descender: -250,
    lineGap: 0,
    advances: [500, 200, 600],
    numGlyphs: 28,
    cmap: "format4",
  })
  expect(() => subsetFont(transformedWoff2(tables, false), "a")).toThrow("a transformed glyf is not read")
})

test("CFF outlines and a gvar table are not cut", () => {
  const tables = fontTables({
    unitsPerEm: 1000,
    ascender: 900,
    descender: -250,
    lineGap: 0,
    advances: [500],
    numGlyphs: 28,
    cmap: "format4",
  })
  expect(subsetFont(woff(new Map([...tables, ["CFF ", new Uint8Array(8)]])), "a")).toEqual({ outlines: "cff" })
  expect(subsetFont(woff(new Map([...tables, ["gvar", new Uint8Array(8)]])), "a")).toEqual({ outlines: "gvar" })
})

test("a format 0 kern table keeps the pairs of kept glyphs, renumbered and sorted; other subtables go", () => {
  const pairs = [
    [5, 9, -40],
    [9, 5, -20],
    [5, 7, 30],
    [12, 9, -10],
  ]
  const kern = new DataView(new ArrayBuffer(4 + 14 + 6 * pairs.length + 14))
  kern.setUint16(2, 2)
  kern.setUint16(6, 14 + 6 * pairs.length)
  kern.setUint16(8, 0x0001)
  kern.setUint16(10, pairs.length)
  pairs.forEach(([left, right, value], i) => {
    kern.setUint16(18 + 6 * i, left!)
    kern.setUint16(20 + 6 * i, right!)
    kern.setInt16(22 + 6 * i, value!)
  })
  const second = 4 + 14 + 6 * pairs.length
  kern.setUint16(second + 2, 14)
  kern.setUint16(second + 4, 0x0201)
  const out = new DataView(
    subsetKern(
      new Uint8Array(kern.buffer),
      new Map([
        [0, 0],
        [5, 2],
        [9, 1],
      ]),
    )!.buffer,
  )
  expect([out.getUint16(0), out.getUint16(2)]).toEqual([0, 1])
  expect([out.getUint16(6), out.getUint16(8), out.getUint16(10)]).toEqual([14 + 12, 1, 2])
  expect([out.getUint16(12), out.getUint16(14), out.getUint16(16)]).toEqual([12, 1, 0])
  expect([
    out.getUint16(18),
    out.getUint16(20),
    out.getInt16(22),
    out.getUint16(24),
    out.getUint16(26),
    out.getInt16(28),
  ]).toEqual([1, 2, -20, 2, 1, -40])
  expect(
    subsetKern(
      new Uint8Array(kern.buffer),
      new Map([
        [0, 0],
        [7, 1],
      ]),
    ),
  ).toBeUndefined()
})
