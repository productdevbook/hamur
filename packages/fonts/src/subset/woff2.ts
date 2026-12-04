import { brotliCompressSync, constants } from "node:zlib"
import { WOFF2_TAGS } from "../build/fallbacks.ts"

const pad4 = (length: number): number => (length + 3) & ~3

/** UIntBase128: big-endian groups of 7 bits, the high bit set on every byte but the last, no leading zero byte. */
export function base128(value: number): number[] {
  const bytes: number[] = []
  do {
    bytes.unshift(value & 0x7f)
    value = Math.floor(value / 128)
  } while (value > 0)
  return bytes.map((byte, i) => (i < bytes.length - 1 ? byte | 0x80 : byte))
}

/**
 * WOFF2 of a TrueType font's tables: every table under its null transform (version 3 for `glyf` and `loca`, 0 for the
 * others, so no `transformLength`), the table data concatenated in directory order and compressed with Brotli in font mode.
 */
export function writeWoff2(tables: Map<string, Uint8Array>): Uint8Array {
  const tags = [...tables.keys()].sort()
  const directory: number[] = []
  const data: Uint8Array[] = []
  let sfntSize = 12 + 16 * tags.length
  for (const tag of tags) {
    let table = tables.get(tag)!
    if (tag === "head") {
      table = table.slice()
      const head = new DataView(table.buffer)
      // The WOFF2 spec asks for bit 11 of head.flags, "font data is lossless converted", in every WOFF2 file.
      head.setUint16(16, head.getUint16(16) | 0x0800)
    }
    const known = WOFF2_TAGS.indexOf(tag)
    const version = tag === "glyf" || tag === "loca" ? 3 : 0
    directory.push((known === -1 ? 63 : known) | (version << 6))
    if (known === -1) for (let k = 0; k < 4; k++) directory.push(tag.charCodeAt(k))
    directory.push(...base128(table.byteLength))
    data.push(table)
    sfntSize += pad4(table.byteLength)
  }
  const stream = new Uint8Array(data.reduce((sum, table) => sum + table.byteLength, 0))
  let at = 0
  for (const table of data) {
    stream.set(table, at)
    at += table.byteLength
  }
  const compressed = brotliCompressSync(stream, {
    params: {
      [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT,
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_SIZE_HINT]: stream.byteLength,
    },
  })
  const headerSize = 48 + directory.length
  const length = pad4(headerSize + compressed.byteLength)
  const out = new Uint8Array(length)
  const header = new DataView(out.buffer)
  out.set([0x77, 0x4f, 0x46, 0x32], 0)
  header.setUint32(4, 0x00010000)
  header.setUint32(8, length)
  header.setUint16(12, tags.length)
  header.setUint32(16, sfntSize)
  header.setUint32(20, compressed.byteLength)
  header.setUint16(24, 1)
  out.set(directory, 48)
  out.set(compressed, headerSize)
  return out
}
