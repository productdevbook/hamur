import { brotliDecompressSync, inflateSync } from "node:zlib"
import type { FontFaceData } from "../types.ts"
import { noCmap, type FontProblem } from "./problems.ts"

export interface FontMetrics {
  unitsPerEm: number
  ascender: number
  descender: number
  lineGap: number
  /** The advance of `a`–`z` and the space, weighted by English frequency, in font units. */
  meanWidth: number
}

export interface SystemMetrics {
  unitsPerEm: number
  meanWidth: number
}

/** Ratios: `1.074` is written `107.4%`. */
export interface FallbackOverrides {
  sizeAdjust: number
  ascent: number
  descent: number
  lineGap: number
}

// The a–z and space weights of the latin table of @capsizecss/unpack 4.0.1 (src/weightings.ts), English text frequency.
export const LETTER_FREQUENCY: Readonly<Record<string, number>> = {
  " ": 0.154,
  a: 0.0668,
  b: 0.0114,
  c: 0.0232,
  d: 0.0298,
  e: 0.0922,
  f: 0.017,
  g: 0.0155,
  h: 0.0351,
  i: 0.0588,
  j: 0.0009,
  k: 0.0046,
  l: 0.0304,
  m: 0.0181,
  n: 0.0578,
  o: 0.0571,
  p: 0.0163,
  q: 0.0008,
  r: 0.0526,
  s: 0.0469,
  t: 0.0672,
  u: 0.0207,
  v: 0.0076,
  w: 0.011,
  x: 0.0025,
  y: 0.0123,
  z: 0.0011,
}

// LETTER_FREQUENCY over hmtx of metric-compatible open fonts (Liberation Sans for Arial and Helvetica, Liberation Serif, Liberation Mono, Gelasio, Selawik, Roboto), each within 0.03 % of @capsizecss/metrics 4.5.0 xWidthAvg under capsize's own weights; 2026-11-23.
export const SYSTEM_METRICS: Readonly<Record<string, SystemMetrics>> = {
  Arial: { unitsPerEm: 2048, meanWidth: 899.0846 },
  Helvetica: { unitsPerEm: 2048, meanWidth: 899.0846 },
  "Times New Roman": { unitsPerEm: 2048, meanWidth: 814.8911 },
  Georgia: { unitsPerEm: 2048, meanWidth: 896.64 },
  "Courier New": { unitsPerEm: 2048, meanWidth: 1229 },
  "Segoe UI": { unitsPerEm: 2048, meanWidth: 901.7859 },
  Roboto: { unitsPerEm: 2048, meanWidth: 902.8188 },
}

export interface Table {
  data: DataView
  /** WOFF2 transform version 1 of `hmtx`. */
  transformed: boolean
}

const view = (bytes: Uint8Array): DataView => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
const tagAt = (data: DataView, at: number): string =>
  String.fromCharCode(data.getUint8(at), data.getUint8(at + 1), data.getUint8(at + 2), data.getUint8(at + 3))

function slice(bytes: Uint8Array, offset: number, length: number): Uint8Array {
  if (offset + length > bytes.byteLength) throw new Error("a table runs past the end of the file")
  return bytes.subarray(offset, offset + length)
}

function sfntTables(bytes: Uint8Array): Map<string, Table> {
  const data = view(bytes)
  const tables = new Map<string, Table>()
  const count = data.getUint16(4)
  for (let i = 0; i < count; i++) {
    const at = 12 + 16 * i
    tables.set(tagAt(data, at), {
      data: view(slice(bytes, data.getUint32(at + 8), data.getUint32(at + 12))),
      transformed: false,
    })
  }
  return tables
}

function woffTables(bytes: Uint8Array): Map<string, Table> {
  const data = view(bytes)
  const tables = new Map<string, Table>()
  const count = data.getUint16(12)
  for (let i = 0; i < count; i++) {
    const at = 44 + 20 * i
    const stored = slice(bytes, data.getUint32(at + 4), data.getUint32(at + 8))
    const length = data.getUint32(at + 12)
    const table = stored.byteLength < length ? new Uint8Array(inflateSync(stored)) : stored
    tables.set(tagAt(data, at), { data: view(table), transformed: false })
  }
  return tables
}

