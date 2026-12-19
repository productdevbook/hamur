import { describe, expect, test } from "bun:test"
import { png as picture } from "../../../../tests/utils/png.ts"
import { exifOrientation, jpegOrientation, pngSize } from "../../../hamur/src/build/image-size.ts"
import { cleanMedia, HEAD_BYTES, UncleanMedia } from "./media-clean.ts"

type Part = string | number | readonly number[] | Uint8Array

const join = (...parts: Part[]): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(
    parts.flatMap((part) => {
      if (typeof part === "number") return [part]
      return typeof part === "string" ? [...part].map((char) => char.charCodeAt(0)) : [...part]
    }),
  )
const be16 = (value: number) => [(value >>> 8) & 255, value & 255]
const be32 = (value: number) => [...be16(value >>> 16), ...be16(value)]
const le32 = (value: number) => be32(value).reverse()

const MARKS = ["41.0082N", "Jane Roe", "SN-0042"]
const SECRET = MARKS.join(" ")

/** An EXIF block with a description, and the orientation when it is given. */
function tiff(orientation?: number, little = false): Uint8Array {
  const short = (value: number) => (little ? be16(value).reverse() : be16(value))
  const long = (value: number) => (little ? le32(value) : be32(value))
  const count = orientation === undefined ? 1 : 2
  return join(
    little ? "II" : "MM",
    short(42),
    long(8),
    short(count),
    ...[short(0x010e), short(2), long(SECRET.length), long(14 + 12 * count)],
    ...(orientation === undefined ? [] : [short(0x0112), short(3), long(1), short(orientation), short(0)]),
    long(0),
    SECRET,
  )
}

/** The EXIF block that holds one orientation and nothing else. */
const oriented = (value: number) =>
  join("MM", 0, 42, be32(8), be16(1), be16(0x0112), be16(3), be32(1), be16(value), 0, 0, be32(0))

const segment = (marker: number, ...parts: Part[]) => {
  const data = join(...parts)
  return join(0xff, marker, be16(data.length + 2), data)
}
const exifSegment = (block: Uint8Array) => segment(0xe1, "Exif\0\0", block)

const JFIF = join("JFIF\0", 1, 2, 1, be16(72), be16(72))
const ICC = segment(0xe2, "ICC_PROFILE\0", 1, 1, "a profile")
const ADOBE = segment(0xee, "Adobe", be16(100), be16(0), be16(0), 1)
const TABLE = segment(0xdb, 0, new Uint8Array(64).fill(3))
const CODES = segment(0xc4, 0, new Uint8Array(17).fill(1))
const FRAME = segment(0xc2, 8, be16(4), be16(8), 1, 1, 0x11, 0)
const SCAN = join(segment(0xda, 1, 1, 0, 0, 0x3f, 0), 0x12, 0xff, 0, 0x34, 0xff, 0xd0, 0x56)
const SOI = [0xff, 0xd8]
const EOI = [0xff, 0xd9]
const JPEG = join(
  ...[SOI, segment(0xe0, JFIF, 1, 1, "rgb"), exifSegment(tiff(6))],
  ...[segment(0xe1, "http://ns.adobe.com/xap/1.0/\0", SECRET), ICC, segment(0xe2, "MPF\0", SECRET)],
  ...[segment(0xed, "Photoshop 3.0\0", SECRET), ADOBE, segment(0xfe, SECRET), SECRET, TABLE, 0xff, FRAME],
  ...[SCAN, segment(0xfe, SECRET), CODES, SCAN, EOI],
  ...[SOI, exifSegment(tiff(3)), SCAN, EOI, be32(16), "ftypisom", be32(0), SECRET],
)
const JPEG_KEPT = join(
  ...[SOI, segment(0xe0, JFIF, 0, 0), exifSegment(oriented(6)), ICC, ADOBE, TABLE, FRAME, SCAN, CODES, SCAN, EOI],
)

