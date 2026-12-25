import { expect, test } from "bun:test"
import {
  exifOrientation,
  gifSize,
  icoSizes,
  iconSizes,
  imageSize,
  jpegSize,
  pngSize,
  readImageMeta,
  svgSize,
  webpSize,
} from "./image-size.ts"

const text = (value: string) => [...value].map((char) => char.charCodeAt(0))
const png = (width: number, height: number) =>
  new Uint8Array([
    0x89,
    ...text("PNG"),
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    0,
    0,
    0,
    13,
    ...text("IHDR"),
    0,
    0,
    width >> 8,
    width & 255,
    0,
    0,
    height >> 8,
    height & 255,
  ])
const ico = (...sizes: number[]) =>
  new Uint8Array([
    0,
    0,
    1,
    0,
    sizes.length,
    0,
    ...sizes.flatMap((size) => [size, size, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  ])

test("png: width and height of IHDR", () => {
  expect(pngSize(png(300, 200))).toEqual({ width: 300, height: 200 })
  expect(pngSize(new Uint8Array(30))).toBeUndefined()
})

test("jpeg: the first SOF marker, skipping an APP segment, DHT and standalone markers", () => {
  const bytes = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc4, 0, 3, 9, 0xff, 0xff, 0xc2, 0, 11, 8, 0, 20, 0, 30, 3, 0, 0, 0,
  ])
  expect(jpegSize(bytes)).toEqual({ width: 30, height: 20 })
  expect(jpegSize(new Uint8Array([1, 2, 3]))).toBeUndefined()
})

test("ico: every entry, 0 read as 256", () => {
  expect(icoSizes(ico(16, 32, 0))).toEqual([
    { width: 16, height: 16 },
    { width: 32, height: 32 },
    { width: 256, height: 256 },
  ])
  expect(icoSizes(new Uint8Array([0, 0, 1, 0, 2, 0]))).toBeUndefined()
})

test("svg: width and height, else the viewBox, else none", () => {
  expect(svgSize('<svg xmlns="x" width="24px" height="48"></svg>')).toEqual({ width: 24, height: 48 })
  expect(svgSize("<svg viewBox='0 0 100 50'></svg>")).toEqual({ width: 100, height: 50 })
  expect(svgSize('<svg width="100%" height="100%"></svg>')).toBeUndefined()
  expect(svgSize('<svg aria-label="a > b" width="24" height="48"></svg>')).toEqual({ width: 24, height: 48 })
  expect(svgSize('<!-- <svg width="1" height="1"> -->\n<svg width="24" height="48"></svg>')).toEqual({
    width: 24,
    height: 48,
  })
})

test("gif: the logical screen", () => {
  expect(gifSize(new Uint8Array([...text("GIF89a"), 5, 0, 7, 0]))).toEqual({ width: 5, height: 7 })
})

test("webp: VP8X, VP8L and VP8", () => {
  const head = (chunk: string) => [...text("RIFF"), 0, 0, 0, 0, ...text("WEBP"), ...text(chunk), 0, 0, 0, 0]
  const pad = (bytes: number[]) => new Uint8Array([...bytes, ...new Array(Math.max(0, 32 - bytes.length)).fill(0)])
  expect(webpSize(pad([...head("VP8X"), 0, 0, 0, 0, 99, 0, 0, 49, 0, 0]))).toEqual({ width: 100, height: 50 })
  expect(webpSize(pad([...head("VP8L"), 0x2f, 99, 0x40 | 0, 0, 0]))).toEqual({ width: 100, height: 2 })
  expect(webpSize(pad([...head("VP8 "), 0, 0, 0, 0x9d, 0x01, 0x2a, 64, 0, 32, 0]))).toEqual({ width: 64, height: 32 })
})

test("iconSizes: sizes attribute per extension, any for svg, and the errors name the file", () => {
  expect(iconSizes(png(32, 32), "png", "app/icon.png")).toBe("32x32")
  expect(iconSizes(ico(16, 32), "ico", "app/favicon.ico")).toBe("16x16 32x32")
  expect(iconSizes(new TextEncoder().encode("<svg viewBox='0 0 1 1'/>"), "svg", "app/icon.svg")).toBe("any")
  expect(() => iconSizes(new Uint8Array(30), "png", "app/icon.png")).toThrow(
    "app/icon.png: HAMUR_E1455 not a PNG file (no IHDR chunk)",
  )
  expect(() => iconSizes(new Uint8Array(3), "jpg", "app/icon.jpg")).toThrow(
    "app/icon.jpg: HAMUR_E1456 not a JPEG file (no SOF marker)",
  )
  expect(() => iconSizes(new Uint8Array(3), "ico", "app/favicon.ico")).toThrow(
    "app/favicon.ico: HAMUR_E1457 not an ICO file (no image directory)",
  )
})

