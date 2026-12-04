/** ISO/IEC 18004 byte mode, error correction M, versions 1 to 10: the QR code `hamur dev --qr` prints for the `Network:` URL. */

export class QrTooLongError extends Error {}

interface Version {
  /** Error-correction codewords of each block. */
  ecc: number
  /** `[block count, data codewords of each]` for the one or two block sizes. */
  blocks: Array<[number, number]>
  /** Row and column centers of the alignment patterns. */
  align: number[]
}

const VERSIONS: Version[] = [
  { ecc: 10, blocks: [[1, 16]], align: [] },
  { ecc: 16, blocks: [[1, 28]], align: [6, 18] },
  { ecc: 26, blocks: [[1, 44]], align: [6, 22] },
  { ecc: 18, blocks: [[2, 32]], align: [6, 26] },
  { ecc: 24, blocks: [[2, 43]], align: [6, 30] },
  { ecc: 16, blocks: [[4, 27]], align: [6, 34] },
  { ecc: 18, blocks: [[4, 31]], align: [6, 22, 38] },
  {
    ecc: 22,
    blocks: [
      [2, 38],
      [2, 39],
    ],
    align: [6, 24, 42],
  },
  {
    ecc: 22,
    blocks: [
      [3, 36],
      [2, 37],
    ],
    align: [6, 26, 46],
  },
  {
    ecc: 26,
    blocks: [
      [4, 43],
      [1, 44],
    ],
    align: [6, 28, 50],
  },
]

const dataCodewords = (version: Version): number => version.blocks.reduce((sum, [count, size]) => sum + count * size, 0)
const countBits = (number: number): number => (number >= 10 ? 16 : 8)
/** Bytes a version holds: its data bits less the 4-bit mode and the character count. */
const capacity = (number: number): number =>
  Math.floor((dataCodewords(VERSIONS[number - 1]!) * 8 - 4 - countBits(number)) / 8)

/** The most bytes `qrMatrix` takes. */
export const QR_MAX_BYTES = capacity(VERSIONS.length)

const EXP: number[] = []
const LOG: number[] = []
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x
  LOG[x] = i
  x <<= 1
  if (x & 0x100) x ^= 0x11d
}
const multiply = (a: number, b: number): number => (a === 0 || b === 0 ? 0 : EXP[(LOG[a]! + LOG[b]!) % 255]!)

/** The `count` error-correction codewords of `data`: its remainder by the generator (x - 1)(x - 2)(x - 4)... over GF(256). */
export function reedSolomon(data: readonly number[], count: number): number[] {
  let generator = [1]
  for (let i = 0; i < count; i++) {
    const next = new Array<number>(generator.length + 1).fill(0)
    generator.forEach((coefficient, index) => {
      next[index] = next[index]! ^ coefficient
      next[index + 1] = next[index + 1]! ^ multiply(coefficient, EXP[i]!)
    })
    generator = next
  }
  const result = new Array<number>(count).fill(0)
  for (const byte of data) {
    const factor = byte ^ result.shift()!
    result.push(0)
    for (let i = 0; i < count; i++) result[i] = result[i]! ^ multiply(generator[i + 1]!, factor)
  }
  return result
}

function codewords(bytes: Uint8Array, number: number): number[] {
  const version = VERSIONS[number - 1]!
  const total = dataCodewords(version) * 8
  const bits: number[] = []
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  push(0b0100, 4)
  push(bytes.length, countBits(number))
  for (const byte of bytes) push(byte, 8)
  push(0, Math.min(4, total - bits.length))
  push(0, (8 - (bits.length % 8)) % 8)
  for (let pad = 0xec; bits.length < total; pad ^= 0xec ^ 0x11) push(pad, 8)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2))

  const blocks: Array<{ data: number[]; ecc: number[] }> = []
  let at = 0
  for (const [count, size] of version.blocks) {
    for (let i = 0; i < count; i++) {
      const slice = data.slice(at, at + size)
      at += size
      blocks.push({ data: slice, ecc: reedSolomon(slice, version.ecc) })
    }
  }
  const out: number[] = []
  const longest = Math.max(...blocks.map((block) => block.data.length))
  for (let i = 0; i < longest; i++) for (const block of blocks) if (i < block.data.length) out.push(block.data[i]!)
  for (let i = 0; i < version.ecc; i++) for (const block of blocks) out.push(block.ecc[i]!)
  return out
}

/** BCH remainder of `value` shifted by the degree of `generator`. */
function bch(value: number, generator: number, degree: number): number {
  let rest = value << degree
  const top = 31 - Math.clz32(generator)
  for (let i = 31 - Math.clz32(rest); i >= top; i--) if ((rest >>> i) & 1) rest ^= generator << (i - top)
  return rest
}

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