const chunk = (type: string, ...parts: Part[]) => {
  const body = join(type, ...parts)
  return join(be32(body.length - 4), body, be32(Bun.hash.crc32(body)))
}
const SIGNATURE = [0x89, ..."PNG\r\n\x1a\n"].map((char) => (typeof char === "string" ? char.charCodeAt(0) : char))
const IHDR = chunk("IHDR", be32(8), be32(4), 8, 2, 0, 0, 0)
const MOVES = join(chunk("acTL", be32(2), be32(0)), chunk("fcTL", new Uint8Array(26)))
const PNG = join(
  ...[SIGNATURE, IHDR, chunk("iCCP", "a\0\0profile"), chunk("tEXt", SECRET), chunk("eXIf", tiff(8)), MOVES],
  ...[chunk("IDAT", "pixels"), chunk("iTXt", SECRET), chunk("fdAT", "more"), chunk("tIME", SECRET)],
  ...[chunk("prVt", SECRET), chunk("IEND"), SECRET],
)
const PNG_KEPT = join(
  ...[SIGNATURE, IHDR, chunk("iCCP", "a\0\0profile"), chunk("eXIf", oriented(8)), MOVES],
  ...[chunk("IDAT", "pixels"), chunk("fdAT", "more"), chunk("IEND")],
)

const webpChunk = (type: string, ...parts: Part[]) => {
  const data = join(...parts)
  return join(type, le32(data.length), data, data.length % 2 ? [0] : [])
}
const webp = (...chunks: Uint8Array[]) => {
  const body = join("WEBP", ...chunks)
  return join("RIFF", le32(body.length), body)
}
const WEBP_START = join(
  ...[
    webpChunk("VP8X", 0x2e, 0, 0, 0, 7, 0, 0, 3, 0, 0),
    webpChunk("ICCP", "profile"),
    webpChunk("ANIM", be32(0), 0, 0),
  ],
  ...[webpChunk("ANMF", "a frame"), webpChunk("ANMF", "another one")],
)
const WEBP = join(
  webp(WEBP_START, webpChunk("EXIF", tiff(5)), webpChunk("XMP ", SECRET, "!"), webpChunk("JUNK", SECRET)),
  SECRET,
)
const WEBP_KEPT = webp(
  WEBP_START,
  webpChunk("EXIF", oriented(5), new Uint8Array(tiff(5).length - 26)),
  webpChunk("XMP ", " ".repeat(SECRET.length + 1)),
  webpChunk("JUNK", new Uint8Array(SECRET.length)),
)

const blocks = (...parts: string[]) => join(...parts.flatMap((part) => [part.length, part]), 0)
const extension = (label: number, ...parts: string[]) => join(0x21, label, blocks(...parts))
/** The 258 bytes that end an XMP packet, which is no row of sub-blocks itself. */
const XMP_END = join(
  1,
  Array.from({ length: 256 }, (_, n) => 255 - n),
  0,
)
const GIF_START = join(...["GIF89a", 2, 0, 2, 0, 0x80, 0, 0, "colour", extension(0xff, "NETSCAPE2.0", "\x01\0\0")])
const GIF_FRAME = join(
  extension(0xf9, "\x04\x0a\0\0"),
  0x2c,
  0,
  0,
  0,
  0,
  2,
  0,
  2,
  0,
  0x80,
  "colour",
  2,
  blocks("abc", "d"),
)
const GIF = join(
  ...[GIF_START, extension(0xfe, SECRET, SECRET), extension(0xff, "ICCRGBG1012", "profile"), GIF_FRAME],
  ...[0x21, 0xff, 11, "XMP DataXMP", SECRET, XMP_END, extension(0xff, "MGKIPTC0000", SECRET), extension(0xfe)],
  ...[GIF_FRAME, 0x3b, SECRET],
)
const GIF_KEPT = join(GIF_START, extension(0xff, "ICCRGBG1012", "profile"), GIF_FRAME, GIF_FRAME, 0x3b)

const box = (type: string, ...parts: Part[]) => {
  const data = join(...parts)
  return join(be32(8 + data.length), type, data)
}
const full = (type: string, version: number, ...parts: Part[]) => box(type, version, 0, 0, 0, ...parts)
const handler = (type: string) => full("hdlr", 0, be32(0), type, be32(0), be32(0), be32(0), 0)
const item = (id: number, type: string) => full("infe", 2, be16(id), be16(0), type, "\0")

const at = (file: Uint8Array, part: Uint8Array) => Buffer.from(file).indexOf(part)
/** `file` with each of `parts` as zeros and each of `boxes` as a `free` one. */
function overwritten(file: Uint8Array, parts: Uint8Array[], boxes: Uint8Array[]): Uint8Array {
  const copy = file.slice()
  for (const part of parts) copy.fill(0, at(file, part), at(file, part) + part.length)
  for (const one of boxes) copy.set(join(one.subarray(0, 4), "free", new Uint8Array(one.length - 8)), at(file, one))
  return copy
}