test("imageSize: width and height per extension, and the errors name the file", () => {
  expect(imageSize(png(1200, 630), "png", "app/opengraph-image.png")).toEqual({ width: 1200, height: 630 })
  expect(imageSize(new Uint8Array([...text("GIF89a"), 5, 0, 7, 0]), "gif", "app/opengraph-image.gif")).toEqual({
    width: 5,
    height: 7,
  })
  expect(() => imageSize(new Uint8Array(30), "png", "app/opengraph-image.png")).toThrow(
    "app/opengraph-image.png: HAMUR_E1455 not a PNG file (no IHDR chunk)",
  )
  expect(() => imageSize(new Uint8Array(3), "gif", "app/opengraph-image.gif")).toThrow(
    "app/opengraph-image.gif: HAMUR_E1459 not a GIF file (no header)",
  )
  expect(() => imageSize(new Uint8Array(3), "jpeg", "app/opengraph-image.jpeg")).toThrow(
    "app/opengraph-image.jpeg: HAMUR_E1456 not a JPEG file (no SOF marker)",
  )
})

const u32 = (value: number): number[] => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]
const box = (type: string, ...payload: number[][]): number[] => {
  const body = payload.flat()
  return [...u32(8 + body.length), ...text(type), ...body]
}
const jpeg = (width: number, height: number, orientation?: number): Uint8Array<ArrayBuffer> => {
  const exif =
    orientation === undefined
      ? []
      : [
          0xff,
          0xe1,
          0,
          34,
          ...text("Exif"),
          0,
          0,
          ...text("MM"),
          0,
          42,
          0,
          0,
          0,
          8,
          0,
          1,
          0x01,
          0x12,
          0,
          3,
          0,
          0,
          0,
          1,
          0,
          orientation,
          0,
          0,
          0,
          0,
          0,
          0,
        ]
  return new Uint8Array([
    0xff,
    0xd8,
    ...exif,
    0xff,
    0xc0,
    0,
    17,
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
  ])
}
const gif = (frames: number): Uint8Array<ArrayBuffer> => {
  const frame = [0x21, 0xf9, 4, 0, 0, 0, 0, 0, 0x2c, 0, 0, 0, 0, 5, 0, 7, 0, 0, 2, 1, 0x44, 0]
  return new Uint8Array([
    ...text("GIF89a"),
    5,
    0,
    7,
    0,
    0,
    0,
    0,
    ...Array.from({ length: frames }, () => frame).flat(),
    0x3b,
  ])
}
const webp = (chunk: string, body: number[]): Uint8Array<ArrayBuffer> => {
  const bytes = [...text("RIFF"), 0, 0, 0, 0, ...text("WEBP"), ...text(chunk), 0, 0, 0, 0, ...body]
  return new Uint8Array([...bytes, ...new Array<number>(Math.max(0, 32 - bytes.length)).fill(0)])
}
const avif = (width: number, height: number, rotation?: number): Uint8Array<ArrayBuffer> => {
  const properties = [
    box("ispe", [0, 0, 0, 0], u32(width), u32(height)),
    ...(rotation === undefined ? [] : [box("irot", [rotation])]),
  ]
  const associations = rotation === undefined ? [1] : [1, 2]
  return new Uint8Array([
    ...box("ftyp", text("avif"), u32(0), text("avif"), text("mif1")),
    ...box(
      "meta",
      [0, 0, 0, 0],
      box("pitm", [0, 0, 0, 0, 0, 1]),
      box(
        "iprp",
        box("ipco", ...properties),
        box("ipma", [0, 0, 0, 0], u32(1), [0, 1, associations.length, ...associations]),
      ),
    ),
  ])
}

