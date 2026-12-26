import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1455 } from "../shared/diagnostics/build/HAMUR_E1455.ts"
import { HAMUR_E1456 } from "../shared/diagnostics/build/HAMUR_E1456.ts"
import { HAMUR_E1457 } from "../shared/diagnostics/build/HAMUR_E1457.ts"
import { HAMUR_E1458 } from "../shared/diagnostics/build/HAMUR_E1458.ts"
import { HAMUR_E1459 } from "../shared/diagnostics/build/HAMUR_E1459.ts"
import { HAMUR_E1460 } from "../shared/diagnostics/build/HAMUR_E1460.ts"
import { HAMUR_E1461 } from "../shared/diagnostics/build/HAMUR_E1461.ts"
import { HAMUR_E1462 } from "../shared/diagnostics/build/HAMUR_E1462.ts"
import { HAMUR_E1463 } from "../shared/diagnostics/build/HAMUR_E1463.ts"
export interface ImageSize {
  width: number
  height: number
}

export type ImageFormat = "png" | "jpeg" | "gif" | "webp" | "avif" | "svg"

/** The value of a `?meta` import. */
export interface ImageMeta {
  /** The asset URL. */
  src: string
  /** As displayed: a JPEG with EXIF orientation 5 to 8 has width and height swapped. */
  width: number
  height: number
  format: ImageFormat
  /** A GIF with more than one frame, a WebP with the `VP8X` animation flag. */
  animated?: true
}

const u16be = (b: Uint8Array, i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0)
const u16le = (b: Uint8Array, i: number) => (b[i] ?? 0) | ((b[i + 1] ?? 0) << 8)
const u24le = (b: Uint8Array, i: number) => u16le(b, i) | ((b[i + 2] ?? 0) << 16)
const u32be = (b: Uint8Array, i: number) => u16be(b, i) * 0x10000 + u16be(b, i + 2)
const ascii = (b: Uint8Array, start: number, end: number) => String.fromCharCode(...b.subarray(start, end))

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** The `IHDR` chunk, which a PNG starts with after its signature. */
export function pngSize(bytes: Uint8Array): ImageSize | undefined {
  if (bytes.length < 24 || PNG_SIGNATURE.some((byte, i) => bytes[i] !== byte) || ascii(bytes, 12, 16) !== "IHDR")
    return undefined
  return { width: u32be(bytes, 16), height: u32be(bytes, 20) }
}

/** The first `SOF0`–`SOF15` marker, which is none of `DHT` (`C4`), `JPG` (`C8`) and `DAC` (`CC`). */
export function jpegSize(bytes: Uint8Array): ImageSize | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined
  let i = 2
  while (i + 3 < bytes.length) {
    if (bytes[i] !== 0xff) return undefined
    const marker = bytes[i + 1]!
    if (marker === 0xff) {
      i += 1
      continue
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      i += 2
      continue
    }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return i + 8 < bytes.length ? { width: u16be(bytes, i + 7), height: u16be(bytes, i + 5) } : undefined
    }
    i += 2 + u16be(bytes, i + 2)
  }
  return undefined
}

/** Every entry of the directory, a `0` read as 256, in file order; `undefined` when the header or the directory is not an icon's. */
export function icoSizes(bytes: Uint8Array): ImageSize[] | undefined {
  if (bytes.length < 6 || u16le(bytes, 0) !== 0 || (u16le(bytes, 2) !== 1 && u16le(bytes, 2) !== 2)) return undefined
  const count = u16le(bytes, 4)
  if (count === 0 || bytes.length < 6 + 16 * count) return undefined
  return Array.from({ length: count }, (_, i) => ({
    width: bytes[6 + 16 * i]! || 256,
    height: bytes[7 + 16 * i]! || 256,
  }))
}

export function gifSize(bytes: Uint8Array): ImageSize | undefined {
  const signature = ascii(bytes, 0, 6)
  if (bytes.length < 10 || (signature !== "GIF87a" && signature !== "GIF89a")) return undefined
  return { width: u16le(bytes, 6), height: u16le(bytes, 8) }
}