const PIXELS = join("the pixels of it")
const ITEMS = [join(be32(6), "Exif\0\0", tiff(6)), join("<x:xmpmeta>", SECRET), join("urn:", SECRET)] as const
const DESCRIBED = full("udes", 0, "en\0", SECRET)
const XML = full("xml ", 0, SECRET)
const BEHIND = box("uuid", "0123456789abcdef", SECRET)

/** A picture of one image item and the three items of metadata, the EXIF one in `idat` when `inMeta` is set. */
function heic(brand: string, inMeta = false): Uint8Array {
  const [exif, xmp, uri] = ITEMS
  const start = box("ftyp", brand, be32(0), "mif1", brand)
  const stored = inMeta ? [PIXELS, xmp, uri] : [PIXELS, exif, xmp, uri]
  const metaAt = (body: number) => {
    const place = (part: Uint8Array) => body + at(join(...stored), part)
    const entry = (id: number, method: number, offset: number, length: number) =>
      join(be16(id), be16(method), be16(0), be16(1), be32(offset), be32(length))
    return full(
      "meta",
      0,
      ...[handler("pict"), full("pitm", 0, be16(1))],
      full("iinf", 0, be16(4), item(1, "hvc1"), item(2, "Exif"), item(3, "mime"), item(4, "uri ")),
      full(
        "iloc",
        1,
        ...[0x44, 0x00, be16(4), entry(1, 0, place(PIXELS), PIXELS.length)],
        entry(2, inMeta ? 1 : 0, inMeta ? 0 : place(exif), exif.length),
        ...[entry(3, 0, place(xmp), xmp.length), entry(4, 0, place(uri), uri.length)],
      ),
      box("iprp", box("ipco", full("ispe", 0, be32(8), be32(4)), DESCRIBED, box("irot", 1)), full("ipma", 0, be32(0))),
      ...(inMeta ? [box("idat", exif)] : []),
      XML,
    )
  }
  return join(start, metaAt(start.length + metaAt(0).length + 8), box("mdat", ...stored), BEHIND)
}
const heicKept = (file: Uint8Array) => overwritten(file, [...ITEMS], [DESCRIBED, XML, BEHIND])

const USER = [1, 2, 3].map((n) => box("udta", box("\xa9xyz", n, SECRET)))
const KEYS = box("meta", handler("mdta"), box("keys", SECRET))
const FILE_META = full("meta", 0, handler("ID32"), box("ID32", SECRET))
const USER_OF_FRAGMENT = [4, 5].map((n) => box("udta", box("\xa9xyz", n, SECRET)))
const KEYS_OF_FRAGMENT = box("meta", handler("mdta"), box("keys", "of a fragment", SECRET))
const FREED = [...USER, KEYS, FILE_META, BEHIND]
const movie = (mdat: number) =>
  box(
    "moov",
    ...[box("mvhd", "header"), USER[0]!],
    box(
      "trak",
      ...[box("tkhd", "track"), USER[1]!, KEYS],
      box("mdia", box("mdhd", "media"), USER[2]!, box("minf", full("stco", 0, be32(1), be32(mdat)))),
    ),
  )
const FTYP = box("ftyp", "isom", be32(0), "mp42")
const FRONT = join(FTYP, movie(FTYP.length + movie(0).length + 8), box("mdat", PIXELS), FILE_META, BEHIND)
const WIDE = box("wide")
const LATE = join(
  ...[box("ftyp", "qt  ", be32(0)), WIDE, be32(1), "mdat", be32(0), be32(16 + PIXELS.length), PIXELS, movie(40)],
  ...[FILE_META, BEHIND],
)

const PROTECTION = box("uuid", "0123456789abcdef", "a key")
const FRAGMENTED = join(
  ...[FTYP, movie(0)],
  box(
    "moof",
    box("mfhd", "one"),
    USER_OF_FRAGMENT[0]!,
    PROTECTION,
    box("traf", box("tfhd", "a"), USER_OF_FRAGMENT[1]!, KEYS_OF_FRAGMENT, box("trun", "b")),
  ),
  box("mdat", PIXELS),
)