test("readImageMeta: one sample per format gives its size and format", () => {
  expect(readImageMeta(png(300, 200), "png")).toEqual({ width: 300, height: 200, format: "png" })
  expect(readImageMeta(jpeg(40, 30), "jpg")).toEqual({ width: 40, height: 30, format: "jpeg" })
  expect(readImageMeta(jpeg(40, 30), "JPEG")).toEqual({ width: 40, height: 30, format: "jpeg" })
  expect(readImageMeta(gif(1), "gif")).toEqual({ width: 5, height: 7, format: "gif" })
  expect(readImageMeta(webp("VP8X", [0, 0, 0, 0, 99, 0, 0, 49, 0, 0]), "webp")).toEqual({
    width: 100,
    height: 50,
    format: "webp",
  })
  expect(readImageMeta(webp("VP8L", [0x2f, 99, 0x40, 0, 0]), "webp")).toEqual({ width: 100, height: 2, format: "webp" })
  expect(readImageMeta(webp("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 64, 0, 32, 0]), "webp")).toEqual({
    width: 64,
    height: 32,
    format: "webp",
  })
  expect(readImageMeta(avif(640, 480), "avif")).toEqual({ width: 640, height: 480, format: "avif" })
  expect(readImageMeta(new TextEncoder().encode('<svg width="24" height="12"></svg>'), "svg")).toEqual({
    width: 24,
    height: 12,
    format: "svg",
  })
})

test("readImageMeta: EXIF orientation 5 to 8 swaps a JPEG's size, 1 to 4 keeps it", () => {
  for (const orientation of [1, 2, 3, 4])
    expect(readImageMeta(jpeg(40, 30, orientation), "jpg")).toEqual({ width: 40, height: 30, format: "jpeg" })
  for (const orientation of [5, 6, 7, 8])
    expect(readImageMeta(jpeg(40, 30, orientation), "jpg")).toEqual({ width: 30, height: 40, format: "jpeg" })
})

test("exifOrientation: the field of an EXIF block in both byte orders, and none when it is missing, cut or out of range", () => {
  const big = (value: number) => [...text("MM"), 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, value, 0, 0]
  const little = (value: number) => [
    ...text("II"),
    42,
    0,
    8,
    0,
    0,
    0,
    1,
    0,
    0x12,
    0x01,
    3,
    0,
    1,
    0,
    0,
    0,
    value,
    0,
    0,
    0,
  ]
  for (let value = 1; value <= 8; value++)
    for (const block of [big(value), little(value)]) expect(exifOrientation(new Uint8Array(block))).toBe(value)
  const none = [
    ...[[], big(0), big(9), big(6).slice(0, 21), [...text("MM"), 0, 42, 0, 0, 0, 8, 0xff, 0xff]],
    [...text("MM"), 0, 42, 0xff, 0xff, 0xff, 0xff, 0, 1],
  ]
  for (const block of none) expect(exifOrientation(new Uint8Array(block))).toBeUndefined()
})

test("readImageMeta: a GIF with more than one frame and a WebP with the animation flag are animated", () => {
  expect(readImageMeta(gif(2), "gif")).toEqual({ width: 5, height: 7, format: "gif", animated: true })
  expect(readImageMeta(gif(3), "gif").animated).toBe(true)
  expect(readImageMeta(webp("VP8X", [2, 0, 0, 0, 99, 0, 0, 49, 0, 0]), "webp")).toEqual({
    width: 100,
    height: 50,
    format: "webp",
    animated: true,
  })
})

test("readImageMeta: an AVIF reads the primary item's ispe and swaps it for a 90 or 270 degree irot", () => {
  expect(readImageMeta(avif(640, 480, 0), "avif")).toEqual({ width: 640, height: 480, format: "avif" })
  expect(readImageMeta(avif(640, 480, 1), "avif")).toEqual({ width: 480, height: 640, format: "avif" })
  expect(readImageMeta(avif(640, 480, 2), "avif")).toEqual({ width: 640, height: 480, format: "avif" })
  expect(readImageMeta(avif(640, 480, 3), "avif")).toEqual({ width: 480, height: 640, format: "avif" })
})

test("readImageMeta: an SVG falls back to the viewBox", () => {
  expect(readImageMeta(new TextEncoder().encode('<svg viewBox="0 0 100 50"></svg>'), "svg")).toEqual({
    width: 100,
    height: 50,
    format: "svg",
  })
})

test("readImageMeta: errors name the file", () => {
  const none = new Uint8Array(40)
  expect(() => readImageMeta(none, "png", "app/a.png")).toThrow("app/a.png: HAMUR_E1455 not a PNG file (no IHDR chunk)")
  expect(() => readImageMeta(none, "jpg", "app/a.jpg")).toThrow(
    "app/a.jpg: HAMUR_E1456 not a JPEG file (no SOF marker)",
  )
  expect(() => readImageMeta(none, "gif", "app/a.gif")).toThrow("app/a.gif: HAMUR_E1459 not a GIF file (no header)")
  expect(() => readImageMeta(none, "webp", "app/a.webp")).toThrow(
    "app/a.webp: HAMUR_E1460 not a WebP file (no VP8, VP8L or VP8X chunk)",
  )
  expect(() => readImageMeta(none, "avif", "app/a.avif")).toThrow(
    "app/a.avif: HAMUR_E1461 not an AVIF file (no ispe box)",
  )
  expect(() => readImageMeta(none, "svg", "app/a.svg")).toThrow(
    "app/a.svg: HAMUR_E1458 not an SVG file (no <svg> element)",
  )
  expect(() => readImageMeta(new TextEncoder().encode('<svg width="100%"></svg>'), "svg", "app/a.svg")).toThrow(
    "app/a.svg: HAMUR_E1462 SVG has no size in pixels and no viewBox",
  )
  expect(() => readImageMeta(none, "bmp", "app/a.bmp")).toThrow("app/a.bmp: HAMUR_E1463 no size reader for .bmp")
  expect(() => readImageMeta(none, "png")).toThrow("image: HAMUR_E1455 not a PNG file (no IHDR chunk)")
})
