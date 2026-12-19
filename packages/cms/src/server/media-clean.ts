import { exifOrientation } from "hamur/server/internal"
import { sniffMedia } from "./media-type.ts"

/** How many bytes of a file its type and size are read from, and within which the item list of a HEIC or an AVIF must end. */
export const HEAD_BYTES = 1_048_576
/** How many bytes of an EXIF block are held to find its orientation. */
const EXIF_BYTES = 65_536
/** How many parts of a copy are held before they go on as one chunk: each is an object, however few bytes it has. */
const PARTS = 4096

/** A file whose metadata cannot be told from its picture. */
export class UncleanMedia extends Error {}

/** Thrown into a walk whose file ended before it did. */
class Ended extends Error {}

/** What becomes of bytes a walk passes: copied, left out, or as many of one byte in their place. */
type Fate = "keep" | "drop" | { fill: number }

/** What a walk asks for next: bytes to look at, bytes to pass, or the next JPEG marker with what is before it passed. */
type Step = { hold: number } | { pass: number; as: Fate } | { marker: "keep" | "drop" }

type Read<T> = Generator<Step, T, Uint8Array>
type Write = (bytes: Uint8Array) => void

const ZERO: Fate = { fill: 0 }
const SPACE: Fate = { fill: 0x20 }
const NONE = new Uint8Array(0)

const u32be = (bytes: Uint8Array, at: number) =>
  (bytes[at] ?? 0) * 0x1000000 + (((bytes[at + 1] ?? 0) << 16) | ((bytes[at + 2] ?? 0) << 8) | (bytes[at + 3] ?? 0))
const u32le = (bytes: Uint8Array, at: number) =>
  (bytes[at + 3] ?? 0) * 0x1000000 + (((bytes[at + 2] ?? 0) << 16) | ((bytes[at + 1] ?? 0) << 8) | (bytes[at] ?? 0))
const ascii = (bytes: Uint8Array, start: number, end: number): string =>
  String.fromCharCode(...bytes.subarray(start, end))
const bytesOf = (text: string): Uint8Array => Uint8Array.from(text, (char) => char.charCodeAt(0))

function joined(parts: readonly Uint8Array[]): Uint8Array {
  if (parts.length === 1) return parts[0]!
  const whole = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
  let at = 0
  for (const part of parts) {
    whole.set(part, at)
    at += part.length
  }
  return whole
}

function* hold(count: number): Read<Uint8Array> {
  return count > 0 ? yield { hold: count } : NONE
}

function* pass(count: number, as: Fate = "keep"): Read<void> {
  if (count > 0) yield { pass: count, as }
}

/** Whether the byte after a 0xff starts a part of a JPEG: not a stuffed byte, a restart, a fill byte or a reserved code. */
const isMarker = (byte: number) => byte >= 0xc0 && byte !== 0xff && (byte < 0xd0 || byte > 0xd7)

/**
 * The stream a walk makes of a file. It holds what one step asks to look at and nothing else, so the copy is the same wherever the file is split into
 * chunks; what follows the end of the walk is left out, and a file that ends before it is kept as far as it was passed.
 */