const SAMPLES: Record<string, [file: Uint8Array, kept: Uint8Array]> = {
  JPEG: [JPEG, JPEG_KEPT],
  PNG: [PNG, PNG_KEPT],
  WebP: [WEBP, WEBP_KEPT],
  GIF: [GIF, GIF_KEPT],
  HEIC: [heic("heic"), heicKept(heic("heic"))],
  "AVIF with its EXIF in idat": [heic("avif", true), heicKept(heic("avif", true))],
  "MP4 with moov in front": [FRONT, overwritten(FRONT, [], FREED)],
  "MP4 of fragments": [FRAGMENTED, overwritten(FRAGMENTED, [], [...USER, KEYS, ...USER_OF_FRAGMENT, KEYS_OF_FRAGMENT])],
  "QuickTime with moov behind": [LATE, overwritten(LATE, [], [WIDE, ...FREED])],
}

type Cleaned = Uint8Array | "refused" | undefined

async function read(stream: ReadableStream<Uint8Array>): Promise<Cleaned> {
  const reader = stream.getReader()
  const parts: Uint8Array[] = []
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return new Uint8Array(Buffer.concat(parts))
      parts.push(value)
    }
  } catch (error) {
    if (error instanceof UncleanMedia) return "refused"
    throw error
  }
}

/** What becomes of a file that comes in chunks of `size` bytes, the first of them of `first` bytes. */
async function clean(file: Uint8Array, size = file.length, first = size): Promise<Cleaned> {
  const pass = cleanMedia(file.subarray(0, HEAD_BYTES))
  if (!pass) return undefined
  let start = 0
  const source = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (start >= file.length) return controller.close()
      const end = start + (start === 0 ? first : size)
      controller.enqueue(file.subarray(start, end))
      start = end
    },
  })
  return read(source.pipeThrough(pass))
}

const same = (one: Cleaned, other: Cleaned) =>
  one instanceof Uint8Array && other instanceof Uint8Array ? Buffer.compare(one, other) === 0 : one === other
const marksIn = (file: Uint8Array) => MARKS.filter((mark) => Buffer.from(file).includes(mark))
async function bytesOf(file: Uint8Array): Promise<Uint8Array> {
  const cleaned = await clean(file)
  if (!(cleaned instanceof Uint8Array)) throw new TypeError("the file was not cleaned")
  return cleaned
}