export function webpSize(bytes: Uint8Array): ImageSize | undefined {
  if (bytes.length < 30 || ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 12) !== "WEBP") return undefined
  const chunk = ascii(bytes, 12, 16)
  if (chunk === "VP8X") return { width: u24le(bytes, 24) + 1, height: u24le(bytes, 27) + 1 }
  if (chunk === "VP8L") {
    if (bytes[20] !== 0x2f) return undefined
    return { width: 1 + (u16le(bytes, 21) & 0x3fff), height: 1 + ((u32le(bytes, 21) >>> 14) & 0x3fff) }
  }
  if (chunk === "VP8 ") {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return undefined
    return { width: u16le(bytes, 26) & 0x3fff, height: u16le(bytes, 28) & 0x3fff }
  }
  return undefined
}

function u32le(b: Uint8Array, i: number): number {
  return u16le(b, i) + u16le(b, i + 2) * 0x10000
}

// a comment is matched first, so a tag it holds is not the root
const SVG_ROOT = /<!--[^]*?(?:-->|$)|<svg\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi

function svgLength(attributes: string, name: string): number | undefined {
  const found = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(attributes)
  const value = /^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/.exec(found?.[1] ?? found?.[2] ?? "")
  return value ? Number(value[1]) : undefined
}

/** The attributes of the root element; undefined when `text` holds no `<svg>`. */
function svgRoot(text: string): string | undefined {
  return [...text.matchAll(SVG_ROOT)].find((found) => found[1] !== undefined)?.[1]
}

/** `width` and `height` of the root element in pixels, else the last two numbers of its `viewBox`; `undefined` for a percentage, another unit or no `<svg>`. */
export function svgSize(text: string): ImageSize | undefined {
  const attributes = svgRoot(text)
  if (attributes === undefined) return undefined
  const width = svgLength(attributes, "width")
  const height = svgLength(attributes, "height")
  if (width !== undefined && height !== undefined) return { width, height }
  const box = /(?:^|\s)viewBox\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attributes)
  const parts = (box?.[1] ?? box?.[2] ?? "")
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  return parts.length === 4 && parts.every(Number.isFinite) ? { width: parts[2]!, height: parts[3]! } : undefined
}

const sizeList = (sizes: ImageSize[]) => sizes.map(({ width, height }) => `${width}x${height}`).join(" ")

/**
 * The `sizes` attribute of an icon file from its header: `"32x32"`, every entry of an ICO (`"16x16 32x32"`), `"any"` for an SVG.
 * `shown` names the file in the error of a file that is not what its extension says.
 */
export function iconSizes(bytes: Uint8Array, extension: string, shown: string): string {
  switch (extension.toLowerCase()) {
    case "png": {
      const size = pngSize(bytes)
      if (!size) throw new DiagnosticError(HAMUR_E1455, {}, { at: shown })
      return sizeList([size])
    }
    case "jpg":
    case "jpeg": {
      const size = jpegSize(bytes)
      if (!size) throw new DiagnosticError(HAMUR_E1456, {}, { at: shown })
      return sizeList([size])
    }
    case "ico": {
      const sizes = icoSizes(bytes)
      if (!sizes) throw new DiagnosticError(HAMUR_E1457, {}, { at: shown })
      return sizeList(sizes)
    }
    case "svg": {
      if (svgRoot(new TextDecoder().decode(bytes)) === undefined)
        throw new DiagnosticError(HAMUR_E1458, {}, { at: shown })
      return "any"
    }
    default:
      throw new DiagnosticError(HAMUR_E1463, { extension }, { at: shown })
  }
}

/** The pixel size of a PNG, JPEG or GIF file from its header; `shown` names the file in the error of one that is not what its extension says. */
export function imageSize(bytes: Uint8Array, extension: string, shown: string): ImageSize {
  const kind = extension.toLowerCase()
  const size =
    kind === "png"
      ? pngSize(bytes)
      : kind === "gif"
        ? gifSize(bytes)
        : kind === "jpg" || kind === "jpeg"
          ? jpegSize(bytes)
          : undefined
  if (size) return size
  if (kind === "png") throw new DiagnosticError(HAMUR_E1455, {}, { at: shown })
  if (kind === "gif") throw new DiagnosticError(HAMUR_E1459, {}, { at: shown })
  if (kind === "jpg" || kind === "jpeg") throw new DiagnosticError(HAMUR_E1456, {}, { at: shown })
  throw new DiagnosticError(HAMUR_E1463, { extension }, { at: shown })
}

