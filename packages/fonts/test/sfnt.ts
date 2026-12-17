import { brotliCompressSync, deflateSync } from "node:zlib"

export interface TestFont {
  unitsPerEm: number
  ascender: number
  descender: number
  lineGap: number
  /** `hhea.numberOfHMetrics` advances; a glyph past the last takes the last. */
  advances: number[]
  /** Glyph 1 is the space, glyphs 2 – 27 are `a`–`z`. */
  numGlyphs: number
  cmap: "format4" | "format12" | "none" | "empty" | "space"
}

class Writer {
  private bytes: number[] = []
  u8(value: number): this {
    this.bytes.push(value & 0xff)
    return this
  }
  u16(value: number): this {
    return this.u8(value >> 8).u8(value)
  }
  u32(value: number): this {
    return this.u16(value >>> 16).u16(value & 0xffff)
  }
  tag(tag: string): this {
    for (const char of tag) this.u8(char.charCodeAt(0))
    return this
  }
  zeros(count: number): this {
    for (let i = 0; i < count; i++) this.u8(0)
    return this
  }
  done(): Uint8Array {
    return new Uint8Array(this.bytes)
  }
}

function cmapFormat4(maps: "all" | "space" | "none" = "all"): Uint8Array {
  const sentinel = { start: 0xffff, end: 0xffff, delta: 1, range: 0 }
  const segments =
    maps === "none"
      ? [sentinel]
      : maps === "space"
        ? [{ start: 32, end: 32, delta: 0, range: 4 }, sentinel]
        : [{ start: 32, end: 32, delta: 0, range: 6 }, { start: 97, end: 122, delta: 2 - 97, range: 0 }, sentinel]
  const body = new Writer()
    .u16(4)
    .u16(16 + 8 * segments.length + 2)
    .u16(0)
    .u16(2 * segments.length)
    .u16(4)
    .u16(1)
    .u16(2)
  for (const segment of segments) body.u16(segment.end)
  body.u16(0)
  for (const segment of segments) body.u16(segment.start)
  for (const segment of segments) body.u16(segment.delta & 0xffff)
  for (const segment of segments) body.u16(segment.range)
  body.u16(1)
  return concat([new Writer().u16(0).u16(1).u16(3).u16(1).u32(12).done(), body.done()])
}

function cmapFormat12(): Uint8Array {
  const groups = [
    [32, 32, 1],
    [97, 122, 2],
  ] as const
  const body = new Writer()
    .u16(12)
    .u16(0)
    .u32(16 + 12 * groups.length)
    .u32(0)
    .u32(groups.length)
  for (const [start, end, glyph] of groups) body.u32(start).u32(end).u32(glyph)
  const symbol = new Writer()
    .u16(4)
    .u16(24)
    .u16(0)
    .u16(2)
    .u16(2)
    .u16(0)
    .u16(0)
    .u16(0xffff)
    .u16(0)
    .u16(0xffff)
    .u16(1)
    .u16(0)
    .done()
  const header = new Writer()
    .u16(0)
    .u16(2)
    .u16(3)
    .u16(0)
    .u32(20)
    .u16(3)
    .u16(10)
    .u32(20 + symbol.byteLength)
    .done()
  return concat([header, symbol, body.done()])
}

export function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.byteLength
  }
  return out
}

/** The tables of a font with glyphs `.notdef`, space and `a`–`z`, by tag. */
export function fontTables(font: TestFont): Map<string, Uint8Array> {
  const head = new Writer()
    .u32(0x00010000)
    .u32(0x00010000)
    .u32(0)
    .u32(0x5f0f3cf5)
    .u16(0)
    .u16(font.unitsPerEm)
    .zeros(30)
    .u16(0)
    .u16(0)
    .done()
  const hhea = new Writer()
    .u32(0x00010000)
    .u16(font.ascender)
    .u16(font.descender)
    .u16(font.lineGap)
    .zeros(24)
    .u16(font.advances.length)
    .done()
  const maxp = new Writer().u32(0x00005000).u16(font.numGlyphs).done()
  const hmtx = new Writer()
  for (const advance of font.advances) hmtx.u16(advance).u16(0)
  hmtx.zeros(2 * (font.numGlyphs - font.advances.length))
  const tables = new Map<string, Uint8Array>([
    ["head", head],
    ["hhea", hhea],
    ["maxp", maxp],
    ["hmtx", hmtx.done()],
  ])
  if (font.cmap === "format4") tables.set("cmap", cmapFormat4())
  if (font.cmap === "format12") tables.set("cmap", cmapFormat12())
  if (font.cmap === "empty") tables.set("cmap", cmapFormat4("none"))
  if (font.cmap === "space") tables.set("cmap", cmapFormat4("space"))
  return tables
}