describe("a file without its metadata", () => {
  for (const [name, [file, kept]] of Object.entries(SAMPLES)) {
    test(
      name + ": the picture, its colours and its turn stay, the rest goes, wherever the stream is split",
      async () => {
        expect(marksIn(file)).toEqual(MARKS)
        expect(marksIn(kept)).toEqual([])
        expect(await bytesOf(file)).toEqual(new Uint8Array(kept))
        expect(kept.length).toBeLessThanOrEqual(file.length)
        for (const size of [1, 2, 7, 65_536]) expect([size, same(await clean(file, size), kept)]).toEqual([size, true])
        const differs: number[] = []
        for (let cut = 1; cut < file.length; cut++)
          if (!same(await clean(file, file.length, cut), kept)) differs.push(cut)
        expect(differs).toEqual([])
        expect(same(await bytesOf(kept), kept)).toBe(true)
      },
    )

    test(name + ": cut short, it is kept as far as it goes or refused, and nothing of the rest is in it", async () => {
      const wrong: number[] = []
      for (let length = 0; length < file.length; length++) {
        const cleaned = await clean(file.subarray(0, length))
        if (cleaned instanceof Uint8Array && !same(cleaned, kept.subarray(0, cleaned.length))) wrong.push(length)
      }
      expect(wrong).toEqual([])
      expect(await clean(file.subarray(0, file.length - 1))).toBeInstanceOf(Uint8Array)
    })

    test(
      name + ": with any byte changed, it is cleaned or refused, the same for every split, and never longer",
      async () => {
        const wrong: Array<[number, number]> = []
        for (let place = 0; place < file.length; place++)
          for (const value of [0, 0xff]) {
            const changed = file.slice()
            changed[place] = value
            const cleaned = await clean(changed)
            if (!same(cleaned, await clean(changed, 61))) wrong.push([place, value])
            if (cleaned instanceof Uint8Array && cleaned.length > file.length) wrong.push([place, value])
          }
        expect(wrong).toEqual([])
      },
      60_000,
    )
  }

  test("the orientation is read in both byte orders and written alone; a picture that stands upright gets no EXIF", async () => {
    const readers = {
      jpeg: (block: Uint8Array) => join(SOI, exifSegment(block), FRAME, SCAN, EOI),
      png: (block: Uint8Array) => join(SIGNATURE, IHDR, chunk("eXIf", block), chunk("IDAT", "x"), chunk("IEND")),
      webp: (block: Uint8Array) => webp(webpChunk("VP8 ", "x"), webpChunk("EXIF", block)),
    }
    const blockIn = (file: Uint8Array, type: string) => file.subarray(Buffer.from(file).indexOf(type) + type.length)
    for (const little of [false, true])
      for (const value of [undefined, 1, 2, 3, 4, 5, 6, 7, 8]) {
        const block = tiff(value, little)
        const turned = value === 1 ? undefined : value
        const jpeg = await bytesOf(readers.jpeg(block))
        expect([little, value, jpegOrientation(jpeg)]).toEqual([little, value, turned])
        expect(Buffer.from(jpeg).includes("Exif")).toBe(turned !== undefined)
        const png = await bytesOf(readers.png(block))
        expect(Buffer.from(png).includes("eXIf")).toBe(turned !== undefined)
        if (turned) expect(exifOrientation(blockIn(png, "eXIf"))).toBe(turned)
        const { length } = readers.webp(block)
        for (const one of [block, join("Exif\0\0", block)]) {
          const cleaned = await bytesOf(readers.webp(one))
          expect(exifOrientation(blockIn(cleaned, "EXIF").subarray(4))).toBe(turned)
          expect(marksIn(cleaned)).toEqual([])
          expect(cleaned.length).toBe(length + one.length - block.length)
        }
      }
  })

  test("an EXIF block longer than 64 KiB gives its orientation and goes", async () => {
    const block = join(tiff(6), new Uint8Array(100_001), SECRET)
    const file = join(SIGNATURE, IHDR, chunk("eXIf", block), chunk("IDAT", "x"), chunk("IEND"))
    const kept = join(SIGNATURE, IHDR, chunk("eXIf", oriented(6)), chunk("IDAT", "x"), chunk("IEND"))
    for (const size of [file.length, 1000]) expect([size, same(await clean(file, size), kept)]).toEqual([size, true])
    const one = webp(webpChunk("VP8 ", "x"), webpChunk("EXIF", block))
    const cleaned = await bytesOf(one)
    expect(cleaned).toEqual(
      webp(webpChunk("VP8 ", "x"), webpChunk("EXIF", oriented(6), new Uint8Array(block.length - 26))),
    )
  })

  test("an EXIF block shorter than the one written for it is not made longer", async () => {
    const short = oriented(6).subarray(0, 22)
    const file = join(SOI, exifSegment(short), FRAME, SCAN, EOI)
    const cleaned = await bytesOf(file)
    expect([cleaned.length, jpegOrientation(cleaned)]).toEqual([file.length, 6])
  })

  test("the pixels of a real JPEG, PNG and WebP decode to the same", async () => {
    const pixels = async (file: Uint8Array) => new Uint8Array(await new Bun.Image(file).png().bytes())
    const source = picture(16, 8)
    for (const progressive of [false, true]) {
      const jpeg = await new Bun.Image(source).jpeg({ progressive }).bytes()
      const photo = join(jpeg.subarray(0, 2), exifSegment(tiff(6)), segment(0xfe, SECRET), jpeg.subarray(2), jpeg)
      const cleaned = await bytesOf(photo)
      expect(marksIn(cleaned)).toEqual([])
      expect(await pixels(cleaned)).toEqual(await pixels(photo))
      expect(pngSize(await pixels(cleaned))).toEqual({ width: 8, height: 16 })
    }
    const png = join(source.subarray(0, 33), chunk("tEXt", "Author\0", SECRET), source.subarray(33), SECRET)
    expect(await bytesOf(png)).toEqual(source)
    const lossless = await new Bun.Image(source).webp({ lossless: true }).bytes()
    const extended = webp(
      webpChunk("VP8X", 0x0c, 0, 0, 0, 15, 0, 0, 7, 0, 0),
      lossless.subarray(12),
      webpChunk("EXIF", tiff()),
      webpChunk("XMP ", SECRET),
    )
    const cleaned = await bytesOf(extended)
    expect(marksIn(cleaned)).toEqual([])
    expect(await pixels(cleaned)).toEqual(await pixels(source))
  })

  test("a GIF ends at a byte behind a frame that starts no block, and nothing after it stays", async () => {
    const kept = join(GIF_START, GIF_FRAME, 0x3b)
    for (const rest of [join(0), new Uint8Array(500), join(0, GIF_FRAME, 0x3b), join(7, SECRET, 0x3b)]) {
      const file = join(GIF_START, GIF_FRAME, rest)
      for (const size of [file.length, 1]) expect([size, same(await clean(file, size), kept)]).toEqual([size, true])
    }
  })

  test("a GIF of one-byte sub-blocks goes on in chunks of a few thousand parts and is the same", async () => {
    const image = [0x2c, 0, 0, 0, 0, 2, 0, 2, 0, 0, 2]
    const file = join(GIF_START, image, new Uint8Array(100_000).fill(1), 0, 0x3b)
    const sizes: number[] = []
    const source = new Blob([file]).stream().pipeThrough(cleanMedia(file)!)
    const counted = source.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(part, controller) {
          sizes.push(part.length)
          controller.enqueue(part)
        },
      }),
    )
    expect(same(await read(counted), file)).toBe(true)
    expect(Math.max(...sizes)).toBeLessThan(10_000)
  })

  test("a file of another kind is stored as it came", () => {
    for (const start of [
      "%PDF-1.7",
      "ID3\x04",
      "OggS",
      "fLaC",
      "\x1aE\xdf\xa3",
      "RIFF\0\0\0\0WAVE",
      "II*\0",
      "<svg/>",
      "",
    ])
      expect([start, cleanMedia(join(start))]).toEqual([start, undefined])
    expect(cleanMedia(box("ftyp", "M4A ", be32(0)))).toBeUndefined()
  })
})

