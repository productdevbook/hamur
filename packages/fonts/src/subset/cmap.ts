interface Run {
  start: number
  end: number
  glyph: number
}

/** Consecutive code points that map to consecutive glyphs. */
function runs(entries: ReadonlyArray<readonly [number, number]>): Run[] {
  const found: Run[] = []
  for (const [codePoint, glyph] of entries) {
    const last = found[found.length - 1]
    if (last && codePoint === last.end + 1 && glyph === last.glyph + codePoint - last.start) last.end = codePoint
    else found.push({ start: codePoint, end: codePoint, glyph })
  }
  return found
}

function format4(entries: ReadonlyArray<readonly [number, number]>): Uint8Array {
  const segments = [
    ...runs(entries.filter(([codePoint]) => codePoint < 0xffff)).map((run) => ({
      ...run,
      delta: (run.glyph - run.start) & 0xffff,
    })),
    { start: 0xffff, end: 0xffff, delta: 1 },
  ]
  const count = segments.length
  const length = 16 + 8 * count
  const data = new DataView(new ArrayBuffer(length))
  const power = 2 ** Math.floor(Math.log2(count))
  data.setUint16(0, 4)
  data.setUint16(2, length)
  data.setUint16(6, 2 * count)
  data.setUint16(8, 2 * power)
  data.setUint16(10, Math.log2(power))
  data.setUint16(12, 2 * count - 2 * power)
  const ends = 14
  const starts = ends + 2 * count + 2
  const deltas = starts + 2 * count
  segments.forEach((segment, i) => {
    data.setUint16(ends + 2 * i, segment.end)
    data.setUint16(starts + 2 * i, segment.start)
    data.setUint16(deltas + 2 * i, segment.delta)
  })
  return new Uint8Array(data.buffer)
}

function format12(entries: ReadonlyArray<readonly [number, number]>): Uint8Array {
  const groups = runs(entries)
  const length = 16 + 12 * groups.length
  const data = new DataView(new ArrayBuffer(length))
  data.setUint16(0, 12)
  data.setUint32(4, length)
  data.setUint32(12, groups.length)
  groups.forEach((group, i) => {
    data.setUint32(16 + 12 * i, group.start)
    data.setUint32(20 + 12 * i, group.end)
    data.setUint32(24 + 12 * i, group.glyph)
  })
  return new Uint8Array(data.buffer)
}

/** A `cmap` of `[codePoint, glyph]` pairs sorted by code point: format 4 (3, 1), and format 12 (3, 10) when a code point is above U+FFFF. */
export function writeCmap(entries: ReadonlyArray<readonly [number, number]>): Uint8Array {
  const subtables: Array<[number, Uint8Array]> = [[1, format4(entries)]]
  if (entries.some(([codePoint]) => codePoint > 0xffff)) subtables.push([10, format12(entries)])
  const header = 4 + 8 * subtables.length
  const out = new Uint8Array(header + subtables.reduce((sum, [, table]) => sum + table.byteLength, 0))
  const data = new DataView(out.buffer)
  data.setUint16(2, subtables.length)
  let offset = header
  subtables.forEach(([encoding, table], i) => {
    data.setUint16(4 + 8 * i, 3)
    data.setUint16(6 + 8 * i, encoding)
    data.setUint32(8 + 8 * i, offset)
    out.set(table, offset)
    offset += table.byteLength
  })
  return out
}
