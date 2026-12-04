import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./bunny.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://example.b-cdn.net" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://bunny.net/docs/stream-image-processing (`?width=`, `?height=`, `?quality=75`, `?format=webp`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/photo.jpg", { width: 300 }, "https://example.b-cdn.net/photo.jpg?width=300"],
  ["/photos/photo.jpg", { width: 300, quality: 80 }, "https://example.b-cdn.net/photos/photo.jpg?width=300&quality=80"],
  [
    "/photo.jpg",
    { width: 300, format: "webp", quality: 75 },
    "https://example.b-cdn.net/photo.jpg?width=300&format=webp&quality=75",
  ],
  ["/photo.jpg", {}, "https://example.b-cdn.net/photo.jpg"],
  ["https://example.com/a.jpg", { width: 300 }, "https://example.com/a.jpg"],
]

test.each(rows)("bunny %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("bunny needs options.origin", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.bunny.options.origin is required")
})