describe("a file that cannot be cleaned is refused", () => {
  const meta = (...parts: Part[]) =>
    full("meta", 0, handler("pict"), full("iinf", 0, be16(1), item(2, "Exif")), ...parts)
  const still = (...parts: Part[]) => join(box("ftyp", "heic", be32(0)), meta(...parts), box("mdat", ITEMS[0]))
  const entry = (...parts: Part[]) => still(full("iloc", 1, 0x44, 0, be16(1), be16(2), ...parts))
  const CASES: Record<string, Uint8Array> = {
    "a JPEG without a scan": join(SOI, TABLE, FRAME, EOI),
    "a JPEG that ends before its scan": join(SOI, TABLE, FRAME),
    "a JPEG segment shorter than its own length": join(SOI, 0xff, 0xdb, 0, 1, SCAN, EOI),
    "a JPEG segment shorter than its own length behind a scan": join(SOI, SCAN, 0xff, 0xc4, 0, 0, SCAN, EOI),
    "a PNG chunk longer than a chunk may be": join(SIGNATURE, IHDR, be32(0xffffffff), "IDAT", "x"),
    "bytes in a PNG that are no chunk": join(SIGNATURE, IHDR, be32(4), 0, 1, 2, 3, be32(0), be32(0)),
    "a PNG whose end holds bytes": join(SIGNATURE, IHDR, chunk("IDAT", "x"), chunk("IEND", SECRET)),
    "a WebP chunk longer than its file": join(webp(join("VP8 ", le32(500), "x")), new Uint8Array(600)),
    "bytes in a WebP that are no chunk": webp(webpChunk("VP8 ", "x"), join(0, 1, 2, 3, le32(0))),
    "a WebP whose length leaves its picture out": join("RIFF", le32(4), "WEBP", webpChunk("VP8 ", "x")),
    "a GIF of no version": join("GIF8xx", 2, 0, 2, 0, 0, 0, 0, GIF_FRAME, 0x3b),
    "bytes in a GIF that are no block, before any frame": join(GIF_START, 7, GIF_FRAME, 0x3b),
    "a HEIC without its list of items": box("ftyp", "heic", be32(0)),
    "a HEIC whose list of items is cut": join(
      box("ftyp", "heic", be32(0)),
      be32(900),
      "meta",
      be32(0),
      handler("pict"),
    ),
    "a HEIC whose list of items starts past the first bytes": join(
      ...[box("ftyp", "heic", be32(0)), be32(HEAD_BYTES), "mdat"],
      ...[new Uint8Array(HEAD_BYTES - 8), meta()],
    ),
    "an item in front of the list": entry(be16(0), be16(0), be16(1), be32(8), be32(8)),
    "an item past idat": still(
      full("iloc", 1, 0x44, 0, be16(1), be16(2), be16(1), be16(0), be16(1), be32(4), be32(8)),
      box("idat", be32(0), be32(0)),
    ),
    "an item in an idat that is missing": entry(be16(1), be16(0), be16(1), be32(0), be32(8)),
    "an item made of another one": entry(be16(2), be16(0), be16(1), be32(0), be32(8)),
    "an item in another file": entry(be16(0), be16(1), be16(1), be32(4000), be32(8)),
    "an item of no length": entry(be16(0), be16(0), be16(1), be32(4000), be32(0)),
    "more extents than there are bytes": entry(be16(0), be16(0), be16(0xffff), be32(4000), be32(8)),
    "more items than there are bytes": still(
      full("iloc", 2, 0x44, 0, be32(0xffffffff), be32(9), be16(0), be16(0), be16(0)),
    ),
    "extents that take no bytes": still(full("iloc", 1, 0, 0, be16(1), be16(2), be16(0), be16(0), be16(0xffff))),
    "a field of three bytes": still(full("iloc", 1, 0x34, 0, be16(0))),
    "an offset past what a number holds": still(
      full("iloc", 1, 0x84, 0, be16(1), be16(2), be16(0), be16(0), be16(1), be32(0xffffffff), be32(0), be32(8)),
    ),
    "an iloc of no known version": still(full("iloc", 3, 0x44, 0, be16(0))),
    "a box in the list longer than the list": still(be32(5000), "iprp", be32(0)),
    "an item entry that is cut": still(full("iinf", 0, be16(1), full("infe", 2, be16(2)))),
    "a box shorter than its header": join(FTYP, be32(4), "mdat", PIXELS),
    "a long box shorter than its header": join(FTYP, be32(1), "mdat", be32(0), be32(15), PIXELS),
    "a box longer than a number holds": join(FTYP, be32(1), "mdat", be32(0xffffffff), be32(0), PIXELS),
    "a track longer than its movie": join(FTYP, box("moov", be32(90), "trak", be32(0)), box("mdat", PIXELS)),
    "a movie that is compressed": join(FTYP, box("moov", box("cmov", SECRET)), box("mdat", PIXELS)),
  }
  for (const [name, file] of Object.entries(CASES))
    test(name, async () => {
      expect(await clean(file)).toBe("refused")
      expect(await clean(file, file.length > HEAD_BYTES ? 65_536 : 1)).toBe("refused")
    })

  test("a list of items that never ends is refused at 1 MiB, with no more of it read", async () => {
    const start = join(box("ftyp", "avif", be32(0)), be32(900_000_000), "meta", be32(0), handler("pict"))
    let sent = 0
    const source = new ReadableStream<Uint8Array>({
      pull(controller) {
        const next = sent === 0 ? start : new Uint8Array(65_536)
        sent += next.length
        controller.enqueue(next)
      },
    })
    expect(await read(source.pipeThrough(cleanMedia(start)!))).toBe("refused")
    expect(sent).toBeLessThan(HEAD_BYTES + 4 * 65_536)
  })
})