/** The `Orientation` (1 to 8) of an EXIF block, which is a TIFF file, `undefined` when it has none. */
export function exifOrientation(tiff: Uint8Array): number | undefined {
  const little = tiff[0] === 0x49
  const u16 = (at: number) => (little ? u16le(tiff, at) : u16be(tiff, at))
  const u32 = (at: number) => (little ? u32le(tiff, at) : u32be(tiff, at))
  const directory = u32(4)
  const count = u16(directory)
  for (let entry = 0; entry < count; entry++) {
    const at = directory + 2 + entry * 12
    if (at + 12 > tiff.length) return undefined
    if (u16(at) === 0x0112) {
      const value = u16(at + 8)
      return value >= 1 && value <= 8 ? value : undefined
    }
  }
  return undefined
}

/** The EXIF `Orientation` (1 to 8) of a JPEG's `APP1` segment, `undefined` when there is none. */
export function jpegOrientation(bytes: Uint8Array): number | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined
  let i = 2
  while (i + 3 < bytes.length) {
    if (bytes[i] !== 0xff) return undefined
    const marker = bytes[i + 1]!
    if (marker === 0xff) {
      i += 1
      continue
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2
      continue
    }
    if (marker === 0xd9 || marker === 0xda) return undefined
    const length = u16be(bytes, i + 2)
    if (marker === 0xe1 && ascii(bytes, i + 4, i + 10) === "Exif\0\0") {
      return exifOrientation(bytes.subarray(i + 10))
    }
    i += 2 + length
  }
  return undefined
}

function skipSubBlocks(bytes: Uint8Array, from: number): number {
  let i = from
  while (i < bytes.length && bytes[i] !== 0) i += bytes[i]! + 1
  return i + 1
}

/** The number of image descriptors of a GIF, counted up to two. */
export function gifFrames(bytes: Uint8Array): number {
  const flags = bytes[10] ?? 0
  let i = 13 + (flags & 0x80 ? 3 * (1 << ((flags & 7) + 1)) : 0)
  let frames = 0
  while (i < bytes.length && frames < 2) {
    if (bytes[i] === 0x21) {
      i = skipSubBlocks(bytes, i + 2)
    } else if (bytes[i] === 0x2c) {
      frames++
      const local = bytes[i + 9] ?? 0
      i = skipSubBlocks(bytes, i + 10 + (local & 0x80 ? 3 * (1 << ((local & 7) + 1)) : 0) + 1)
    } else break
  }
  return frames
}

/** True when the `VP8X` chunk of a WebP has the animation flag. */
export function webpAnimated(bytes: Uint8Array): boolean {
  return bytes.length >= 21 && ascii(bytes, 12, 16) === "VP8X" && ((bytes[20] ?? 0) & 0x02) !== 0
}

interface Box {
  type: string
  body: number
  end: number
}

function boxes(bytes: Uint8Array, from: number, to: number): Box[] {
  const found: Box[] = []
  let i = from
  while (i + 8 <= to) {
    let size = u32be(bytes, i)
    let body = i + 8
    if (size === 1) {
      size = u32be(bytes, i + 8) * 0x100000000 + u32be(bytes, i + 12)
      body = i + 16
    } else if (size === 0) size = to - i
    if (size < body - i) break
    found.push({ type: ascii(bytes, i + 4, i + 8), body, end: Math.min(i + size, to) })
    i += size
  }
  return found
}

