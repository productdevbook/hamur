import { readCmap, readTables, type Table } from "../build/fallbacks.ts"
import { writeCmap } from "./cmap.ts"
import { glyphClosure, glyphOffsets, subsetGlyf } from "./glyf.ts"

export type SubsetResult =
  { outlines: "cff" } | { outlines: "gvar" } | { outlines: "glyf"; tables: Map<string, Uint8Array> }

// Tables that name no glyph id; every other table not rebuilt here (GPOS, GSUB, GDEF, hdmx, vmtx, …) is dropped.
const KEPT = new Set(["name", "OS/2", "cvt ", "fpgm", "prep", "gasp"])

// FreeType's Latin autohinter (Chrome's slight hinting) sets its blue zones from these characters in the cmap, so without them the kept glyphs hint differently: afblue.dat AF_BLUE_STRINGSET_LATN and the latn standard characters.
export const AUTOHINT_LATIN = ["THEZOCQS", "HEZLOCUS", "fijkdbh", "xzroesc", "pqgjy", "oO0"].join("")

const view = (bytes: Uint8Array): DataView => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
const pad4 = (length: number): number => (length + 3) & ~3
const bytesOf = (table: Table): Uint8Array =>
  new Uint8Array(table.data.buffer, table.data.byteOffset, table.data.byteLength)

/** The sum of a table's bytes as big-endian 32-bit words, the last word padded with zeros. */
export function checksum(bytes: Uint8Array): number {
  const data = view(bytes)
  const whole = bytes.byteLength & ~3
  let sum = 0
  for (let at = 0; at < whole; at += 4) sum = (sum + data.getUint32(at)) >>> 0
  if (whole < bytes.byteLength) {
    const last = new Uint8Array(4)
    last.set(bytes.subarray(whole))
    sum = (sum + view(last).getUint32(0)) >>> 0
  }
  return sum
}

/** A TrueType file of `tables`, each 4-byte aligned, with its directory checksums and `head.checkSumAdjustment`. */
export function writeSfnt(tables: Map<string, Uint8Array>): Uint8Array {
  const tags = [...tables.keys()].sort()
  const count = tags.length
  const power = 2 ** Math.floor(Math.log2(count))
  let size = 12 + 16 * count
  const offsets = tags.map((tag) => {
    const at = size
    size += pad4(tables.get(tag)!.byteLength)
    return at
  })
  const out = new Uint8Array(size)
  const data = view(out)
  data.setUint32(0, 0x00010000)
  data.setUint16(4, count)
  data.setUint16(6, 16 * power)
  data.setUint16(8, Math.log2(power))
  data.setUint16(10, 16 * count - 16 * power)
  tags.forEach((tag, i) => {
    const table = tables.get(tag)!.slice()
    if (tag === "head") view(table).setUint32(8, 0)
    const record = 12 + 16 * i
    for (let k = 0; k < 4; k++) out[record + k] = tag.charCodeAt(k)
    data.setUint32(record + 4, checksum(table))
    data.setUint32(record + 8, offsets[i]!)
    data.setUint32(record + 12, table.byteLength)
    out.set(table, offsets[i]!)
  })
  const head = tags.indexOf("head")
  if (head >= 0) data.setUint32(offsets[head]! + 8, (0xb1b0afba - checksum(out)) >>> 0)
  return out
}

/** The format 0 subtables of a version 0 `kern` table with the pairs of kept glyphs, renumbered; `undefined` when none is left. */
export function subsetKern(kern: Uint8Array, id: ReadonlyMap<number, number>): Uint8Array | undefined {
  const data = view(kern)
  if (kern.byteLength < 4 || data.getUint16(0) !== 0) return undefined
  const subtables: Uint8Array[] = []
  let at = 4
  for (let i = 0; i < data.getUint16(2) && at + 14 <= kern.byteLength; i++) {
    const coverage = data.getUint16(at + 4)
    // A format 0 subtable's length field wraps above 65535 bytes in real fonts; its pair count does not.
    const length = coverage >> 8 === 0 ? 14 + 6 * data.getUint16(at + 6) : data.getUint16(at + 2)
    if (coverage >> 8 === 0) {
      const pairs: Array<[number, number, number]> = []
      for (let p = 0; p < data.getUint16(at + 6); p++) {
        const pair = at + 14 + 6 * p
        const left = id.get(data.getUint16(pair))
        const right = id.get(data.getUint16(pair + 2))
        if (left !== undefined && right !== undefined) pairs.push([left, right, data.getInt16(pair + 4)])
      }
      if (pairs.length > 0) {
        pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1])
        const out = new Uint8Array(14 + 6 * pairs.length)
        const write = view(out)
        const power = 2 ** Math.floor(Math.log2(pairs.length))
        write.setUint16(2, out.byteLength)
        write.setUint16(4, coverage)
        write.setUint16(6, pairs.length)
        write.setUint16(8, 6 * power)
        write.setUint16(10, Math.log2(power))
        write.setUint16(12, 6 * pairs.length - 6 * power)
        pairs.forEach(([left, right, value], p) => {
          write.setUint16(14 + 6 * p, left)
          write.setUint16(16 + 6 * p, right)
          write.setInt16(18 + 6 * p, value)
        })
        subtables.push(out)
      }
    }
    at += length
  }
  if (subtables.length === 0) return undefined
  const out = new Uint8Array(4 + subtables.reduce((sum, table) => sum + table.byteLength, 0))
  view(out).setUint16(2, subtables.length)
  let offset = 4
  for (const table of subtables) {
    out.set(table, offset)
    offset += table.byteLength
  }
  return out
}