test("items are found by offsets of eight bytes, from a base, in several extents that overlap and in any order", async () => {
  const start = box("ftyp", "heic", be32(0))
  const metaAt = (body: number) =>
    full(
      "meta",
      0,
      handler("pict"),
      full(
        "iinf",
        1,
        be32(2),
        full("infe", 3, be32(70_000), be16(0), "Exif", 0),
        full("infe", 3, be32(1), be16(0), "hvc1", 0),
      ),
      full(
        "iloc",
        2,
        ...[0x84, 0x40, be32(2), be32(70_000), be16(0), be16(0), be32(body), be16(3)],
        ...[be32(0), be32(10), be32(4), be32(0), be32(4), be32(5), be32(0), be32(2), be32(4)],
        ...[be32(1), be16(0), be16(0), be32(body), be16(1), be32(0), be32(0), be32(2)],
      ),
    )
  const meta = metaAt(start.length + metaAt(0).length + 8)
  const file = join(start, meta, box("mdat", "abcdefghijklmnop"))
  const kept = join(start, meta, box("mdat", "ab", new Uint8Array(7), "j", new Uint8Array(4), "op"))
  for (const size of [file.length, 1, 5]) expect([size, same(await clean(file, size), kept)]).toEqual([size, true])
})

test("tracks inside tracks are walked one deep, however many there are", async () => {
  let nested = box("free")
  for (let depth = 0; depth < 2000; depth++) nested = box("trak", nested)
  const file = join(FTYP, box("moov", nested))
  expect(same(await clean(file), file)).toBe(true)
})