function cleaner(walk: (write: Write) => Read<void>): TransformStream<Uint8Array, Uint8Array> {
  let out: Uint8Array[] = []
  const steps = walk((bytes) => {
    if (bytes.length) out.push(bytes)
  })
  let step = steps.next()
  let held: Uint8Array[] = []
  let count = 0
  /** Whether the bytes before ended in a 0xff that may start a marker. */
  let prefix = false

  function next(answer: Uint8Array): void {
    held = []
    count = 0
    prefix = false
    step = steps.next(answer)
  }

  function put(bytes: Uint8Array, as: Fate): void {
    if (bytes.length === 0 || as === "drop") return
    out.push(as === "keep" ? bytes : new Uint8Array(bytes.length).fill(as.fill))
  }

  /** Passes what is before the next marker from the place `at` and gives the place after it. */
  function seek(chunk: Uint8Array, at: number, as: "keep" | "drop"): number {
    if (prefix) {
      if (isMarker(chunk[at]!)) {
        next(chunk.subarray(at, at + 1))
        return at + 1
      }
      put(Uint8Array.of(0xff), as)
      prefix = false
    }
    let found = chunk.indexOf(0xff, at)
    while (found !== -1 && found + 1 < chunk.length && !isMarker(chunk[found + 1]!))
      found = chunk.indexOf(0xff, found + 1)
    put(chunk.subarray(at, found === -1 ? chunk.length : found), as)
    if (found === -1) return chunk.length
    if (found + 1 === chunk.length) prefix = true
    else next(chunk.subarray(found + 1, found + 2))
    return found + 2
  }

  function send(controller: TransformStreamDefaultController<Uint8Array>): void {
    if (out.length) controller.enqueue(joined(out))
    out = []
  }

  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      for (let at = 0; at < chunk.length && !step.done;) {
        if (out.length >= PARTS) send(controller)
        const wanted = step.value
        if ("marker" in wanted) {
          at = seek(chunk, at, wanted.marker)
          continue
        }
        const size = "hold" in wanted ? wanted.hold : wanted.pass
        const part = chunk.subarray(at, at + size - count)
        at += part.length
        count += part.length
        if ("hold" in wanted) held.push(part)
        else put(part, wanted.as)
        if (count === size) next("hold" in wanted ? joined(held) : NONE)
      }
      send(controller)
    },
    flush() {
      if (step.done) return
      try {
        steps.throw(new Ended())
      } catch (error) {
        if (!(error instanceof Ended)) throw error
      }
    },
  })
}

const EXIF_ID = "Exif\0\0"

/** The EXIF block that holds the orientation of the block `tiff` alone, when that turns the picture; never longer than `tiff`. */
function orientationBlock(tiff: Uint8Array): Uint8Array | undefined {
  const value = exifOrientation(tiff)
  if (value === undefined || value === 1) return undefined
  const block = Uint8Array.of(
    ...[0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1],
    ...[0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, value, 0, 0],
    ...[0, 0, 0, 0],
  )
  return block.subarray(0, tiff.length)
}

const SOI = 0xd8
const EOI = 0xd9
const SOS = 0xda
const COM = 0xfe
const APP0 = 0xe0
const APP1 = 0xe1
/** The application segments that say how the colours are read, by their marker. */
const COLOUR_SEGMENTS: Record<number, string> = { 0xe2: "ICC_PROFILE\0", 0xee: "Adobe" }
const JFIF = "JFIF\0"
/** The payload of a JFIF segment without its thumbnail. */
const JFIF_BYTES = 14

function* jpeg(write: Write): Read<void> {
  let scanned = false
  let oriented = false
  let before: "keep" | "drop" = "drop"
  try {
    yield* pass(2)
    for (;;) {
      const marker = (yield { marker: before })[0]!
      before = "drop"
      if (marker === SOI) continue
      if (marker === EOI) {
        if (!scanned) throw new UncleanMedia()
        return write(Uint8Array.of(0xff, EOI))
      }
      const length = yield* hold(2)
      const size = length[0]! * 256 + length[1]! - 2
      if (size < 0) throw new UncleanMedia()
      const start = Uint8Array.of(0xff, marker, ...length)
      if (marker === APP0) {
        const jfif = yield* hold(Math.min(size, JFIF_BYTES))
        if (jfif.length === JFIF_BYTES && ascii(jfif, 0, JFIF.length) === JFIF)
          write(Uint8Array.of(0xff, APP0, 0, 2 + JFIF_BYTES, ...jfif.subarray(0, 12), 0, 0))
        yield* pass(size - jfif.length, "drop")
      } else if (marker === APP1) {
        const exif = yield* hold(size)
        if (oriented || scanned || ascii(exif, 0, EXIF_ID.length) !== EXIF_ID) continue
        oriented = true
        const block = orientationBlock(exif.subarray(EXIF_ID.length))
        if (block) write(Uint8Array.of(0xff, APP1, 0, 2 + EXIF_ID.length + block.length, ...bytesOf(EXIF_ID), ...block))
      } else if (marker === COM || (marker > APP1 && marker <= 0xef)) {
        const id = COLOUR_SEGMENTS[marker] ?? ""
        const name = yield* hold(Math.min(size, id.length))
        const colour = id !== "" && ascii(name, 0, id.length) === id
        if (colour) {
          write(start)
          write(name)
        }
        yield* pass(size - name.length, colour ? "keep" : "drop")
      } else {
        write(start)
        if (marker === SOS) {
          scanned = true
          before = "keep"
        }
        yield* pass(size)
      }
    }
  } catch (error) {
    throw scanned ? error : new UncleanMedia()
  }
}

