import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./filerobot.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://abc.filerobot.com" },
  baseURL = "/",
) => provider.getImage(src, { modifiers, options, baseURL })

// https://docs.cloudimage.io/go/cloudimage-documentation-v7/en/introduction (the query Filerobot shares: `w`, `h`, `func`, `q`, `force_format`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/photo.jpg", { width: 300 }, "https://abc.filerobot.com/photo.jpg?w=300"],
  [
    "/photos/photo.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    "https://abc.filerobot.com/photos/photo.jpg?w=300&h=200&func=crop&q=80&force_format=webp",
  ],
  [
    "/photo.jpg",
    { width: 300, height: 200, fit: "contain", format: "jpeg" },
    "https://abc.filerobot.com/photo.jpg?w=300&h=200&func=fit&force_format=jpeg",
  ],
  [
    "/photo.jpg",
    { width: 300, height: 200, fit: "inside" },
    "https://abc.filerobot.com/photo.jpg?w=300&h=200&func=bound",
  ],
  [
    "/photo.jpg",
    { width: 300, height: 200, fit: "outside" },
    "https://abc.filerobot.com/photo.jpg?w=300&h=200&func=boundmin",
  ],
  ["/photo.jpg", { width: 300, height: 200, fit: "fill" }, "https://abc.filerobot.com/photo.jpg?w=300&h=200"],
  ["/photo.jpg", {}, "https://abc.filerobot.com/photo.jpg"],
  ["https://example.com/a.jpg", { width: 300 }, "https://example.com/a.jpg?w=300"],
]

test.each(rows)("filerobot %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("filerobot needs options.origin", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.filerobot.options.origin is required")
})