/** The `ispe` property of the primary item of an AVIF or HEIF file, swapped for an `irot` of 90 or 270 degrees. */
export function avifSize(bytes: Uint8Array): ImageSize | undefined {
  const top = boxes(bytes, 0, bytes.length)
  if (top[0]?.type !== "ftyp") return undefined
  const meta = top.find((box) => box.type === "meta")
  if (!meta) return undefined
  const children = boxes(bytes, meta.body + 4, meta.end)
  const pitm = children.find((box) => box.type === "pitm")
  const primary = pitm
    ? (bytes[pitm.body] ?? 0) === 0
      ? u16be(bytes, pitm.body + 4)
      : u32be(bytes, pitm.body + 4)
    : undefined
  const iprp = children.find((box) => box.type === "iprp")
  if (!iprp) return undefined
  const inner = boxes(bytes, iprp.body, iprp.end)
  const ipco = inner.find((box) => box.type === "ipco")
  const ipma = inner.find((box) => box.type === "ipma")
  if (!ipco || !ipma) return undefined
  const properties = boxes(bytes, ipco.body, ipco.end)
  const version = bytes[ipma.body] ?? 0
  const wide = ((bytes[ipma.body + 3] ?? 0) & 1) === 1
  const entries = u32be(bytes, ipma.body + 4)
  let i = ipma.body + 8
  for (let entry = 0; entry < entries && i < ipma.end; entry++) {
    const id = version < 1 ? u16be(bytes, i) : u32be(bytes, i)
    i += version < 1 ? 2 : 4
    const count = bytes[i++] ?? 0
    const associated: Box[] = []
    for (let n = 0; n < count; n++) {
      const index = wide ? u16be(bytes, i) & 0x7fff : (bytes[i] ?? 0) & 0x7f
      i += wide ? 2 : 1
      const property = properties[index - 1]
      if (property) associated.push(property)
    }
    if (primary !== undefined && id !== primary) continue
    const ispe = associated.find((box) => box.type === "ispe")
    if (!ispe) return undefined
    const size = { width: u32be(bytes, ispe.body + 4), height: u32be(bytes, ispe.body + 8) }
    const irot = associated.find((box) => box.type === "irot")
    return irot && (bytes[irot.body] ?? 0) & 1 ? { width: size.height, height: size.width } : size
  }
  return undefined
}

/**
 * `{ width, height, format, animated? }` of an image file from its header, no decoding. `shown` names the file in the error of
 * one that is not what its extension says.
 */
export function readImageMeta(bytes: Uint8Array, extension: string, shown = "image"): Omit<ImageMeta, "src"> {
  switch (extension.toLowerCase()) {
    case "png": {
      const size = pngSize(bytes)
      if (!size) throw new DiagnosticError(HAMUR_E1455, {}, { at: shown })
      return { ...size, format: "png" }
    }
    case "jpg":
    case "jpeg": {
      const size = jpegSize(bytes)
      if (!size) throw new DiagnosticError(HAMUR_E1456, {}, { at: shown })
      const turned = (jpegOrientation(bytes) ?? 1) >= 5
      return { width: turned ? size.height : size.width, height: turned ? size.width : size.height, format: "jpeg" }
    }
    case "gif": {
      const size = gifSize(bytes)
      if (!size) throw new DiagnosticError(HAMUR_E1459, {}, { at: shown })
      return { ...size, format: "gif", ...(gifFrames(bytes) > 1 ? { animated: true as const } : {}) }
    }
    case "webp": {
      const size = webpSize(bytes)
      if (!size) throw new DiagnosticError(HAMUR_E1460, {}, { at: shown })
      return { ...size, format: "webp", ...(webpAnimated(bytes) ? { animated: true as const } : {}) }
    }
    case "avif": {
      const size = avifSize(bytes)
      if (!size) throw new DiagnosticError(HAMUR_E1461, {}, { at: shown })
      return { ...size, format: "avif" }
    }
    case "svg": {
      const text = new TextDecoder().decode(bytes)
      if (svgRoot(text) === undefined) throw new DiagnosticError(HAMUR_E1458, {}, { at: shown })
      const size = svgSize(text)
      if (!size) throw new DiagnosticError(HAMUR_E1462, {}, { at: shown })
      return { ...size, format: "svg" }
    }
    default:
      throw new DiagnosticError(HAMUR_E1463, { extension }, { at: shown })
  }
}
