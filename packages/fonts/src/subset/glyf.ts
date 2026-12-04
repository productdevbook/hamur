const view = (bytes: Uint8Array): DataView => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
const pad4 = (length: number): number => (length + 3) & ~3

const ARG_1_AND_2_ARE_WORDS = 0x0001
const WE_HAVE_A_SCALE = 0x0008
const MORE_COMPONENTS = 0x0020
const WE_HAVE_AN_X_AND_Y_SCALE = 0x0040
const WE_HAVE_A_TWO_BY_TWO = 0x0080

/** The `numGlyphs + 1` byte offsets of `loca` into `glyf`. */
export function glyphOffsets(
  loca: Uint8Array,
  indexToLocFormat: number,
  numGlyphs: number,
  glyfLength: number,
): number[] {
  const data = view(loca)
  const width = indexToLocFormat === 0 ? 2 : 4
  if (loca.byteLength < width * (numGlyphs + 1)) throw new Error("loca is shorter than maxp.numGlyphs")
  const offsets: number[] = []
  for (let i = 0; i <= numGlyphs; i++) {
    const offset = width === 2 ? 2 * data.getUint16(2 * i) : data.getUint32(4 * i)
    if (offset > glyfLength || (i > 0 && offset < offsets[i - 1]!))
      throw new Error(`loca entry ${i} is out of order or past glyf`)
    offsets.push(offset)
  }
  return offsets
}

/** Each component of a composite glyph: the byte offset of its glyph index and the glyph it names; none for a simple or empty glyph. */
export function components(glyph: Uint8Array): Array<{ at: number; glyph: number }> {
  if (glyph.byteLength < 10) return []
  const data = view(glyph)
  if (data.getInt16(0) >= 0) return []
  const found: Array<{ at: number; glyph: number }> = []
  let at = 10
  for (;;) {
    const flags = data.getUint16(at)
    found.push({ at: at + 2, glyph: data.getUint16(at + 2) })
    at +=
      4 +
      (flags & ARG_1_AND_2_ARE_WORDS ? 4 : 2) +
      (flags & WE_HAVE_A_SCALE ? 2 : flags & WE_HAVE_AN_X_AND_Y_SCALE ? 4 : flags & WE_HAVE_A_TWO_BY_TWO ? 8 : 0)
    if (!(flags & MORE_COMPONENTS)) return found
  }
}

const glyphAt = (glyf: Uint8Array, offsets: number[], glyph: number): Uint8Array =>
  glyf.subarray(offsets[glyph]!, offsets[glyph + 1]!)

/** Glyph 0, `roots` and every component they use, resolved recursively, in glyph order. */
export function glyphClosure(glyf: Uint8Array, offsets: number[], roots: number[]): number[] {
  const numGlyphs = offsets.length - 1
  const kept = new Set<number>()
  const pending = [0, ...roots]
  while (pending.length > 0) {
    const glyph = pending.pop()!
    if (glyph >= numGlyphs) throw new Error(`glyph ${glyph} is past maxp.numGlyphs`)
    if (kept.has(glyph)) continue
    kept.add(glyph)
    for (const part of components(glyphAt(glyf, offsets, glyph))) pending.push(part.glyph)
  }
  return [...kept].sort((a, b) => a - b)
}

/** `glyf` and `loca` of the `kept` glyphs, renumbered by their place in `kept`, with each composite's component ids rewritten. */
export function subsetGlyf(
  glyf: Uint8Array,
  offsets: number[],
  kept: number[],
): { glyf: Uint8Array; loca: Uint8Array; indexToLocFormat: 0 | 1 } {
  const id = new Map(kept.map((glyph, index) => [glyph, index]))
  const parts = kept.map((glyph) => {
    const copy = glyphAt(glyf, offsets, glyph).slice()
    for (const part of components(copy)) view(copy).setUint16(part.at, id.get(part.glyph)!)
    return copy
  })
  const total = parts.reduce((sum, part) => sum + pad4(part.byteLength), 0)
  const indexToLocFormat = total <= 0x1fffe ? 0 : 1
  const out = new Uint8Array(total)
  const loca = new Uint8Array((kept.length + 1) * (indexToLocFormat === 0 ? 2 : 4))
  const locaView = view(loca)
  const setOffset = (index: number, offset: number) =>
    indexToLocFormat === 0 ? locaView.setUint16(2 * index, offset / 2) : locaView.setUint32(4 * index, offset)
  let at = 0
  parts.forEach((part, index) => {
    setOffset(index, at)
    out.set(part, at)
    at += pad4(part.byteLength)
  })
  setOffset(kept.length, at)
  return { glyf: out, loca, indexToLocFormat }
}