export const WOFF2_TAGS = [
  "cmap",
  "head",
  "hhea",
  "hmtx",
  "maxp",
  "name",
  "OS/2",
  "post",
  "cvt ",
  "fpgm",
  "glyf",
  "loca",
  "prep",
  "CFF ",
  "VORG",
  "EBDT",
  "EBLC",
  "gasp",
  "hdmx",
  "kern",
  "LTSH",
  "PCLT",
  "VDMX",
  "vhea",
  "vmtx",
  "BASE",
  "GDEF",
  "GPOS",
  "GSUB",
  "EBSC",
  "JSTF",
  "MATH",
  "CBDT",
  "CBLC",
  "COLR",
  "CPAL",
  "SVG ",
  "sbix",
  "acnt",
  "avar",
  "bdat",
  "bloc",
  "bsln",
  "cvar",
  "fdsc",
  "feat",
  "fmtx",
  "fvar",
  "gvar",
  "hsty",
  "just",
  "lcar",
  "mort",
  "morx",
  "opbd",
  "prop",
  "trak",
  "Zapf",
  "Silf",
  "Glat",
  "Gloc",
  "Feat",
  "Sill",
]

function base128(data: DataView, at: { offset: number }): number {
  let value = 0
  for (let i = 0; i < 5; i++) {
    const byte = data.getUint8(at.offset++)
    if (i === 0 && byte === 0x80) throw new Error("a UIntBase128 has a leading zero")
    if (value & 0xfe000000) throw new Error("a UIntBase128 overflows")
    value = (value << 7) | (byte & 0x7f)
    if ((byte & 0x80) === 0) return value >>> 0
  }
  throw new Error("a UIntBase128 is longer than 5 bytes")
}

function woff2Tables(bytes: Uint8Array): Map<string, Table> {
  const data = view(bytes)
  if (tagAt(data, 4) === "ttcf") throw new Error("a WOFF2 collection is not read")
  const count = data.getUint16(12)
  const compressed = data.getUint32(20)
  const at = { offset: 48 }
  const entries: Array<{ tag: string; length: number; transformed: boolean }> = []
  for (let i = 0; i < count; i++) {
    const flags = data.getUint8(at.offset++)
    const known = flags & 0x3f
    let tag: string
    if (known === 63) {
      tag = tagAt(data, at.offset)
      at.offset += 4
    } else {
      tag = WOFF2_TAGS[known]!
    }
    const version = flags >> 6
    const original = base128(data, at)
    const transformed = tag === "glyf" || tag === "loca" ? version !== 3 : version !== 0
    entries.push({ tag, length: transformed ? base128(data, at) : original, transformed })
  }
  const stream = new Uint8Array(brotliDecompressSync(slice(bytes, at.offset, compressed)))
  const tables = new Map<string, Table>()
  let offset = 0
  for (const entry of entries) {
    tables.set(entry.tag, { data: view(slice(stream, offset, entry.length)), transformed: entry.transformed })
    offset += entry.length
  }
  return tables
}

export function readTables(bytes: Uint8Array): Map<string, Table> {
  if (bytes.byteLength < 12) throw new Error("the file is not a font")
  const signature = tagAt(view(bytes), 0)
  if (signature === "wOFF") return woffTables(bytes)
  if (signature === "wOF2") return woff2Tables(bytes)
  if (signature === "\0\x01\0\0" || signature === "OTTO" || signature === "true") return sfntTables(bytes)
  throw new Error("the file is not a font")
}

type GlyphOf = (codePoint: number) => number

function format4(data: DataView, base: number): GlyphOf {
  const segments = data.getUint16(base + 6) / 2
  const ends = base + 14
  const starts = ends + 2 * segments + 2
  const deltas = starts + 2 * segments
  const ranges = deltas + 2 * segments
  return (codePoint) => {
    for (let i = 0; i < segments; i++) {
      if (data.getUint16(ends + 2 * i) < codePoint) continue
      const start = data.getUint16(starts + 2 * i)
      if (start > codePoint) return 0
      const delta = data.getInt16(deltas + 2 * i)
      const range = data.getUint16(ranges + 2 * i)
      if (range === 0) return (codePoint + delta) & 0xffff
      const glyph = data.getUint16(ranges + 2 * i + range + 2 * (codePoint - start))
      return glyph === 0 ? 0 : (glyph + delta) & 0xffff
    }
    return 0
  }
}

function format12(data: DataView, base: number): GlyphOf {
  const groups = data.getUint32(base + 12)
  return (codePoint) => {
    for (let i = 0; i < groups; i++) {
      const at = base + 16 + 12 * i
      const start = data.getUint32(at)
      if (codePoint >= start && codePoint <= data.getUint32(at + 4)) return data.getUint32(at + 8) + codePoint - start
    }
    return 0
  }
}

export function readCmap(cmap: Table | undefined): GlyphOf {
  if (!cmap) throw new Error("no cmap")
  const { data } = cmap
  let found4: number | undefined
  let found12: number | undefined
  for (let i = 0; i < data.getUint16(2); i++) {
    const platform = data.getUint16(4 + 8 * i)
    const encoding = data.getUint16(6 + 8 * i)
    const offset = data.getUint32(8 + 8 * i)
    if (platform !== 0 && !(platform === 3 && (encoding === 1 || encoding === 10))) continue
    const format = data.getUint16(offset)
    if (format === 4) found4 ??= offset
    else if (format === 12) found12 ??= offset
  }
  if (found12 !== undefined) return format12(data, found12)
  if (found4 !== undefined) return format4(data, found4)
  throw new Error("no cmap of format 4 or 12")
}