/**
 * The tables of a TrueType font (TTF, WOFF, or WOFF2 with null-transformed `glyf`, `loca` and `hmtx`)
 * cut to glyph 0, the glyphs `text` maps to (with `AUTOHINT_LATIN` when `text` holds a Latin letter) and their composite parts, renumbered. A CFF font and a font with `gvar`
 * are not cut. Throws when the file cannot be read.
 */
export function subsetFont(bytes: Uint8Array, text: string): SubsetResult {
  const source = readTables(bytes)
  if (source.has("CFF ") || source.has("CFF2")) return { outlines: "cff" }
  if (source.has("gvar")) return { outlines: "gvar" }
  const table = (tag: string): Uint8Array => {
    const found = source.get(tag)
    if (!found) throw new Error(`no ${tag}`)
    if (found.transformed) throw new Error(`a transformed ${tag} is not read`)
    return bytesOf(found)
  }
  const head = table("head").slice()
  const hhea = table("hhea").slice()
  const maxp = table("maxp").slice()
  const hmtx = view(table("hmtx"))
  const glyf = table("glyf")
  const numGlyphs = view(maxp).getUint16(4)
  const offsets = glyphOffsets(table("loca"), view(head).getInt16(50), numGlyphs, glyf.byteLength)

  const glyphOf = readCmap(source.get("cmap"))
  const wanted = /\p{Script=Latin}/u.test(text) ? text + AUTOHINT_LATIN : text
  const mapped = [...new Set(Array.from(wanted, (char) => char.codePointAt(0)!))]
    .sort((a, b) => a - b)
    .map((codePoint) => [codePoint, glyphOf(codePoint)] as const)
    .filter(([, glyph]) => glyph > 0 && glyph < numGlyphs)
  const kept = glyphClosure(
    glyf,
    offsets,
    mapped.map(([, glyph]) => glyph),
  )
  const id = new Map(kept.map((glyph, index) => [glyph, index]))
  const outlines = subsetGlyf(glyf, offsets, kept)

  const longMetrics = view(hhea).getUint16(34)
  if (longMetrics === 0) throw new Error("hhea.numberOfHMetrics is 0")
  const advance = (glyph: number): number => hmtx.getUint16(4 * Math.min(glyph, longMetrics - 1))
  const bearing = (glyph: number): number =>
    glyph < longMetrics ? hmtx.getInt16(4 * glyph + 2) : hmtx.getInt16(4 * longMetrics + 2 * (glyph - longMetrics))
  let metrics = kept.length
  while (metrics > 1 && advance(kept[metrics - 1]!) === advance(kept[metrics - 2]!)) metrics--
  const newHmtx = new Uint8Array(4 * metrics + 2 * (kept.length - metrics))
  const hmtxOut = view(newHmtx)
  kept.forEach((glyph, index) => {
    if (index < metrics) {
      hmtxOut.setUint16(4 * index, advance(glyph))
      hmtxOut.setInt16(4 * index + 2, bearing(glyph))
    } else {
      hmtxOut.setInt16(4 * metrics + 2 * (index - metrics), bearing(glyph))
    }
  })

  view(head).setUint32(8, 0)
  view(head).setInt16(50, outlines.indexToLocFormat)
  view(hhea).setUint16(34, metrics)
  view(maxp).setUint16(4, kept.length)

  const tables = new Map<string, Uint8Array>()
  for (const [tag, found] of source) if (KEPT.has(tag) && !found.transformed) tables.set(tag, bytesOf(found))
  tables.set("head", head)
  tables.set("hhea", hhea)
  tables.set("maxp", maxp)
  tables.set("hmtx", newHmtx)
  tables.set("glyf", outlines.glyf)
  tables.set("loca", outlines.loca)
  tables.set("cmap", writeCmap(mapped.map(([codePoint, glyph]) => [codePoint, id.get(glyph)!] as const)))
  const post = source.get("post")
  if (post && post.data.byteLength >= 32 && !post.transformed) {
    const names = new Uint8Array(32)
    names.set(bytesOf(post).subarray(4, 32), 4)
    view(names).setUint32(0, 0x00030000)
    tables.set("post", names)
  }
  const kern = source.get("kern")
  const pairs = kern && !kern.transformed ? subsetKern(bytesOf(kern), id) : undefined
  if (pairs) tables.set("kern", pairs)
  return { outlines: "glyf", tables }
}