const PNG_CHUNKS: ReadonlySet<string> = new Set([
  ...["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "cHRM", "gAMA", "iCCP", "sBIT", "sRGB", "cICP", "mDCV", "cLLI"],
  ...["bKGD", "hIST", "pHYs", "sPLT", "acTL", "fcTL", "fdAT"],
])

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, data.length)
  chunk.set(bytesOf(type), 4)
  chunk.set(data, 8)
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)))
  return chunk
}

function* png(write: Write): Read<void> {
  let oriented = false
  yield* pass(8)
  for (;;) {
    const head = yield* hold(8)
    const size = u32be(head, 0)
    const type = ascii(head, 4, 8)
    if (size > 0x7fffffff || !/^[A-Za-z]{4}$/.test(type) || (type === "IEND" && size > 0)) throw new UncleanMedia()
    if (type === "eXIf") {
      const tiff = yield* hold(Math.min(size, EXIF_BYTES))
      yield* pass(size - tiff.length + 4, "drop")
      const block = oriented ? undefined : orientationBlock(tiff)
      oriented = true
      if (block) write(pngChunk(type, block))
      continue
    }
    const known = PNG_CHUNKS.has(type)
    if (known) write(head)
    yield* pass(size + 4, known ? "keep" : "drop")
    if (type === "IEND") return
  }
}

const WEBP_PICTURES: ReadonlySet<string> = new Set(["VP8 ", "VP8L", "ANMF"])
const WEBP_CHUNKS: ReadonlySet<string> = new Set([...WEBP_PICTURES, "VP8X", "ICCP", "ANIM", "ALPH"])

function* webp(write: Write): Read<void> {
  const riff = yield* hold(12)
  write(riff)
  let left = u32le(riff, 4) - 4
  let pictured = false
  let oriented = false
  while (left >= 8) {
    const head = yield* hold(8)
    left -= 8
    const type = ascii(head, 0, 4)
    const size = u32le(head, 4)
    if (size > left || !/^[\x20-\x7e]{4}$/.test(type)) throw new UncleanMedia()
    const padded = Math.min(size + (size % 2), left)
    left -= padded
    write(head)
    if (type === "EXIF") {
      const exif = yield* hold(Math.min(size, EXIF_BYTES))
      const prefixed = ascii(exif, 0, EXIF_ID.length) === EXIF_ID
      const block = oriented ? undefined : orientationBlock(exif.subarray(prefixed ? EXIF_ID.length : 0))
      oriented = true
      const kept = new Uint8Array(exif.length)
      if (block) kept.set(block)
      write(kept)
      yield* pass(padded - exif.length, ZERO)
    } else if (type === "XMP ") {
      yield* pass(size, SPACE)
      yield* pass(padded - size, ZERO)
    } else {
      pictured ||= WEBP_PICTURES.has(type)
      yield* pass(padded, WEBP_CHUNKS.has(type) ? "keep" : ZERO)
    }
  }
  yield* pass(left, ZERO)
  if (!pictured) throw new UncleanMedia()
}

const GIF_TRAILER = 0x3b
const GIF_IMAGE = 0x2c
const GIF_EXTENSION = 0x21
const GIF_APPLICATION = 0xff
/** The extensions that draw: the graphic control of a frame and a plain text. */
const GIF_DRAWS: ReadonlySet<number> = new Set([0xf9, 0x01])
/** The application extensions that say how often a picture repeats and how its colours are read. */
const GIF_APPLICATIONS: ReadonlySet<string> = new Set(["NETSCAPE2.0", "ANIMEXTS1.0", "ICCRGBG1012"])

/** The bytes of the colour table the packed field `flags` announces. */
const colourTable = (flags: number) => (flags & 0x80 ? 3 << ((flags & 7) + 1) : 0)

function* gifBlocks(write: Write, as: "keep" | "drop"): Read<void> {
  for (;;) {
    const size = yield* hold(1)
    if (as === "keep") write(size)
    if (size[0] === 0) return
    yield* pass(size[0]!, as)
  }
}