/** Error correction M is `00` in the format information. */
const formatBits = (mask: number): number => ((mask << 10) | bch(mask, 0x537, 10)) ^ 0x5412

function penalty(modules: boolean[][]): number {
  const size = modules.length
  let score = 0
  const line = (cell: (i: number) => boolean) => {
    let run = 1
    let text = ""
    for (let i = 0; i < size; i++) {
      text += cell(i) ? "1" : "0"
      if (i > 0 && cell(i) === cell(i - 1)) {
        run++
        if (run === 5) score += 3
        else if (run > 5) score++
      } else run = 1
    }
    for (let i = 0; i + 11 <= size; i++) {
      const window = text.slice(i, i + 11)
      if (window === "10111010000" || window === "00001011101") score += 40
    }
  }
  for (let a = 0; a < size; a++) {
    line((i) => modules[a]![i]!)
    line((i) => modules[i]![a]!)
  }
  let dark = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[y]![x]) dark++
      if (x + 1 < size && y + 1 < size) {
        const value = modules[y]![x]
        if (value === modules[y]![x + 1] && value === modules[y + 1]![x] && value === modules[y + 1]![x + 1]) score += 3
      }
    }
  }
  return score + 10 * Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size))
}

/** The module matrix of `text`, `true` for a dark module; the smallest version of 1 to 10 that holds it, the mask of the lowest penalty. */
export function qrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text)
  const number = Array.from({ length: VERSIONS.length }, (_, index) => index + 1).find(
    (candidate) => bytes.length <= capacity(candidate),
  )
  if (number === undefined) throw new QrTooLongError(`--qr cannot encode a URL of ${bytes.length} bytes`)
  const version = VERSIONS[number - 1]!
  const size = 17 + 4 * number
  const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const reserved = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const set = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    modules[y]![x] = dark
    reserved[y]![x] = true
  }

  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++)
        set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 4 && Math.max(Math.abs(dx), Math.abs(dy)) !== 2)
  }
  const last = version.align.length - 1
  version.align.forEach((cy, row) => {
    version.align.forEach((cx, column) => {
      if ((row === 0 && column === 0) || (row === 0 && column === last) || (row === last && column === 0)) return
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
    })
  })
  const drawFormat = (mask: number) => {
    const bits = formatBits(mask)
    const bit = (i: number) => ((bits >>> i) & 1) === 1
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }
  drawFormat(0)
  if (number >= 7) {
    const bits = (number << 12) | bch(number, 0x1f25, 12)
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1
      const a = size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      set(a, b, dark)
      set(b, a, dark)
    }
  }

  const data = codewords(bytes, number)
  let index = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vertical = 0; vertical < size; vertical++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const y = ((right + 1) & 2) === 0 ? size - 1 - vertical : vertical
        if (reserved[y]![x] || index >= data.length * 8) continue
        modules[y]![x] = ((data[index >>> 3]! >>> (7 - (index & 7))) & 1) === 1
        index++
      }
    }
  }

  let best: { score: number; modules: boolean[][]; mask: number } | undefined
  for (let mask = 0; mask < MASKS.length; mask++) {
    const masked = modules.map((row, y) => row.map((dark, x) => (reserved[y]![x] ? dark : dark !== MASKS[mask]!(x, y))))
    const score = penalty(masked)
    if (!best || score < best.score) best = { score, modules: masked, mask }
  }
  const result = best!.modules
  const bits = formatBits(best!.mask)
  const bit = (i: number) => ((bits >>> i) & 1) === 1
  const put = (x: number, y: number, dark: boolean) => void (result[y]![x] = dark)
  for (let i = 0; i <= 5; i++) put(8, i, bit(i))
  put(8, 7, bit(6))
  put(8, 8, bit(7))
  put(7, 8, bit(8))
  for (let i = 9; i < 15; i++) put(14 - i, 8, bit(i))
  for (let i = 0; i < 8; i++) put(size - 1 - i, 8, bit(i))
  for (let i = 8; i < 15; i++) put(8, size - 15 + i, bit(i))
  return result
}

const QUIET = 4

/** Terminal rows for `text`: two module rows per line with `▀▄█ `, `█` the light module (a dark terminal's foreground), a quiet zone of 4 modules around. */
export function qrLines(text: string): string[] {
  const modules = qrMatrix(text)
  const width = modules.length + 2 * QUIET
  const dark = (x: number, y: number) => modules[y - QUIET]?.[x - QUIET] === true
  const height = width % 2 === 0 ? width : width + 1
  const lines: string[] = []
  for (let y = 0; y < height; y += 2) {
    let line = ""
    for (let x = 0; x < width; x++) {
      const top = dark(x, y)
      const bottom = dark(x, y + 1)
      line += top ? (bottom ? " " : "▄") : bottom ? "▀" : "█"
    }
    lines.push(line)
  }
  return lines
}