function need(tables: Map<string, Table>, tag: string): DataView {
  const table = tables.get(tag)
  if (!table) throw new Error(`no ${tag}`)
  return table.data
}

/**
 * The metrics a fallback face needs, from a TTF, OTF, WOFF or WOFF2 file. Throws when the file, its cmap, `head`,
 * `hhea` or `hmtx` cannot be read; `undefined` when the cmap maps none of `a`–`z` (an icon font), whatever it maps else. The space counts in the mean once a letter is mapped.
 */
export function readFontMetrics(bytes: Uint8Array): FontMetrics | undefined {
  const tables = readTables(bytes)
  const glyphOf = readCmap(tables.get("cmap"))
  const head = need(tables, "head")
  const hhea = need(tables, "hhea")
  const hmtx = tables.get("hmtx")
  if (!hmtx) throw new Error("no hmtx")
  const metrics = hhea.getUint16(34)
  if (metrics === 0) throw new Error("hhea.numberOfHMetrics is 0")
  const advance = (glyph: number): number => {
    const index = Math.min(glyph, metrics - 1)
    return hmtx.transformed ? hmtx.data.getUint16(1 + 2 * index) : hmtx.data.getUint16(4 * index)
  }
  let weighted = 0
  let total = 0
  let letters = 0
  for (const [char, weight] of Object.entries(LETTER_FREQUENCY)) {
    const glyph = glyphOf(char.charCodeAt(0))
    if (glyph === 0) continue
    weighted += advance(glyph) * weight
    total += weight
    if (char !== " ") letters++
  }
  if (letters === 0) return undefined
  return {
    unitsPerEm: head.getUint16(18),
    ascender: hhea.getInt16(4),
    descender: hhea.getInt16(6),
    lineGap: hhea.getInt16(8),
    meanWidth: weighted / total,
  }
}

/** The `size-adjust` and metric overrides that make the system font take the width of `font`. */
export function fallbackOverrides(font: FontMetrics, system: SystemMetrics): FallbackOverrides {
  const sizeAdjust = font.meanWidth / font.unitsPerEm / (system.meanWidth / system.unitsPerEm)
  const scale = font.unitsPerEm * sizeAdjust
  return {
    sizeAdjust,
    ascent: font.ascender / scale,
    descent: Math.abs(font.descender) / scale,
    lineGap: font.lineGap / scale,
  }
}

export const fallbackFamily = (family: string, system: string): string => `${family} Fallback: ${system}`

const weightDistance = (weight: string | undefined): number => {
  const parts = (weight ?? "400").trim().split(/\s+/).map(Number)
  const low = parts[0]!
  const high = parts[1] ?? low
  return low > 400 ? low - 400 : high < 400 ? 400 - high : 0
}

/** The faces to read metrics from, best first: upright before slanted, then nearest weight 400, then the `latin` subset, then source order. */
export function rankFaces<T extends FontFaceData>(faces: T[]): T[] {
  return faces
    .map((face, index) => ({ face, index }))
    .sort(
      (a, b) =>
        Number((a.face.style ?? "normal") !== "normal") - Number((b.face.style ?? "normal") !== "normal") ||
        weightDistance(a.face.weight) - weightDistance(b.face.weight) ||
        Number(a.face.subset !== undefined && a.face.subset !== "latin") -
          Number(b.face.subset !== undefined && b.face.subset !== "latin") ||
        a.index - b.index,
    )
    .map(({ face }) => face)
}

/** The files to read metrics from, best first: the upright face nearest weight 400, of the `latin` subset when there is one. */
export function metricSources(faces: FontFaceData[]): string[] {
  return rankFaces(faces).flatMap((face) => face.src.flatMap((entry) => ("url" in entry ? [entry.url] : [])))
}

export interface MetricsScope {
  /** The bytes of a face's `src` URL, or `undefined` when it is not a file the build can read (a remote URL kept after a failed download). */
  read(url: string): Promise<Uint8Array | undefined>
  report(problem: FontProblem): void
}

/** The metrics of a family's first readable file; a file whose tables cannot be read is reported once and gives none. */
export async function familyMetrics(
  family: string,
  faces: FontFaceData[],
  scope: MetricsScope,
): Promise<FontMetrics | undefined> {
  for (const url of metricSources(faces)) {
    const bytes = await scope.read(url)
    if (!bytes) continue
    try {
      return readFontMetrics(bytes)
    } catch {
      scope.report(noCmap(family))
      return undefined
    }
  }
  return undefined
}