function* gif(write: Write): Read<void> {
  const screen = yield* hold(13)
  if (!/^GIF8[79]a$/.test(ascii(screen, 0, 6))) throw new UncleanMedia()
  write(screen)
  yield* pass(colourTable(screen[10]!))
  let framed = false
  for (;;) {
    const kind = yield* hold(1)
    if (kind[0] === GIF_TRAILER) return write(kind)
    if (kind[0] === GIF_IMAGE) {
      const image = yield* hold(9)
      write(kind)
      write(image)
      yield* pass(colourTable(image[8]!) + 1)
      yield* gifBlocks(write, "keep")
      framed = true
    } else if (kind[0] === GIF_EXTENSION) {
      const label = yield* hold(1)
      const size = yield* hold(1)
      const first = yield* hold(size[0]!)
      const kept =
        GIF_DRAWS.has(label[0]!) ||
        (label[0] === GIF_APPLICATION && GIF_APPLICATIONS.has(ascii(first, 0, first.length)))
      if (kept) for (const part of [kind, label, size, first]) write(part)
      if (size[0]! > 0) yield* gifBlocks(write, kept ? "keep" : "drop")
    } else {
      if (!framed) throw new UncleanMedia()
      // A browser ends the picture at a byte that starts no block, such as padding, and shows the frames before it.
      return write(Uint8Array.of(GIF_TRAILER))
    }
  }
}

/** The boxes of a media file that stay as they are; `moov`, `moof` and `meta` are walked. */
const FILE_BOXES: ReadonlySet<string> = new Set([...["ftyp", "styp", "mdat", "mfra", "sidx", "ssix", "prft", "pdin"]])
/** The box inside each that is walked too. */
const WALKED: Record<string, string> = { moov: "trak", trak: "mdia", moof: "traf" }
const MOVIE_METADATA: ReadonlySet<string> = new Set(["udta", "meta"])
/** The boxes whose `uuid` boxes stay: a fragment holds its times and its encryption there. */
const FRAGMENT: ReadonlySet<string> = new Set(["moof", "traf"])
/** The boxes of a picture's `meta` box that stay. */
const PICTURE_BOXES: ReadonlySet<string> = new Set([
  ...["hdlr", "pitm", "iinf", "iloc", "iprp", "iref", "idat", "dinf", "grpl", "ipro"],
])
/** The item types that are no part of a picture. */
const METADATA_ITEMS: ReadonlySet<string> = new Set(["Exif", "mime", "uri "])
/** The properties of an item that describe what it shows, or say when it was made. */
const DESCRIPTIONS: ReadonlySet<string> = new Set(["udes", "altt", "crtt", "mdft", "uuid"])

interface Box {
  type: string
  at: number
  body: number
  end: number
}

interface Range {
  start: number
  end: number
}

const byStart = (one: Range, other: Range) => one.start - other.start

/** The boxes of `bytes` between `from` and `to`, each whole. */
function boxesIn(bytes: Uint8Array, from: number, to: number): Box[] {
  const boxes: Box[] = []
  for (let at = from; to - at >= 8;) {
    let size = u32be(bytes, at)
    let body = at + 8
    if (size === 1) {
      size = u32be(bytes, at + 8) * 0x100000000 + u32be(bytes, at + 12)
      body = at + 16
    } else if (size === 0) size = to - at
    if (size < body - at || size > to - at) throw new UncleanMedia()
    boxes.push({ type: ascii(bytes, at + 4, at + 8), at, body, end: at + size })
    at += size
  }
  return boxes
}

/** What a `meta` box describes, by its first bytes: `pict` for the items of a picture. */
function handlerOf(meta: Uint8Array): string | undefined {
  for (let at = 4; at + 20 <= meta.length;) {
    if (ascii(meta, at + 4, at + 8) === "hdlr") return ascii(meta, at + 16, at + 20)
    const size = u32be(meta, at)
    if (size < 8) return undefined
    at += size
  }
  return undefined
}

function blank(bytes: Uint8Array, { at, body, end }: Box): void {
  bytes.set(bytesOf("free"), at + 4)
  bytes.fill(0, body, end)
}