const pad = (bytes: Uint8Array): Uint8Array =>
  bytes.byteLength % 4 === 0 ? bytes : concat([bytes, new Uint8Array(4 - (bytes.byteLength % 4))])

export function sfnt(tables: Map<string, Uint8Array>, flavor = 0x00010000): Uint8Array {
  const tags = [...tables.keys()].sort()
  const header = new Writer().u32(flavor).u16(tags.length).u16(0).u16(0).u16(0)
  let offset = 12 + 16 * tags.length
  const data: Uint8Array[] = []
  for (const tag of tags) {
    const table = tables.get(tag)!
    header.tag(tag).u32(0).u32(offset).u32(table.byteLength)
    data.push(pad(table))
    offset += pad(table).byteLength
  }
  return concat([header.done(), ...data])
}

export function woff(tables: Map<string, Uint8Array>): Uint8Array {
  const tags = [...tables.keys()].sort()
  const stored = tags.map((tag) => {
    const table = tables.get(tag)!
    const packed = new Uint8Array(deflateSync(table))
    return packed.byteLength < table.byteLength ? packed : table
  })
  const directory = new Writer()
  let offset = 44 + 20 * tags.length
  tags.forEach((tag, i) => {
    directory.tag(tag).u32(offset).u32(stored[i]!.byteLength).u32(tables.get(tag)!.byteLength).u32(0)
    offset += pad(stored[i]!).byteLength
  })
  const header = new Writer()
    .tag("wOFF")
    .u32(0x00010000)
    .u32(offset)
    .u16(tags.length)
    .u16(0)
    .u32(0)
    .u16(1)
    .u16(0)
    .u32(0)
    .u32(0)
    .u32(0)
    .u32(0)
    .u32(0)
    .done()
  return concat([header, directory.done(), ...stored.map(pad)])
}

const KNOWN: Record<string, number> = { cmap: 0, head: 1, hhea: 2, hmtx: 3, maxp: 4, glyf: 10, loca: 11 }

function base128(writer: Writer, value: number): void {
  const bytes: number[] = []
  do {
    bytes.unshift(value & 0x7f)
    value = Math.floor(value / 128)
  } while (value > 0)
  bytes.forEach((byte, i) => writer.u8(i < bytes.length - 1 ? byte | 0x80 : byte))
}

/**
 * WOFF2 with an unknown tag first, a transformed `glyf` and `loca` (their stream lengths differ from their original
 * lengths) and, with `transformHmtx`, `hmtx` in transform version 1 with both left side bearing arrays left out.
 */
export function woff2(tables: Map<string, Uint8Array>, transformHmtx: boolean): Uint8Array {
  const entries: Array<{ tag: string; version: number; original: number; stream: Uint8Array; transformed: boolean }> = [
    { tag: "TEST", version: 0, original: 7, stream: new Uint8Array(7).fill(9), transformed: false },
  ]
  for (const [tag, table] of tables) {
    if (tag === "hmtx" && transformHmtx) {
      const metrics = new DataView(tables.get("hhea")!.buffer).getUint16(34)
      const advances = new Writer().u8(0x03)
      for (let i = 0; i < metrics; i++) advances.u16(new DataView(table.buffer).getUint16(4 * i))
      entries.push({ tag, version: 1, original: table.byteLength, stream: advances.done(), transformed: true })
    } else {
      entries.push({ tag, version: 0, original: table.byteLength, stream: table, transformed: false })
    }
  }
  entries.push({ tag: "glyf", version: 0, original: 100, stream: new Uint8Array(12).fill(3), transformed: true })
  entries.push({ tag: "loca", version: 0, original: 58, stream: new Uint8Array(0), transformed: true })
  const directory = new Writer()
  for (const entry of entries) {
    const known = KNOWN[entry.tag]
    directory.u8((known ?? 63) | (entry.version << 6))
    if (known === undefined) directory.tag(entry.tag)
    base128(directory, entry.original)
    if (entry.transformed) base128(directory, entry.stream.byteLength)
  }
  const compressed = new Uint8Array(brotliCompressSync(concat(entries.map((entry) => entry.stream))))
  const dir = directory.done()
  const length = 48 + dir.byteLength + compressed.byteLength
  const header = new Writer()
    .tag("wOF2")
    .u32(0x00010000)
    .u32(length)
    .u16(entries.length)
    .u16(0)
    .u32(0)
    .u32(compressed.byteLength)
    .u16(1)
    .u16(0)
    .u32(0)
    .u32(0)
    .u32(0)
    .u32(0)
    .u32(0)
    .done()
  return concat([header, dir, compressed])
}