/** The ids of the items of a picture that hold metadata. */
function metadataItems(meta: Uint8Array, iinf: Box): Set<number> {
  const ids = new Set<number>()
  for (const { type, body, end } of boxesIn(meta, iinf.body + (meta[iinf.body] === 0 ? 6 : 8), iinf.end)) {
    if (type !== "infe") continue
    const version = meta[body]!
    const wide = version === 3
    if (end - body < (version < 2 ? 8 : wide ? 14 : 12)) throw new UncleanMedia()
    const id = wide ? u32be(meta, body + 4) : u32be(meta, body + 4) >>> 16
    const kind = body + (wide ? 10 : 8)
    if (version < 2 || METADATA_ITEMS.has(ascii(meta, kind, kind + 4))) ids.add(id)
  }
  return ids
}

/** Where the items `ids` of a picture are, as the `iloc` box says it. */
function* itemPlaces(meta: Uint8Array, iloc: Box, ids: ReadonlySet<number>): Generator<Range & { inMeta: boolean }> {
  let at = iloc.body
  const read = (size: number): number => {
    if (at + size > iloc.end) throw new UncleanMedia()
    let value = 0
    for (const stop = at + size; at < stop; at++) value = value * 256 + meta[at]!
    if (!Number.isSafeInteger(value)) throw new UncleanMedia()
    return value
  }
  const version = read(1)
  read(3)
  const sizes = read(1)
  const more = read(1)
  const [offsetSize, lengthSize, baseSize, indexSize] = [
    sizes >> 4,
    sizes & 15,
    more >> 4,
    version === 0 ? 0 : more & 15,
  ]
  if (
    version > 2 ||
    [offsetSize, lengthSize, baseSize, indexSize].some((size) => size !== 0 && size !== 4 && size !== 8)
  )
    throw new UncleanMedia()
  const idSize = version < 2 ? 2 : 4
  for (let left = read(idSize); left > 0; left--) {
    const id = read(idSize)
    const method = version === 0 ? 0 : read(2) & 15
    const reference = read(2)
    const base = read(baseSize)
    const extents = read(2)
    if (!ids.has(id)) {
      at += extents * (indexSize + offsetSize + lengthSize)
      continue
    }
    for (let extent = 0; extent < extents; extent++) {
      read(indexSize)
      const start = base + read(offsetSize)
      const length = read(lengthSize)
      if (length === 0 || reference !== 0 || method > 1) throw new UncleanMedia()
      yield { start, end: start + length, inMeta: method === 1 }
    }
  }
}

/**
 * Overwrites the metadata that is inside the `meta` box of a picture, whose first byte is at the place `at` of the file, and gives the places of the
 * items behind the box that are to be overwritten.
 */
function cleanPicture(meta: Uint8Array, at: number): Range[] {
  const boxes = boxesIn(meta, 4, meta.length)
  const typed = (type: string) => boxes.filter((box) => box.type === type)
  const ids = new Set(typed("iinf").flatMap((iinf) => [...metadataItems(meta, iinf)]))
  const places = typed("iloc").flatMap((iloc) => [...itemPlaces(meta, iloc, ids)])
  const idat = typed("idat")[0]
  const behind: Range[] = []
  const inside: Range[] = []
  for (const { start, end, inMeta } of places) {
    if (!inMeta && start >= at + meta.length) {
      behind.push({ start, end })
      continue
    }
    const shift = inMeta ? (idat?.body ?? 0) : -at
    if (!idat || start + shift < idat.body || end + shift > idat.end) throw new UncleanMedia()
    inside.push({ start: start + shift, end: end + shift })
  }
  let cleared = 0
  for (const { start, end } of inside.sort(byStart)) {
    meta.fill(0, Math.max(start, cleared), Math.max(end, cleared))
    cleared = Math.max(end, cleared)
  }
  for (const box of boxes) if (!PICTURE_BOXES.has(box.type)) blank(meta, box)
  for (const iprp of typed("iprp"))
    for (const ipco of boxesIn(meta, iprp.body, iprp.end))
      if (ipco.type === "ipco")
        for (const property of boxesIn(meta, ipco.body, ipco.end))
          if (DESCRIPTIONS.has(property.type)) blank(meta, property)
  meta.fill(0, boxes.at(-1)?.end ?? 4)
  return behind
}

/** The boxes of an ISO media file. Nothing moves: a file gives the places of its parts as offsets, so what goes is overwritten. */
function* boxedMedia(write: Write, isPicture: boolean): Read<void> {
  let at = 0
  let blanks: Range[] = []
  let passed = 0
  let described = false

  function* keep(count: number): Read<void> {
    for (const end = at + count; at < end;) {
      while (passed < blanks.length && blanks[passed]!.end <= at) passed++
      const range = blanks[passed]
      const inside = range !== undefined && range.start <= at
      const stop = Math.min(end, range ? (inside ? range.end : range.start) : Infinity)
      yield* pass(stop - at, inside ? ZERO : "keep")
      at = stop
    }
  }

  function* clear(count: number): Read<void> {
    yield* pass(count, ZERO)
    at += count
  }

  /** The header of the next box, which ends within `left` bytes. */
  function* header(left: number): Read<{ type: string; head: Uint8Array; body: number }> {
    let head = yield* hold(8)
    let size = u32be(head, 0)
    if (size === 1) {
      head = joined([head, yield* hold(8)])
      size = u32be(head, 8) * 0x100000000 + u32be(head, 12)
      if (!Number.isSafeInteger(size)) throw new UncleanMedia()
    } else if (size === 0) size = left
    if (size < head.length || size > left) throw new UncleanMedia()
    at += head.length
    return { type: ascii(head, 4, 8), head, body: size - head.length }
  }

  function writeFree(head: Uint8Array): void {
    const free = head.slice()
    free.set(bytesOf("free"), 4)
    write(free)
  }

  function* movie(container: string, size: number): Read<void> {
    let left = size
    while (left >= 8) {
      const { type, head, body } = yield* header(left)
      left -= head.length + body
      if (type === "cmov") throw new UncleanMedia()
      if (MOVIE_METADATA.has(type) || (type === "uuid" && !FRAGMENT.has(container))) {
        writeFree(head)
        yield* clear(body)
        continue
      }
      write(head)
      yield* type === WALKED[container] ? movie(type, body) : keep(body)
    }
    yield* clear(left)
  }

  function* meta(head: Uint8Array, body: number): Read<void> {
    const start = at
    const held = (yield* hold(Math.min(body, Math.max(HEAD_BYTES - at, 0)))).slice()
    at += held.length
    if (handlerOf(held) !== "pict") {
      writeFree(head)
      write(held.fill(0))
      return yield* clear(body - held.length)
    }
    if (held.length < body) throw new UncleanMedia()
    blanks = [...blanks.slice(passed), ...cleanPicture(held, start)].sort(byStart)
    passed = 0
    described = true
    write(head)
    write(held)
  }

  try {
    for (;;) {
      const { type, head, body } = yield* header(Infinity)
      if (type === "meta") {
        const before: boolean = described
        described = false
        yield* meta(head, body)
        described ||= before
      } else if (type === "moov" || type === "moof") {
        write(head)
        described ||= type === "moov"
        yield* movie(type, body)
      } else if (FILE_BOXES.has(type)) {
        write(head)
        yield* keep(body)
      } else {
        writeFree(head)
        yield* clear(body)
      }
    }
  } catch (error) {
    throw error instanceof Ended && isPicture && !described ? new UncleanMedia() : error
  }
}

/**
 * What removes the location and the other metadata from a file as it is copied, chosen by its first bytes; `undefined` for a file of a kind that is
 * stored as it came. No picture is decoded. The stream fails with an `UncleanMedia` for a file it cannot walk, and is never longer than the file.
 */
export function cleanMedia(head: Uint8Array): TransformStream<Uint8Array, Uint8Array> | undefined {
  const type = sniffMedia(head)
  switch (type) {
    case "image/jpeg":
      return cleaner(jpeg)
    case "image/png":
      return cleaner(png)
    case "image/webp":
      return cleaner(webp)
    case "image/gif":
      return cleaner(gif)
    case "image/heic":
    case "image/avif":
    case "video/mp4":
    case "video/quicktime":
      return cleaner((write) => boxedMedia(write, type.startsWith("image/")))
    default:
      return undefined
  }
}
